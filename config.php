<?php
require_once __DIR__ . '/env.php';

$dbHost = $_ENV['DB_HOST'] ?? 'localhost';
$dbPort = $_ENV['DB_PORT'] ?? '3306';
$dbName = $_ENV['DB_NAME'] ?? 'ynnovar';

// ===== Banco do SISTEMA (tarefas, fotos, aprovações) =====
define('DB_DSN', "mysql:host={$dbHost};port={$dbPort};dbname={$dbName};charset=utf8mb4");
define('DB_USER', $_ENV['DB_USER'] ?? 'root');
define('DB_PASS', $_ENV['DB_PASS'] ?? '');