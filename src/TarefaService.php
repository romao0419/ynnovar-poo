<?php
// Tarefas do dia, checklist, conclusão e retorno do cliente.
final class TarefaService
{
    private const ITENS_PADRAO = ['Limpar piso', 'Limpar balcão e bancadas', 'Vidros e portas', 'Tirar o lixo'];

    // Carrega a tarefa e confere se este usuário pode vê-la (cada perfil só enxerga o que é seu).
    public function carregar(int $id, array $u): array
    {
        $t = Database::q('SELECT t.*,s.nome setor,s.instrucao,s.cliente_id,c.nome cliente,us.nome funcionario
                          FROM tarefas t JOIN setores s ON s.id=t.setor_id JOIN clientes c ON c.id=s.cliente_id
                          JOIN usuarios us ON us.id=t.usuario_id WHERE t.id=?', [$id])->fetch();
        $pode = $t && (
            $u['perfil'] === 'supervisor'
            || ($u['perfil'] === 'funcionario' && (int)$t['usuario_id'] === $u['id'])
            || ($u['perfil'] === 'cliente' && (int)$t['cliente_id'] === (int)$u['cliente_id'])
        );
        if (!$pode) throw new ApiException('Tarefa não encontrada.', 404);
        return $t;
    }

    public function detalhe(int $id, array $u): array
    {
        $t = $this->carregar($id, $u);
        $t['itens'] = Database::q('SELECT id,rotulo,status FROM itens WHERE tarefa_id=? ORDER BY id', [$t['id']])->fetchAll();
        $t['fotos'] = Database::q('SELECT id,etapa FROM fotos WHERE tarefa_id=? ORDER BY id', [$t['id']])->fetchAll();
        $t['avaliacao'] = Database::q('SELECT resultado,obs FROM avaliacoes WHERE tarefa_id=?', [$t['id']])->fetch() ?: null;
        return $t;
    }

    public function painel(string $data): array
    {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $data)) $data = date('Y-m-d');
        return Database::q('SELECT t.id,t.horario,t.status,s.nome setor,c.nome cliente,u.nome funcionario,a.resultado
                            FROM tarefas t JOIN setores s ON s.id=t.setor_id JOIN clientes c ON c.id=s.cliente_id
                            JOIN usuarios u ON u.id=t.usuario_id LEFT JOIN avaliacoes a ON a.tarefa_id=t.id
                            WHERE t.data=? ORDER BY t.horario,t.id', [$data])->fetchAll();
    }

    public function minhas(array $u): array
    {
        $hoje = date('Y-m-d');
        return Database::q('SELECT t.id,t.data,t.horario,t.status,s.nome setor,c.nome cliente
                            FROM tarefas t JOIN setores s ON s.id=t.setor_id JOIN clientes c ON c.id=s.cliente_id
                            WHERE t.usuario_id=? AND (t.data=? OR (t.data<? AND t.fim IS NULL)) ORDER BY t.data,t.horario',
            [$u['id'], $hoje, $hoje])->fetchAll();
    }

    public function doCliente(array $u): array
    {
        return Database::q('SELECT t.id,t.data,t.horario,t.status,s.nome setor,u.nome funcionario,a.resultado
                            FROM tarefas t JOIN setores s ON s.id=t.setor_id JOIN usuarios u ON u.id=t.usuario_id
                            LEFT JOIN avaliacoes a ON a.tarefa_id=t.id
                            WHERE s.cliente_id=? AND t.data>=DATE_SUB(?,INTERVAL 14 DAY) ORDER BY t.data DESC,t.id DESC',
            [$u['cliente_id'], date('Y-m-d')])->fetchAll();
    }

    public function criar(int $setorId, int $usuarioId, string $data, string $horario): void
    {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $data)) throw new ApiException('Informe a data.');
        $alocado = Database::q("SELECT 1 FROM alocacoes a JOIN usuarios u ON u.id=a.usuario_id
                                WHERE a.usuario_id=? AND a.setor_id=? AND u.status='ativo'", [$usuarioId, $setorId])->fetch();
        if (!$alocado) throw new ApiException('Este funcionário não está ativo ou não está alocado neste setor.');
        Database::q('INSERT INTO tarefas(setor_id,usuario_id,data,horario) VALUES(?,?,?,?)', [$setorId, $usuarioId, $data, $horario]);
        $id = Database::ultimoId();
        foreach (self::ITENS_PADRAO as $rotulo) Database::q('INSERT INTO itens(tarefa_id,rotulo) VALUES(?,?)', [$id, $rotulo]);
    }

    // Toque no item do checklist: pendente -> feito -> problema -> pendente.
    public function alternarItem(int $itemId, array $u): void
    {
        $i = Database::q('SELECT id,status,tarefa_id FROM itens WHERE id=?', [$itemId])->fetch();
        if (!$i) throw new ApiException('Item não encontrado.', 404);
        $t = $this->carregar((int)$i['tarefa_id'], $u);
        if ($t['fim']) throw new ApiException('Este serviço já foi finalizado.');
        $novo = ['PENDING' => 'DONE', 'DONE' => 'ISSUE', 'ISSUE' => 'PENDING'][$i['status']];
        Database::q('UPDATE itens SET status=? WHERE id=?', [$novo, $i['id']]);
        if ($t['status'] === 'PENDENTE') Database::q("UPDATE tarefas SET status='EM_ANDAMENTO',inicio=NOW() WHERE id=?", [$t['id']]);
    }

    public function concluir(int $id, array $u): string
    {
        $t = $this->carregar($id, $u);
        if ($t['fim']) throw new ApiException('Este serviço já foi finalizado.');
        if (Database::q("SELECT COUNT(*) FROM itens WHERE tarefa_id=? AND status='PENDING'", [$t['id']])->fetchColumn()) {
            throw new ApiException('Ainda há itens do checklist sem marcar.');
        }
        $problema = Database::q("SELECT COUNT(*) FROM itens WHERE tarefa_id=? AND status='ISSUE'", [$t['id']])->fetchColumn();
        $status = $problema ? 'ALERTA' : 'CONCLUIDO';
        Database::q('UPDATE tarefas SET status=?,fim=NOW(),inicio=COALESCE(inicio,NOW()) WHERE id=?', [$status, $t['id']]);
        return $status;
    }

    public function avaliar(int $id, array $u, string $resultado, string $obs): void
    {
        $t = $this->carregar($id, $u);
        if (!$t['fim']) throw new ApiException('O serviço ainda não foi finalizado.');
        $r = $resultado === 'FALTOU' ? 'FALTOU' : 'BOM';
        Database::q('INSERT INTO avaliacoes(tarefa_id,resultado,obs) VALUES(?,?,?)
                     ON DUPLICATE KEY UPDATE resultado=VALUES(resultado),obs=VALUES(obs)', [$t['id'], $r, mb_substr($obs, 0, 500)]);
        if ($r === 'FALTOU') Database::q("UPDATE tarefas SET status='ALERTA' WHERE id=?", [$t['id']]);
    }
}
