<?php

namespace App\Filters;

use App\Libraries\CurrentUser;
use CodeIgniter\Filters\FilterInterface;
use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Throwable;

/**
 * Wajib login: memeriksa header "Authorization: Bearer <token>".
 *
 * Role dan identitas user di-refresh dari database setiap request, bukan
 * dipercaya dari klaim JWT. Ini menutup risiko eskalasi hak akses kalau
 * admin di-demote tapi tokennya masih berlaku, dan menghindari ketergantungan
 * terhadap integritas klaim role di sisi klien.
 */
class JwtAuth implements FilterInterface
{
    public function before(RequestInterface $request, $arguments = null)
    {
        $header = $request->getHeaderLine('Authorization');

        if (! preg_match('/^Bearer\s+(\S+)$/i', $header, $m)) {
            return $this->unauthorized('Token tidak ditemukan');
        }

        try {
            $payload = JWT::decode($m[1], new Key(env('JWT_SECRET'), 'HS256'));
        } catch (Throwable $e) {
            return $this->unauthorized('Token tidak valid atau sudah kedaluwarsa');
        }

        $user = db_connect()
            ->table('users')
            ->select('id, name, email, role')
            ->where('id', (int) $payload->sub)
            ->get()->getRowArray();

        if ($user === null) {
            return $this->unauthorized('Akun tidak lagi tersedia');
        }

        CurrentUser::set([
            'id'    => (int) $user['id'],
            'name'  => $user['name'],
            'email' => $user['email'],
            'role'  => $user['role'],
        ]);
    }

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
    }

    private function unauthorized(string $message): ResponseInterface
    {
        return service('response')->setStatusCode(401)->setJSON([
            'success' => false,
            'error'   => ['code' => 'UNAUTHORIZED', 'message' => $message],
        ]);
    }
}
