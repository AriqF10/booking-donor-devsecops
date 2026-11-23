<?php

namespace App\Controllers\Api;

class SlotController extends ApiController
{
    private const SELECT = "id, to_char(tanggal, 'YYYY-MM-DD') AS tanggal, "
        . "to_char(jam_mulai, 'HH24:MI') AS jam_mulai, "
        . "to_char(jam_selesai, 'HH24:MI') AS jam_selesai, "
        . "kuota_total, kuota_sisa";

    public function index()
    {
        $tanggal = $this->request->getGet('tanggal');

        if ($tanggal !== null && $tanggal !== '' && ! preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $tanggal)) {
            return $this->fail('VALIDATION_ERROR', 'Format tanggal harus YYYY-MM-DD', 422, ['tanggal' => 'format tidak valid']);
        }

        // Query Builder: nilai $tanggal di-bind sebagai parameter, bukan concatenation.
        $builder = db_connect()->table('slots')->select(self::SELECT, false);
        if ($tanggal) {
            $builder->where('tanggal', $tanggal);
        }
        $builder->orderBy('tanggal, jam_mulai');

        $rows = $builder->get()->getResultArray();

        return $this->ok(array_map([$this, 'castSlot'], $rows));
    }

    public function store()
    {
        $data = $this->input();

        if (! $this->validateData($data, $this->slotRules(required: true))) {
            return $this->validationError();
        }
        if (($err = $this->businessRules($data)) !== null) {
            return $err;
        }

        $db = db_connect();
        $db->table('slots')->insert([
            'tanggal'     => $data['tanggal'],
            'jam_mulai'   => $data['jam_mulai'],
            'jam_selesai' => $data['jam_selesai'],
            'kuota_total' => (int) $data['kuota_total'],
            'kuota_sisa'  => (int) $data['kuota_total'],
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

        $data = $this->input();
        if (! $this->validateData($data, $this->slotRules(required: false))) {
            return $this->validationError();
        }

        $merged = array_merge($slot, array_intersect_key($data, array_flip(['tanggal', 'jam_mulai', 'jam_selesai', 'kuota_total'])));
        if (($err = $this->businessRules($merged)) !== null) {
            return $err;
        }

        $changes = array_intersect_key($data, array_flip(['tanggal', 'jam_mulai', 'jam_selesai', 'kuota_total']));
        if (isset($changes['kuota_total'])) {
            $delta = (int) $changes['kuota_total'] - (int) $slot['kuota_total'];
            $changes['kuota_sisa'] = max(0, (int) $slot['kuota_sisa'] + $delta);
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

    private function slotRules(bool $required): array
    {
        $req = $required ? 'required' : 'permit_empty';

        return [
            'tanggal'     => "$req|regex_match[/^\d{4}-\d{2}-\d{2}$/]",
            'jam_mulai'   => "$req|regex_match[/^([01]\d|2[0-3]):[0-5]\d$/]",
            'jam_selesai' => "$req|regex_match[/^([01]\d|2[0-3]):[0-5]\d$/]",
            'kuota_total' => "$req|integer|greater_than[0]|less_than_equal_to[500]",
        ];
    }

    /**
     * Aturan bisnis yang tidak tertangkap validator CI4: tanggal tidak boleh lampau,
     * jam selesai harus lebih besar dari jam mulai.
     */
    private function businessRules(array $data): ?\CodeIgniter\HTTP\ResponseInterface
    {
        if (isset($data['tanggal']) && strtotime($data['tanggal']) < strtotime(date('Y-m-d'))) {
            return $this->fail('VALIDATION_ERROR', 'Tanggal slot tidak boleh di masa lampau', 422, ['tanggal' => 'past date']);
        }
        if (isset($data['jam_mulai'], $data['jam_selesai'])
            && strtotime($data['jam_selesai']) <= strtotime($data['jam_mulai'])) {
            return $this->fail('VALIDATION_ERROR', 'Jam selesai harus lebih besar dari jam mulai', 422, ['jam_selesai' => 'invalid range']);
        }

        return null;
    }

    private function find(int $id): ?array
    {
        $row = db_connect()
            ->table('slots')
            ->select(self::SELECT, false)
            ->where('id', $id)
            ->get()->getRowArray();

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
