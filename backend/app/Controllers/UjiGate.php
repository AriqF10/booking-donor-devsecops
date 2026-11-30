<?php
namespace App\Controllers;

// SENGAJA RENTAN: hanya untuk menguji quality gate. Jangan di-merge.
class UjiGate extends BaseController
{
    public function cari()
    {
        echo $_GET['q'];
        $db = \Config\Database::connect();
        return $db->query("SELECT * FROM users WHERE email = '" . $_GET['email'] . "'")->getResult();
    }
}
