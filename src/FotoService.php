<?php
// Fotos do serviço (antes e depois): salva no disco e entrega só para quem tem permissão.
final class FotoService
{
    private TarefaService $tarefas;

    public function __construct() { $this->tarefas = new TarefaService(); }

    public function salvar(int $tarefaId, array $u, string $etapa, ?array $arquivo): void
    {
        $t = $this->tarefas->carregar($tarefaId, $u);
        if ($t['fim']) throw new ApiException('Este serviço já foi finalizado.');
        if (!$arquivo || $arquivo['error'] !== UPLOAD_ERR_OK) throw new ApiException('Foto não recebida. Tente de novo.');
        if ($arquivo['size'] > 8 * 1024 * 1024) throw new ApiException('A foto deve ter até 8 MB.');
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($arquivo['tmp_name']);
        $ext = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'][$mime] ?? null;
        if (!$ext) throw new ApiException('Envie uma imagem (JPG, PNG ou WebP).');
        $nome = bin2hex(random_bytes(16)) . '.' . $ext;
        if (!move_uploaded_file($arquivo['tmp_name'], UPLOAD_DIR . $nome)) throw new ApiException('Falha ao salvar a foto.', 500);
        Database::q('INSERT INTO fotos(tarefa_id,etapa,caminho,mime) VALUES(?,?,?,?)',
            [$t['id'], $etapa === 'DEPOIS' ? 'DEPOIS' : 'ANTES', $nome, $mime]);
    }

    public function entregar(int $fotoId, array $u): void
    {
        $f = Database::q('SELECT caminho,mime,tarefa_id FROM fotos WHERE id=?', [$fotoId])->fetch();
        if (!$f) throw new ApiException('Arquivo não encontrado.', 404);
        $this->tarefas->carregar((int)$f['tarefa_id'], $u);
        header('Content-Type: ' . $f['mime']);
        header('X-Content-Type-Options: nosniff');
        readfile(UPLOAD_DIR . $f['caminho']);
        exit;
    }
}
