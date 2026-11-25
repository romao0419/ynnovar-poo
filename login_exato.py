import sys
arq = sys.argv[1]
txt = open(arq, encoding='utf-8').read()

trocas = [
  # (antigo, novo, quantidade esperada)
  ("const u = $('#inp-user').value.trim().toLowerCase();",
   "const u = $('#inp-user').value.trim();", 1),
  ("x.usuario.toLowerCase() === u && x.senha === s",
   "x.usuario === u && x.senha === s", 1),
  ("const usuario = fd.get('usuario').trim().toLowerCase();",
   "const usuario = fd.get('usuario').trim();", 2),
  ("u.usuario.toLowerCase() === usuario)",
   "u.usuario.toLowerCase() === usuario.toLowerCase())", 2),
  ('autocomplete="username"',
   'autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"', 1),
]

for antigo, novo, qtd in trocas:
    n = txt.count(antigo)
    if n != qtd:
        print('ATENÇÃO: esperava %d, achei %d para: %s' % (qtd, n, antigo))
        sys.exit(1)
    txt = txt.replace(antigo, novo)

open(arq, 'w', encoding='utf-8').write(txt)
print('OK: login agora diferencia maiúsculas e minúsculas')
