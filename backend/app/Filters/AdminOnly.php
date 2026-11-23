<?php

namespace App\Filters;

use App\Libraries\CurrentUser;
use CodeIgniter\Filters\FilterInterface;
use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Wajib admin. Dipasang setelah JwtAuth di route group admin.
 * Role dibaca dari CurrentUser, yang sudah di-refresh dari DB oleh JwtAuth.
 */
class AdminOnly implements FilterInterface
{
    public function before(RequestInterface $request, $arguments = null)
    {
        if (! CurrentUser::isAdmin()) {
            return service('response')->setStatusCode(403)->setJSON([
                'success' => false,
                'error'   => ['code' => 'FORBIDDEN', 'message' => 'Akses hanya untuk admin'],
            ]);
        }
    }

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
    }
}
