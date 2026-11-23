<?php
// Uso: php criar_supervisor.php "Nome Completo" usuario senha-com-8-ou-mais-caracteres
if (PHP_SAPI !== 'cli') exit('Execute pelo terminal.');
require __DIR__ . '/autoload.php';
$nome = $argv[1] ?? '';
$login = strtolower($argv[2] ?? '');
$senha = $argv[3] ?? '';
if ($nome === '' || !preg_match('/^[a-z0-9._-]{3,30}$/', $login) || strlen($senha) < 8) {
    exit("Uso: php criar_supervisor.php \"Nome\" usuario senha(min. 8)\n");
}
(new UsuarioService())->criarSupervisor($nome, $login, $senha);
echo "Supervisor criado.\n";
