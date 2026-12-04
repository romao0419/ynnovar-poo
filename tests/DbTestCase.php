<?php
use PHPUnit\Framework\TestCase;

// Base dos testes de serviço: limpa as tabelas a cada teste e oferece atalhos para montar cenários.
abstract class DbTestCase extends TestCase
{
    private static int $seq = 0;

    protected function setUp(): void
    {
        $pdo = Database::sistema();
        $pdo->exec('SET FOREIGN_KEY_CHECKS=0');
        foreach (['avaliacoes', 'fotos', 'itens', 'tarefas', 'alocacoes', 'setores', 'usuarios', 'clientes', 'base_ynnovar'] as $t) {
            $pdo->exec("TRUNCATE TABLE $t");
        }
        $pdo->exec('SET FOREIGN_KEY_CHECKS=1');
    }

    protected function novoCliente(string $nome = 'Cliente'): int
    {
        Database::q('INSERT INTO clientes(nome) VALUES(?)', [$nome]);
        return Database::ultimoId();
    }

    protected function novoSetor(int $clienteId, string $nome = 'Banheiro'): int
    {
        Database::q('INSERT INTO setores(cliente_id,nome) VALUES(?,?)', [$clienteId, $nome]);
        return Database::ultimoId();
    }

    // Devolve o array de sessão no mesmo formato que Auth::entrar() grava.
    protected function novoUsuario(string $perfil, ?int $clienteId = null, string $status = 'ativo'): array
    {
        $n = ++self::$seq;
        Database::q('INSERT INTO usuarios(perfil,login,senha,nome,cliente_id,status) VALUES(?,?,?,?,?,?)',
            [$perfil, "u$n", 'x', "Usuário $n", $clienteId, $status]);
        return ['id' => Database::ultimoId(), 'perfil' => $perfil, 'cliente_id' => $clienteId];
    }

    protected function alocar(int $usuarioId, int $setorId): void
    {
        Database::q('INSERT INTO alocacoes(usuario_id,setor_id) VALUES(?,?)', [$usuarioId, $setorId]);
    }

    /** @param string[] $statusItens ex.: ['DONE','PENDING'] */
    protected function novaTarefa(int $setorId, int $usuarioId, ?string $data = null, array $statusItens = ['PENDING', 'PENDING'], string $status = 'PENDENTE'): int
    {
        Database::q('INSERT INTO tarefas(setor_id,usuario_id,data,horario,status) VALUES(?,?,?,?,?)',
            [$setorId, $usuarioId, $data ?? date('Y-m-d'), '08:00:00', $status]);
        $id = Database::ultimoId();
        foreach ($statusItens as $i => $s) {
            Database::q('INSERT INTO itens(tarefa_id,rotulo,status) VALUES(?,?,?)', [$id, 'Item ' . ($i + 1), $s]);
        }
        return $id;
    }

    protected function finalizar(int $tarefaId, string $status = 'CONCLUIDO'): void
    {
        Database::q('UPDATE tarefas SET status=?,inicio=NOW(),fim=NOW() WHERE id=?', [$status, $tarefaId]);
    }

    protected function linhaTarefa(int $id): array
    {
        return Database::q('SELECT * FROM tarefas WHERE id=?', [$id])->fetch();
    }

    protected function itensDe(int $tarefaId): array
    {
        return Database::q('SELECT id,status FROM itens WHERE tarefa_id=? ORDER BY id', [$tarefaId])->fetchAll();
    }

    protected function dia(int $deslocamento): string
    {
        return date('Y-m-d', strtotime(($deslocamento >= 0 ? '+' : '') . $deslocamento . ' day'));
    }

    // Garante que a chamada lança ApiException com o status HTTP esperado.
    protected function esperarErro(int $status, callable $acao, ?string $trecho = null): void
    {
        try {
            $acao();
        } catch (ApiException $e) {
            $this->assertSame($status, $e->status());
            if ($trecho !== null) $this->assertStringContainsString($trecho, $e->getMessage());
            return;
        }
        $this->fail("Esperava ApiException com status $status, mas nada foi lançado.");
    }
}
