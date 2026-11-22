<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Lapisan kedua pertahanan race condition (VULN-04) di level database:
 *   - CHECK memastikan kuota_sisa tidak pernah negatif, apa pun yang dilakukan aplikasi
 *   - UNIQUE partial index memastikan satu user hanya punya satu booking aktif
 *     (pending/approved) per slot
 */
class AddBookingSlotConstraints extends Migration
{
    public function up()
    {
        $this->db->query('ALTER TABLE slots ADD CONSTRAINT slots_kuota_sisa_nonneg CHECK (kuota_sisa >= 0)');

        $this->db->query(
            "CREATE UNIQUE INDEX bookings_active_user_slot_unique
                ON bookings (user_id, slot_id)
                WHERE status IN ('pending','approved')"
        );
    }

    public function down()
    {
        $this->db->query('DROP INDEX IF EXISTS bookings_active_user_slot_unique');
        $this->db->query('ALTER TABLE slots DROP CONSTRAINT IF EXISTS slots_kuota_sisa_nonneg');
    }
}
