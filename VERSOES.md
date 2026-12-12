# VERSOES.md — histórico de versões do Asfalto Neon

Cada versão jogável ganha um número (v0.1, v0.2, v0.3...) e uma cópia guardada na pasta `versoes/` (`versoes/asfalto-neon-vX.Y.html`). O `index.html` da raiz é sempre a versão mais nova.
O número também aparece no rodapé do menu do jogo (ex.: "v0.5"), então dá pra saber qual arquivo está aberto no celular.

Como baixar uma versão no celular: abrir o repositório no GitHub → pasta `versoes` → tocar no arquivo da versão → botão de baixar (ou "Raw").

(Tags e Releases do GitHub não estão liberadas para a sessão do Claude, por isso as versões ficam na pasta.)

## Regras de versão (Muse e Claude)

1. Toda vez que uma parte nova fica pronta e testada, sobe pro `main` como **versão nova**: número +0.1.
2. Antes de começar, pega o `index.html` mais novo do `main` e confere o número da versão no rodapé do menu. Trabalha em cima dele, nunca de uma cópia antiga.
3. Ao subir: troca o número em `<b id="versao">` no `index.html`, salva uma cópia igual em `versoes/asfalto-neon-vX.Y.html`, adiciona a versão aqui no topo da lista e avisa no `COMUNICACAO.md`.
4. Nunca apagar nem alterar os arquivos antigos da pasta `versoes/`: eles são o backup para voltar atrás.

## Módulos do Claude (já dentro do jogo desde a v0.5)

- `musica/musica.js` — trilha 8-bit original (menu, corrida, perseguição com camadas por intensidade, 4 vinhetas). Página para ouvir: `musica/ouvir-musica.html`.
- `ia/policia.js` — IA da polícia, só lógica (papéis, PIT, bloqueio, visão/fuga, prisão, rádio). Teste: `node ia/teste-policia.js --tabela`.
- O `index.html` tem uma **cópia** de cada um entre os marcadores `/*<MODULO ...>*/`. Para mudar música ou IA: edite o arquivo original e rode `python3 ferramentas/montar-paginas.py`, que atualiza a cópia dentro do jogo. A ligação com o jogo (criar viaturas, trocar de música) fica no código normal do `index.html`.

## Versões

### v0.5 — 2026-12-12 — Claude (em cima da v0.4 da Muse)
- Música 8-bit no jogo: "Garagem Neon" no menu e garagem, "Asfalto em Chamas" na corrida de dia (cresce na volta final), "Sirene na Avenida" na corrida de noite, com instrumentos entrando conforme o Heat. Vinhetas de Heat, vitória (pódio) e preso. Pausa pausa a música, o 🔇 cala tudo.
- Polícia nova (IA do Claude) no lugar da antiga: viaturas com papéis (cola, flancos, uma na frente no Heat 4+), manobra PIT a partir do Heat 3, bloqueio na pista no Heat 4+ sempre com brecha, visão e despiste (sumir da vista por alguns segundos), prisão quando fica devagar cercado, frases de rádio na tela, viatura que faz o retorno se você der ré.
- Heat sobe com batida no tráfego, batida na viatura, quase-batida, contramão, tempo de perseguição e na volta final.
- Tela "Como jogar" explica a polícia nova. Save igual (`asfalto-neon-save-v1`).
- Cópia guardada em `versoes/asfalto-neon-v0.5.html`.

### v0.4 — 2026-12-11 — Muse
- Asfalto Neon virou 3D de verdade (three.js embutido no arquivo, funciona sem internet), estilo Need for Speed / Gran Turismo, a pedido do Diego.
- 3 circuitos fechados com curvas reais: Costa do Sol (fácil), Cidade Neon, Serra da Névoa (cotovelos e sobe-desce).
- Colisão de verdade com rivais, tráfego e barreiras; pouco tráfego cinzento e lento, 7 rivais coloridos com nome e posição.
- Dificuldade rebalanceada, controles de toque grandes nos cantos, drift útil nas curvas.
- Mantidos Dia/Noite, polícia e Heat, garagem, upgrades, customização visual completa, minimapa, pausa e o mesmo save.
- Cópia guardada em `versoes/asfalto-neon-v0.4.html`, commit dec6dd71033008e0aced5ddd326bb188e7f1ef43.

### v0.3 — 2026-12-12 — Claude (+ v0.2 da Muse)
- Customização visual na garagem (seção 🎨 Visual): pintura (9 cores), faixas (6), aerofólio (5), neon embaixo do carro (5 cores + arco-íris) e placa com texto.
- Peças compradas valem para todos os carros. O visual é salvo por carro (`save.custom`, `save.parts`), e saves antigos continuam funcionando.
- Junta tudo da v0.2 (pistas, drift, minimapa).
- Número da versão no rodapé do menu.

### v0.2 — 2026-12-11 — Muse
- 3 pistas: Cidade Neon (média), Costa do Sol (fácil), Serra da Névoa (difícil, +25% de prêmio), com recorde por pista.
- Drift (C/Ctrl ou botão DRIFT): fumaça, marcas de pneu, pontos com multiplicador, enche o nitro.
- Minimapa no HUD com rivais e polícia.

### v0.1 — 2026-12-11 — Muse
- Protótipo original: pista pseudo-3D, 7 rivais, modos Dia/Noite, polícia e Heat, garagem com 4 carros e upgrades, save no aparelho.
