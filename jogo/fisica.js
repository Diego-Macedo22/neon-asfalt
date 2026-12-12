/* ============================================================
   ASFALTO NEON — Física dos carros (Claude)
   Modelo "bicicleta" com peso: massa, inércia de giro, pneus com
   limite de aderência, transferência de peso na freada/aceleração,
   tração traseira/dianteira/4x4 e freio de mão para drift.
   O MESMO modelo serve para o jogador e para os rivais: assim os
   rivais também são empurrados, rodam e se recuperam quando batem.

   Só matemática: não desenha nada. Funciona no navegador e no Node.

   CONVENÇÕES (iguais ao jogo)
   - Chão X/Z. heading = ângulo do carro; frente = (sen h, cos h).
   - heading AUMENTA quando o carro vira para a ESQUERDA.
   - volante: -1 (esquerda) … +1 (direita).
   - carro.yawRate = d(heading)/dt (positivo = girando para a esquerda).

   USO
   const P = Fisica.parametros({massa:1300, velMax:58, aceleracao:13.6, aderencia:2.3, tracao:'traseira'});
   const c = Fisica.novoEstado(x, z, heading);
   Fisica.passo(c, {acelerador, freio, volante, freioMao, nitro, re}, dt, P);
   // c.pos, c.vel, c.heading, c.yawRate, c.u (vel. para frente), c.v (lateral), c.slip, c.ax, c.ay
   ============================================================ */
(function (raiz) {
'use strict';
const G = 9.81;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

/* parâmetros do carro (tudo com valor padrão razoável) */
function parametros(o) {
  o = o || {};
  const P = {
    massa: o.massa || 1300,                 // kg
    entreEixos: o.entreEixos || 2.6,        // m
    fracFrente: o.fracFrente == null ? .52 : o.fracFrente, // fração do peso na frente
    alturaCG: o.alturaCG || .5,             // m (mais alto = mais transferência de peso)
    velMax: o.velMax || 55,                 // m/s (sem nitro)
    aceleracao: o.aceleracao || 13,         // m/s² de arrancada
    aderencia: o.aderencia || 2.2,          // μ: aceleração lateral máx ≈ aderencia × 9,81
    freio: o.freio || 22,                   // m/s² de frenagem máxima
    tracao: o.tracao || 'traseira',         // 'traseira' | 'dianteira' | '4x4'
    direcaoMax: o.direcaoMax || .58,        // rad de esterço parado
    direcaoAlta: o.direcaoAlta || .17,       // rad de esterço na velocidade máxima
    rigidez: o.rigidez || 20,               // rigidez dos pneus (multiplica o peso no eixo, por rad)
    biasTraseira: o.biasTraseira || 1.12,   // >1 = traseira agarra mais (estável, sai de frente)
    estabilidade: o.estabilidade == null ? 1 : o.estabilidade, // 0 = sem ajuda, 1 = ajuda de arcade
    arrasto: o.arrasto || .32,              // perda por rolagem/ar fora do acelerador
    reMax: o.reMax || 12,                   // m/s de ré
  };
  P.a = P.entreEixos * (1 - P.fracFrente);  // CG até eixo dianteiro
  P.b = P.entreEixos * P.fracFrente;        // CG até eixo traseiro
  P.inercia = o.inercia || P.massa * P.a * P.b * 1.05; // kg·m²
  return P;
}

function novoEstado(x, z, heading) {
  return {pos: {x: x || 0, z: z || 0}, vel: {x: 0, z: 0}, heading: heading || 0, yawRate: 0,
    esterco: 0, u: 0, v: 0, slip: 0, ax: 0, ay: 0, cargaFrente: .5, patinando: 0};
}

/* esterço máximo (rad) na velocidade u: usado também pela IA para converter ângulo em volante */
function estercoMax(P, u) {
  return lerp(P.direcaoMax, P.direcaoAlta, Math.pow(Math.min(Math.abs(u) / P.velMax, 1), .7));
}

/* força lateral do pneu com saturação suave (tanh) */
function forcaPneu(alfa, rigidez, maximo) {
  if (maximo <= 1e-6) return 0;
  return -maximo * Math.tanh(rigidez * alfa / maximo);
}

/* um passo de física. dt pequeno (1/120 s). entrada: {acelerador 0..1, freio 0..1, volante -1..1, freioMao, nitro (multiplicador ≥1 ou 0), re} */
function passo(c, e, dt, P) {
  const h = c.heading, fx = Math.sin(h), fz = Math.cos(h);
  const rx = -fz, rz = fx;                          // direita do carro
  let u = c.vel.x * fx + c.vel.z * fz;              // para frente
  let v = c.vel.x * rx + c.vel.z * rz;              // para a direita
  let r = -c.yawRate;                               // giro para a direita (rad/s)
  const m = P.massa, L = P.entreEixos;
  const acel = clamp(e.acelerador || 0, 0, 1), freio = clamp(e.freio || 0, 0, 1);
  const mao = !!e.freioMao;
  const nitro = e.nitro > 1 ? e.nitro : 1;
  const uAbs = Math.abs(u);

  // volante: esterço máximo cai com a velocidade (teclado/toque ficam controláveis)
  const fracVel = clamp(uAbs / P.velMax, 0, 1.2);
  const estMax = estercoMax(P, uAbs);
  const alvo = clamp(e.volante || 0, -1, 1) * estMax;
  const taxa = lerp(4.2, 1.6, Math.min(fracVel, 1)) * (Math.abs(alvo) < Math.abs(c.esterco) ? 1.5 : 1); // volta ao centro mais rápido
  c.esterco += clamp(alvo - c.esterco, -taxa * dt, taxa * dt);
  const d = c.esterco;

  // força longitudinal (motor, freio, ré)
  const vTopo = P.velMax * (nitro > 1 ? 1.15 * Math.min(nitro, 1.4) : 1);
  let Fx = 0;
  if (e.re) {
    if (u > .5) Fx -= P.freio * m * Math.max(freio, acel, .6);
    else if (u > -P.reMax) Fx -= m * P.aceleracao * .55 * Math.max(acel, freio, .6);
  } else {
    if (acel > 0 && u < vTopo) Fx += m * P.aceleracao * acel * (nitro > 1 ? 1.85 : 1) * (1 - .78 * clamp(u / vTopo, 0, 1));
    if (freio > 0) Fx -= Math.sign(u || 1) * Math.min(P.freio * m * freio, uAbs * m / dt * .9);
  }
  if (u > vTopo) Fx -= m * 14 * Math.min(1, (u - vTopo) / 4);           // acima do topo (fim do nitro): cai devagar
  if (!acel && !freio && !e.re) Fx -= m * (u * P.arrasto + Math.sign(u) * Math.min(uAbs / dt * .5, 1.1)); // embalo
  if (mao) Fx -= Math.sign(u) * Math.min(m * 2.5, uAbs * m / dt * .5);

  // transferência de peso (suavizada: a carroceria leva um tempinho para "sentar")
  const axAlvo = clamp(Fx / m, -30, 30);
  c.ax = lerp(c.ax, axAlvo, Math.min(1, dt * 8));
  const Ff = m * G * P.b / L - m * c.ax * P.alturaCG / L;
  const Fr = m * G * P.a / L + m * c.ax * P.alturaCG / L;
  const FzF = Math.max(Ff, m * G * .15), FzR = Math.max(Fr, m * G * .15);
  c.cargaFrente = FzF / (FzF + FzR);

  // limites de aderência (elipse de atrito: força de tração come a lateral)
  let muF = P.aderencia * 1.22, muR = muF * P.biasTraseira;   // ×1,22: a curva tanh nunca chega a 100%
  let kR = P.rigidez;
  if (mao) { muR *= .62; kR *= .6; }
  const maxF = muF * FzF, maxR0 = muR * FzR;
  const tracR = P.tracao === 'traseira' ? 1 : P.tracao === '4x4' ? .5 : 0;
  const FxR = Math.abs(Fx) * (Fx > 0 ? tracR : .45);                    // freio ~45% atrás
  const maxR = Math.sqrt(Math.max(maxR0 * maxR0 - FxR * FxR * .8, (maxR0 * .25) ** 2));
  c.patinando = FxR > maxR0 * .9 ? 1 : 0;

  if (uAbs < 2.5 && !mao) {
    // devagar: modelo cinemático (sem dividir por zero), o carro não escorrega
    const t = uAbs / 2.5;
    r = lerp(u * Math.tan(d) / L, r, t * .5);
    v = lerp(0, v, t * .5);
    u += Fx / m * dt;
  } else {
    // ângulos de deriva dos pneus
    const uS = Math.max(uAbs, 2.5) * Math.sign(u || 1);
    const aF = Math.atan2(v + P.a * r, Math.abs(uS)) - d * Math.sign(uS);
    const aR = Math.atan2(v - P.b * r, Math.abs(uS));
    const FyF = forcaPneu(aF, P.rigidez * FzF, maxF);
    const FyR = forcaPneu(aR, kR * FzR, maxR);
    const cosd = Math.cos(d), sind = Math.sin(d);
    const du = (Fx - FyF * sind) / m + v * r;
    const dv = (FyF * cosd + FyR) / m - u * r;
    let dr = (P.a * FyF * cosd - P.b * FyR) / P.inercia;

    // ajuda de estabilidade (arcade): segura giro exagerado se não estiver no freio de mão
    if (P.estabilidade > 0) {
      const rMax = (P.aderencia * G * 1.25) / Math.max(uAbs, 4) + .25;
      if (!mao && Math.abs(r) > rMax) dr -= (r - Math.sign(r) * rMax) * 6 * P.estabilidade;
      // drift: evita rodar de vez (segura entre ~15° e ~50°)
      const beta = Math.atan2(v, uAbs);
      const bLim = mao ? .42 : .5;
      if (Math.abs(beta) > bLim) dr += Math.sign(beta) * (Math.abs(beta) - bLim) * 70 * P.estabilidade;
      // sem volante e sem freio de mão: alinha o carro com o rumo aos poucos
      if (!mao && Math.abs(e.volante || 0) < .05) dr -= r * 1.2 * P.estabilidade;
    }
    u += du * dt; v += dv * dt; r += dr * dt;
    c.ay = dv + u * r;
  }

  if (e.re && u < -P.reMax) u = -P.reMax;
  if (!e.re && u < 0 && acel > 0) u = Math.min(0, u + 12 * dt);       // estava de ré e acelerou: para primeiro
  if (!isFinite(u) || !isFinite(v) || !isFinite(r)) { u = 0; v = 0; r = 0; }

  // integra
  c.yawRate = -r;
  c.heading = h + c.yawRate * dt;
  const nfx = Math.sin(c.heading), nfz = Math.cos(c.heading), nrx = -nfz, nrz = nfx;
  c.vel.x = nfx * u + nrx * v; c.vel.z = nfz * u + nrz * v;
  c.pos.x += c.vel.x * dt; c.pos.z += c.vel.z * dt;
  c.u = u; c.v = v;
  c.slip = Math.atan2(v, Math.max(4, Math.abs(u)));          // >0 = escorregando para a direita
  return c;
}

/* impulso de batida num ponto do carro (para colisões): J = impulso {x,z} em N·s, ponto = onde bateu (mundo) */
function impulso(c, P, J, ponto) {
  c.vel.x += J.x / P.massa; c.vel.z += J.z / P.massa;
  if (ponto) {
    const ox = ponto.x - c.pos.x, oz = ponto.z - c.pos.z;
    c.yawRate += (oz * J.x - ox * J.z) / P.inercia;            // torque em torno do centro
    c.yawRate = clamp(c.yawRate, -6, 6);
  }
}

const Fisica = {parametros, novoEstado, passo, impulso, forcaPneu, estercoMax};
raiz.Fisica = Fisica;
if (typeof module !== 'undefined' && module.exports) module.exports = Fisica;
})(typeof window !== 'undefined' ? window : globalThis);
