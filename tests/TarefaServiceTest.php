<?php

use PHPUnit\Framework\Attributes\Group;

final class TarefaServiceTest extends DbTestCase
{
    private TarefaService $svc;
    private int $cliId;
    private int $setorId;
    private array $func;      // funcionário dono das tarefas
    private array $cliente;   // usuário-cliente do $cliId
    private array $sup;       // supervisor

    protected function setUp(): void
    {
        parent::setUp();
        $this->svc = new TarefaService();
        $this->cliId = $this->novoCliente('Hotel Mar');
        $this->setorId = $this->novoSetor($this->cliId);
        $this->func = $this->novoUsuario('funcionario');
        $this->cliente = $this->novoUsuario('cliente', $this->cliId);
        $this->sup = $this->novoUsuario('supervisor');
    }

    /* ================= Concluir ================= */

    public function testConcluirComItemPendenteELancaErroENaoFinaliza(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id'], null, ['DONE', 'PENDING']);

        $this->esperarErro(422, fn() => $this->svc->concluir($t, $this->func), 'sem marcar');

        $this->assertNull($this->linhaTarefa($t)['fim']);
        $this->assertSame('PENDENTE', $this->linhaTarefa($t)['status']);
    }

    public function testConcluirComTodosItensFeitosRetornaConcluido(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id'], null, ['DONE', 'DONE']);

        $this->assertSame('CONCLUIDO', $this->svc->concluir($t, $this->func));

        $l = $this->linhaTarefa($t);
        $this->assertSame('CONCLUIDO', $l['status']);
        $this->assertNotNull($l['fim']);
        $this->assertNotNull($l['inicio'], 'inicio deve ser preenchido mesmo sem toque prévio (COALESCE)');
    }

    public function testConcluirComItemComProblemaRetornaAlerta(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id'], null, ['DONE', 'ISSUE']);

        $this->assertSame('ALERTA', $this->svc->concluir($t, $this->func));
        $this->assertSame('ALERTA', $this->linhaTarefa($t)['status']);
    }

    public function testPendenteTemPrioridadeSobreProblema(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id'], null, ['ISSUE', 'PENDING']);

        $this->esperarErro(422, fn() => $this->svc->concluir($t, $this->func), 'sem marcar');
    }

    public function testNaoConcluiDuasVezes(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id'], null, ['DONE']);
        $this->svc->concluir($t, $this->func);

        $this->esperarErro(422, fn() => $this->svc->concluir($t, $this->func), 'já foi finalizado');
    }

    public function testFuncionarioNaoConcluiTarefaDeOutro(): void
    {
        $outro = $this->novoUsuario('funcionario');
        $t = $this->novaTarefa($this->setorId, $outro['id'], null, ['DONE']);

        $this->esperarErro(404, fn() => $this->svc->concluir($t, $this->func));
        $this->assertNull($this->linhaTarefa($t)['fim']);
    }

    public function testConcluirTarefaInexistenteDa404(): void
    {
        $this->esperarErro(404, fn() => $this->svc->concluir(999999, $this->func));
    }

    /* ================= Checklist ================= */

    public function testItemGiraPendenteFeitoProblemaPendente(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id'], null, ['PENDING']);
        $item = $this->itensDe($t)[0]['id'];

        $sequencia = [];
        for ($i = 0; $i < 3; $i++) {
            $this->svc->alternarItem($item, $this->func);
            $sequencia[] = $this->itensDe($t)[0]['status'];
        }

        $this->assertSame(['DONE', 'ISSUE', 'PENDING'], $sequencia);
    }

    public function testPrimeiroToqueIniciaATarefa(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id']);
        $this->assertNull($this->linhaTarefa($t)['inicio']);

        $this->svc->alternarItem($this->itensDe($t)[0]['id'], $this->func);

        $l = $this->linhaTarefa($t);
        $this->assertSame('EM_ANDAMENTO', $l['status']);
        $this->assertNotNull($l['inicio']);
    }

    public function testNaoAlteraItemDeTarefaFinalizada(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id'], null, ['DONE']);
        $this->svc->concluir($t, $this->func);

        $this->esperarErro(422, fn() => $this->svc->alternarItem($this->itensDe($t)[0]['id'], $this->func), 'já foi finalizado');
        $this->assertSame('DONE', $this->itensDe($t)[0]['status']);
    }

    public function testNaoAlteraItemDeTarefaDeOutroFuncionario(): void
    {
        $outro = $this->novoUsuario('funcionario');
        $t = $this->novaTarefa($this->setorId, $outro['id']);

        $this->esperarErro(404, fn() => $this->svc->alternarItem($this->itensDe($t)[0]['id'], $this->func));
        $this->assertSame('PENDING', $this->itensDe($t)[0]['status']);
    }

    public function testItemInexistenteDa404(): void
    {
        $this->esperarErro(404, fn() => $this->svc->alternarItem(999999, $this->func), 'Item não encontrado');
    }

    /* ================= Avaliar ================= */

    public function testNaoAvaliaServicoNaoFinalizado(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id']);

        $this->esperarErro(422, fn() => $this->svc->avaliar($t, $this->cliente, 'BOM', ''), 'ainda não foi finalizado');
    }

    public function testClienteAvaliaComoBomERegistra(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id']);
        $this->finalizar($t);

        $this->svc->avaliar($t, $this->cliente, 'BOM', 'Ficou ótimo');

        $a = $this->svc->detalhe($t, $this->cliente)['avaliacao'];
        $this->assertSame('BOM', $a['resultado']);
        $this->assertSame('Ficou ótimo', $a['obs']);
        $this->assertSame('CONCLUIDO', $this->linhaTarefa($t)['status']);
    }

    public function testFaltouMarcaTarefaComoAlerta(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id']);
        $this->finalizar($t);

        $this->svc->avaliar($t, $this->cliente, 'FALTOU', 'Banheiro sujo');

        $this->assertSame('ALERTA', $this->linhaTarefa($t)['status']);
    }

    public function testResultadoDesconhecidoViraBom(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id']);
        $this->finalizar($t);

        $this->svc->avaliar($t, $this->cliente, 'qualquer-coisa', '');

        $this->assertSame('BOM', $this->svc->detalhe($t, $this->cliente)['avaliacao']['resultado']);
    }

    public function testReavaliarAtualizaSemDuplicar(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id']);
        $this->finalizar($t);

        $this->svc->avaliar($t, $this->cliente, 'FALTOU', 'primeira');
        $this->svc->avaliar($t, $this->cliente, 'BOM', 'segunda');

        $n = (int) Database::q('SELECT COUNT(*) FROM avaliacoes WHERE tarefa_id=?', [$t])->fetchColumn();
        $this->assertSame(1, $n);
        $a = $this->svc->detalhe($t, $this->cliente)['avaliacao'];
        $this->assertSame('BOM', $a['resultado']);
        $this->assertSame('segunda', $a['obs']);
    }

    public function testObservacaoEhLimitadaA500Caracteres(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id']);
        $this->finalizar($t);

        $this->svc->avaliar($t, $this->cliente, 'BOM', str_repeat('é', 600));

        $obs = $this->svc->detalhe($t, $this->cliente)['avaliacao']['obs'];
        $this->assertSame(500, mb_strlen($obs));
    }

    public function testClienteNaoAvaliaTarefaDeOutroCliente(): void
    {
        $outroCli = $this->novoCliente('Outro Hotel');
        $outroSetor = $this->novoSetor($outroCli);
        $t = $this->novaTarefa($outroSetor, $this->func['id']);
        $this->finalizar($t);

        $this->esperarErro(404, fn() => $this->svc->avaliar($t, $this->cliente, 'BOM', ''));
        $this->assertNull($this->svc->detalhe($t, $this->sup)['avaliacao']);
    }

    /**
     * LACUNA: a regra "só cliente avalia" existe apenas no Api.php (Auth::exigir('cliente')).
     * O serviço aceita qualquer perfil que consiga ver a tarefa, inclusive o próprio funcionário.
     * Rode com: vendor/bin/phpunit --group lacuna
     */
    #[Group('lacuna')]
    public function testFuncionarioNaoDeveriaAvaliarAPropriaTarefa(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id']);
        $this->finalizar($t);

        $this->esperarErro(403, fn() => $this->svc->avaliar($t, $this->func, 'BOM', ''));
    }

    /* ================= Quem pode ver qual tarefa ================= */

    public function testSupervisorVeQualquerTarefa(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id']);

        $this->assertSame($t, (int) $this->svc->carregar($t, $this->sup)['id']);
    }

    public function testFuncionarioVeSomenteAsSuas(): void
    {
        $outro = $this->novoUsuario('funcionario');
        $minha = $this->novaTarefa($this->setorId, $this->func['id']);
        $alheia = $this->novaTarefa($this->setorId, $outro['id']);

        $this->assertSame($minha, (int) $this->svc->carregar($minha, $this->func)['id']);
        $this->esperarErro(404, fn() => $this->svc->carregar($alheia, $this->func), 'Tarefa não encontrada');
    }

    public function testClienteVeSomenteTarefasDoSeuCliente(): void
    {
        $outroCli = $this->novoCliente('Outro Hotel');
        $outroSetor = $this->novoSetor($outroCli);
        $minha = $this->novaTarefa($this->setorId, $this->func['id']);
        $alheia = $this->novaTarefa($outroSetor, $this->func['id']);

        $this->assertSame($minha, (int) $this->svc->carregar($minha, $this->cliente)['id']);
        $this->esperarErro(404, fn() => $this->svc->carregar($alheia, $this->cliente));
    }

    public function testClienteSemClienteIdNaoVeNada(): void
    {
        $semVinculo = $this->novoUsuario('cliente', null);
        $t = $this->novaTarefa($this->setorId, $this->func['id']);

        $this->esperarErro(404, fn() => $this->svc->carregar($t, $semVinculo));
    }

    public function testTarefaInexistenteDa404ParaTodos(): void
    {
        foreach ([$this->sup, $this->func, $this->cliente] as $u) {
            $this->esperarErro(404, fn() => $this->svc->carregar(999999, $u));
        }
    }

    public function testDetalheTrazItensFotosEAvaliacaoNula(): void
    {
        $t = $this->novaTarefa($this->setorId, $this->func['id'], null, ['PENDING', 'DONE']);
        Database::q("INSERT INTO fotos(tarefa_id,etapa,caminho,mime) VALUES(?,'ANTES','a.jpg','image/jpeg')", [$t]);

        $d = $this->svc->detalhe($t, $this->func);

        $this->assertCount(2, $d['itens']);
        $this->assertCount(1, $d['fotos']);
        $this->assertNull($d['avaliacao']);
        $this->assertSame('Hotel Mar', $d['cliente']);
    }

    /* ================= Listagens por perfil ================= */

    public function testMinhasTrazHojeEAtrasadasNaoFinalizadas(): void
    {
        $outro = $this->novoUsuario('funcionario');
        $hoje = $this->novaTarefa($this->setorId, $this->func['id'], $this->dia(0));
        $atrasada = $this->novaTarefa($this->setorId, $this->func['id'], $this->dia(-1));
        $atrasadaFeita = $this->novaTarefa($this->setorId, $this->func['id'], $this->dia(-1));
        $this->finalizar($atrasadaFeita);
        $this->novaTarefa($this->setorId, $this->func['id'], $this->dia(1));      // amanhã
        $this->novaTarefa($this->setorId, $outro['id'], $this->dia(0));           // de outro

        $ids = array_map('intval', array_column($this->svc->minhas($this->func), 'id'));

        $this->assertEqualsCanonicalizing([$hoje, $atrasada], $ids);
    }

    public function testDoClienteMostraSoOClienteEDentroDe14Dias(): void
    {
        $outroSetor = $this->novoSetor($this->novoCliente('Outro Hotel'));
        $dentro = $this->novaTarefa($this->setorId, $this->func['id'], $this->dia(-14));
        $this->novaTarefa($this->setorId, $this->func['id'], $this->dia(-15));    // fora da janela
        $this->novaTarefa($outroSetor, $this->func['id'], $this->dia(0));         // de outro cliente

        $ids = array_map('intval', array_column($this->svc->doCliente($this->cliente), 'id'));

        $this->assertSame([$dentro], $ids);
    }

    public function testPainelFiltraPorDataEUsaHojeSeInvalida(): void
    {
        $hoje = $this->novaTarefa($this->setorId, $this->func['id'], $this->dia(0));
        $ontem = $this->novaTarefa($this->setorId, $this->func['id'], $this->dia(-1));

        $this->assertSame([$ontem], array_map('intval', array_column($this->svc->painel($this->dia(-1)), 'id')));
        $this->assertSame([$hoje], array_map('intval', array_column($this->svc->painel('lixo'), 'id')));
    }

    /* ================= Criar ================= */

    public function testCriarGeraTarefaComItensPadraoPendentes(): void
    {
        $this->alocar($this->func['id'], $this->setorId);

        $this->svc->criar($this->setorId, $this->func['id'], $this->dia(0), '08:00');

        $t = (int) Database::q('SELECT id FROM tarefas')->fetchColumn();
        $itens = $this->itensDe($t);
        $this->assertCount(4, $itens);
        $this->assertSame(['PENDING'], array_values(array_unique(array_column($itens, 'status'))));
        $this->assertSame('PENDENTE', $this->linhaTarefa($t)['status']);
    }

    public function testCriarRecusaDataInvalida(): void
    {
        $this->alocar($this->func['id'], $this->setorId);

        $this->esperarErro(422, fn() => $this->svc->criar($this->setorId, $this->func['id'], '01/12/2026', '08:00'), 'data');
        $this->assertSame(0, (int) Database::q('SELECT COUNT(*) FROM tarefas')->fetchColumn());
    }

    public function testCriarRecusaFuncionarioNaoAlocadoNoSetor(): void
    {
        $this->esperarErro(422, fn() => $this->svc->criar($this->setorId, $this->func['id'], $this->dia(0), '08:00'), 'alocado');
    }

    public function testCriarRecusaFuncionarioInativo(): void
    {
        $inativo = $this->novoUsuario('funcionario', null, 'inativo');
        $this->alocar($inativo['id'], $this->setorId);

        $this->esperarErro(422, fn() => $this->svc->criar($this->setorId, $inativo['id'], $this->dia(0), '08:00'));
    }
}
