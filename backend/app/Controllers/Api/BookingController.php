<?php

namespace App\Controllers\Api;

use App\Libraries\CurrentUser;

class BookingController extends ApiController
{
    private const COLUMNS = "b.id, b.user_id, b.slot_id, b.status, b.catatan, "
        . "to_char(b.created_at, 'YYYY-MM-DD\"T\"HH24:MI:SS') AS created_at";

    public function create()
    {
        $slotId = (int) ($this->input()['slot_id'] ?? 0);
        $db     = db_connect();

        // [VULN-04] Race condition (Custom-1): cek kuota dan update dilakukan terpisah,
        // tanpa transaksi dan tanpa SELECT ... FOR UPDATE. Request bersamaan bisa
        // sama-sama lolos cek kuota sehingga terjadi overbooking.
        $slot = $db->table('slots')->where('id', $slotId)->get()->getRowArray();
        if ($slot === null) {
            return $this->fail('NOT_FOUND', 'Slot tidak ditemukan', 404);
        }
        if ((int) $slot['kuota_sisa'] <= 0) {
            return $this->fail('SLOT_FULL', 'Kuota slot ini sudah penuh', 409);
        }

        $now = date('Y-m-d H:i:s');
        $db->table('bookings')->insert([
            'user_id'    => CurrentUser::id(),
            'slot_id'    => $slotId,
            'status'     => 'pending',
            'created_at' => $now,
        ]);
        $bookingId = $db->insertID();

        $db->table('slots')->where('id', $slotId)->update([
            'kuota_sisa' => (int) $slot['kuota_sisa'] - 1,
            'updated_at' => $now,
        ]);

        return $this->ok($this->find($bookingId), 201);
    }

    public function index()
    {
        $sql    = 'SELECT ' . self::COLUMNS . ' FROM bookings b WHERE 1 = 1';
        $params = [];

        if (! CurrentUser::isAdmin()) {
            $sql .= ' AND b.user_id = ?';
            $params[] = CurrentUser::id();
        } elseif ($status = $this->request->getGet('status')) {
            $sql .= ' AND b.status = ?';
            $params[] = $status;
        }
        $sql .= ' ORDER BY b.created_at DESC';

        $rows = db_connect()->query($sql, $params)->getResultArray();

        return $this->ok(array_map([$this, 'castBooking'], $rows));
    }

    public function show($id)
    {
        $booking = $this->find((int) $id);
        if ($booking === null) {
            return $this->fail('NOT_FOUND', 'Booking tidak ditemukan', 404);
        }

        // [VULN-02] IDOR (Custom-2): tidak ada cek booking.user_id == user yang login.
        // User mana pun bisa membaca booking milik orang lain dengan menebak id.

        $db = db_connect();
        $booking['slot'] = $db->query(
            "SELECT id, to_char(tanggal, 'YYYY-MM-DD') AS tanggal, to_char(jam_mulai, 'HH24:MI') AS jam_mulai, "
            . "to_char(jam_selesai, 'HH24:MI') AS jam_selesai FROM slots WHERE id = ?",
            [$booking['slot_id']]
        )->getRowArray();
        $booking['user'] = $db->query('SELECT id, name, email FROM users WHERE id = ?', [$booking['user_id']])->getRowArray();

        $booking['slot']['id'] = (int) $booking['slot']['id'];
        $booking['user']['id'] = (int) $booking['user']['id'];

        return $this->ok($booking);
    }

    public function updateStatus($id)
    {
        // [VULN-03] Endpoint admin only, tapi role tidak dicek di server (risk ID 1/3).
        $booking = $this->find((int) $id);
        if ($booking === null) {
            return $this->fail('NOT_FOUND', 'Booking tidak ditemukan', 404);
        }

        $data   = $this->input();
        $status = $data['status'] ?? null;

        // [VULN-06] Nilai status tidak divalidasi, string apa pun diterima.
        $db = db_connect();
        $db->table('bookings')->where('id', (int) $id)->update([
            'status'     => $status,
            'catatan'    => $data['catatan'] ?? null,
            'updated_at' => date('Y-m-d H:i:s'),
        ]);

        if ($status === 'rejected' && in_array($booking['status'], ['pending', 'approved'], true)) {
            $db->query('UPDATE slots SET kuota_sisa = kuota_sisa + 1 WHERE id = ?', [$booking['slot_id']]);
        }

        return $this->ok($this->find((int) $id));
    }

    public function cancel($id)
    {
        $booking = $this->find((int) $id);
        if ($booking === null) {
            return $this->fail('NOT_FOUND', 'Booking tidak ditemukan', 404);
        }

        // [VULN-02] IDOR (Custom-2): user bisa membatalkan booking milik orang lain.

        if (! in_array($booking['status'], ['pending', 'approved'], true)) {
            return $this->fail('INVALID_STATE', 'Booking ini tidak bisa dibatalkan', 409);
        }

        $db   = db_connect();
        $slot = $db->query('SELECT tanggal FROM slots WHERE id = ?', [$booking['slot_id']])->getRowArray();
        if (strtotime($slot['tanggal']) < strtotime('tomorrow')) {
            return $this->fail('CANCEL_DEADLINE', 'Pembatalan hanya bisa dilakukan paling lambat H-1', 409);
        }

        $db->table('bookings')->where('id', (int) $id)->update([
            'status'     => 'cancelled',
            'updated_at' => date('Y-m-d H:i:s'),
        ]);
        $db->query('UPDATE slots SET kuota_sisa = kuota_sisa + 1 WHERE id = ?', [$booking['slot_id']]);

        return $this->ok($this->find((int) $id));
    }

    private function find(int $id): ?array
    {
        $row = db_connect()->query('SELECT ' . self::COLUMNS . ' FROM bookings b WHERE b.id = ?', [$id])->getRowArray();

        return $row === null ? null : $this->castBooking($row);
    }

    private function castBooking(array $row): array
    {
        return [
            'id'         => (int) $row['id'],
            'user_id'    => (int) $row['user_id'],
            'slot_id'    => (int) $row['slot_id'],
            'status'     => $row['status'],
            'catatan'    => $row['catatan'],
            'created_at' => $row['created_at'],
        ];
    }
}
