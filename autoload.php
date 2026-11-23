<?php
require_once __DIR__ . '/config.php';
// Carrega automaticamente a classe pedida a partir de src/NomeDaClasse.php
spl_autoload_register(function (string $classe): void {
    $arquivo = __DIR__ . '/src/' . $classe . '.php';
    if (is_file($arquivo)) require $arquivo;
});
