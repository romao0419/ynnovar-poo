<?php
// Conexões: banco do sistema (leitura e escrita) e banco da Ynnovar (somente leitura).
final class Database
{
    private static ?PDO $sistema = null;
    private static ?PDO $ynnovar = null;

    private static function abrir(string $dsn, string $user, string $pass): PDO
    {
        return new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
    }

    public static function sistema(): PDO
    {
        return self::$sistema ??= self::abrir(DB_DSN, DB_USER, DB_PASS);
    }

    // Devolve null quando YN_DSN está vazio (modo de teste com a base local).
    public static function ynnovar(): ?PDO
    {
        if (YN_DSN === '') return null;
        return self::$ynnovar ??= self::abrir(YN_DSN, YN_USER, YN_PASS);
    }

    public static function q(string $sql, array $params = []): PDOStatement
    {
        $st = self::sistema()->prepare($sql);
        $st->execute($params);
        return $st;
    }

    public static function ultimoId(): int { return (int)self::sistema()->lastInsertId(); }
}
