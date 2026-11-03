<?php

namespace App\Filters;

use App\Libraries\CurrentUser;
use CodeIgniter\Filters\FilterInterface;
use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;
use Firebase\JWT\JWT;
use Throwable;

/**
 * Wajib login: memeriksa header "Authorization: Bearer <token>".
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
            $payload = JWT::decode($m[1], env('JWT_SECRET'), ['HS256']);
        } catch (Throwable $e) {
            return $this->unauthorized('Token tidak valid atau sudah kedaluwarsa');
        }

        CurrentUser::set([
            'id'   => (int) $payload->sub,
            'name' => $payload->name,
            'role' => $payload->role,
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
