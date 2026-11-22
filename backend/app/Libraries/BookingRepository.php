<?php

namespace App\Libraries;

use App\Libraries\CurrentUser;

/**
 * Akses tabel bookings. Memegang pola kolom dan casting di satu tempat
 * supaya controller tidak mengulang format string yang sama.
 */
class BookingRepository
{
    private const COLUMNS = "b.id, b.user_id, b.slot_id, b.status, b.catatan, "
        . "to_char(b.created_at, 'YYYY-MM-DD\"T\"HH24:MI:SS') AS created_at";

    public static function find(int $id): ?array
    {
        $row = db_connect()->table('bookings b')
            ->select(self::COLUMNS, false)
            ->where('b.id', $id)
            ->get()->getRowArray();

        return $row === null ? null : self::cast($row);
    }

    /**
     * Pastikan current user berhak mengakses booking. Kembalikan null kalau
     * boleh, atau array {code,message} untuk 403.
     */
    public static function authorize(array $booking): ?array
    {
        if (CurrentUser::isAdmin()) {
            return null;
        }
        if ((int) $booking['user_id'] === CurrentUser::id()) {
            return null;
        }

        return ['code' => 'FORBIDDEN', 'message' => 'Anda tidak memiliki akses ke booking ini'];
    }

    public static function cast(array $row): array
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
