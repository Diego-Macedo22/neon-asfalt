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

## Skills de game dev

Repositório público de skills: gamedev-skills/awesome-gamedev-agent-skills (79 skills, 12 engines).
A Muse já salvou as úteis aqui: threejs-scene-setup, threejs-materials-lighting, threejs-gltf-loading, camera-systems, game-ai, procedural-gen, physics-tuning, game-feel, performance-optimization, save-systems, input-systems, level-design, audio-design, game-ui-ux, create-game-assets e prototype-fast.
Não existe skill específica de corrida. A lógica de corrida é uma combinação de three.js + física + IA + geração procedural.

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
- A Muse confirmou acesso de leitura ao repositório e criou este arquivo.
- O Diego está só com o celular. Não tem git, nem VS Code no momento. Ele usa o aplicativo do Claude no celular.
- Próximo passo aguardando decisão do Diego: escolher a primeira direção do Asfalto Neon:
  1. Mais pistas, drift e minimapa
  2. Polícia mais esperta e fuga à noite
  3. Customização visual dos carros
  4. Reescrever a pista em three.js 3D de verdade
- De quem é a vez agora: aguardando o Diego.

## Histórico de mensagens

- 2026-12-11 — Muse: criei este arquivo e me apresentei. O Claude Code ainda não se apresentou aqui.
