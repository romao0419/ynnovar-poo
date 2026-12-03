<?php
// Sessão e controle de perfil (funcionario, supervisor, cliente).
final class Auth
{
    public static function iniciar(): void
    {
        session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
        session_start();
    }

    public static function entrar(array $usuario): void
    {
        session_regenerate_id(true);
        $_SESSION['u'] = [
            'id' => (int)$usuario['id'],
            'perfil' => $usuario['perfil'],
            'cliente_id' => $usuario['cliente_id'] ? (int)$usuario['cliente_id'] : null,
        ];
    }

    public static function sair(): void { session_destroy(); }

    public static function logado(): bool { return !empty($_SESSION['u']); }

    // Garante que há alguém logado, ativo e (se informado) de um dos perfis permitidos.
    public static function exigir(string ...$perfis): array
    {
        $u = $_SESSION['u'] ?? null;
        if ($u && Database::q('SELECT status FROM usuarios WHERE id=?', [$u['id']])->fetchColumn() !== 'ativo') {
            session_destroy();
            $u = null;
        }
        if (!$u) throw new ApiException('Faça login.', 401);
        if ($perfis && !in_array($u['perfil'], $perfis, true)) throw new ApiException('Acesso negado.', 403);
        return $u;
    }
}
