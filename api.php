<?php
// Ponto de entrada da API: o index.html chama api.php?a=ACAO
require __DIR__ . '/autoload.php';
Auth::iniciar();
try {
    (new Api())->executar($_GET['a'] ?? '');
} catch (ApiException $e) {
    Http::out(['erro' => $e->getMessage()], $e->status());
} catch (PDOException $e) {
    $duplicado = $e->getCode() === '23000';
    Http::out(['erro' => $duplicado ? 'Já existe um cadastro com esses dados ou há um dado inválido.' : 'Erro no banco de dados.'], $duplicado ? 422 : 500);
} catch (Throwable $e) {
    Http::out(['erro' => 'Erro no servidor.'], 500);
}
