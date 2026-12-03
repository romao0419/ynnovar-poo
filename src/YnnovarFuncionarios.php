<?php
// Integração com o cadastro de funcionários da Ynnovar.
// Com YN_DSN preenchido, consulta DIRETO o banco da Ynnovar (somente leitura).
// Com YN_DSN vazio, usa a tabela local base_ynnovar (dados de teste).
final class YnnovarFuncionarios
{
    private const CAMPOS = ['cpf', 'nome', 'cidade', 'telefone', 'cargo', 'ativo'];

    // Só aceita nomes de tabela/coluna "limpos", vindos do config.php (evita SQL injection por configuração).
    private static function ident(string $nome): string
    {
        if (!preg_match('/^[A-Za-z_][A-Za-z0-9_.]*$/', $nome)) throw new RuntimeException('Nome inválido no config.php.');
        return $nome;
    }

    // Busca um funcionário pelo CPF (somente dígitos). Devolve null se não existir.
    public function porCpf(string $cpf): ?array
    {
        $pdo = Database::ynnovar();
        if (!$pdo) {
            $r = Database::q('SELECT cpf,nome,cidade,telefone,cargo,ativo FROM base_ynnovar WHERE cpf=?', [$cpf])->fetch();
            if (!$r) return null;
            $r['ativo'] = (bool)$r['ativo'];
            return $r;
        }
        $col = YN_COLUNAS;
        $sel = [];
        foreach (self::CAMPOS as $campo) {
            $sel[] = !empty($col[$campo]) ? self::ident($col[$campo]) . ' AS ' . $campo : 'NULL AS ' . $campo;
        }
        $cpfCol = self::ident($col['cpf']);
        $sql = 'SELECT ' . implode(',', $sel) . ' FROM ' . self::ident(YN_TABELA)
             . " WHERE REPLACE(REPLACE(REPLACE($cpfCol,'.',''),'-',''),' ','') = ?";
        $st = $pdo->prepare($sql);
        $st->execute([$cpf]);
        $r = $st->fetch();
        if (!$r) return null;
        $r['cpf'] = Http::digitos((string)$r['cpf']);
        $r['ativo'] = empty($col['ativo']) ? true : ((string)$r['ativo'] === (string)YN_VALOR_ATIVO);
        return $r;
    }

    // Grava na base LOCAL de teste (usado pela importação CSV e pelo integracao.php).
    public function salvarLocal(array $f): bool
    {
        $cpf = Http::digitos((string)($f['cpf'] ?? ''));
        $nome = trim((string)($f['nome'] ?? ''));
        if (strlen($cpf) !== 11 || $nome === '') return false;
        $ativo = isset($f['ativo']) ? (int)filter_var($f['ativo'], FILTER_VALIDATE_BOOLEAN) : 1;
        Database::q(
            'INSERT INTO base_ynnovar(cpf,nome,cidade,telefone,cargo,ativo) VALUES(?,?,?,?,?,?)
             ON DUPLICATE KEY UPDATE nome=VALUES(nome),cidade=VALUES(cidade),telefone=VALUES(telefone),cargo=VALUES(cargo),ativo=VALUES(ativo)',
            [$cpf, $nome, $f['cidade'] ?? null, Http::digitos((string)($f['telefone'] ?? '')) ?: null, $f['cargo'] ?? null, $ativo]
        );
        if (!$ativo) Database::q("UPDATE usuarios SET status='inativo' WHERE cpf=? AND perfil='funcionario'", [$cpf]);
        return true;
    }
}
