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

## Módulos do Claude (dentro do jogo)

- `musica/musica.js` — trilha 8-bit original (menu, corrida, perseguição com camadas por intensidade, 4 vinhetas). Página para ouvir: `musica/ouvir-musica.html`.
- `ia/policia.js` — IA da polícia, só lógica (papéis, PIT, bloqueio, visão/fuga, prisão, rádio). Teste: `node ia/teste-policia.js --tabela`.
- `jogo/fisica.js` — física dos carros com peso (jogador e rivais). Desde a v0.6.
- `ia/rivais.js` — pilotos rivais que dirigem a física de verdade. Desde a v0.6.
- `jogo/loja.js` — carrinho da garagem. Teste: `node jogo/teste-loja.js`. Desde a v0.6.
- Como os arquivos da Muse e do Claude se encaixam: `CONTRATO.md`.
- O `index.html` tem uma **cópia** de cada um entre os marcadores `/*<MODULO ...>*/`. Para mudar música ou IA: edite o arquivo original e rode `python3 ferramentas/montar-paginas.py`, que atualiza a cópia dentro do jogo. A ligação com o jogo (criar viaturas, trocar de música) fica no código normal do `index.html`.

## Versões

### v0.7 — 2026-12-12 — Muse (visual) + Claude (integração)
- Carros novos da Muse (`visual/carros3d.js`): carroceria arredondada com muito mais detalhe, rodas de verdade, faróis, retrovisores, escapamento. Rivais agora usam modelos diferentes (Aurora, Soberano, Trovão, Kobra, Vetor, Agulha, Atlas), tráfego tem sedã, hatch, van e caminhão baú, e a viatura é nova.
- 4 carros novos para comprar (marcas inventadas): Agulha R (Nimbus, $15.000, 300 REP), Trovão 440 (Vandal Motors, $25.000, 900 REP), Atlas V8 (Terranova, SUV 4x4, $27.000, 1.100 REP), Soberano GT (Aveline, $34.000, 1.400 REP). Cada um com peso e tração próprios na física.
- Cenário novo da Muse (`visual/cenario3d.js`) nas 3 pistas: mar com ondas e espuma na Costa, prédios, letreiros e semáforos na Cidade, montanhas e névoa na Serra; noite bem escura com estrelas e lua.
- Garagem nova da Muse (`visual/garagem-ui.js`) com o carrinho da v0.6 por dentro: abas, prévia 3D girando, carrinho grudado no topo no celular. Peças novas: Rodas (Estrela $900, Trilha $1.000, Turbina $1.100, Clássica $1.300) e Vidros (Fumê $500, Espelhado $900).
- Claude: ligou tudo no jogo, desliga as luzes/céu antigos quando o cenário novo está ativo, juntou as peças paradas de cada carro (de ~650 para ~240 desenhos por quadro, pra rodar liso no celular). Se algo do visual novo falhar, o jogo volta sozinho pro visual antigo; `?visual=antigo` no endereço força o antigo.
- Save igual (`asfalto-neon-save-v1`); saves antigos ganham rodas e vidros padrão. Cópia em `versoes/asfalto-neon-v0.7.html`.

### v0.6 — 2026-12-12 — Claude (física, rivais, carrinho)
- **Física com peso** (`jogo/fisica.js`): massa, inércia de giro, pneus com limite, transferência de peso (a frente afunda na freada, a carroceria rola na curva), tração dianteira/traseira/4x4 por carro, drift no freio de mão segurando o gás. Batida empurra e gira o carro.
- **Rivais novos** (`ia/rivais.js`): usam a mesma física e dirigem apertando pedais e volante. Seguem o traçado, freiam pra curva, ultrapassam pelo lado livre, abrem espaço pra quem está do lado, sentem a batida, contra-esterçam, dão ré se ficam de cara no muro e fazem o retorno se ficam de costas. O pelotão chega junto (5 a 10 s entre o 1º e o 8º).
- Corrigido o "bateu e ficou parado": encostar lado a lado tirava velocidade 120 vezes por segundo. Tráfego agora para atrás de carro parado e muda de faixa.
- **Garagem com carrinho** (`jogo/loja.js`): tudo que você toca aparece na prévia sem cobrar; o que não é seu entra no carrinho com o preço; dá pra tirar item, ver o total e quanto falta, provar carro que você não tem, montar melhorias com + e −, e pagar tudo no fim. Sem dinheiro ou REP não paga. Sair da garagem descarta o carrinho. No celular a prévia e o botão Pagar ficam grudados no topo.
- O layout da garagem é provisório: a tela definitiva é da Muse (`visual/garagem-ui.js`).
- Save igual (`asfalto-neon-save-v1`). Cópia em `versoes/asfalto-neon-v0.6.html`.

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
