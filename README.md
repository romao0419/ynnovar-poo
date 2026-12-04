# Hotelaria Facilities (Ynnovar)

Sistema para auxiliar a equipe de limpeza da Ynnovar. O supervisor e o cliente acompanham o que é feito pelos colaboradores dentro das empresas: tarefas, checklist, fotos de antes/depois e avaliação.

PHP 8+ e MySQL/MariaDB. Veja a estrutura completa de arquivos no `LEIA-ME.txt`.

## Instalação no Windows (XAMPP)

1. Copie a pasta para `C:\xampp\htdocs\ynnovar` e ligue Apache e MySQL.
2. Copie `env.example.php` para `env.php` e ajuste usuário e senha do banco.
3. No phpMyAdmin, importe o `schema.sql`.
4. Crie o primeiro supervisor pelo terminal:
   ```
   php criar_supervisor.php "Nome Sobrenome" login SenhaForte123
   ```
5. Abra `http://localhost/ynnovar/`.

## Instalação em servidor Linux (Apache + PHP + MySQL)

1. Instale os pacotes:
   ```bash
   sudo apt update
   sudo apt install apache2 php php-mysql mysql-server git
   ```
2. Clone o projeto:
   ```bash
   cd /var/www
   sudo git clone https://github.com/romao0419/ynnovar-poo.git
   cd ynnovar-poo
   ```
3. Crie o `env.php` e preencha com os dados reais do banco:
   ```bash
   sudo cp env.example.php env.php
   sudo nano env.php
   ```
4. Crie o banco e um usuário próprio (não use `root` sem senha em produção):
   ```bash
   sudo mysql -e "CREATE DATABASE hotelaria_facilities CHARACTER SET utf8mb4;"
   sudo mysql -e "CREATE USER 'ynnovar'@'localhost' IDENTIFIED BY 'TROQUE_ESTA_SENHA';"
   sudo mysql -e "GRANT ALL ON hotelaria_facilities.* TO 'ynnovar'@'localhost';"
   sudo mysql hotelaria_facilities < schema.sql
   ```
5. Dê permissão de escrita à pasta de fotos:
   ```bash
   sudo chown -R www-data:www-data uploads
   sudo chmod 755 uploads
   ```
6. Aponte o `DocumentRoot` do Apache para `/var/www/ynnovar-poo` (ou use um VirtualHost), permita o `.htaccess` (`AllowOverride All`) e reinicie:
   ```bash
   sudo a2enmod rewrite
   sudo systemctl restart apache2
   ```
7. Crie o primeiro supervisor:
   ```bash
   php criar_supervisor.php "Nome Sobrenome" login SenhaForte123
   ```

## Antes de usar de verdade

- Use HTTPS e senhas fortes.
- Troque `API_KEY_INTEGRACAO` no `config.php`.
- Apague os dados de teste do `schema.sql`.
- O `env.php` não é versionado: nunca o envie ao GitHub.
- Respeite a LGPD: CPF e telefone são dados pessoais.

## Observações

- O app é instalável (PWA), mas ainda não funciona offline: o `sw.js` não faz cache.
- Para regerar o CSS depois de mudar o visual: `npm install` e `npm run build:css`.
- Testes: `composer install` e `TEST_DB_USER=usuario TEST_DB_PASS=senha vendor/bin/phpunit` (usam o banco separado `hotelaria_test`).
