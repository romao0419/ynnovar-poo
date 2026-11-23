<?php
// Erro "esperado" (mensagem que o usuário pode ler) com o código HTTP correspondente.
final class ApiException extends RuntimeException
{
    private int $status;

    public function __construct(string $mensagem, int $status = 422)
    {
        parent::__construct($mensagem);
        $this->status = $status;
    }

    public function status(): int { return $this->status; }
}
