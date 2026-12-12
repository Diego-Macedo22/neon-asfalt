#!/usr/bin/env python3
"""Gera as páginas de teste que funcionam como arquivo único (para abrir no celular)
e embute os módulos (musica, fisica, policia...) dentro do index.html (o jogo continua sendo um arquivo só).
Uso: python3 ferramentas/montar-paginas.py   (rodar na raiz do repositório)"""
from pathlib import Path
raiz = Path(__file__).resolve().parent.parent
js = (raiz / 'musica/musica.js').read_text(encoding='utf-8').replace('</script', '<\\/script')  # não fechar a tag antes da hora
modelo = (raiz / 'musica/ouvir.template.html').read_text(encoding='utf-8')
saida = raiz / 'musica/ouvir-musica.html'
saida.write_text('<!-- GERADO por ferramentas/montar-paginas.py a partir de musica.js — não edite à mão -->\n'
                 + modelo.replace('/*MUSICA_JS*/', js), encoding='utf-8')
print('ok:', saida.relative_to(raiz))

# Embute os módulos no jogo (index.html), entre os marcadores /*<MODULO caminho>*/ ... /*</MODULO>*/
import re
jogo = raiz / 'index.html'
html = jogo.read_text(encoding='utf-8')
for caminho in ('musica/musica.js', 'jogo/fisica.js', 'jogo/loja.js', 'ia/rivais.js', 'ia/policia.js',
                'visual/carros3d.js', 'visual/cenario3d.js', 'visual/garagem-ui.js'):
    codigo = (raiz / caminho).read_text(encoding='utf-8').replace('</script', '<\\/script')
    padrao = re.compile(r'(/\*<MODULO ' + re.escape(caminho) + r'>\*/)(.*?)(/\*</MODULO>\*/)', re.S)
    if not padrao.search(html):
        raise SystemExit('marcador do módulo ' + caminho + ' não encontrado no index.html')
    html = padrao.sub(lambda m: m.group(1) + '\n' + codigo + '\n' + m.group(3), html, count=1)
jogo.write_text(html, encoding='utf-8')
print('ok: módulos embutidos em', jogo.relative_to(raiz))
