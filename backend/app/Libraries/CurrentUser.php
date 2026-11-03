<?php

namespace App\Libraries;

/**
 * Menyimpan identitas user dari token JWT selama satu request.
 * Diisi oleh filter JwtAuth, dibaca oleh controller.
 */
class CurrentUser
{
    private static ?array $user = null;

    public static function set(array $user): void
    {
        self::$user = $user;
    }

    public static function get(): ?array
    {
        return self::$user;
    }

    public static function id(): ?int
    {
        return isset(self::$user['id']) ? (int) self::$user['id'] : null;
    }

    public static function isAdmin(): bool
    {
        return (self::$user['role'] ?? null) === 'admin';
    }
}
