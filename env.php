<?php
$vars = [
    'DB_HOST' => '127.0.0.1',
    'DB_PORT' => '3306',
    'DB_NAME' => 'hotelaria_facilities',
    'DB_USER' => 'root',
    'DB_PASS' => '',
];

foreach ($vars as $chave => $valor) {
    putenv("$chave=$valor");
    $_ENV[$chave] = $valor;
    $_SERVER[$chave] = $valor;
}