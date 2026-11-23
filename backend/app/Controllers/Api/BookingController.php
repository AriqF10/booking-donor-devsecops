<?php

namespace App\Controllers\Api;

use App\Libraries\BookingRepository;
use App\Libraries\CurrentUser;
use CodeIgniter\Database\Exceptions\DatabaseException;

class BookingController extends ApiController
{
    public function create()
    {
        $data = $this->input();

        if (! $this->validateData($data, ['slot_id' => 'required|is_natural_no_zero'])) {
            return $this->validationError();
        }

        $slotId = (int) $data['slot_id'];
        $db     = db_connect();
        $db->transException(true);
        $db->transBegin();

        try {
            // Baris slot dikunci sampai akhir transaksi. Request paralel akan
            // menunggu di sini, bukan sama-sama membaca kuota_sisa.
            $slot = $db->query('SELECT id, kuota_sisa FROM slots WHERE id = ? FOR UPDATE', [$slotId])->getRowArray();

            if ($slot === null) {
                $db->transRollback();
                return $this->fail('NOT_FOUND', 'Slot tidak ditemukan', 404);
            }
            if ((int) $slot['kuota_sisa'] <= 0) {
                $db->transRollback();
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

            // Decrement atomik supaya nilai di-DB, bukan dibaca ke PHP lalu ditulis ulang.
            $db->query('UPDATE slots SET kuota_sisa = kuota_sisa - 1, updated_at = ? WHERE id = ?', [$now, $slotId]);

            $db->transCommit();
        } catch (DatabaseException $e) {
            $db->transRollback();
            $msg = $e->getMessage();

            if (str_contains($msg, 'bookings_active_user_slot_unique')) {
                return $this->fail('ALREADY_BOOKED', 'Anda sudah memiliki booking aktif pada slot ini', 409);
            }
            if (str_contains($msg, 'slots_kuota_sisa_nonneg')) {
                return $this->fail('SLOT_FULL', 'Kuota slot ini sudah penuh', 409);
            }
            log_message('error', 'Booking create failed: ' . $msg);
            return $this->fail('INTERNAL_ERROR', 'Gagal memproses booking', 500);
        }

        return $this->ok(BookingRepository::find($bookingId), 201);
    }

    public function index()
    {
        $builder = db_connect()->table('bookings b')
            ->select("b.id, b.user_id, b.slot_id, b.status, b.catatan, "
                . "to_char(b.created_at, 'YYYY-MM-DD\"T\"HH24:MI:SS') AS created_at", false);

        if (! CurrentUser::isAdmin()) {
            $builder->where('b.user_id', CurrentUser::id());
        } elseif ($status = $this->request->getGet('status')) {
            if (! in_array($status, ['pending', 'approved', 'rejected', 'cancelled'], true)) {
                return $this->fail('VALIDATION_ERROR', 'Status filter tidak valid', 422, ['status' => 'nilai tidak dikenal']);
            }
            $builder->where('b.status', $status);
        }
        $builder->orderBy('b.created_at', 'DESC');
        $rows = $builder->get()->getResultArray();

        return $this->ok(array_map([BookingRepository::class, 'cast'], $rows));
    }

    public function show($id)
    {
        $booking = BookingRepository::find((int) $id);
        if ($booking === null) {
            return $this->fail('NOT_FOUND', 'Booking tidak ditemukan', 404);
        }
        if (($deny = BookingRepository::authorize($booking)) !== null) {
            return $this->fail($deny['code'], $deny['message'], 403);
        }

        $db   = db_connect();
        $slot = $db->table('slots')
            ->select("id, to_char(tanggal, 'YYYY-MM-DD') AS tanggal, "
                . "to_char(jam_mulai, 'HH24:MI') AS jam_mulai, "
                . "to_char(jam_selesai, 'HH24:MI') AS jam_selesai", false)
            ->where('id', $booking['slot_id'])->get()->getRowArray();
        $user = $db->table('users')->select('id, name, email')->where('id', $booking['user_id'])->get()->getRowArray();

        $booking['slot'] = $slot === null ? null : ['id' => (int) $slot['id']] + $slot;
        $booking['user'] = $user === null ? null : ['id' => (int) $user['id']] + $user;

        return $this->ok($booking);
    }

    public function updateStatus($id)
    {
        $data = $this->input();

        $rules = [
            'status'  => 'required|in_list[approved,rejected]',
            'catatan' => 'permit_empty|string|max_length[500]',
        ];
        if (! $this->validateData($data, $rules)) {
            return $this->validationError();
        }

        $booking = BookingRepository::find((int) $id);
        if ($booking === null) {
            return $this->fail('NOT_FOUND', 'Booking tidak ditemukan', 404);
        }

        $status = $data['status'];
        $db     = db_connect();
        $db->transBegin();

        $db->table('bookings')->where('id', (int) $id)->update([
            'status'     => $status,
            'catatan'    => $data['catatan'] ?? null,
            'updated_at' => date('Y-m-d H:i:s'),
        ]);
        if ($status === 'rejected' && in_array($booking['status'], ['pending', 'approved'], true)) {
            $db->query('UPDATE slots SET kuota_sisa = kuota_sisa + 1 WHERE id = ?', [$booking['slot_id']]);
        }

        if ($db->transStatus() === false) {
            $db->transRollback();
            return $this->fail('INTERNAL_ERROR', 'Gagal mengubah status', 500);
        }
        $db->transCommit();

        return $this->ok(BookingRepository::find((int) $id));
    }

    public function cancel($id)
    {
        $booking = BookingRepository::find((int) $id);
        if ($booking === null) {
            return $this->fail('NOT_FOUND', 'Booking tidak ditemukan', 404);
        }
        if (($deny = BookingRepository::authorize($booking)) !== null) {
            return $this->fail($deny['code'], $deny['message'], 403);
        }
        if (! in_array($booking['status'], ['pending', 'approved'], true)) {
            return $this->fail('INVALID_STATE', 'Booking ini tidak bisa dibatalkan', 409);
        }

        $db   = db_connect();
        $slot = $db->table('slots')
            ->select("to_char(tanggal, 'YYYY-MM-DD') AS tanggal", false)
            ->where('id', $booking['slot_id'])->get()->getRowArray();
        if (strtotime($slot['tanggal']) < strtotime('tomorrow')) {
            return $this->fail('CANCEL_DEADLINE', 'Pembatalan hanya bisa dilakukan paling lambat H-1', 409);
        }

        $db->transBegin();
        $db->table('bookings')->where('id', (int) $id)->update([
            'status'     => 'cancelled',
            'updated_at' => date('Y-m-d H:i:s'),
        ]);
        $db->query('UPDATE slots SET kuota_sisa = kuota_sisa + 1 WHERE id = ?', [$booking['slot_id']]);
        if ($db->transStatus() === false) {
            $db->transRollback();
            return $this->fail('INTERNAL_ERROR', 'Gagal membatalkan booking', 500);
        }
        $db->transCommit();

        return $this->ok(BookingRepository::find((int) $id));
    }
}
