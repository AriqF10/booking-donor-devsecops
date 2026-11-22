<?php

namespace App\Database\Seeds;

use CodeIgniter\Database\Seeder;

/**
 * Data awal untuk development. Akun demo:
 *   admin@donor.test / Admin123!
 *   budi@donor.test  / User123!
 *   siti@donor.test  / User123!
 *
 * Password di-hash dengan bcrypt via password_hash() — otomatis salted
 * dan cost-adaptif.
 */
class DatabaseSeeder extends Seeder
{
    public function run()
    {
        $now = date('Y-m-d H:i:s');

        $this->db->table('bookings')->emptyTable();
        $this->db->table('slots')->emptyTable();
        $this->db->table('users')->emptyTable();

        $hash = static fn (string $plain): string => password_hash($plain, PASSWORD_DEFAULT);

        $this->db->table('users')->insertBatch([
            ['name' => 'Admin PMI', 'email' => 'admin@donor.test', 'password' => $hash('Admin123!'), 'role' => 'admin', 'created_at' => $now],
            ['name' => 'Budi',      'email' => 'budi@donor.test',  'password' => $hash('User123!'),  'role' => 'user',  'created_at' => $now],
            ['name' => 'Siti',      'email' => 'siti@donor.test',  'password' => $hash('User123!'),  'role' => 'user',  'created_at' => $now],
        ]);

        $day = static fn (int $n): string => date('Y-m-d', strtotime("+{$n} days"));

        $this->db->table('slots')->insertBatch([
            ['tanggal' => $day(3), 'jam_mulai' => '09:00', 'jam_selesai' => '11:00', 'kuota_total' => 20, 'kuota_sisa' => 20, 'created_at' => $now],
            ['tanggal' => $day(3), 'jam_mulai' => '13:00', 'jam_selesai' => '15:00', 'kuota_total' => 20, 'kuota_sisa' => 0,  'created_at' => $now],
            ['tanggal' => $day(5), 'jam_mulai' => '09:00', 'jam_selesai' => '11:00', 'kuota_total' => 15, 'kuota_sisa' => 15, 'created_at' => $now],
            ['tanggal' => $day(7), 'jam_mulai' => '08:00', 'jam_selesai' => '10:00', 'kuota_total' => 1,  'kuota_sisa' => 1,  'created_at' => $now],
        ]);
    }
}
