 # HISTÓRICO DE DESENVOLVIMENTO — HOTELARIA FACILITIES

## 1. Objetivo do projeto

Desenvolvimento de um sistema web para gerenciamento operacional de equipes de limpeza e hotelaria, com acesso para funcionários, supervisores e clientes.

O sistema deverá permitir o acompanhamento de atividades, execução de tarefas, envio de fotografias, avaliações e gerenciamento de equipes.

## 2. Ambiente de desenvolvimento

- Sistema operacional: Ubuntu via WSL.
- PHP: 8.5.4.
- Banco de dados: MariaDB 11.8.6.
- Servidor web: Apache 2.4.
- Projeto: ynnovar-poo.
- Diretório local: /mnt/c/Users/Treinamentos/OneDrive/ynnovar-poo.
- Diretório do Apache: /var/www/html/.

## 3. Estrutura do projeto identificada

Arquivos e diretórios principais:

- index.html
- api.php
- autoload.php
- config.php
- env.php
- criar_supervisor.php
- integracao.php
- schema.sql
- equipe.js
- src/
- uploads/
- manifest.json
- sw.js

Também existem versões anteriores de arquivos JavaScript e HTML, que devem ser preservadas até a conclusão dos testes.

## 4. Verificações realizadas

### Apache
- Serviço ativo e funcionando.
- Módulo alias_module habilitado.
- Módulo php_module habilitado.

### PHP
- PHP CLI funcionando na versão 8.5.4.
- Execução de PHP pelo Apache confirmada.
- Teste realizado com sucesso: PHP funcionando no Apache - 8.5.4.

### MariaDB
- Serviço ativo e funcionando.
- Versão 11.8.6.
- Banco antigo limpeza identificado.
- Bancos hotelaria_facilities e ynnovar ainda não encontrados.

### Permissões
- Usuário www-data consegue ler o index.html do projeto localizado no OneDrive.

## 5. Estrutura atual do Apache

Diretório /var/www/html/:

- Sistemalimpeza/
- index.html

IMPORTANTE: preservar os arquivos e o sistema Sistemalimpeza. Não apagar nem substituir a página inicial existente.

## 6. Problema de configuração do banco de dados

Foi identificada uma divergência:

- env.php utiliza o banco hotelaria_facilities.
- schema.sql declara e cria o banco ynnovar.

Essa divergência precisa ser corrigida antes da criação do banco e da importação das tabelas.

Não executar o schema.sql até confirmar o nome correto do banco e revisar a estrutura.

## 7. Integração com YNNOVAR Financeiro

A integração será realizada em uma etapa posterior.

Objetivo:
- Utilizar o YNNOVAR Financeiro como fonte oficial dos cadastros.
- Evitar duplicação de clientes e funcionários.
- Preservar usuários, senhas e permissões próprias do HOTELARIA FACILITIES.
- Avaliar uma integração por API segura.

A prioridade atual é concluir e testar o sistema localmente.

## 8. Etapas concluídas

- [x] Verificação do Apache.
- [x] Verificação do MariaDB.
- [x] Verificação do PHP.
- [x] Teste de execução do PHP pelo Apache.
- [x] Verificação dos módulos do Apache.
- [x] Verificação das permissões de leitura do projeto.
- [x] Inspeção inicial dos arquivos do projeto.
- [x] Identificação da divergência no nome do banco.

## 9. Próximas etapas

- [ ] Verificar se já existe Alias /hotelaria no Apache.
- [ ] Configurar acesso local em http://localhost/hotelaria/.
- [ ] Verificar a execução do index.html e dos arquivos PHP.
- [ ] Corrigir a configuração do banco de dados.
- [ ] Criar e configurar o banco local.
- [ ] Testar login e cadastro de supervisor.
- [ ] Testar clientes, funcionários, tarefas e setores.
- [ ] Testar envio e armazenamento de fotografias.
- [ ] Corrigir erros identificados nos testes.
- [ ] Preparar o sistema para hospedagem.
- [ ] Planejar integração com YNNOVAR Financeiro.

## 10. Regras importantes de desenvolvimento

1. Não apagar funcionalidades existentes sem autorização.
2. Preservar o sistema antigo Sistemalimpeza.
3. Não modificar arquivos originais sem necessidade.
4. Manter cópias de segurança antes de alterações importantes.
5. Não registrar senhas, tokens ou chaves de API neste histórico.
6. Registrar novas alterações, testes e correções neste documento.

---

**Projeto:** HOTELARIA FACILITIES  
**Instituição:** YNNOVAR FACILITIES  
**Documento:** Histórico de Desenvolvimento  
**Última atualização:** 30/11/2026
