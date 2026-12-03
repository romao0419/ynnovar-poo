<?php
// Utilitários de requisição e resposta JSON.
final class Http
{
    public static function out($dados, int $codigo = 200): void
    {
        http_response_code($codigo);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($dados, JSON_UNESCAPED_UNICODE);
        exit;
    }

    public static function in(string $campo): string { return trim((string)($_POST[$campo] ?? '')); }

    public static function senha(): string { return (string)($_POST['senha'] ?? ''); }

    public static function post(): void
    {
        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') throw new ApiException('Método inválido.', 405);
    }

    public static function digitos(string $texto): string { return preg_replace('/\D/', '', $texto); }
}
