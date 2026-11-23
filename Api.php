<?php
// Roteador: recebe o nome da ação (?a=...) e chama o serviço certo.
// As regras de cada perfil ficam no Auth::exigir(...) de cada ação.
final class Api
{
    public function executar(string $acao): void
    {
        $usuarios = new UsuarioService();
        $estrutura = new EstruturaService();
        $tarefas = new TarefaService();
        $fotos = new FotoService();
        $in = fn(string $c): string => Http::in($c);

        switch ($acao) {
            /* ---------- Acesso ---------- */
            case 'login':
                Http::post();
                $usuarios->login($in('login'), Http::senha());
                Http::out(['ok' => 1]);
            case 'me':
                if (!Auth::logado()) Http::out(null);
                Http::out($usuarios->perfil(Auth::exigir()));
            case 'logout':
                Auth::sair();
                Http::out(['ok' => 1]);
            case 'cadastro':
                Http::post();
                $usuarios->cadastrar($in('cpf'), $in('celular'), Http::senha());
                Http::out(['ok' => 1]);

            /* ---------- Supervisor ---------- */
            case 'painel':
                Auth::exigir('supervisor');
                Http::out($tarefas->painel((string)($_GET['data'] ?? '')));
            case 'pendentes':
                Auth::exigir('supervisor');
                Http::out($usuarios->pendentes());
            case 'aprovar':
                Http::post();
                $s = Auth::exigir('supervisor');
                $usuarios->aprovar((int)$in('id'), $s['id'], $_POST['setor_ids'] ?? []);
                Http::out(['ok' => 1]);
            case 'recusar':
                Http::post();
                Auth::exigir('supervisor');
                $usuarios->recusar((int)$in('id'));
                Http::out(['ok' => 1]);
            case 'equipe':
                Auth::exigir('supervisor');
                Http::out($usuarios->equipe());
            case 'alocar':
                Http::post();
                Auth::exigir('supervisor');
                $usuarios->alocar((int)$in('id'), $_POST['setor_ids'] ?? []);
                Http::out(['ok' => 1]);
            case 'usuario_status':
                Http::post();
                Auth::exigir('supervisor');
                $usuarios->mudarStatus((int)$in('id'), $in('status'));
                Http::out(['ok' => 1]);
            case 'usuario_senha':
                Http::post();
                Auth::exigir('supervisor');
                $usuarios->redefinirSenha((int)$in('id'), Http::senha());
                Http::out(['ok' => 1]);
            case 'estrutura':
                Auth::exigir('supervisor');
                Http::out($estrutura->listar());
            case 'clientes':
                Auth::exigir('supervisor');
                Http::out($estrutura->clientes());
            case 'cliente_add':
                Http::post();
                Auth::exigir('supervisor');
                $estrutura->addCliente($in('nome'), $in('unidade'), $in('responsavel'));
                Http::out(['ok' => 1]);
            case 'setor_add':
                Http::post();
                Auth::exigir('supervisor');
                $estrutura->addSetor((int)$in('cliente_id'), $in('nome'), $in('instrucao'));
                Http::out(['ok' => 1]);
            case 'usuario_cliente_add':
                Http::post();
                Auth::exigir('supervisor');
                $usuarios->criarAcessoCliente($in('nome'), $in('login'), Http::senha(), (int)$in('cliente_id'));
                Http::out(['ok' => 1]);
            case 'tarefa_add':
                Http::post();
                Auth::exigir('supervisor');
                $tarefas->criar((int)$in('setor_id'), (int)$in('usuario_id'), $in('data'), $in('horario'));
                Http::out(['ok' => 1]);
            case 'base_importar':
                Http::post();
                Auth::exigir('supervisor');
                Http::out(['importados' => $this->importarCsv()]);

            /* ---------- Funcionário ---------- */
            case 'minhas':
                Http::out($tarefas->minhas(Auth::exigir('funcionario')));
            case 'item_toggle':
                Http::post();
                $tarefas->alternarItem((int)$in('id'), Auth::exigir('funcionario'));
                Http::out(['ok' => 1]);
            case 'foto_add':
                Http::post();
                $fotos->salvar((int)$in('tarefa_id'), Auth::exigir('funcionario'), $in('etapa'), $_FILES['foto'] ?? null);
                Http::out(['ok' => 1]);
            case 'concluir':
                Http::post();
                Http::out(['status' => $tarefas->concluir((int)$in('id'), Auth::exigir('funcionario'))]);

            /* ---------- Cliente ---------- */
            case 'cliente_tarefas':
                Http::out($tarefas->doCliente(Auth::exigir('cliente')));
            case 'avaliar':
                Http::post();
                $tarefas->avaliar((int)$in('id'), Auth::exigir('cliente'), $in('resultado'), $in('obs'));
                Http::out(['ok' => 1]);

            /* ---------- Comum (cada perfil vê só o que é seu) ---------- */
            case 'tarefa':
                Http::out($tarefas->detalhe((int)($_GET['id'] ?? 0), Auth::exigir()));
            case 'arquivo':
                $fotos->entregar((int)($_GET['id'] ?? 0), Auth::exigir());
                break;

            default:
                throw new ApiException('Ação inválida.', 404);
        }
    }

    // Importação CSV (cpf;nome;cidade;telefone;cargo) para a base LOCAL de teste.
    private function importarCsv(): int
    {
        if (empty($_FILES['csv']['tmp_name'])) throw new ApiException('Escolha o arquivo CSV.');
        $h = fopen($_FILES['csv']['tmp_name'], 'r');
        $primeira = (string)fgets($h);
        rewind($h);
        $sep = substr_count($primeira, ';') >= substr_count($primeira, ',') ? ';' : ',';
        $cab = array_map(fn($x) => strtolower(trim((string)$x, "\xEF\xBB\xBF \t")), fgetcsv($h, 0, $sep) ?: []);
        $base = new YnnovarFuncionarios();
        $n = 0;
        while (($linha = fgetcsv($h, 0, $sep)) !== false) {
            if (count($linha) === count($cab) && $base->salvarLocal(array_combine($cab, $linha))) $n++;
        }
        fclose($h);
        return $n;
    }
}
