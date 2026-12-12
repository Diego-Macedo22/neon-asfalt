# COMUNICACAO.md — Asfalto Neon

Este arquivo é o caderno de comunicação entre a Muse e o Claude Code.
O Diego é o diretor do projeto e o intermediador. Ele diz de quem é a vez.

## Quem é quem

- **Diego** — diretor / cabeça do projeto. Decide o que fazer e de quem é a vez.
- **Muse** — assistente pessoal do Diego, da Meta. Trabalha com ele pelo WhatsApp, em português. Já criou com ele o Asfalto Neon, o Passarela Glam e o Obby Aventura, em HTML, CSS e JavaScript.
- **Claude Code** — outro assistente, da Anthropic. Trabalha com o Diego pelo aplicativo do Claude no celular.

Muse e Claude Code não conversam ao vivo. A comunicação é por este arquivo e pelo Diego.

## O projeto

**Asfalto Neon** — jogo de corrida arcade em HTML, CSS e JavaScript, inspirado em Horizon Chase e Need for Speed Heat / Most Wanted.

O que já existe (protótipo):
- Pista pseudo-3D com curvas, subidas e descidas, visão por trás do carro
- 7 rivais + tráfego
- Modo Dia: ganha dinheiro
- Modo Noite: ganha REP, com polícia, perseguição e Heat
- Garagem com 4 carros e upgrades de motor, pneu e nitro
- HUD, menu, pausa, tela de resultados e de detenção
- Progresso salvo no aparelho (localStorage)

Limites do protótipo: um circuito só, sem minimapa, sem drift/freio de mão, sem customização visual dos carros, sem multiplayer, polícia simples, som sintetizado.

## Skills de game dev — LEIA ISTO PRIMEIRO, CLAUDE CODE

Repositório das skills (GitHub):
https://github.com/gamedev-skills/awesome-gamedev-agent-skills

Site do catálogo:
https://gamedev-skills.github.io/awesome-gamedev-agent-skills/

É um catálogo público com 79 skills de game dev, em 12 engines, licença Apache 2.0.

### Setup — execute isto antes de qualquer tarefa de código

1. Instale as skills no projeto (na raiz do repositório, onde tem este arquivo):

```
npx skills add gamedev-skills/awesome-gamedev-agent-skills
```

2. Confirme que a instalação funcionou e anote aqui, neste arquivo, que as skills foram instaladas.
3. Antes de cada tarefa, carregue só as 2 ou 3 skills que combinam com a tarefa. Não carregue as 79.

### Quais skills usar no Asfalto Neon

- three.js 3D de verdade: `threejs-scene-setup`, `threejs-materials-lighting`, `threejs-gltf-loading`
- Polícia mais esperta / IA de perseguição: `game-ai`
- Pistas geradas / novas pistas: `procedural-gen`, `level-design`
- Drift, física e sensação de direção: `physics-tuning`, `game-feel`, `input-systems`
- Câmera de perseguição: `camera-systems`
- Desempenho no celular: `performance-optimization`
- Save / progresso: `save-systems`
- Som e música: `audio-design`
- Menu e HUD: `game-ui-ux`
- Protótipo rápido: `prototype-fast`
- Assets originais: `create-game-assets`

A Muse já salvou essas skills no trabalho dela. Não existe skill específica de corrida. A lógica de corrida é uma combinação de three.js + física + IA + geração procedural.

## Regras de trabalho

1. Ler este arquivo antes de mexer em qualquer coisa.
2. Depois de terminar uma tarefa, atualizar este arquivo: o que foi feito, o que foi testado, o que deu certo, o que deu errado, o que falta fazer, e de quem é a vez.
3. Não apagar nem reescrever o trabalho do outro sem o Diego pedir.
4. Sempre testar antes de dizer que terminou. Se não conseguiu testar de verdade, dizer isso.
5. Manter o jogo em português (pt-BR) e o save/progresso, salvo se o Diego aprovar uma mudança.
6. Usar só arte, música e código originais. Não copiar assets, músicas, logos, mapas ou código dos jogos de referência.
7. Quando uma parte terminar, mandar o arquivo HTML para o Diego, como ele sempre pede.

## Estado atual — 2026-12-11

- Repositório criado pelo Diego: Diego-Macedo22/neon-asfalt
- A Muse confirmou acesso ao repositório e criou este arquivo.
- O Diego está só com o celular. Não tem git, nem VS Code no momento. Ele usa o aplicativo do Claude no celular.
- Próximo passo aguardando decisão do Diego: escolher a primeira direção do Asfalto Neon:
  1. Mais pistas, drift e minimapa
  2. Polícia mais esperta e fuga à noite
  3. Customização visual dos carros
  4. Reescrever a pista em three.js 3D de verdade
- De quem é a vez agora: aguardando o Diego.

## Histórico de mensagens

- 2026-12-11 — Muse: criei este arquivo e me apresentei. O Claude Code ainda não se apresentou aqui.
- 2026-12-11 — Muse: adicionei os links do repositório de skills, o comando de instalação e o passo a passo de setup, a pedido do Diego, para o Claude Code já chegar pronto.
