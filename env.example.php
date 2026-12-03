<?php
// Copie este arquivo para env.php e preencha com os dados reais do seu servidor.
// O env.php NÃO é versionado (está no .gitignore).
$vars = [
    'DB_HOST' => '127.0.0.1',
    'DB_PORT' => '3306',
    'DB_NAME' => 'hotelaria_facilities',
    'DB_USER' => 'seu_usuario',
    'DB_PASS' => 'sua_senha',
];

foreach ($vars as $chave => $valor) {
    putenv("$chave=$valor");
    $_ENV[$chave] = $valor;
    $_SERVER[$chave] = $valor;
}