CREATE DATABASE IF NOT EXISTS ynnovar CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ynnovar;

-- Espelho do cadastro que a Ynnovar já tem no site dela (CPF, nome, cidade, telefone...)
CREATE TABLE base_ynnovar(
  cpf CHAR(11) PRIMARY KEY, nome VARCHAR(120) NOT NULL, cidade VARCHAR(80), telefone VARCHAR(20), cargo VARCHAR(80),
  ativo TINYINT(1) NOT NULL DEFAULT 1, atualizado TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP);
CREATE TABLE clientes(
  id INT AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(120) NOT NULL, unidade VARCHAR(120), responsavel VARCHAR(120), ativo TINYINT(1) NOT NULL DEFAULT 1);
CREATE TABLE usuarios(
  id INT AUTO_INCREMENT PRIMARY KEY, perfil ENUM('funcionario','supervisor','cliente') NOT NULL,
  login VARCHAR(40) NOT NULL UNIQUE, senha VARCHAR(255) NOT NULL, nome VARCHAR(120) NOT NULL,
  cpf CHAR(11) NULL UNIQUE, cidade VARCHAR(80), telefone VARCHAR(20), celular VARCHAR(20), cargo VARCHAR(80),
  cliente_id INT NULL, status ENUM('pendente','ativo','recusado','inativo') NOT NULL DEFAULT 'pendente',
  aprovado_por INT NULL, aprovado_em DATETIME NULL, criado TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(cliente_id) REFERENCES clientes(id));
CREATE TABLE setores(
  id INT AUTO_INCREMENT PRIMARY KEY, cliente_id INT NOT NULL, nome VARCHAR(120) NOT NULL, instrucao TEXT,
  FOREIGN KEY(cliente_id) REFERENCES clientes(id));
CREATE TABLE alocacoes(
  usuario_id INT NOT NULL, setor_id INT NOT NULL, PRIMARY KEY(usuario_id,setor_id),
  FOREIGN KEY(usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE, FOREIGN KEY(setor_id) REFERENCES setores(id) ON DELETE CASCADE);
CREATE TABLE tarefas(
  id INT AUTO_INCREMENT PRIMARY KEY, setor_id INT NOT NULL, usuario_id INT NOT NULL, data DATE NOT NULL, horario VARCHAR(20),
  status ENUM('PENDENTE','EM_ANDAMENTO','CONCLUIDO','ALERTA') NOT NULL DEFAULT 'PENDENTE', inicio DATETIME NULL, fim DATETIME NULL,
  FOREIGN KEY(setor_id) REFERENCES setores(id), FOREIGN KEY(usuario_id) REFERENCES usuarios(id));
CREATE TABLE itens(
  id INT AUTO_INCREMENT PRIMARY KEY, tarefa_id INT NOT NULL, rotulo VARCHAR(80) NOT NULL,
  status ENUM('PENDING','DONE','ISSUE') NOT NULL DEFAULT 'PENDING', FOREIGN KEY(tarefa_id) REFERENCES tarefas(id) ON DELETE CASCADE);
CREATE TABLE fotos(
  id INT AUTO_INCREMENT PRIMARY KEY, tarefa_id INT NOT NULL, etapa ENUM('ANTES','DEPOIS') NOT NULL,
  caminho VARCHAR(100) NOT NULL, mime VARCHAR(30) NOT NULL, criado TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(tarefa_id) REFERENCES tarefas(id) ON DELETE CASCADE);
CREATE TABLE avaliacoes(
  tarefa_id INT PRIMARY KEY, resultado ENUM('BOM','FALTOU') NOT NULL, obs TEXT, criado TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(tarefa_id) REFERENCES tarefas(id) ON DELETE CASCADE);

-- Dados de demonstração (CPFs fictícios para teste)
INSERT INTO base_ynnovar(cpf,nome,cidade,telefone,cargo) VALUES
 ('11144477735','Funcionário Teste 1','Cidade Exemplo','88999990001','Auxiliar de Limpeza'),
 ('52998224725','Funcionário Teste 2','Cidade Exemplo','88999990002','Auxiliar de Limpeza'),
 ('39053344705','Funcionário Teste 3','Cidade Exemplo','88999990003','Camareira');
INSERT INTO clientes(nome,unidade,responsavel) VALUES
 ('Cliente Exemplo A','Torre A e Recepção','Responsável Teste 1'),('Cliente Exemplo B','Unidade Centro','Responsável Teste 2'),
 ('Cliente Exemplo C','Bloco Único e Lazer','Responsável Teste 3'),('Cliente Exemplo D','Ala Beira-Mar','Responsável Teste 4');
INSERT INTO setores(cliente_id,nome,instrucao) VALUES
 (1,'Recepção Torre A','Limpar o balcão, higienizar o piso, limpar vidros da entrada e esvaziar lixeiras.'),
 (1,'Banheiros Sociais','Lavar sanitários e pias, repor papel toalha e sabonete e higienizar o piso.'),
 (2,'Consultórios e Corredor','Higienizar o piso com desinfetante hospitalar, limpar bancadas e retirar o lixo.'),
 (3,'Salão de Festas e Piscina','Varrer e lavar a área externa, limpar vidros do salão e recolher lixeiras.'),
 (4,'Suíte Master 302','Trocar o enxoval, higienizar o banheiro, limpar a varanda e repor amenidades.');
