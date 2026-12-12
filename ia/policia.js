/* ============================================================
   ASFALTO NEON — IA da Polícia (Claude)
   Só lógica: não desenha nada, não cria malha 3D, não toca som.
   Funciona com qualquer motor (three.js, canvas, Node para testes).

   CONVENÇÕES (iguais às do three.js)
   - Chão é o plano X/Z, Y é altura. A IA só usa X e Z.
   - Unidades: metros, segundos, m/s.
   - Vetores são objetos {x, z}. "frente" = direção para onde o carro aponta (unitário).
   - Direita do carro = (-frente.z, frente.x). volante > 0 = virar para a direita.

   COMO USAR
   ---------
   const trilha  = PoliciaIA.criarTrilha(pontosDoCentroDaPista, {meiaLargura: 7, fechada: true});
   const central = PoliciaIA.criarCentral({trilha, dificuldade: .5, heatInicial: 1});

   // a cada quadro do jogo (de preferência com passo fixo, ex.: 1/60):
   const r = central.atualizar(dt, {
     jogador:  {pos, vel, frente, velMax},        // velMax = velocidade máxima do carro do jogador (m/s)
     viaturas: [{id, pos, vel, frente}],          // as viaturas que o jogo criou (ids vindos dos pedidos)
     infracoes: [{tipo: 'batida_trafego'}],       // o que aconteceu neste quadro (opcional)
     obstaculos: [{pos, raio}],                   // tráfego e rivais, para desviar (opcional)
     temVisao: (de, para) => true,                // raycast do jogo, se tiver (opcional)
   });

   r.comandos[id]  -> {acelerador 0..1, freio 0..1, volante -1..1, re: bool, alvo: {x,z}, velAlvo}
                      aplique na física da viatura como se fosse um jogador apertando os botões.
                      (Se as viaturas do jogo forem "cinemáticas", use alvo + velAlvo.)
   r.pedidos[]     -> {tipo:'criar_viatura', id, pos, frente, papel}
                      {tipo:'criar_bloqueio', id, viaturas:[{id,pos,frente}]}
                      {tipo:'remover_viatura', id}
                      o jogo cria/remove as malhas e passa a incluir/excluir em mundo.viaturas.
   r.eventos[]     -> {tipo:'perseguicao'|'heat'|'perdeu_visao'|'escapou'|'preso'|'bloqueio'|'pit'|'passou_bloqueio', ...}
                      cada evento traz `radio`: frase em pt-BR para o HUD (opcional usar).
   r.hud           -> {heat 1..5, heatFrac, modo, prisao 0..1, fuga 0..1, viaturas, vendo}

   Extras: central.forcarPerseguicao() e central.subirHeat(pontos) devolvem a lista de eventos gerados.

   Tipos de infração aceitos: batida_trafego, batida_policia, quase (quase-batida),
   destruiu_viatura, contramao, velocidade (por segundo acima do limite que o jogo definir).
   ============================================================ */
(function (raiz) {
'use strict';

/* ---------------- vetores 2D (x, z) ---------------- */
const sub = (a, b) => ({x: a.x - b.x, z: a.z - b.z});
const add = (a, b) => ({x: a.x + b.x, z: a.z + b.z});
const mul = (a, k) => ({x: a.x * k, z: a.z * k});
const dot = (a, b) => a.x * b.x + a.z * b.z;
const len = a => Math.hypot(a.x, a.z);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const norm = a => { const l = Math.hypot(a.x, a.z) || 1; return {x: a.x / l, z: a.z / l}; };
const direita = f => ({x: -f.z, z: f.x});
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ok = v => v && isFinite(v.x) && isFinite(v.z);

/* ---------------- trilha: o "trilho" central da pista ---------------- */
function criarTrilha(pontos, opc) {
  opc = opc || {};
  if (!pontos || pontos.length < 3) throw new Error('PoliciaIA: a trilha precisa de pelo menos 3 pontos');
  const p = pontos.map(q => ({x: +q.x, z: +q.z}));
  const fechada = opc.fechada !== false, meiaLargura = opc.meiaLargura || 7;
  const n = p.length, nSeg = fechada ? n : n - 1;
  const acum = [0], tang = [];
  for (let i = 0; i < nSeg; i++) {
    const a = p[i], b = p[(i + 1) % n], d = dist(a, b) || 1e-6;
    acum.push(acum[i] + d); tang.push({x: (b.x - a.x) / d, z: (b.z - a.z) / d});
  }
  const comprimento = acum[nSeg];
  const modS = s => fechada ? ((s % comprimento) + comprimento) % comprimento : clamp(s, 0, comprimento);
  function segDe(s) { // busca binária
    let lo = 0, hi = nSeg - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (acum[m] <= s) lo = m; else hi = m - 1; }
    return lo;
  }
  function pontoEm(s, lateral) {
    s = modS(s); const i = segDe(s), t = (s - acum[i]) / (acum[i + 1] - acum[i]);
    const a = p[i], tg = tang[i], r = direita(tg), l = lateral || 0;
    return {x: a.x + tg.x * (s - acum[i]) + r.x * l, z: a.z + tg.z * (s - acum[i]) + r.z * l, tangente: tg, t};
  }
  function projetar(pos, dica) {
    let ini = 0, fim = nSeg;
    if (dica != null && dica >= 0) { ini = dica - 25; fim = dica + 26; }
    let melhor = null;
    for (let k = ini; k < fim; k++) {
      const i = fechada ? ((k % nSeg) + nSeg) % nSeg : clamp(k, 0, nSeg - 1);
      const a = p[i], tg = tang[i], L = acum[i + 1] - acum[i];
      const t = clamp(dot(sub(pos, a), tg), 0, L), q = add(a, mul(tg, t)), d2 = (pos.x - q.x) ** 2 + (pos.z - q.z) ** 2;
      if (!melhor || d2 < melhor.d2) melhor = {d2, i, t, q};
    }
    // se a dica estava longe demais (teleporte, respawn), refaz a busca completa
    if (dica != null && melhor.d2 > (meiaLargura * 4) ** 2) return projetar(pos, null);
    const tg = tang[melhor.i];
    return {s: acum[melhor.i] + melhor.t, i: melhor.i, lateral: dot(sub(pos, melhor.q), direita(tg)), tangente: tg, ponto: melhor.q};
  }
  // curvatura (1/m) em torno de s, medida pela mudança de direção numa janela
  function curvatura(s, janela) {
    const j = janela || 6, a = pontoEm(s - j).tangente, b = pontoEm(s + j).tangente;
    const ang = Math.atan2(a.x * b.z - a.z * b.x, dot(a, b));
    return Math.abs(ang) / (2 * j);
  }
  // distância com sinal de s1 até s2 (positiva = s2 está à frente)
  function delta(s1, s2) {
    let d = s2 - s1;
    if (fechada) { if (d > comprimento / 2) d -= comprimento; if (d < -comprimento / 2) d += comprimento; }
    return d;
  }
  return {pontos: p, comprimento, meiaLargura, fechada, pontoEm, projetar, curvatura, delta, modS};
}

/* ---------------- configuração padrão (tudo ajustável) ---------------- */
const PADRAO = {
  aderencia: 11,           // aceleração lateral que a viatura aguenta na curva (m/s²) — ajuste à física do jogo
  frenagem: 9,             // desaceleração de frenagem usada no planejamento (m/s²)
  anguloVolante: .55,      // ângulo (rad) que corresponde a volante = 1
  viaturasPorHeat: [0, 1, 2, 3, 4, 4],
  papeisPorHeat: [[], ['cola'], ['cola', 'flancoE'], ['cola', 'flancoE', 'flancoD'],
                  ['frente', 'cola', 'flancoE', 'flancoD'], ['frente', 'cola', 'flancoE', 'flancoD']],
  fatorVelHeat: [0, .84, .89, .93, .97, 1.00], // velocidade máx. da viatura em relação ao jogador
  fatorCurvaHeat: [0, .74, .81, .86, .92, .97], // aderência na curva em relação a `aderencia`
  raioVisao: h => 90 + 20 * h,   // m
  ouvido: 25,              // até essa distância a polícia "sente" o jogador mesmo sem visão
  tempoFuga: h => 4 + 2 * h,     // s sem ninguém ver para escapar
  tempoPorHeat: 40,        // s de perseguição para subir 1 nível
  pontosInfracao: {batida_trafego: .3, batida_policia: .45, quase: .04, destruiu_viatura: 1, contramao: .02, velocidade: .01, passou_bloqueio: .6},
  intervaloInfracao: 1,    // s: a mesma infração repetida dentro desse tempo conta uma vez só (contato contínuo)
  inicioAutomatico: 5,     // s até a primeira viatura aparecer (null = só com infração ou forcarPerseguicao)
  intervaloSpawn: 4,       // s entre viaturas novas
  distSpawnAtras: [80, 120],  // m atrás do jogador (fora da câmera, mas dentro do raio de visão)
  distSpawnFrente: 260,
  distRemover: 480,        // viatura que ficou tão longe e sem ver é recolhida (e volta mais perto depois)
  raioPrisao: 9, velPrisao: 5,   // m e m/s
  pausaAposFuga: 14,       // s de sossego depois de escapar
  bloqueio: {heatMin: 4, distancia: 450, intervalo: 40},
  pit: {heatMin: 3, intervalo: 7, duracao: .8},
  erro: {intervalo: [8, 18], duracao: .9},  // "erros humanos" para a perseguição ser escapável
};

const FRASES = {
  perseguicao: ['Central, suspeito avistado. Iniciando perseguição!', 'Unidade {u} na cola do suspeito!'],
  heat: ['Central: nível de procurado subiu para {h}!', 'Reforços a caminho, nível {h}!'],
  perdeu_visao: ['Perdemos contato visual!', 'Cadê ele? Alguém tem visão?'],
  reviu: ['Suspeito localizado de novo!', 'Achei! Ele tá aqui!'],
  escapou: ['Suspeito escapou. Encerrando a busca.', 'Perdemos ele. Voltando à patrulha.'],
  preso: ['Suspeito detido!', 'Pegamos! Desce do carro!'],
  bloqueio: ['Bloqueio montado à frente!', 'Fechando a pista lá na frente!'],
  pit: ['Unidade {u} tentando manobra de contenção!', 'Unidade {u}: vou jogar ele pra fora!'],
  passou_bloqueio: ['Ele furou o bloqueio!', 'Atravessou o bloqueio, continuem!'],
  flanco: ['Unidade {u} encostando pela {lado}!'],
};

/* ---------------- a central de polícia ---------------- */
function criarCentral(opc) {
  if (!opc || !opc.trilha) throw new Error('PoliciaIA: passe {trilha} criada com criarTrilha()');
  const T = opc.trilha;
  const cfg = Object.assign({}, PADRAO, opc.config || {});
  cfg.bloqueio = Object.assign({}, PADRAO.bloqueio, (opc.config || {}).bloqueio);
  cfg.pit = Object.assign({}, PADRAO.pit, (opc.config || {}).pit);
  cfg.erro = Object.assign({}, PADRAO.erro, (opc.config || {}).erro);
  const rnd = opc.aleatorio || Math.random;
  const dif = clamp(opc.dificuldade == null ? .5 : opc.dificuldade, 0, 1);
  const escolha = arr => arr[Math.floor(rnd() * arr.length) % arr.length];

  const st = {};
  function reiniciar(heat) {
    Object.assign(st, {
      heat: clamp(heat || opc.heatInicial || 1, 1, 5), modo: 'calmo', tempo: 0, tempoModo: 0,
      timerHeat: 0, fuga: 0, prisao: 0, ultimaPos: null, ultimaS: null,
      viaturas: new Map(), proxId: 1, cdSpawn: cfg.inicioAutomatico == null ? Infinity : cfg.inicioAutomatico,
      cdBloqueio: 10, bloqueios: [], cdPapeis: 0, dicaJog: null, cdRadio: 0, unidade: 1, cdInfr: {},
    });
  }
  reiniciar();

  function frase(tipo, vars) {
    let f = escolha(FRASES[tipo] || ['']);
    for (const k in vars || {}) f = f.replace('{' + k + '}', vars[k]);
    return f;
  }
  function evento(out, tipo, dados) { out.eventos.push(Object.assign({tipo, radio: frase(tipo, dados)}, dados)); }

  function novaViatura(out, pos, frente, papel, extra) {
    const id = 'pm' + (st.proxId++);
    const v = Object.assign({id, papel, estado: 'normal', unidade: st.unidade++, criada: st.tempo, ausente: 0,
      parado: 0, cdPit: cfg.pit.intervalo * (.5 + rnd()), cdErro: lerp(cfg.erro.intervalo[0], cfg.erro.intervalo[1], rnd()),
      erro: 0, erroLat: 0, recuperar: 0, dica: null, s: 0, lat: 0, idx: 0}, extra || {});
    st.viaturas.set(id, v);
    if (!extra || !extra.bloqueio) out.pedidos.push({tipo: 'criar_viatura', id, pos, frente, papel});
    return v;
  }
  function remover(out, id) { st.viaturas.delete(id); out.pedidos.push({tipo: 'remover_viatura', id}); }

  function subirHeat(out, pts) {
    const antes = Math.floor(st.heat);
    st.heat = clamp(st.heat + pts, 1, 5.999);
    const depois = Math.floor(st.heat);
    if (depois > antes) evento(out, 'heat', {h: depois, nivel: depois});
  }
  function iniciarPerseguicao(out) {
    if (st.modo === 'perseguicao' || st.modo === 'preso') return;
    st.modo = 'perseguicao'; st.tempoModo = 0; st.fuga = 0;
    if (st.cdSpawn > 1.5) st.cdSpawn = 1.5;
    evento(out, 'perseguicao', {u: st.unidade});
  }

  /* ---- planejamento de velocidade: respeita as curvas à frente ---- */
  function limiteCurva(s, v) {
    const ader = cfg.aderencia * cfg.fatorCurvaHeat[Math.floor(st.heat)] * (1 + (dif - .5) * .1);
    const olhar = v * v / (2 * cfg.frenagem) + 12;
    let lim = Infinity;
    for (let d = 0; d <= olhar; d += 6) {
      const k = T.curvatura(s + d);
      const vC = Math.sqrt(ader / Math.max(k, 1e-4));
      lim = Math.min(lim, Math.sqrt(vC * vC + 2 * cfg.frenagem * d));
    }
    return lim;
  }

  /* ---- distribui papéis: quem cola, quem flanqueia, quem fecha na frente ---- */
  function distribuirPapeis(jog) {
    const lista = [...st.viaturas.values()].filter(v => !v.bloqueio && v.vista);
    const papeis = cfg.papeisPorHeat[Math.floor(st.heat)].slice();
    lista.forEach(v => { v.rel = T.delta(jog.s, v.s); });
    const livres = new Set(lista);
    const dar = (v, p, idx) => { v.papel = p; v.idx = idx || 0; livres.delete(v); };
    if (papeis.includes('frente')) {
      const naFrente = lista.filter(v => v.rel > 4).sort((a, b) => a.rel - b.rel)[0];
      if (naFrente) dar(naFrente, 'frente');
    }
    const resto = [...livres].sort((a, b) => Math.abs(a.rel) - Math.abs(b.rel));
    let nCola = 0;
    for (const v of resto) {
      if (!papeis.includes('cola') || nCola > 0) {
        // mantém o lado que já tinha (evita ficar trocando de lado a cada meio segundo)
        const tinha = (v.papel === 'flancoE' || v.papel === 'flancoD') ? v.papel : null;
        const lado = tinha || (v.lat < jog.lat ? 'flancoE' : 'flancoD'), outro = lado === 'flancoE' ? 'flancoD' : 'flancoE';
        const ocupados = lista.filter(o => o !== v && o.papel === lado && !livres.has(o)).length;
        if (papeis.includes(lado) && !ocupados) { dar(v, lado); continue; }
        if (papeis.includes(outro) && !lista.some(o => o !== v && o.papel === outro && !livres.has(o))) { dar(v, outro); continue; }
      }
      dar(v, 'cola', nCola++);
    }
  }

  /* ---- comportamento: transforma papel em (ponto-alvo, velocidade-alvo) ---- */
  function comportamento(v, jog, obstaculos, outros, vMax) {
    const mL = T.meiaLargura - 1.3;
    const ds = T.delta(v.s, jog.s);             // > 0: jogador à frente da viatura
    const d = dist(v.pos, jog.pos);
    const h = Math.floor(st.heat);
    let alvoS = jog.s, alvoLat = jog.lat, velAlvo = jog.v, direto = false;

    if (v.bloqueio) return {parado: true};
    if (!v.vista) {                              // perdeu o jogador: vai até onde ele foi visto e segue procurando
      const sAlvo = st.ultimaS == null ? v.s + 40 : st.ultimaS;
      alvoS = T.delta(v.s, sAlvo) > 10 ? sAlvo : v.s + 60;
      alvoLat = 0; velAlvo = vMax * .75;
    } else if (v.papel === 'cola') {
      const gap = (h >= 2 ? 4 : 8) + v.idx * 11;
      alvoS = jog.s - gap; alvoLat = jog.lat;
      velAlvo = jog.v + clamp(.9 * (ds - gap), -14, 26);
      if (h >= 2 && d < 14 && v.idx === 0) direto = true; // encosta no para-choque
    } else if (v.papel === 'flancoE' || v.papel === 'flancoD') {
      const lado = v.papel === 'flancoE' ? -1 : 1;
      const encostar = h >= 2 && Math.abs(ds) < 4;
      alvoS = jog.s + .5; alvoLat = clamp(jog.lat + lado * (encostar ? 1.9 : 3.4), -mL, mL);
      velAlvo = jog.v + clamp(.9 * (ds + .5), -14, 26);
    } else if (v.papel === 'frente') {
      const ahead = -ds;                          // quanto a viatura está à frente
      alvoS = jog.s + 16;
      v.latFrente = v.latFrente == null ? v.lat : lerp(v.latFrente, jog.lat, .025); // segue a faixa do jogador com atraso
      alvoLat = clamp(v.latFrente, -mL, mL);
      velAlvo = ahead > 8 ? jog.v * .9 : jog.v + clamp(.9 * (16 - ahead), -14, 26);
    }

    // jogador ficou para trás da viatura e quase parado (deu ré, rodou, voltou pela contramão):
    // a viatura faz o retorno e vai direto nele, devagar
    if (v.vista && ds < -3 && jog.v < 8 && v.papel !== 'frente') {
      direto = true; velAlvo = clamp(d * .7, 4, 14);
    }

    // manobra PIT: emparelhou na traseira do jogador -> vira para dentro dele
    if (v.estado === 'pit') { alvoS = jog.s + 2; alvoLat = jog.lat; velAlvo = jog.v + 2; direto = true; }

    // erro humano: passa do ponto, abre na curva
    if (v.erro > 0) { alvoLat = clamp(alvoLat + v.erroLat, -mL, mL); velAlvo *= .8; }

    // desvio de obstáculos (tráfego, rivais) e das outras viaturas: muda de faixa
    const fr = v.frente, dir = direita(fr);
    for (const o of obstaculos.concat(outros)) {
      if (!ok(o.pos)) continue;
      const rel = sub(o.pos, v.pos), frenteRel = dot(rel, fr), lado = dot(rel, dir);
      const alcance = 8 + Math.max(0, v.v) * .6, raio = (o.raio || 2.2) + 1.6;
      if (frenteRel > 0 && frenteRel < alcance && Math.abs(lado) < raio + 1) {
        const empurra = (raio + 1 - Math.abs(lado)) * (lado >= 0 ? -1 : 1);
        alvoLat = clamp(v.lat + empurra * 1.4, -mL, mL);
        // só freia por tráfego/rival bem na frente (outra viatura: apenas desvia, senão engaveta)
        if (frenteRel < 6 && !o.ehJogador && !o.ehViatura) velAlvo = Math.min(velAlvo, Math.max(4, v.v - 3));
      }
    }

    velAlvo = clamp(velAlvo, 0, vMax);
    velAlvo = Math.min(velAlvo, limiteCurva(v.s, Math.max(v.v, 0)));
    // perto do jogador, nunca chegar a mais de ~2,5x a distância por segundo (não passa direto por ele)
    if (direto && v.vista && d < 25) velAlvo = Math.min(velAlvo, Math.max(jog.vAbs + 3, d * .9));

    // ponto de mira: um pouco à frente na trilha (contorna as curvas em vez de cortar)
    const olhar = clamp(Math.max(v.v, 0) * .55, 7, 32);
    let alvo;
    if (direto && v.vista) {
      const prev = clamp(d / Math.max(v.v, 5), 0, .8);
      alvo = add(jog.pos, mul(jog.vel, prev));
    } else {
      const frac = clamp(olhar / Math.max(Math.abs(T.delta(v.s, alvoS)), olhar), 0, 1);
      alvo = T.pontoEm(v.s + olhar, lerp(v.lat, alvoLat, Math.max(frac, .35)));
    }
    return {alvo: {x: alvo.x, z: alvo.z}, velAlvo};
  }

  /* ---- piloto: ponto-alvo + velocidade-alvo -> pedais e volante ---- */
  function pilotar(v, plano) {
    if (plano.parado) return {acelerador: 0, freio: 1, volante: 0, re: false, alvo: {x: v.pos.x, z: v.pos.z}, velAlvo: 0};
    const para = sub(plano.alvo, v.pos), fr = v.frente;
    const ang = Math.atan2(dot(para, direita(fr)), dot(para, fr));
    let volante = clamp(ang / cfg.anguloVolante, -1, 1);
    if (v.recuperar > 0) return {acelerador: .7, freio: 0, volante: -Math.sign(ang || 1), re: true, alvo: plano.alvo, velAlvo: -5};
    const err = plano.velAlvo - v.v;
    let acelerador = 0, freio = 0;
    if (v.v < -.5) { freio = 1; }                          // estava de ré: para primeiro
    else if (err > .5) acelerador = clamp(err / 6 + .25, 0, 1);
    else if (err < -1.5) freio = clamp(-err / 10, 0, 1);
    else acelerador = .25;
    return {acelerador, freio, volante, re: false, alvo: plano.alvo, velAlvo: plano.velAlvo};
  }

  /* ---------------- passo principal ---------------- */
  function atualizar(dt, mundo) {
    const out = {comandos: {}, pedidos: [], eventos: [], hud: null};
    dt = clamp(+dt || 0, 0, .1);
    const J = mundo && mundo.jogador;
    if (!J || !ok(J.pos)) throw new Error('PoliciaIA: mundo.jogador.pos é obrigatório');
    st.tempo += dt; st.tempoModo += dt;

    const vel = ok(J.vel) ? J.vel : {x: 0, z: 0};
    const frente = ok(J.frente) ? norm(J.frente) : norm(vel.x || vel.z ? vel : {x: 0, z: 1});
    const pj = T.projetar(J.pos, st.dicaJog); st.dicaJog = pj.i;
    const jog = {pos: J.pos, vel, frente, s: pj.s, lat: pj.lateral, v: Math.max(0, dot(vel, pj.tangente)), vAbs: len(vel)};
    const vMaxJog = J.velMax || 70;

    if (st.modo === 'preso') {
      for (const v of st.viaturas.values()) out.comandos[v.id] = {acelerador: 0, freio: 1, volante: 0, re: false, alvo: v.pos || J.pos, velAlvo: 0};
      out.hud = hud(); return out;
    }

    // infrações
    for (const k in st.cdInfr) st.cdInfr[k] -= dt;
    for (const inf of (mundo.infracoes || [])) {
      const pts = cfg.pontosInfracao[inf && inf.tipo];
      if (pts == null) continue;
      if (inf.tipo !== 'velocidade' && inf.tipo !== 'contramao') {
        if (st.cdInfr[inf.tipo] > 0) continue;
        st.cdInfr[inf.tipo] = cfg.intervaloInfracao;
      }
      const perto = [...st.viaturas.values()].some(v => v.pos && dist(v.pos, J.pos) < cfg.raioVisao(Math.floor(st.heat)));
      if (st.modo === 'perseguicao' || st.modo === 'evasao' || perto) subirHeat(out, pts);
      if (st.modo === 'calmo' && (perto || inf.tipo === 'batida_policia')) iniciarPerseguicao(out);
    }

    // sincroniza com as viaturas que existem no jogo
    const noJogo = new Map((mundo.viaturas || []).filter(v => v && v.id != null && ok(v.pos)).map(v => [v.id, v]));
    for (const v of [...st.viaturas.values()]) {
      const g = noJogo.get(v.id);
      if (!g) { v.ausente += dt; if (v.ausente > 2) st.viaturas.delete(v.id); continue; }
      v.ausente = 0;
      v.pos = g.pos; v.vel = ok(g.vel) ? g.vel : {x: 0, z: 0};
      v.frente = ok(g.frente) ? norm(g.frente) : norm(len(v.vel) > .1 ? v.vel : {x: 0, z: 1});
      v.v = dot(v.vel, v.frente);
      const pv = T.projetar(v.pos, v.dica); v.dica = pv.i; v.s = pv.s; v.lat = pv.lateral;
    }
    const ativas = [...st.viaturas.values()].filter(v => v.pos);

    // percepção
    const h = Math.floor(st.heat);
    let vendo = 0;
    for (const v of ativas) {
      const d = dist(v.pos, J.pos);
      let ve = d < cfg.ouvido || (d < cfg.raioVisao(h) && (!mundo.temVisao || mundo.temVisao(v.pos, J.pos)));
      if (v.bloqueio) ve = ve && d < 70;
      v.vista = ve; if (ve) vendo++;
    }
    if (vendo) { st.ultimaPos = {x: J.pos.x, z: J.pos.z}; st.ultimaS = jog.s; }

    // modos: calmo -> perseguição <-> evasão -> (escapou) calmo
    if (st.modo === 'calmo') {
      st.cdSpawn -= dt;
      if (vendo) iniciarPerseguicao(out);
    } else if (st.modo === 'perseguicao') {
      st.timerHeat += dt;
      if (st.timerHeat >= cfg.tempoPorHeat) { st.timerHeat = 0; subirHeat(out, 1); }
      st.fuga = Math.max(0, st.fuga - dt * .6);
      if (!vendo && ativas.some(v => !v.bloqueio) && st.tempoModo > 1) { st.modo = 'evasao'; st.tempoModo = 0; evento(out, 'perdeu_visao', {}); }
    } else if (st.modo === 'evasao') {
      if (vendo) { st.modo = 'perseguicao'; st.tempoModo = 0; evento(out, 'reviu', {}); }
      else {
        st.fuga += dt / cfg.tempoFuga(h);
        if (st.fuga >= 1) {
          st.modo = 'calmo'; st.tempoModo = 0; st.fuga = 0; st.prisao = 0; st.timerHeat = 0;
          st.heat = Math.max(1, Math.floor(st.heat) - 1);
          st.cdSpawn = cfg.inicioAutomatico == null ? Infinity : cfg.pausaAposFuga;
          evento(out, 'escapou', {heat: Math.floor(st.heat)});
          for (const v of [...st.viaturas.values()]) remover(out, v.id);
          st.bloqueios = [];
        }
      }
    }

    // primeira viatura aparece sozinha depois de um tempo (corrida noturna)
    if (st.modo === 'calmo' && st.cdSpawn <= 0 && !ativas.length && !out.pedidos.some(p => p.tipo === 'criar_viatura')) {
      spawnAtras(out, jog); st.cdSpawn = cfg.intervaloSpawn;
      iniciarPerseguicao(out);
    }

    // reforços
    if (st.modo === 'perseguicao') {
      st.cdSpawn -= dt;
      const moveis = [...st.viaturas.values()].filter(v => !v.bloqueio).length;
      const quer = cfg.viaturasPorHeat[h];
      if (moveis < quer && st.cdSpawn <= 0) {
        const precisaFrente = cfg.papeisPorHeat[h].includes('frente') && ![...st.viaturas.values()].some(v => !v.bloqueio && T.delta(jog.s, v.s) > 4);
        if (precisaFrente && moveis >= 1) spawnFrente(out, jog); else spawnAtras(out, jog);
        st.cdSpawn = cfg.intervaloSpawn;
      }
      // bloqueio na pista
      st.cdBloqueio -= dt;
      if (h >= cfg.bloqueio.heatMin && st.cdBloqueio <= 0 && !st.bloqueios.length) { montarBloqueio(out, jog); st.cdBloqueio = cfg.bloqueio.intervalo; }
    }
    // bloqueios que ficaram para trás
    for (const b of [...st.bloqueios]) {
      const passou = T.delta(b.s, jog.s);
      if (passou > 25 && !b.furado) { b.furado = true; subirHeat(out, cfg.pontosInfracao.passou_bloqueio); evento(out, 'passou_bloqueio', {}); }
      if (passou > 160 || passou < -cfg.distRemover) { for (const id of b.ids) if (st.viaturas.has(id)) remover(out, id); st.bloqueios.splice(st.bloqueios.indexOf(b), 1); }
    }
    // recolhe quem ficou longe demais sem ver (volta perto depois, fora de vista)
    for (const v of ativas) {
      if (v.bloqueio || v.vista) continue;
      if (Math.abs(T.delta(jog.s, v.s)) > cfg.distRemover && st.viaturas.has(v.id)) { remover(out, v.id); st.cdSpawn = Math.min(st.cdSpawn, 1.5); }
    }

    // papéis
    st.cdPapeis -= dt;
    if (st.cdPapeis <= 0) { distribuirPapeis(jog); st.cdPapeis = .5; }

    // estados individuais: PIT, erro, travada
    const vMaxPol = vMaxJog * (cfg.fatorVelHeat[h] + (dif - .5) * .08);
    const lista = [...st.viaturas.values()].filter(v => v.pos);
    for (const v of lista) {
      if (v.bloqueio) { out.comandos[v.id] = pilotar(v, {parado: true}); continue; }
      v.cdPit -= dt; v.cdErro -= dt; v.erro = Math.max(0, v.erro - dt); v.recuperar = Math.max(0, v.recuperar - dt);
      if (v.estado === 'pit') { v.tempoPit -= dt; if (v.tempoPit <= 0) { v.estado = 'normal'; v.cdPit = cfg.pit.intervalo; } }
      if (v.cdErro <= 0) {
        v.cdErro = lerp(cfg.erro.intervalo[0], cfg.erro.intervalo[1], rnd()) * (1.3 - dif * .6);
        v.erro = cfg.erro.duracao; v.erroLat = (rnd() < .5 ? -1 : 1) * (1.5 + rnd() * 1.5);
      }
      // PIT: viatura com a frente na traseira do jogador, lado a lado, velocidades parecidas
      if (v.estado === 'normal' && v.vista && h >= cfg.pit.heatMin && v.cdPit <= 0 && v.papel !== 'frente') {
        const relS = T.delta(jog.s, v.s), dLat = Math.abs(v.lat - jog.lat);
        if (relS > -4.5 && relS < -1.2 && dLat > 1.2 && dLat < 3.6 && Math.abs(v.v - jog.v) < 6 && jog.v > 12) {
          v.estado = 'pit'; v.tempoPit = cfg.pit.duracao; evento(out, 'pit', {u: v.unidade, id: v.id});
        }
      }
      // travada (bateu no muro, ficou presa): dá ré
      const quer = v.ultimoCmd && v.ultimoCmd.acelerador > .4 && !v.ultimoCmd.re;
      const pertoJogParado = dist(v.pos, J.pos) < cfg.raioPrisao + 2 && jog.vAbs < cfg.velPrisao;
      if (quer && Math.abs(v.v) < 2.5 && !pertoJogParado) v.parado += dt; else v.parado = Math.max(0, v.parado - dt * 2);
      if (v.parado > 1.5) { v.recuperar = 1.3; v.parado = 0; }
    }
    const obst = (mundo.obstaculos || []).filter(o => o && ok(o.pos));
    for (const v of lista) {
      if (v.bloqueio) continue;
      const outros = lista.filter(o => o !== v).map(o => ({pos: o.pos, raio: 2.2, ehViatura: true}));
      if (v.estado !== 'pit' && (v.papel !== 'cola' || h < 2)) outros.push({pos: J.pos, raio: 2.2, ehJogador: true}); // no Heat 1 só segue, não encosta
      const plano = comportamento(v, jog, obst, outros, vMaxPol * (v.vista ? 1 : (Math.abs(T.delta(jog.s, v.s)) > 150 ? 1.08 : 1)));
      const cmd = pilotar(v, plano);
      v.ultimoCmd = cmd; out.comandos[v.id] = cmd;
    }

    // prisão: jogador parado/lento cercado
    if (st.modo === 'perseguicao' || st.modo === 'evasao') {
      const perto = lista.filter(v => dist(v.pos, J.pos) < cfg.raioPrisao).length;
      if (perto && jog.vAbs < cfg.velPrisao) st.prisao += dt * (.3 + .18 * perto);
      else if (perto >= 2 && jog.vAbs < 12) st.prisao += dt * .12;
      else st.prisao = Math.max(0, st.prisao - dt * .4);
      if (st.prisao >= 1) {
        st.prisao = 1; st.modo = 'preso'; evento(out, 'preso', {heat: Math.floor(st.heat)});
        for (const v of lista) out.comandos[v.id] = {acelerador: 0, freio: 1, volante: 0, re: false, alvo: v.pos, velAlvo: 0};
      }
    }
    out.hud = hud(vendo);
    return out;
  }

  function spawnAtras(out, jog) {
    const [a, b] = cfg.distSpawnAtras, s = jog.s - lerp(a, b, rnd());
    const lat = (rnd() * 2 - 1) * T.meiaLargura * .5, p = T.pontoEm(s, lat);
    return novaViatura(out, {x: p.x, z: p.z}, p.tangente, 'cola');
  }
  function spawnFrente(out, jog) {
    const s = jog.s + cfg.distSpawnFrente, p = T.pontoEm(s, (rnd() * 2 - 1) * T.meiaLargura * .4);
    return novaViatura(out, {x: p.x, z: p.z}, p.tangente, 'frente');
  }
  function montarBloqueio(out, jog) {
    const s = T.modS(jog.s + cfg.bloqueio.distancia), mL = T.meiaLargura;
    const vagas = [-mL * .66, 0, mL * .66], buraco = Math.floor(rnd() * 3); // sempre deixa uma brecha
    const id = 'bloq' + st.proxId, ids = [], viaturas = [];
    vagas.forEach((lat, k) => {
      if (k === buraco) return;
      const p = T.pontoEm(s, lat), tg = p.tangente, lado = k < buraco ? 1 : -1;
      const fr = norm(add(mul(tg, .35), mul(direita(tg), lado))); // atravessada na pista
      const v = novaViatura(out, {x: p.x, z: p.z}, fr, 'bloqueio', {bloqueio: true});
      ids.push(v.id); viaturas.push({id: v.id, pos: {x: p.x, z: p.z}, frente: fr});
    });
    st.bloqueios.push({id, s, ids, furado: false});
    out.pedidos.push({tipo: 'criar_bloqueio', id, viaturas, brecha: vagas[buraco]});
    evento(out, 'bloqueio', {id});
  }
  function hud(vendo) {
    return {heat: Math.floor(st.heat), heatFrac: st.heat - Math.floor(st.heat), modo: st.modo, prisao: st.prisao, fuga: st.fuga,
      viaturas: [...st.viaturas.values()].filter(v => !v.bloqueio).length, vendo: vendo || 0};
  }

  return {
    atualizar,
    reiniciar,
    forcarPerseguicao() { const out = {eventos: [], pedidos: []}; iniciarPerseguicao(out); return out.eventos; },
    subirHeat(pontos) { const out = {eventos: [], pedidos: []}; if (st.modo !== 'preso') subirHeat(out, +pontos || 0); return out.eventos; },
    estado() { return {heat: st.heat, modo: st.modo, prisao: st.prisao, fuga: st.fuga,
      viaturas: [...st.viaturas.values()].map(v => ({id: v.id, papel: v.papel, estado: v.estado, vista: !!v.vista, bloqueio: !!v.bloqueio}))}; },
    config: cfg,
  };
}

const PoliciaIA = {criarTrilha, criarCentral, PADRAO, FRASES};
raiz.PoliciaIA = PoliciaIA;
if (typeof module !== 'undefined' && module.exports) module.exports = PoliciaIA;
})(typeof window !== 'undefined' ? window : globalThis);
