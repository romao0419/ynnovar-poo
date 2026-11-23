<?php
// Ponte opcional para o site da Ynnovar (cabeçalho obrigatório:  X-Api-Key: <API_KEY_INTEGRACAO>)
//  GET  integracao.php?acao=tarefas&data=AAAA-MM-DD     -> tarefas do dia
//  POST integracao.php?acao=funcionarios (JSON)          -> alimenta a base LOCAL de teste (não é necessário quando YN_DSN está preenchido)
require __DIR__ . '/autoload.php';
try {
    if (API_KEY_INTEGRACAO === 'troque-esta-chave' || !hash_equals(API_KEY_INTEGRACAO, $_SERVER['HTTP_X_API_KEY'] ?? '')) {
        throw new ApiException('Chave inválida.', 401);
    }
    $acao = $_GET['acao'] ?? '';
    if ($acao === 'tarefas') {
        $d = preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['data'] ?? '') ? $_GET['data'] : date('Y-m-d');
        Http::out(Database::q('SELECT t.id,t.data,t.horario,t.status,t.inicio,t.fim,c.nome cliente,s.nome setor,u.nome funcionario,u.cpf
                               FROM tarefas t JOIN setores s ON s.id=t.setor_id JOIN clientes c ON c.id=s.cliente_id
                               JOIN usuarios u ON u.id=t.usuario_id WHERE t.data=? ORDER BY t.id', [$d])->fetchAll());
    }
    if ($acao === 'funcionarios' && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        $lista = json_decode((string)file_get_contents('php://input'), true);
        if (!is_array($lista)) throw new ApiException('Envie uma lista JSON.', 400);
        $base = new YnnovarFuncionarios();
        $n = 0;
        foreach ($lista as $f) if (is_array($f) && $base->salvarLocal($f)) $n++;
        Http::out(['recebidos' => count($lista), 'importados' => $n]);
    }
    throw new ApiException('Ação inválida.', 404);
} catch (ApiException $e) {
    Http::out(['erro' => $e->getMessage()], $e->status());
} catch (Throwable $e) {
    Http::out(['erro' => 'Erro no servidor.'], 500);
}
