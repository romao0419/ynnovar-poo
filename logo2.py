import re, sys
arq = sys.argv[1]
txt = open(arq, encoding='utf-8').read()

# remove o Y desenhado antes (se existir) e o favicon antigo
txt = re.sub(r'<svg viewBox="128 130 256 265"[^>]*>.*?</svg>\s*', '', txt, flags=re.S)
txt = txt.replace('<link rel="icon" type="image/svg+xml" href="icon.svg">', '')

def troca(antigo, novo):
    global txt
    if txt.count(antigo) != 1:
        print('NÃO ENCONTRADO (ou repetido):', antigo); sys.exit(1)
    txt = txt.replace(antigo, novo)

if 'logo-y.png' not in txt:
    troca('<div class="leading-none shrink-0">',
          '<img src="logo-y.png" alt="Ynnovar" class="h-9 w-auto shrink-0">\n        <div class="leading-none shrink-0">')
    troca('<div class="text-center leading-[0.96] mb-7">',
          '<div class="text-center leading-[0.96] mb-7">\n          <img src="logo-y.png" alt="Ynnovar" class="h-16 w-auto mx-auto mb-4">')

if 'favicon.png' not in txt:
    troca('</title>', '</title>\n<link rel="icon" href="favicon.png">')

open(arq, 'w', encoding='utf-8').write(txt)
print('OK: logo real aplicado')
