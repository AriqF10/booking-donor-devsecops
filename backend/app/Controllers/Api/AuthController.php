<?php

namespace App\Controllers\Api;

use Config\Services;
use Firebase\JWT\JWT;

class AuthController extends ApiController
{
    public function register()
    {
        $data = $this->input();

        $rules = [
            'name'     => 'required|string|min_length[2]|max_length[100]',
            'email'    => 'required|valid_email|max_length[150]|is_unique[users.email]',
            'password' => 'required|string|min_length[8]|max_length[72]',
        ];
        if (! $this->validateData($data, $rules)) {
            return $this->validationError();
        }

        $db = db_connect();
        $db->table('users')->insert([
            'name'       => $data['name'],
            'email'      => strtolower(trim($data['email'])),
            'password'   => password_hash($data['password'], PASSWORD_DEFAULT),
            // Whitelist: role selalu "user" sekalipun body request berisi "role":"admin".
            'role'       => 'user',
            'created_at' => date('Y-m-d H:i:s'),
        ]);

        $user = $db->table('users')
            ->select('id, name, email, role')
            ->where('id', $db->insertID())
            ->get()->getRowArray();

        return $this->ok($this->castUser($user), 201);
    }

    /**
     * Khusus admin: membuat user baru (bisa user atau admin). Dilindungi
     * filter adminonly di routes.
     */
    public function createByAdmin()
    {
        $data = $this->input();

        $rules = [
            'name'     => 'required|string|min_length[2]|max_length[100]',
            'email'    => 'required|valid_email|max_length[150]|is_unique[users.email]',
            'password' => 'required|string|min_length[8]|max_length[72]',
            'role'     => 'required|in_list[user,admin]',
        ];
        if (! $this->validateData($data, $rules)) {
            return $this->validationError();
        }

        $db = db_connect();
        $db->table('users')->insert([
            'name'       => $data['name'],
            'email'      => strtolower(trim($data['email'])),
            'password'   => password_hash($data['password'], PASSWORD_DEFAULT),
            'role'       => $data['role'],
            'created_at' => date('Y-m-d H:i:s'),
        ]);

        $user = $db->table('users')
            ->select('id, name, email, role')
            ->where('id', $db->insertID())
            ->get()->getRowArray();

        return $this->ok($this->castUser($user), 201);
    }

    public function login()
    {
        $data = $this->input();

        $rules = [
            'email'    => 'required|valid_email|max_length[150]',
            'password' => 'required|string|max_length[72]',
        ];
        if (! $this->validateData($data, $rules)) {
            return $this->validationError();
        }

        $ip    = $this->request->getIPAddress();
        $email = strtolower(trim($data['email']));

        // Rate limit berlapis: per IP dan per email (brute force & credential stuffing).
        // Kunci di-hash karena IP v6 dan alamat email mengandung karakter yang
        // tidak boleh dipakai sebagai cache key.
        $throttler = Services::throttler();
        if (! $throttler->check('login_ip_' . md5($ip), 10, 10 * MINUTE)) {
            return $this->fail('TOO_MANY_REQUESTS', 'Terlalu banyak percobaan dari IP ini. Coba lagi beberapa menit lagi.', 429);
        }
        if (! $throttler->check('login_email_' . md5($email), 5, 15 * MINUTE)) {
            return $this->fail('TOO_MANY_REQUESTS', 'Terlalu banyak percobaan untuk akun ini.', 429);
        }

        // Parameterized: kolom "email" di-bind sebagai nilai, bukan concatenation.
        $user = db_connect()
            ->table('users')
            ->select('id, name, email, role, password')
            ->where('email', $email)
            ->get()->getRowArray();

        if ($user === null || ! password_verify($data['password'], $user['password'])) {
            return $this->fail('INVALID_CREDENTIALS', 'Email atau password salah', 401);
        }

        $now   = time();
        // Role sengaja tidak masuk payload: JwtAuth membaca ulang dari DB tiap request.
        $token = JWT::encode([
            'sub'  => (int) $user['id'],
            'name' => $user['name'],
            'iat'  => $now,
            'exp'  => $now + (int) env('JWT_TTL', 7200),
        ], env('JWT_SECRET'), 'HS256');

        return $this->ok(['token' => $token, 'user' => $this->castUser($user)]);
    }

    public function logout()
    {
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
