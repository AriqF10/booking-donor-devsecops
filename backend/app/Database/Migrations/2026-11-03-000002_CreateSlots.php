<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

class CreateSlots extends Migration
{
    public function up()
    {
        $this->forge->addField([
            'id'          => ['type' => 'SERIAL'],
            'tanggal'     => ['type' => 'DATE'],
            'jam_mulai'   => ['type' => 'TIME'],
            'jam_selesai' => ['type' => 'TIME'],
            'kuota_total' => ['type' => 'INTEGER'],
            'kuota_sisa'  => ['type' => 'INTEGER'],
            'created_at'  => ['type' => 'TIMESTAMP', 'null' => true],
            'updated_at'  => ['type' => 'TIMESTAMP', 'null' => true],
        ]);
        $this->forge->addPrimaryKey('id');
        $this->forge->createTable('slots');
    }

    public function down()
    {
        $this->forge->dropTable('slots');
    }
}
