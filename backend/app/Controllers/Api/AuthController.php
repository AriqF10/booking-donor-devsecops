<?php

namespace App\Controllers\Api;

use Firebase\JWT\JWT;

class AuthController extends ApiController
{
    public function register()
    {
        $data = $this->input();

        // [VULN-06] Tidak ada validasi input di server (risk ID 18).
        // [VULN-07] Mass assignment: seluruh body disimpan apa adanya, termasuk "role".
        // [VULN-08] Password di-hash dengan MD5 (cryptographic failure).
        $data['password']   = md5($data['password'] ?? '');
        $data['created_at'] = date('Y-m-d H:i:s');

        $db = db_connect();
        $db->table('users')->insert($data);

        $user = $db->table('users')
            ->select('id, name, email, role')
            ->where('id', $db->insertID())
            ->get()->getRowArray();

        return $this->ok($this->castUser($user), 201);
    }

    public function login()
    {
        $data     = $this->input();
        $email    = $data['email'] ?? '';
        $password = $data['password'] ?? '';

        // [VULN-05] Tidak ada rate limiting, brute force login dibiarkan (risk ID 2).
        // [VULN-01] SQL Injection: input user disambung langsung ke query (risk ID 27).
        $sql  = "SELECT id, name, email, role FROM users WHERE email = '" . $email . "' AND password = '" . md5($password) . "'";
        $user = db_connect()->query($sql)->getRowArray();

        if ($user === null) {
            return $this->fail('INVALID_CREDENTIALS', 'Email atau password salah', 401);
        }

        $now   = time();
        $token = JWT::encode([
            'sub'  => (int) $user['id'],
            'name' => $user['name'],
            'role' => $user['role'],
            'iat'  => $now,
            'exp'  => $now + (int) env('JWT_TTL', 7200),
        ], env('JWT_SECRET'), 'HS256');

        return $this->ok(['token' => $token, 'user' => $this->castUser($user)]);
    }

    public function logout()
    {
        // Token stateless: cukup dihapus di client.
        return $this->ok(['message' => 'Logout berhasil']);
    }

    private function castUser(array $user): array
    {
        return [
            'id'    => (int) $user['id'],
            'name'  => $user['name'],
            'email' => $user['email'],
            'role'  => $user['role'],
        ];
    }
}
