/* ============================================================
   ASFALTO NEON — IA dos rivais (Claude)
   Cada rival é um "piloto" que aperta acelerador, freio e volante de
   um carro com a física de verdade (jogo/fisica.js). Por isso batida
   empurra, roda e tira da linha — e o piloto reage: contra-esterça,
   se recupera, dá ré se travou no muro, faz o retorno se ficou de costas.

   Só lógica: não desenha nada. Funciona no navegador e no Node.

   USO
   const piloto = Rivais.criarPiloto({habilidade: .8, agressividade: .5, ladoPreferido: 1, aleatorio});
   // a cada passo de física:
   const cmd = piloto.decidir(dt, eu, mundo);   // -> {acelerador, freio, volante, freioMao, re}
   Fisica.passo(eu, cmd, dt, eu.P);

   eu    = estado do carro (o mesmo objeto da física): {pos, vel, heading, u, v, yawRate, P}
   mundo = {
     trilha,                 // PoliciaIA.criarTrilha(...) (projetar, pontoEm, curvatura, delta, meiaLargura)
     linha(s) -> lateral,    // traçado ideal (opcional, padrão 0 = centro)
     carros: [{pos, vel, u, raio, ehJogador}],   // os outros carros (sem incluir "eu")
     fatorVel,               // multiplicador de velocidade (elástico da corrida), padrão 1
   }
   Convenção: lateral > 0 = direita da pista; volante > 0 = direita.
   ============================================================ */
(function (raiz) {
'use strict';
const G = 9.81;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const angDif = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

function criarPiloto(opc) {
  opc = opc || {};
  const rnd = opc.aleatorio || Math.random;
  const hab = clamp(opc.habilidade == null ? .7 : opc.habilidade, 0, 1);
  const agress = clamp(opc.agressividade == null ? .5 : opc.agressividade, 0, 1);
  const st = {
    dica: null, s: 0, lat: 0,
    modo: 'correr',            // 'correr' | 'recuperar' (ré) | 'retorno'
    tModo: 0, travado: 0, latAlvo: 0, lado: opc.ladoPreferido || (rnd() < .5 ? -1 : 1),
    cdErro: 8 + rnd() * 14, erro: 0, erroTipo: null, cdUltrapassa: 0, alvoUltrapassa: null,
  };
  // quanto da aderência o piloto usa (piloto bom chega perto do limite)
  const usoAderencia = lerp(.8, .96, hab);
  const usoFreio = lerp(.62, .82, hab);

  function velCurva(T, s, u, P, fator) {
    const ader = P.aderencia * G * usoAderencia * (st.erro > 0 && st.erroTipo === 'freia_tarde' ? 1.18 : 1);
    const fr = P.freio * usoFreio;
    const olhar = u * u / (2 * fr) + 15;
    let lim = P.velMax * fator;
    for (let d = 0; d <= olhar; d += 5) {
      const k = Math.max(T.curvatura(s + d, 5), 1e-4);
      const vC = Math.sqrt(ader / k);
      lim = Math.min(lim, Math.sqrt(vC * vC + 2 * fr * Math.max(0, d - 4)));
    }
    return lim;
  }

  function decidir(dt, eu, mundo) {
    const T = mundo.trilha, P = eu.P, mL = T.meiaLargura;
    const pj = T.projetar(eu.pos, st.dica); st.dica = pj.i; st.s = pj.s; st.lat = pj.lateral;
    const tg = pj.tangente, fx = Math.sin(eu.heading), fz = Math.cos(eu.heading);
    const alinh = fx * tg.x + fz * tg.z;                       // 1 = alinhado com a pista, -1 = de costas
    const u = eu.u || 0, uAbs = Math.abs(u);
    st.tModo += dt; st.cdErro -= dt; st.erro = Math.max(0, st.erro - dt); st.cdUltrapassa -= dt;

    // ---------- erros humanos (raros; menos no piloto bom) ----------
    if (st.cdErro <= 0) {
      st.cdErro = lerp(10, 30, hab) * (.6 + rnd() * .8);
      st.erro = .8 + rnd() * .8; st.erroTipo = rnd() < .5 ? 'freia_tarde' : 'abre';
    }

    // ---------- travado, de cara no muro ou de costas: recuperar ----------
    const angPista = angDif(Math.atan2(tg.x, tg.z) - eu.heading);   // >0 = a pista segue à esquerda do nariz
    const lado = Math.sign(angPista) || 1;
    const bico = Math.abs(angPista) > .45 && Math.abs(st.lat) > mL - 2.6 && Math.sign(st.lat) === lado;  // nariz apontado pro muro, colado nele
    // pouco avanço na pista em 1,5 s = travado (mais confiável que olhar só a velocidade)
    st.hist = st.hist || []; st.hist.push(st.s); if (st.hist.length > 90) st.hist.shift();
    const avanco = st.hist.length >= 90 ? T.delta(st.hist[0], st.s) : 99;
    if (st.modo === 'correr' && st.tModo > 1) {
      if (alinh < -.2 && uAbs < 12) { st.modo = 'retorno'; st.tModo = 0; }
      else if ((bico && uAbs < 9) || (avanco < 4 && uAbs < 6)) { st.modo = 'recuperar'; st.tModo = 0; st.hist.length = 0; }
    }
    if (st.modo === 'recuperar') {
      // ré esterçando: o nariz gira de volta para a pista
      if (st.tModo > 2.2 || (st.tModo > .5 && Math.abs(angPista) < .2)) { st.modo = 'correr'; st.tModo = 0; }
      else return {acelerador: 0, freio: 0, volante: lado, freioMao: false, re: true};
    }
    if (st.modo === 'retorno') {
      // de costas: manobra em "U" — ré esterçando, depois frente esterçando, até alinhar
      if (alinh > .6) { st.modo = 'correr'; st.tModo = 0; }
      else {
        const fase = Math.floor(st.tModo / 1.4) % 2;           // alterna ré e frente
        const perto = Math.abs(st.lat) > mL - 2.5;             // perto do muro: começa pela ré
        if ((fase === 0) === perto) return {acelerador: 0, freio: 0, volante: lado, freioMao: false, re: true};
        return {acelerador: .6, freio: 0, volante: -lado, freioMao: false, re: false};
      }
    }

    // ---------- escolher a faixa: traçado ideal, desvio e ultrapassagem ----------
    const fator = mundo.fatorVel || 1;
    let latLinha = (mundo.linha ? mundo.linha(st.s + 12) : 0) * lerp(.55, .95, hab) + st.lado * .7;
    if (st.erro > 0 && st.erroTipo === 'abre') latLinha += st.lado * 2.2;
    let vAlvo = velCurva(T, st.s, Math.max(uAbs, 10), P, fator);
    const lim = mL - 1.6;

    // quem está na frente, perto e na mesma faixa?
    let bloqueio = null;
    for (const o of mundo.carros || []) {
      if (!o || !o.pos) continue;
      const d = T.delta(st.s, o.s != null ? o.s : T.projetar(o.pos, null).s);
      if (d < -4 || d > 32) continue;
      const oLat = o.lat != null ? o.lat : T.projetar(o.pos, null).lateral;
      if (Math.abs(oLat - st.lat) < 2.3 && d > 3) {             // só quem está mesmo na frente (lado a lado não conta)
        if (!bloqueio || d < bloqueio.d) bloqueio = {d, lat: oLat, u: o.u != null ? o.u : 0, o};
      }
    }
    st.dbg = bloqueio ? {d: +bloqueio.d.toFixed(1), lat: +bloqueio.lat.toFixed(1), u: +bloqueio.u.toFixed(1), jog: !!bloqueio.o.ehJogador, ult: st.alvoUltrapassa, vAlvo: +vAlvo.toFixed(1)} : null;
    if (bloqueio) {
      const maisRapido = vAlvo > bloqueio.u + 1;
      if (maisRapido) {
        // escolhe o lado com mais espaço (respeita muro e outros carros)
        if (!st.alvoUltrapassa || st.cdUltrapassa <= 0) {
          const opcoes = [bloqueio.lat - 3.4, bloqueio.lat + 3.4].filter(l => Math.abs(l) < lim);
          let melhor = null;
          for (const l of opcoes) {
            let livre = 1;
            for (const o of mundo.carros || []) {
              if (o === bloqueio.o || !o.pos) continue;
              const d = T.delta(st.s, o.s != null ? o.s : T.projetar(o.pos, null).s);
              const oLat = o.lat != null ? o.lat : T.projetar(o.pos, null).lateral;
              if (d > -6 && d < 30 && Math.abs(oLat - l) < 2.6) livre = 0;
            }
            const custo = Math.abs(l - latLinha) * .3 - livre * 10;
            if (!melhor || custo < melhor.c) melhor = {l, c: custo, livre};
          }
          st.alvoUltrapassa = melhor && melhor.livre ? melhor.l : null; st.cdUltrapassa = .6;
        }
        if (st.alvoUltrapassa != null) latLinha = st.alvoUltrapassa;
        else if (bloqueio.u > 4) vAlvo = Math.min(vAlvo, bloqueio.u + (bloqueio.d > 10 ? 3 : -1)); // sem espaço: espera atrás
        else latLinha = bloqueio.lat + (bloqueio.lat > 0 ? -3.4 : 3.4);   // carro parado na frente: contorna pelo lado mais largo
        // piloto agressivo encosta; os outros mantêm distância de segurança
        if (bloqueio.d < 6 - agress * 3 && bloqueio.u > 4) vAlvo = Math.min(vAlvo, bloqueio.u - 1);
      } else {
        vAlvo = Math.min(vAlvo, Math.max(bloqueio.u + (bloqueio.d - 8) * .5, 4));
      }
    } else st.alvoUltrapassa = null;

    // carro colado do lado: abre espaço em vez de espremer
    for (const o of mundo.carros || []) {
      if (!o || !o.pos) continue;
      const d = T.delta(st.s, o.s != null ? o.s : T.projetar(o.pos, null).s);
      if (Math.abs(d) > 3) continue;                            // só quem está mesmo do lado (na frente é com a ultrapassagem)
      const oLat = o.lat != null ? o.lat : T.projetar(o.pos, null).lateral, gap = st.lat - oLat;
      if (Math.abs(gap) < 3.2) {
        const empurra = (gap >= 0 ? 1 : -1) * (3.4 - Math.abs(gap));
        latLinha = clamp(st.lat + empurra, -lim, lim);
        // e um dos dois cede: quem está atrás alivia um pouco
        if (d > 1.5 && Math.abs(gap) < 2.2) vAlvo = Math.min(vAlvo, Math.max(o.u - 1.5, 6));
        break;
      }
    }
    st.latAlvo = lerp(st.latAlvo, clamp(latLinha, -lim, lim), Math.min(1, dt * 2.5));

    // ---------- volante: persegue um ponto à frente (pure pursuit) ----------
    const olhar = clamp(7 + uAbs * .42, 7, 30);
    const alvo = T.pontoEm(st.s + olhar, st.latAlvo);
    const dx = alvo.x - eu.pos.x, dz = alvo.z - eu.pos.z;
    const ang = angDif(Math.atan2(dx, dz) - eu.heading);       // >0 = alvo à esquerda
    const ld = Math.max(Math.hypot(dx, dz), 3);
    let delta = Math.atan(2 * P.entreEixos * Math.sin(-ang) / ld); // >0 = virar à direita
    const beta = Math.atan2(eu.v || 0, Math.max(uAbs, 4));     // escorregando para a direita (>0)
    delta += beta * lerp(.5, 1, hab);                          // contra-esterço quando a traseira sai
    const estMax = Fisica ? Fisica.estercoMax(P, uAbs) : .3;
    let volante = clamp(delta / estMax, -1, 1);

    // ---------- pedais ----------
    let acelerador = 0, freio = 0;
    const err = vAlvo - u;
    if (err > 0) acelerador = clamp(err * .35 + .3, 0, 1);
    else if (err < -1.2) freio = clamp(-err * .2, 0, 1);
    if (Math.abs(beta) > .18) acelerador *= .4;                // escorregando: alivia o pé
    if (alinh < .5) { acelerador = Math.min(acelerador, .5); } // torto: devagar até alinhar
    return {acelerador, freio, volante, freioMao: false, re: false};
  }

  return {decidir, estado: () => ({modo: st.modo, s: st.s, lat: st.lat, latAlvo: st.latAlvo, erro: st.erro > 0 ? st.erroTipo : null, dbg: st.dbg})};
}

const Fisica = (typeof window !== 'undefined' && window.Fisica) || (typeof require === 'function' ? (() => { try { return require('../jogo/fisica.js'); } catch (e) { return null; } })() : null);
const Rivais = {criarPiloto};
raiz.Rivais = Rivais;
if (typeof module !== 'undefined' && module.exports) module.exports = Rivais;
})(typeof window !== 'undefined' ? window : globalThis);
