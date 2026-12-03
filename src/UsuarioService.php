<?php
// Login, primeiro acesso, aprovação do supervisor, equipe e acessos.
final class UsuarioService
{
    private YnnovarFuncionarios $ynnovar;

    public function __construct() { $this->ynnovar = new YnnovarFuncionarios(); }

    public function login(string $login, string $senha): void
    {
        $d = Http::digitos($login);
        $chave = strlen($d) === 11 ? $d : strtolower(trim($login));
        $u = Database::q('SELECT * FROM usuarios WHERE login=?', [$chave])->fetch();
        if (!$u || !password_verify($senha, $u['senha'])) throw new ApiException('Login ou senha inválidos.', 401);
        if ($u['status'] === 'pendente') throw new ApiException('Seu acesso ainda aguarda a aprovação do supervisor.', 403);
        if ($u['status'] !== 'ativo') throw new ApiException('Acesso não autorizado. Fale com o seu supervisor.', 403);
        if ($u['perfil'] === 'funcionario' && $u['cpf']) $this->conferirAtivoNaYnnovar($u);
        Auth::entrar($u);
    }

    // Se a Ynnovar desligou o funcionário, ele perde o acesso aqui também.
    // Se o banco da Ynnovar estiver fora do ar, não bloqueia (evita parar a operação).
    private function conferirAtivoNaYnnovar(array $u): void
    {
        try {
            $f = $this->ynnovar->porCpf($u['cpf']);
        } catch (Throwable $e) {
            return;
        }
        if ($f === null || !$f['ativo']) {
            Database::q("UPDATE usuarios SET status='inativo' WHERE id=?", [$u['id']]);
            throw new ApiException('Acesso não autorizado. Fale com o seu supervisor.', 403);
        }
    }

    // Primeiro acesso: nome, cidade, telefone e cargo vêm da Ynnovar; o funcionário informa CPF, celular e senha.
    public function cadastrar(string $cpf, string $celular, string $senha): void
    {
        $cpf = Http::digitos($cpf);
        $cel = Http::digitos($celular);
        if (strlen($cpf) !== 11 || strlen($cel) < 10 || strlen($cel) > 11 || strlen($senha) < 6) {
            throw new ApiException('Confira o CPF e o celular (com DDD) e use uma senha de pelo menos 6 caracteres.');
        }
        try {
            $f = $this->ynnovar->porCpf($cpf);
        } catch (Throwable $e) {
            throw new ApiException('Não foi possível consultar o cadastro da empresa agora. Tente mais tarde.', 503);
        }
        $existe = Database::q('SELECT 1 FROM usuarios WHERE cpf=? OR login=?', [$cpf, $cpf])->fetch();
        if (!$f || !$f['ativo'] || $existe) {
            throw new ApiException('Não foi possível concluir o cadastro. Confira o CPF ou fale com o seu supervisor.');
        }
        Database::q(
            "INSERT INTO usuarios(perfil,login,senha,nome,cpf,cidade,telefone,celular,cargo,status) VALUES('funcionario',?,?,?,?,?,?,?,?,'pendente')",
            [$cpf, password_hash($senha, PASSWORD_DEFAULT), $f['nome'], $cpf, $f['cidade'], $f['telefone'], $cel, $f['cargo']]
        );
    }

    public function perfil(array $sessao): array
    {
        $r = Database::q('SELECT u.nome,u.perfil,u.cpf,u.cidade,u.telefone,u.celular,u.cargo,c.nome cliente
                          FROM usuarios u LEFT JOIN clientes c ON c.id=u.cliente_id WHERE u.id=?', [$sessao['id']])->fetch();
        $r['id'] = $sessao['id'];
        $r['cliente_id'] = $sessao['cliente_id'];
        $r['setores'] = Database::q('SELECT s.nome,c.nome cliente FROM alocacoes a JOIN setores s ON s.id=a.setor_id
                                     JOIN clientes c ON c.id=s.cliente_id WHERE a.usuario_id=?', [$sessao['id']])->fetchAll();
        return $r;
    }

    public function pendentes(): array
    {
        return Database::q("SELECT id,nome,cpf,cidade,telefone,celular,cargo,criado FROM usuarios
                            WHERE status='pendente' AND perfil='funcionario' ORDER BY criado")->fetchAll();
    }

    public function aprovar(int $id, int $supervisorId, $setorIds): void
    {
        $n = Database::q("UPDATE usuarios SET status='ativo',aprovado_por=?,aprovado_em=NOW()
                          WHERE id=? AND status='pendente' AND perfil='funcionario'", [$supervisorId, $id])->rowCount();
        if (!$n) throw new ApiException('Este cadastro não está mais pendente.');
        $this->alocar($id, $setorIds);
    }

    public function recusar(int $id): void
    {
        Database::q("UPDATE usuarios SET status='recusado' WHERE id=? AND status='pendente' AND perfil='funcionario'", [$id]);
    }

    public function equipe(): array
    {
        return Database::q("SELECT u.id,u.nome,u.cargo,u.celular,u.status,GROUP_CONCAT(a.setor_id) setor_ids
                            FROM usuarios u LEFT JOIN alocacoes a ON a.usuario_id=u.id
                            WHERE u.perfil='funcionario' AND u.status IN ('ativo','inativo','recusado')
                            GROUP BY u.id ORDER BY u.nome")->fetchAll();
    }

    public function alocar(int $usuarioId, $setorIds): void
    {
        Database::q('DELETE FROM alocacoes WHERE usuario_id=?', [$usuarioId]);
        foreach ((array)$setorIds as $sid) {
            Database::q('INSERT IGNORE INTO alocacoes(usuario_id,setor_id) VALUES(?,?)', [$usuarioId, (int)$sid]);
        }
    }

    public function mudarStatus(int $id, string $status): void
    {
        Database::q("UPDATE usuarios SET status=? WHERE id=? AND perfil='funcionario' AND status<>'pendente'",
            [$status === 'ativo' ? 'ativo' : 'inativo', $id]);
    }

    public function redefinirSenha(int $id, string $senha): void
    {
        if (strlen($senha) < 6) throw new ApiException('A senha deve ter ao menos 6 caracteres.');
        Database::q("UPDATE usuarios SET senha=? WHERE id=? AND perfil IN ('funcionario','cliente')",
            [password_hash($senha, PASSWORD_DEFAULT), $id]);
    }

    public function criarAcessoCliente(string $nome, string $login, string $senha, int $clienteId): void
    {
        $login = strtolower($login);
        if ($nome === '' || !$clienteId || !preg_match('/^[a-z0-9._-]{3,30}$/', $login)) {
            throw new ApiException('Informe nome, usuário (3 a 30 letras ou números) e cliente.');
        }
        if (strlen($senha) < 8) throw new ApiException('A senha deve ter ao menos 8 caracteres.');
        Database::q("INSERT INTO usuarios(perfil,login,senha,nome,cliente_id,status) VALUES('cliente',?,?,?,?,'ativo')",
            [$login, password_hash($senha, PASSWORD_DEFAULT), $nome, $clienteId]);
    }

    public function criarSupervisor(string $nome, string $login, string $senha): void
    {
        Database::q("INSERT INTO usuarios(perfil,login,senha,nome,status) VALUES('supervisor',?,?,?,'ativo')",
            [strtolower($login), password_hash($senha, PASSWORD_DEFAULT), $nome]);
    }
}
