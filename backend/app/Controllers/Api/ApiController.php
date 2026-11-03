<?php

namespace App\Controllers\Api;

use App\Controllers\BaseController;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Dasar semua controller API. Menyediakan format respons standar sesuai kontrak:
 *   { "success": true,  "data": ... }
 *   { "success": false, "error": { "code", "message", "details"? } }
 */
abstract class ApiController extends BaseController
{
    protected function ok($data, int $status = 200): ResponseInterface
    {
        return $this->response->setStatusCode($status)->setJSON(['success' => true, 'data' => $data]);
    }

    protected function fail(string $code, string $message, int $status, ?array $details = null): ResponseInterface
    {
        $error = ['code' => $code, 'message' => $message];
        if ($details !== null) {
            $error['details'] = $details;
        }

        return $this->response->setStatusCode($status)->setJSON(['success' => false, 'error' => $error]);
    }

    protected function input(): array
    {
        return $this->request->getJSON(true) ?? [];
    }
}
