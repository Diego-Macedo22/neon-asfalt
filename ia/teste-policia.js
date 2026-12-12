/* Teste da IA da polícia (Claude) — roda no Node, sem navegador:
     node ia/teste-policia.js
   Simula uma pista com curvas, uma física de carro simples, um "jogador robô"
   e as viaturas pilotadas pela IA. Confere se o comportamento faz sentido. */
'use strict';
const P = require('./policia.js');

function semente(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// pista fechada com curvas variadas (~2,3 km)
function pista() {
  const pts = [];
  for (let i = 0; i < 700; i++) {
    const a = i / 700 * Math.PI * 2, r = 340 + 70 * Math.sin(3 * a) + 35 * Math.cos(5 * a + 1);
    pts.push({x: Math.cos(a) * r, z: Math.sin(a) * r});
  }
  return P.criarTrilha(pts, {meiaLargura: 8});
}

// física simples (modelo de bicicleta) — igual para jogador e viaturas
function carro(pos, frente, vMax) { return {pos: {...pos}, frente: {...frente}, v: 0, vMax, aMax: 9, raio: 2.2}; }
function fisica(c, cmd, dt, T) {
  const acel = cmd.re ? -cmd.acelerador * 5 : cmd.acelerador * c.aMax * (1 - Math.max(0, c.v) / c.vMax);
  c.v += (acel - cmd.freio * 14 * Math.sign(c.v) - .02 * c.v) * dt;
  if (!cmd.re && c.v < 0 && cmd.freio > 0) c.v = Math.min(0, c.v + 14 * dt);
  c.v = Math.max(-8, Math.min(c.vMax, c.v));
  const ang = cmd.volante * .55, yaw = c.v * Math.tan(ang) / 2.6;
  const yawMax = 12 / Math.max(Math.abs(c.v), 1), w = Math.max(-yawMax, Math.min(yawMax, yaw)) * dt;
  const f = c.frente, cs = Math.cos(w), sn = Math.sin(w);
  // girar para a direita: direita = (-z, x)
  c.frente = {x: f.x * cs - f.z * sn, z: f.x * sn + f.z * cs};
  c.pos.x += c.frente.x * c.v * dt; c.pos.z += c.frente.z * c.v * dt;
  // muro na beira da pista
  const pr = T.projetar(c.pos, c.dica); c.dica = pr.i;
  if (Math.abs(pr.lateral) > T.meiaLargura) {
    const r = {x: -pr.tangente.z, z: pr.tangente.x}, sg = Math.sign(pr.lateral), lim = (T.meiaLargura - .2) * sg;
    c.pos = {x: pr.ponto.x + r.x * lim, z: pr.ponto.z + r.z * lim}; c.v *= .55; c.bateuMuro = true;
  }
}
function colisoes(carros) {
  const ev = [];
  for (let i = 0; i < carros.length; i++) for (let j = i + 1; j < carros.length; j++) {
    const a = carros[i], b = carros[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), m = a.raio + b.raio;
    if (d < m && d > 1e-6) {
      const nx = dx / d, nz = dz / d, o = (m - d) / 2;
      a.pos.x -= nx * o; a.pos.z -= nz * o; b.pos.x += nx * o; b.pos.z += nz * o;
      const va = a.v, vb = b.v; a.v = va * .85 + vb * .1; b.v = vb * .85 + va * .1;
      ev.push([a, b]);
    }
  }
  return ev;
}
// jogador robô: segue a pista no limite de aderência * habilidade
function roboJogador(J, T, hab, extra) {
  const pr = T.projetar(J.pos, J.dica); J.dica = pr.i;
  const olhar = Math.max(8, J.v * .5);
  let latAlvo = extra.lat == null ? 0 : extra.lat;
  // desvia de carros à frente (como um jogador faria): procura a faixa com mais espaço livre
  const frente = (extra.outros || []).map(c => { const pc = T.projetar(c.pos, c.dica); return {ds: T.delta(pr.s, pc.s), lat: pc.lateral, v: c.v}; })
    .filter(c => c.ds > -2 && c.ds < 70 && c.v < J.v - 2);
  if (frente.length) {
    let melhor = latAlvo, nota = -Infinity;
    for (let l = -T.meiaLargura + 2; l <= T.meiaLargura - 2; l += .5) {
      let folga = Infinity;
      for (const c of frente) folga = Math.min(folga, Math.abs(c.lat - l) + c.ds * .03);
      const n = Math.min(folga, 6) - Math.abs(l - pr.lateral) * .08;
      if (n > nota) { nota = n; melhor = l; }
    }
    latAlvo = melhor;
  }
  const alvo = T.pontoEm(pr.s + olhar, latAlvo);
  const para = {x: alvo.x - J.pos.x, z: alvo.z - J.pos.z}, r = {x: -J.frente.z, z: J.frente.x};
  const ang = Math.atan2(para.x * r.x + para.z * r.z, para.x * J.frente.x + para.z * J.frente.z);
  let vAlvo = J.vMax * hab;
  for (let d = 0; d < J.v * J.v / 18 + 12; d += 6) {
    const k = T.curvatura(pr.s + d), vc = Math.sqrt(11 * hab / Math.max(k, 1e-4));
    vAlvo = Math.min(vAlvo, Math.sqrt(vc * vc + 18 * d));
  }
  if (extra.parar) vAlvo = 0;
  const e = vAlvo - J.v;
  return {acelerador: e > 0 ? Math.min(1, e / 5 + .3) : 0, freio: e < -1 ? Math.min(1, -e / 8) : 0, volante: Math.max(-1, Math.min(1, ang / .55)), re: false};
}

function simular(nome, o) {
  const T = o.trilha || pista(), rnd = semente(o.semente || 7);
  const central = P.criarCentral({trilha: T, dificuldade: o.dif == null ? .5 : o.dif, heatInicial: o.heat || 1, aleatorio: rnd});
  const p0 = T.pontoEm(0, 0);
  const J = carro(p0, p0.tangente, 70); J.v = 30;
  const pol = new Map(), eventos = {}, pedidos = {};
  let fim = null, nan = false, perto30 = 0, amostras = 0, travadas = 0, maxViat = 0, maxHeat = 0, dmin = Infinity;
  const dt = 1 / 60, passos = Math.round(o.segundos / dt);
  let infr = [];
  for (let k = 0; k < passos; k++) {
    const t = k * dt;
    const extra = {parar: o.pararEm != null && t >= o.pararEm, lat: o.ziguezague ? Math.sin(t * .7) * 5 : 0, outros: [...pol.values()]};
    fisica(J, roboJogador(J, T, o.habilidade, extra), dt, T);
    const r = central.atualizar(dt, {
      jogador: {pos: J.pos, vel: {x: J.frente.x * J.v, z: J.frente.z * J.v}, frente: J.frente, velMax: J.vMax},
      viaturas: [...pol.values()].map(c => ({id: c.id, pos: c.pos, vel: {x: c.frente.x * c.v, z: c.frente.z * c.v}, frente: c.frente})),
      infracoes: infr,
    });
    infr = [];
    for (const pd of r.pedidos) {
      pedidos[pd.tipo] = (pedidos[pd.tipo] || 0) + 1;
      if (pd.tipo === 'criar_viatura') { const c = carro(pd.pos, pd.frente, 80); c.id = pd.id; c.v = J.v * .8; pol.set(pd.id, c); }
      if (pd.tipo === 'criar_bloqueio') for (const b of pd.viaturas) { const c = carro(b.pos, b.frente, 80); c.id = b.id; pol.set(b.id, c); }
      if (pd.tipo === 'remover_viatura') pol.delete(pd.id);
    }
    for (const e of r.eventos) eventos[e.tipo] = (eventos[e.tipo] || 0) + 1;
    for (const [id, c] of pol) { const cmd = r.comandos[id]; if (cmd) fisica(c, cmd, dt, T); }
    for (const [a, b] of colisoes([J, ...pol.values()])) if (a === J || b === J) infr.push({tipo: 'batida_policia'});
    for (const c of [J, ...pol.values()]) if (!isFinite(c.pos.x) || !isFinite(c.pos.z) || !isFinite(c.v)) nan = true;
    if (k % 30 === 0) {
      amostras++;
      let dm = Infinity; for (const c of pol.values()) dm = Math.min(dm, Math.hypot(c.pos.x - J.pos.x, c.pos.z - J.pos.z));
      if (dm < 30) perto30++; dmin = Math.min(dmin, dm);
      maxViat = Math.max(maxViat, r.hud.viaturas); maxHeat = Math.max(maxHeat, r.hud.heat);
    }
    if (r.eventos.some(e => e.tipo === 'preso')) { fim = 'PRESO em ' + t.toFixed(1) + 's'; break; }
    if (o.pararNaFuga && r.eventos.some(e => e.tipo === 'escapou')) { fim = 'ESCAPOU em ' + t.toFixed(1) + 's'; break; }
  }
  const est = central.estado();
  const res = {nome, fim: fim || 'fim do tempo (' + o.segundos + 's), modo=' + est.modo, heatMax: maxHeat, viaturasMax: maxViat,
    tempoComPolicia30m: Math.round(100 * perto30 / Math.max(1, amostras)) + '%', eventos, pedidos, nan};
  return res;
}

const cenarios = [
  ['1. Piloto muito bom, Heat 1 (deve conseguir fugir)', {habilidade: 1, heat: 1, segundos: 150, pararNaFuga: true}],
  ['2. Jogador para o carro aos 15s (deve ser preso)', {habilidade: .9, heat: 2, segundos: 60, pararEm: 15}],
  ['3. Piloto médio, Heat 4 (bloqueios, PIT, cerco)', {habilidade: .85, heat: 4, segundos: 120}],
  ['4. Piloto fraco, Heat 3 (polícia deve alcançar)', {habilidade: .7, heat: 3, segundos: 90}],
  ['5. Ziguezague, Heat 5', {habilidade: .9, heat: 5, segundos: 90, ziguezague: true}],
];
module.exports = {simular, pista};
if (require.main !== module) return;
let falhas = 0;
const checar = (cond, msg) => { console.log((cond ? '  ✅ ' : '  ❌ ') + msg); if (!cond) falhas++; };
for (const [nome, o] of cenarios) {
  const r = simular(nome, o);
  console.log('\n' + nome + '\n  resultado: ' + r.fim + ' | heat máx ' + r.heatMax + ' | viaturas máx ' + r.viaturasMax + ' | polícia a <30 m em ' + r.tempoComPolicia30m + ' do tempo');
  console.log('  eventos: ' + JSON.stringify(r.eventos));
  console.log('  pedidos: ' + JSON.stringify(r.pedidos));
  checar(!r.nan, 'sem NaN/infinito');
  if (nome.startsWith('1.')) checar(r.fim.startsWith('ESCAPOU'), 'piloto bom escapa no Heat 1');
  if (nome.startsWith('2.')) checar(r.fim.startsWith('PRESO'), 'quem para é preso');
  if (nome.startsWith('3.')) { checar((r.pedidos.criar_bloqueio || 0) > 0, 'monta bloqueio no Heat 4'); checar(r.viaturasMax >= 3, 'chama reforços'); }
  if (nome.startsWith('4.')) checar(parseInt(r.tempoComPolicia30m) >= 30, 'polícia alcança e fica perto de piloto fraco');
}
// robustez: várias sementes, comportamento aleatório
let nanTotal = 0, excecoes = 0;
for (let s = 1; s <= 12; s++) {
  try { const r = simular('aleatório ' + s, {habilidade: .6 + (s % 5) * .1, heat: 1 + (s % 5), segundos: 50, semente: s, ziguezague: s % 2 === 0, pararEm: s % 3 === 0 ? 30 : null}); if (r.nan) nanTotal++; }
  catch (e) { excecoes++; console.log('  exceção:', e.stack); }
}
console.log('\nRobustez (12 simulações aleatórias)');
checar(!nanTotal && !excecoes, 'sem NaN e sem exceções');
// tabela de dificuldade (informativa): o que acontece com cada tipo de piloto em cada nível
if (process.argv.includes('--tabela')) {
  console.log('\nTabela de dificuldade (120 s de perseguição; 6 simulações por célula)');
  console.log('piloto        | Heat 1     | Heat 2     | Heat 3     | Heat 4     | Heat 5');
  for (const [rot, hab] of [['fraco (70%)', .7], ['médio (85%)', .85], ['bom (100%)', 1]]) {
    const cel = [];
    for (let h = 1; h <= 5; h++) {
      let fuga = 0, preso = 0;
      for (let s = 1; s <= 6; s++) { const r = simular('', {habilidade: hab, heat: h, segundos: 120, semente: 100 + s, pararNaFuga: true}); if (r.fim.startsWith('ESCAPOU')) fuga++; else if (r.fim.startsWith('PRESO')) preso++; }
      cel.push((fuga + 'F ' + preso + 'P').padEnd(10));
    }
    console.log(rot.padEnd(13) + ' | ' + cel.join(' | '));
  }
  console.log('F = escapou, P = preso (o resto continuou em perseguição até o fim)');
}
console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO OK');
process.exit(falhas ? 1 : 0);
