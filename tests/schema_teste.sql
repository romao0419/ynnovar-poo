-- Esquema MÍNIMO só para os testes, deduzido das consultas dos serviços.
-- Quando o schema.sql oficial estiver revisado, o ideal é carregá-lo aqui no lugar.
DROP TABLE IF EXISTS avaliacoes;
DROP TABLE IF EXISTS fotos;
DROP TABLE IF EXISTS itens;
DROP TABLE IF EXISTS tarefas;
DROP TABLE IF EXISTS alocacoes;
DROP TABLE IF EXISTS setores;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS clientes;
DROP TABLE IF EXISTS base_ynnovar;
CREATE TABLE clientes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  unidade VARCHAR(120) NULL,
  responsavel VARCHAR(120) NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1
);
CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  perfil VARCHAR(20) NOT NULL,
  login VARCHAR(40) NOT NULL UNIQUE,
  senha VARCHAR(255) NOT NULL,
  nome VARCHAR(120) NOT NULL,
  cpf VARCHAR(11) NULL,
  cidade VARCHAR(80) NULL,
  telefone VARCHAR(20) NULL,
  celular VARCHAR(20) NULL,
  cargo VARCHAR(80) NULL,
  cliente_id INT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pendente',
  aprovado_por INT NULL,
  aprovado_em DATETIME NULL,
  criado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE setores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cliente_id INT NOT NULL,
  nome VARCHAR(120) NOT NULL,
  instrucao TEXT NULL
);
CREATE TABLE alocacoes (
  usuario_id INT NOT NULL,
  setor_id INT NOT NULL,
  PRIMARY KEY (usuario_id, setor_id)
);
CREATE TABLE tarefas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  setor_id INT NOT NULL,
  usuario_id INT NOT NULL,
  data DATE NOT NULL,
  horario TIME NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE',
  inicio DATETIME NULL,
  fim DATETIME NULL
);
CREATE TABLE itens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tarefa_id INT NOT NULL,
  rotulo VARCHAR(120) NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'PENDING'
);
CREATE TABLE fotos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tarefa_id INT NOT NULL,
  etapa VARCHAR(10) NOT NULL,
  caminho VARCHAR(80) NOT NULL,
  mime VARCHAR(40) NOT NULL
);
CREATE TABLE avaliacoes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tarefa_id INT NOT NULL UNIQUE,
  resultado VARCHAR(10) NOT NULL,
  obs TEXT NULL
);
CREATE TABLE base_ynnovar (
  cpf VARCHAR(11) PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  cidade VARCHAR(80) NULL,
  telefone VARCHAR(20) NULL,
  cargo VARCHAR(80) NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1
);
