<?php
// Bootstrap dos testes: usa SEMPRE um banco separado (nome terminando em _test).
// Nunca carrega config.php/env.php, para não tocar no banco de desenvolvimento.
// Variáveis opcionais: TEST_DB_HOST, TEST_DB_PORT, TEST_DB_NAME, TEST_DB_USER, TEST_DB_PASS.

$host = getenv('TEST_DB_HOST') ?: '127.0.0.1';
$port = getenv('TEST_DB_PORT') ?: '3306';
$nome = getenv('TEST_DB_NAME') ?: 'hotelaria_test';
$user = getenv('TEST_DB_USER') ?: 'root';
$pass = getenv('TEST_DB_PASS') ?: '';

if (!str_ends_with($nome, '_test')) {
    fwrite(STDERR, "Recusado: TEST_DB_NAME deve terminar em _test (os testes apagam as tabelas).\n");
    exit(1);
}

define('DB_DSN', "mysql:host={$host};port={$port};dbname={$nome};charset=utf8mb4");
define('DB_USER', $user);
define('DB_PASS', $pass);

// Cria o banco de teste (se faltar) e recria as tabelas
$admin = new PDO("mysql:host={$host};port={$port};charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$admin->exec("CREATE DATABASE IF NOT EXISTS `{$nome}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
$admin->exec("USE `{$nome}`");
foreach (array_filter(array_map('trim', explode(';', file_get_contents(__DIR__ . '/schema_teste.sql')))) as $cmd) {
    $admin->exec($cmd);
}

spl_autoload_register(function (string $classe): void {
    $arquivo = dirname(__DIR__) . '/src/' . $classe . '.php';
    if (is_file($arquivo)) require $arquivo;
});

require __DIR__ . '/DbTestCase.php';
