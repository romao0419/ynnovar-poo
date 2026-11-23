<?php
// ===== Banco do SISTEMA (tarefas, fotos, aprovações) =====
const DB_DSN  = 'mysql:host=localhost;dbname=ynnovar;charset=utf8mb4';
const DB_USER = 'root';
const DB_PASS = '';

// ===== Banco da YNNOVAR (somente leitura) =====
// Deixe YN_DSN vazio para usar a base de TESTE local (tabela base_ynnovar do schema.sql).
// Exemplos de DSN:  mysql:host=SERVIDOR;dbname=BANCO;charset=utf8mb4
//                   pgsql:host=SERVIDOR;dbname=BANCO      sqlsrv:Server=SERVIDOR;Database=BANCO
const YN_DSN  = '';
const YN_USER = '';
const YN_PASS = '';
const YN_TABELA = 'funcionarios';            // nome da tabela de funcionários no banco da Ynnovar
const YN_COLUNAS = [                         // 'campo do sistema' => 'coluna no banco da Ynnovar'
    'cpf' => 'cpf', 'nome' => 'nome', 'cidade' => 'cidade',
    'telefone' => 'telefone', 'cargo' => 'cargo',
    'ativo' => 'ativo',                      // deixe '' se a tabela não tiver coluna de situação
];
const YN_VALOR_ATIVO = '1';                  // valor da coluna "ativo" que significa funcionário ativo

const API_KEY_INTEGRACAO = 'troque-esta-chave';   // usada só pelo integracao.php
const UPLOAD_DIR = __DIR__ . '/uploads/';
date_default_timezone_set('America/Fortaleza');
