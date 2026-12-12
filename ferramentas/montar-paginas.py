#!/usr/bin/env python3
"""Gera as páginas de teste que funcionam como arquivo único (para abrir no celular).
Uso: python3 ferramentas/montar-paginas.py   (rodar na raiz do repositório)"""
from pathlib import Path
raiz = Path(__file__).resolve().parent.parent
js = (raiz / 'musica/musica.js').read_text(encoding='utf-8').replace('</script', '<\\/script')  # não fechar a tag antes da hora
modelo = (raiz / 'musica/ouvir.template.html').read_text(encoding='utf-8')
saida = raiz / 'musica/ouvir-musica.html'
saida.write_text('<!-- GERADO por ferramentas/montar-paginas.py a partir de musica.js — não edite à mão -->\n'
                 + modelo.replace('/*MUSICA_JS*/', js), encoding='utf-8')
print('ok:', saida.relative_to(raiz))
