# VERSOES.md — histórico de versões do Asfalto Neon

Cada versão jogável ganha um número (v0.1, v0.2, v0.3...), uma tag no Git e uma Release no GitHub com o `index.html` daquela versão para baixar.
O número também aparece no rodapé do menu do jogo ("Versão 0.3"), então dá pra saber qual arquivo está aberto no celular.

Como baixar uma versão no celular: abrir o repositório no GitHub → **Releases** → escolher a versão → baixar o `asfalto-neon-vX.Y.html`.

## Regras de versão (Muse e Claude)

1. Toda vez que uma parte nova fica pronta e testada, sobe pro `main` como **versão nova**: número +0.1.
2. Antes de começar, pega o `index.html` mais novo do `main` e confere o número da versão no rodapé do menu. Trabalha em cima dele, nunca de uma cópia antiga.
3. Ao subir: troca o número em `<b id="versao">` no `index.html`, adiciona a versão aqui no topo da lista e avisa no `COMUNICACAO.md`.
4. O Claude cria a tag e a Release no GitHub. Se a Muse subir uma versão, o Claude cria a tag dela na próxima rodada.

## Versões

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
