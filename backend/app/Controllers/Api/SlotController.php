<?php

namespace App\Controllers\Api;

class SlotController extends ApiController
{
    private const COLUMNS = "id, to_char(tanggal, 'YYYY-MM-DD') AS tanggal, to_char(jam_mulai, 'HH24:MI') AS jam_mulai, "
        . "to_char(jam_selesai, 'HH24:MI') AS jam_selesai, kuota_total, kuota_sisa";

    public function index()
    {
        $tanggal = $this->request->getGet('tanggal');

        $sql = 'SELECT ' . self::COLUMNS . ' FROM slots';
        if ($tanggal) {
            // [VULN-01] SQL Injection pada filter tanggal (risk ID 27).
            $sql .= " WHERE tanggal = '" . $tanggal . "'";
        }
        $sql .= ' ORDER BY tanggal, jam_mulai';

        $rows = db_connect()->query($sql)->getResultArray();

        return $this->ok(array_map([$this, 'castSlot'], $rows));
    }

    // [VULN-03] store/update/delete seharusnya admin only, tapi role tidak dicek di server.
    // Pengamannya hanya menu admin yang disembunyikan di UI (risk ID 1/3).

    public function store()
    {
        $data = $this->input();

        // [VULN-06] Tidak ada validasi: kuota negatif, jam terbalik, tanggal lampau diterima.
        $db = db_connect();
        $db->table('slots')->insert([
            'tanggal'     => $data['tanggal'] ?? null,
            'jam_mulai'   => $data['jam_mulai'] ?? null,
            'jam_selesai' => $data['jam_selesai'] ?? null,
            'kuota_total' => $data['kuota_total'] ?? null,
            'kuota_sisa'  => $data['kuota_total'] ?? null,
            'created_at'  => date('Y-m-d H:i:s'),
        ]);

        return $this->ok($this->find($db->insertID()), 201);
    }

    public function update($id)
    {
        $slot = $this->find((int) $id);
        if ($slot === null) {
            return $this->fail('NOT_FOUND', 'Slot tidak ditemukan', 404);
        }

        $data    = $this->input();
        $changes = array_intersect_key($data, array_flip(['tanggal', 'jam_mulai', 'jam_selesai', 'kuota_total']));

        if (isset($changes['kuota_total'])) {
            $changes['kuota_sisa'] = $slot['kuota_sisa'] + ((int) $changes['kuota_total'] - $slot['kuota_total']);
        }
        $changes['updated_at'] = date('Y-m-d H:i:s');

        db_connect()->table('slots')->where('id', (int) $id)->update($changes);

        return $this->ok($this->find((int) $id));
    }

    public function delete($id)
    {
        if ($this->find((int) $id) === null) {
            return $this->fail('NOT_FOUND', 'Slot tidak ditemukan', 404);
        }

        db_connect()->table('slots')->where('id', (int) $id)->delete();

        return $this->ok(['id' => (int) $id]);
    }

    private function find(int $id): ?array
    {
        $row = db_connect()->query('SELECT ' . self::COLUMNS . ' FROM slots WHERE id = ?', [$id])->getRowArray();

        return $row === null ? null : $this->castSlot($row);
    }

    private function castSlot(array $row): array
    {
        return [
            'id'          => (int) $row['id'],
            'tanggal'     => $row['tanggal'],
            'jam_mulai'   => $row['jam_mulai'],
            'jam_selesai' => $row['jam_selesai'],
            'kuota_total' => (int) $row['kuota_total'],
            'kuota_sisa'  => (int) $row['kuota_sisa'],
        ];
    }
}
