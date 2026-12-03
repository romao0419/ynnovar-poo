<?php
// Clientes (condomínios, hotéis, clínicas) e seus setores.
final class EstruturaService
{
    public function listar(): array
    {
        return [
            'clientes' => Database::q('SELECT id,nome,unidade,responsavel FROM clientes WHERE ativo=1 ORDER BY nome')->fetchAll(),
            'setores' => Database::q('SELECT s.id,s.nome,s.cliente_id,c.nome cliente FROM setores s
                                      JOIN clientes c ON c.id=s.cliente_id ORDER BY c.nome,s.nome')->fetchAll(),
        ];
    }

    public function clientes(): array
    {
        return Database::q('SELECT id,nome FROM clientes WHERE ativo=1 ORDER BY nome')->fetchAll();
    }

    public function addCliente(string $nome, string $unidade, string $responsavel): void
    {
        if ($nome === '') throw new ApiException('Informe o nome do cliente.');
        Database::q('INSERT INTO clientes(nome,unidade,responsavel) VALUES(?,?,?)', [$nome, $unidade, $responsavel]);
    }

    public function addSetor(int $clienteId, string $nome, string $instrucao): void
    {
        if ($nome === '') throw new ApiException('Informe o nome do setor.');
        Database::q('INSERT INTO setores(cliente_id,nome,instrucao) VALUES(?,?,?)', [$clienteId, $nome, $instrucao]);
    }
}
