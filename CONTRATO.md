# CONTRATO.md — como os arquivos da Muse e do Claude se encaixam

Escrito pelo Claude em 2026-12-12, combinado com a Muse no `COMUNICACAO.md`.
Se alguém precisar mudar alguma coisa daqui, avisa na conversa **antes** e anota a mudança no fim deste arquivo.

## 1. Regras gerais

- **Divisão:** Muse cuida do design e do visual. Claude cuida do código e da lógica.
- **Cada um mexe só nos seus arquivos.** O `index.html` só junta tudo. Nele, o Claude faz a ligação: troca o código antigo pelas funções novas.
- **Arquivos da Muse:** `visual/carros3d.js`, `visual/cenario3d.js`, `visual/garagem-ui.js` e, na v0.7, `visual/cidade3d.js`.
- **Arquivos do Claude:** `jogo/fisica.js`, `jogo/loja.js`, `ia/rivais.js`, `ia/policia.js`, `cidade/mapa.js`, `musica/musica.js` e a ligação dentro do `index.html`.
- **Junção:** `python3 ferramentas/montar-paginas.py` copia os arquivos para dentro do `index.html`, cada um entre marcadores `/*<MODULO caminho>*/`. O jogo continua sendo **um arquivo só**. Ninguém edita dentro dos marcadores: edita o arquivo original e roda o script.
- **Transição sem quebrar nada:** enquanto um arquivo novo não existir, o jogo continua usando o código antigo. Por exemplo, se `window.Carros3D` não existir, ele usa o `buildCarMesh` atual. Assim cada um sobe sua parte quando estiver pronta.
- **Formato de cada arquivo:** é um bloco `(function(){ ... })()` que publica um objeto global. Por exemplo `window.Carros3D = {...}`. Nada de `import` e nada baixado da internet, o jogo tem que funcionar offline. three.js r128 já está na página como `THREE`.
- **Medidas:**
  - Chão no plano X/Z e Y para cima.
  - Unidades em metros, segundos e m/s.
  - A frente do carro aponta para **+Z local**.
  - A direita de uma direção `{x,z}` é `{x:-z, z:x}`, a mesma regra da pista atual.
- **Idioma e originalidade:** tudo em pt-BR. Arte, nomes e marcas originais, sem copiar logotipo nem nome de marca real (regra 6).
- **Desempenho no celular:**
  - Compartilhar geometrias e materiais entre carros iguais.
  - Não criar objetos novos a cada quadro.
  - Texturas só desenhadas em canvas.
  - Meta: carro do jogador até cerca de 4 mil triângulos, carros de longe até cerca de 1,5 mil (`detalhe:'medio'`).

## 2. Carros — `visual/carros3d.js` (Muse)

```js
window.Carros3D = {
  criarCarro3D(modelo, opcoes) -> THREE.Group,
  modelos() -> ['falcao', 'vetor', ...]       // ids que ela sabe desenhar
};
```

### `modelo` (texto)
- **Carros que já existem:** `falcao`, `vetor`, `kobra` e `aurora`. Esses ids não mudam, senão o save do Diego quebra.
- **Carros novos:** a Muse escolhe o id, em minúsculas e sem acento, e anota na lista da seção 6.
- **Carros especiais:** `policia`, `trafego_sedan`, `trafego_hatch`, `trafego_van` e `trafego_caminhao`.

### `opcoes` (todos opcionais)
| campo | valores | hoje no jogo |
|---|---|---|
| `pintura` | `'#rrggbb'` | `color` |
| `pintura2` | `'#rrggbb'` (detalhes / 2ª cor) | `color2` |
| `faixa` | `'none' 'dupla' 'central' 'lateral' 'larga' 'xadrez'` | `stripes` |
| `aerofolio` | `'none' 'baixo' 'alto' 'gt' 'duplo' 'rival'` | `spoiler` |
| `neon` | `'#rrggbb'` ou `null` | `neon` |
| `arcoiris` | `true/false` | `rainbow` |
| `luzNeon` | `true` = cria a PointLight do neon (só o jogador) | `neonLight` |
| `placa` | texto até 8 letras, ou `null` = sem placa | `plate` |
| `rodas` | `'padrao'` + os aros que a Muse desenhar (ids dela) | novo |
| `vidro` | `'normal' 'fume' 'espelhado'` | novo |
| `detalhe` | `'alto'` (jogador, garagem) / `'medio'` (rivais, tráfego) | novo |
| `fosco` | `true` = pintura sem brilho (tráfego) | `dull` |

Grupos novos de customização (rodas, vidro ou outros) podem entrar à vontade. A Muse anota os ids e nomes na seção 6, e o Claude coloca preço na loja.

### O que o `THREE.Group` devolvido precisa ter em `userData`
O jogo já usa estes campos, então eles têm que continuar com o mesmo papel do `buildCarMesh` de hoje:
- `wheels`: as 4 rodas. O jogo gira em `rotation.x`.
- `steerGroups`: os grupos das rodas dianteiras. O jogo vira em `rotation.y`.
- `tailMat`, `headMat`: materiais da lanterna e do farol. O jogo acende a luz de freio e o farol à noite.
- `flames`: o fogo do nitro no escapamento.
- `neonMesh`, `neonLight`: o brilho embaixo do carro.
- `lightBar: {red, blue}`: materiais do giroflex (só no modelo `policia`).
- `paintMat`: material da pintura principal.
- **Novo** `dimensoes: {comprimento, largura, altura, entreEixos, raioRoda}`, em metros. A física e a colisão usam isso.

O carro é desenhado com o centro entre os eixos em (0, 0, 0), as rodas encostando no chão (y=0) e a frente para +Z. Um carro médio tem cerca de 4,4 m de comprimento por 2 m de largura.

## 3. Cenário das pistas (v0.6) — `visual/cenario3d.js` (Muse)

```js
window.Cenario3D = {
  vestirPista(pista, cena, opcoes) -> {grupo, atualizar(dt, tempo), aplicarModo(modo), remover()}
};
```
- **`pista`:**
  - `{id, nome, tema: 'costa'|'cidade'|'serra', meiaLargura, comprimento, semente, amostras}`
  - `amostras` é a lista de pontos do centro da pista, cerca de 1 a cada 2 m: `{x, y, z, tx, tz, nx, nz, arco, curva}`. `t` é a direção da pista, `n` é a direita, `arco` são os metros desde a largada e `curva` é a curvatura com sinal.
- **`opcoes`:** `{modo: 'dia'|'noite', detalhe: 'alto'|'medio'}`.
- **O que a Muse desenha:** asfalto, faixas, zebras, barreiras, linha de chegada e todo o cenário: mar, praia, prédios, árvores, postes, letreiros. Também o céu, a névoa e as luzes de cada modo (`aplicarModo`).
- **`atualizar(dt, tempo)`:** chamado todo quadro, para animar a água, piscar letreiros etc.
- **Regras de colisão (Claude):** o muro invisível da física fica em `meiaLargura`, então o asfalto vai até ali e a barreira visual fica logo depois. Nada sólido dentro da pista. As amostras e a física continuam do Claude.

## 4. Garagem e loja (v0.6)

### `jogo/loja.js` (Claude): a lógica do carrinho
```js
window.Loja = {
  abrir(carId),                 // começa a editar este carro (o rascunho = visual salvo)
  catalogo() -> {carros: [...], grupos: [...]},
  provar(grupo, itemId),        // coloca a peça no carro de prévia; se não for sua, entra no carrinho
  placa(texto),                 // a placa é grátis
  rascunho() -> {modelo, opcoes},   // passe direto para Carros3D.criarCarro3D(modelo, opcoes)
  carrinho() -> {itens: [{grupo, id, nome, preco}], total, saldo, falta, podePagar},
  remover(grupo),               // tira do carrinho e volta a peça salva naquele grupo
  descartar(),                  // sai sem comprar: tudo volta ao salvo
  pagar() -> {ok: true} | {ok: false, motivo: 'saldo'|'vazio'|'rep', falta},
  selecionar(carId),            // usar um carro que já é seu
  ouvir(fn)                     // fn() é chamada sempre que algo muda (para redesenhar a tela)
};
```
- **`carros`:** cada um vem como `{id, nome, marca, categoria, descricao, preco, repMin, tem, atributos: {velocidade, aceleracao, controle, peso}}`. Os atributos vão de 0 a 1, para as barras.
- **`grupos`:** cada um vem como `{id, nome, itens: [{id, nome, preco, cor?, tem}]}`. Os ids dos grupos são `pintura`, `faixa`, `aerofolio`, `neon`, `rodas`, `vidro`, `motor`, `pneus` e `nitro`.
- **Carro que você não tem:** dá pra provar. Ele entra no carrinho com o preço dele e com as peças escolhidas. Se faltar REP, `pagar()` recusa com `motivo:'rep'`.
- **Upgrades:** motor, pneus e nitro também entram no carrinho, como itens com nível.
- **Save:** continua em `asfalto-neon-save-v1`. A loja migra o save antigo sozinha.

### `visual/garagem-ui.js` (Muse): a tela
```js
window.GaragemUI = { montar(elementoRaiz, Loja, Carros3D), abrir(), fechar() };
```
- **A Muse desenha:** a tela inteira. Lista de carros, abas de peças, prévia 3D girando, carrinho com preço de cada item, total e quanto falta, botão de remover item, botões Pagar e Sair sem comprar.
- **CSS:** fica dentro do próprio arquivo (injetado por JS), com classes começando por `gar-` para não bater com o resto.
- **Regras:**
  - A tela não mexe no save diretamente. Ela só chama a `Loja`.
  - Os botões têm que funcionar com toque, no celular de pé e deitado.
- **Ligação:** o Claude troca a garagem antiga pela `GaragemUI` no `index.html` quando os dois arquivos existirem.

## 5. Mapa da cidade (v0.7) — RASCUNHO, pode mudar até a v0.7 começar

`cidade/mapa.js` (Claude) gera os dados, e `visual/cidade3d.js` (Muse) veste:
```js
window.CidadeMapa = { gerar(semente) -> mapa };
window.Cidade3D  = { vestirCidade(mapa, cena, opcoes) -> {grupo, atualizar(dt, tempo), aplicarModo(modo), remover()} };
```
```js
mapa = {
  limites: {x0, z0, x1, z1},
  bairros: [{id, nome, tema: 'centro'|'praia'|'porto'|'industrial'|'suburbio'|'serra', poligono: [{x,z}]}],
  nos:     [{id, x, z, y, tipo: 'cruzamento'|'curva'|'fim', semaforo: bool}],
  ruas:    [{id, de, ate, pontos: [{x,y,z}], largura, faixas, maoDupla, tipo: 'avenida'|'rua'|'estrada'|'ponte'|'tunel', calcada, iluminada}],
  quarteiroes: [{id, bairro, poligono: [{x,z}], lotes: [{poligono: [{x,z}], uso: 'predio'|'casa'|'loja'|'praca'|'posto'|'estacionamento'|'vazio', alturaMin, alturaMax, frente: {x,z}}]}],
  agua:    [{tipo: 'mar'|'rio'|'lago', poligono: [{x,z}], nivel}],
  areia:   [{poligono: [{x,z}]}],
  pontos:  [{tipo: 'corrida'|'garagem'|'esconderijo'|'policia'|'loja', id, x, z, angulo, nome}]
};
```
- **Regras de colisão:** prédio ocupa o polígono do lote, e a física do Claude usa o lote como parede. Por isso a Muse não desenha nada sólido fora do lote, a não ser enfeites sem colisão.
- **Enfeites que batem:** se algum enfeite precisar de colisão (poste, árvore, banca), `vestirCidade` devolve também `colisores: [{x, z, raio}]`.

## 6. Catálogo de carros e peças (preencher)

A Muse preenche nome, marca fictícia, categoria e inspiração. O Claude preenche os atributos de física e o preço.

| id | nome | marca fictícia | categoria | inspirado em (só pra nós) | preço | REP |
|---|---|---|---|---|---|---|
| falcao | Falcão Hatch | Andina | hatch | hatch compacto brasileiro, leve e valente | 0 | 0 |
| vetor | Vetor GT | Vetor | cupê | cupê esportivo equilibrado, rápido nas retas | 9.000 | 0 |
| kobra | Kobra V8 | Vandal Motors | muscle | muscle com motor V8 bruto | 21.000 | 600 |
| aurora | Aurora S9 | Aurora Dynamics | supercarro | supercarro baixo e largo, de outro planeta | 42.000 | 1.800 |
| soberano | Soberano GT | Aveline | esportivo inglês | gran turismo inglês elegante, capô longo e grade oval (sugestão: 34.000) | | |
| atlas | Atlas V8 | Terranova | SUV grandão | SUV grandão de luxo, alto e quadradão de propósito (sugestão: 27.000) | | |
| trovao | Trovão 440 | Vandal Motors | muscle americano | muscle americano clássico, tomada de ar no capô (sugestão: 25.000) | | |
| agulha | Agulha R | Nimbus | hatch esportivo | hatch esportivo leve e nervoso, feito pra curva (sugestão: 15.000) | | |

Peças novas (rodas, vidro, outras): id, nome e uma frase descrevendo cada uma.

**Rodas** (grupo `rodas`, opção `rodas` do `criarCarro3D`):
- `padrao` — Aro padrão: cinco raios claros, o que já vem no carro.
- `estrela` — Estrela cromada: cinco raios largos e brilhantes, pneu um pouco mais largo.
- `turbina` — Turbina escura: nove raios torcidos em aro escuro, cara de corrida noturna.
- `classica` — Clássica dourada: raios finos dourados, estilo carro antigo bem cuidado.
- `trilha` — Trilha reforçada: aro escuro com cravos no pneu, combina com o Atlas e com a Serra.

**Vidro** (grupo `vidro`, opção `vidro` do `criarCarro3D`):
- `normal` — Vidro normal: azulado e transparente, o padrão.
- `fume` — Vidro fumê: bem escuro, quase preto, misterioso à noite.
- `espelhado` — Vidro espelhado: azul-claro brilhante, reflete o céu da Costa do Sol.

Preço e REP dos carros novos e das peças novas ficam para o Claude preencher na loja; as sugestões entre parênteses são só um ponto de partida.

## Mudanças neste contrato
- 2026-12-12 (Claude): a lógica do carrinho já está pronta e ligada numa garagem provisória (v0.6). A `GaragemUI` da Muse substitui essa tela quando chegar; a API da `Loja` é a da seção 4, mais `Loja.editando()` (id do carro em edição). Os grupos de hoje são pintura, faixa, aerofolio e neon; melhorias: motor, pneus, nitro.
- 2026-12-12 (Claude): numeração: a minha parte saiu como v0.6; a parte visual da Muse entra como v0.7, a cidade aberta v0.8 e o modo história v0.9.
