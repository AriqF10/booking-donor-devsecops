<?php

use CodeIgniter\Router\RouteCollection;

/** @var RouteCollection $routes */
$routes->get('/', 'Home::index');

$routes->group('api', ['namespace' => 'App\Controllers\Api', 'filter' => 'cors'], static function (RouteCollection $routes) {
    // Preflight CORS dari browser (frontend di origin berbeda).
    $routes->options('(:any)', static fn () => service('response'));

    $routes->post('auth/register', 'AuthController::register');
    $routes->post('auth/login', 'AuthController::login');

    $routes->group('', ['filter' => 'jwtauth'], static function (RouteCollection $routes) {
        $routes->post('auth/logout', 'AuthController::logout');

        $routes->get('slots', 'SlotController::index');

        $routes->post('bookings', 'BookingController::create');
        $routes->get('bookings', 'BookingController::index');
        $routes->get('bookings/(:num)', 'BookingController::show/$1');
        $routes->patch('bookings/(:num)/cancel', 'BookingController::cancel/$1');

        // Endpoint khusus admin: filter adminonly berjalan setelah jwtauth.
        $routes->group('', ['filter' => 'adminonly'], static function (RouteCollection $routes) {
            $routes->post('slots', 'SlotController::store');
            $routes->patch('slots/(:num)', 'SlotController::update/$1');
            $routes->delete('slots/(:num)', 'SlotController::delete/$1');

            $routes->patch('bookings/(:num)/status', 'BookingController::updateStatus/$1');

            $routes->post('admin/users', 'AuthController::createByAdmin');
        });
    });
});
