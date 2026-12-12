/* ============================================================
   ASFALTO NEON — Música (Claude)
   Trilha chiptune (8-bit) sintetizada na hora com Web Audio.
   Sem arquivos de áudio: melodias, acordes e sons são originais
   e gerados por este código.

   COMO USAR NO JOGO
   -----------------
   <script src="musica/musica.js"></script>   (ou cole este arquivo num <script>)

   // 1) Precisa de um toque/clique do jogador antes (regra dos navegadores no celular):
   Musica.iniciar();                       // cria o próprio AudioContext
   // ou, para dividir o contexto com o som do jogo:
   Musica.iniciar({contexto: meuAudioCtx, destino: meuGainDeMusica});

   Musica.tocar('menu');                   // 'menu' | 'corrida' | 'perseguicao'
   Musica.tocar('perseguicao', {intensidade: .3});
   Musica.intensidade(.8);                 // 0..1: liga/desliga camadas aos poucos (use o Heat)
   Musica.efeito('vitoria');               // 'vitoria' | 'preso' | 'heat' | 'largada'
   Musica.volume(.6); Musica.mudo(true);
   Musica.pausar(); Musica.retomar();      // na pausa do jogo
   Musica.parar(1);                        // fade-out de 1 s
   Musica.faixas();                        // lista das faixas
   ============================================================ */
(function (raiz) {
'use strict';

/* ---------- notas e acordes ---------- */
const NOTAS = {C:0,'C#':1,Db:1,D:2,'D#':3,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,'G#':8,Ab:8,A:9,'A#':10,Bb:10,B:11};
function midi(n) {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(n);
  if (!m) throw new Error('Música: nota inválida "' + n + '"');
  return 12 * (+m[2] + 1) + NOTAS[m[1]];
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const TIPOS = {'':[0,4,7], m:[0,3,7], '7':[0,4,7,10], m7:[0,3,7,10], maj7:[0,4,7,11]};
function acorde(nome) {
  const m = /^([A-G][#b]?)(maj7|m7|m|7)?$/.exec(nome);
  if (!m) throw new Error('Música: acorde inválido "' + nome + '"');
  return {raiz: NOTAS[m[1]], int: TIPOS[m[2] || '']};
}
// "A4 - C5 . ..." -> [{passo, midi, dur}] ; nota = ataque, "-" = segura, "." = pausa
function lerMelodia(txt) {
  if (!txt) return [];
  const t = txt.trim().split(/\s+/);
  if (t.length !== 16) throw new Error('Música: compasso precisa de 16 passos, tem ' + t.length + ': ' + txt);
  const out = [];
  t.forEach((tok, i) => {
    if (tok === '-') { if (out.length && out[out.length - 1].fim === i) { out[out.length - 1].dur++; out[out.length - 1].fim++; } return; }
    if (tok === '.') return;
    out.push({passo: i, midi: midi(tok), dur: 1, fim: i + 1});
  });
  return out;
}

/* ---------- geradores de padrões (por compasso de 16 passos) ---------- */
function notaBaixo(raizPc) { let m = 36 + raizPc; if (m >= 43) m -= 12; return m; } // G1..F#2
const BAIXO = {
  menu(a) { const r = notaBaixo(a.raiz);
    return [[0,r,3],[3,r,1],[4,r+12,2],[6,r,2],[8,r,2],[11,r,1],[12,r+12,2],[14,r+7,2]]; },
  oitavas(a) { const r = notaBaixo(a.raiz), o = [];
    for (let i = 0; i < 16; i += 2) o.push([i, (i / 2) % 2 ? r + 12 : r, 2]);
    return o; },
  galope(a) { const r = notaBaixo(a.raiz);
    return [[0,r,2],[2,r,1],[3,r,1],[4,r+12,2],[6,r,1],[7,r,1],[8,r,2],[10,r,1],[11,r,1],[12,r+12,2],[14,r+7,1],[15,r+12,1]]; },
  pulso(a) { const r = notaBaixo(a.raiz), o = [];
    for (let i = 0; i < 16; i++) o.push([i, (i === 6 || i === 14) ? r + 12 : (i === 11 ? r + 7 : r), 1]);
    return o; },
};
const ARPEJO = {
  sobe(a, base) { const t = a.int.slice(0, 3).map(i => base + a.raiz + i); t.push(t[0] + 12);
    const ordem = [0,1,2,3,2,1,0,1, 0,1,2,3,2,1,2,3]; return ordem.map((k, i) => [i, t[k], 1]); },
  pula(a, base) { const t = a.int.slice(0, 3).map(i => base + a.raiz + i);
    const ordem = [0,2,1,2, 0,2,1,2, 0,2,1,2, 0,2,1,2]; return ordem.map((k, i) => [i, t[k] + (i >= 8 ? 12 : 0), 1]); },
};
// bateria: [passo, peça, canal]  canal: bat | chimbal | extra
const BATERIA = {
  menu: () => [[0,'bumbo','bat'],[7,'bumbo','bat'],[8,'bumbo','bat'],[4,'caixa','bat'],[12,'caixa','bat'],
    ...[0,2,4,6,8,10,12].map(p => [p,'chimbal','chimbal']),[14,'aberto','chimbal'],
    ...[1,3,5,7,9,11,13,15].map(p => [p,'chimbal','extra'])],
  rock: () => [[0,'bumbo','bat'],[8,'bumbo','bat'],[10,'bumbo','bat'],[4,'caixa','bat'],[12,'caixa','bat'],
    ...[0,2,4,6,8,10,12,14].map(p => [p,'chimbal','chimbal']),
    ...[1,3,5,7,9,11,13,15].map(p => [p,'chimbal','extra']),[15,'caixa','extra']],
  perseg: () => [[0,'bumbo','bat'],[3,'bumbo','bat'],[6,'bumbo','bat'],[8,'bumbo','bat'],[11,'bumbo','bat'],[14,'bumbo','bat'],
    [4,'caixa','bat'],[12,'caixa','bat'],
    ...[0,2,4,6,8,10,12,14].map(p => [p,'chimbal','chimbal']),
    ...[1,3,5,7,9,11,13,15].map(p => [p,'chimbal','extra']),[13,'caixa','extra'],[15,'caixa','extra']],
};

/* ---------- as faixas (composição original) ---------- */
const sec = (acordes, melodias) => acordes.map((a, i) => ({a, m: melodias ? melodias[i] : null}));
const FAIXAS = {
  menu: {
    nome: 'Garagem Neon', bpm: 112, baixo: 'menu', arpejo: ['sobe', 72], bateria: 'menu',
    timbreLead: .5, repetirDe: 4,
    compassos: [
      ...sec(['Am','F','C','G']),
      ...sec(['Am','F','C','G'], [
        'A4 - C5 - E5 - - - D5 - C5 - D5 - E5 -',
        'F5 - - - E5 - C5 - A4 - - - C5 - - -',
        'G5 - - - E5 - G5 - C6 - - - B5 - G5 -',
        'D5 - - - - - B4 - D5 - G5 - - - - -']),
      ...sec(['Am','F','G','E'], [
        'E5 - A5 - - - G5 - E5 - - - C5 - D5 -',
        'C5 - - - A4 - C5 - F5 - - - E5 - D5 -',
        'D5 - - - B4 - D5 - G5 - - - F5 - D5 -',
        'B4 - - - G#4 - B4 - E5 - - - - - . .']),
    ],
  },
  corrida: {
    nome: 'Asfalto em Chamas', bpm: 148, baixo: 'galope', arpejo: ['pula', 60], bateria: 'rock',
    timbreLead: .25, repetirDe: 4,
    compassos: [
      ...sec(['Em','C','G','D']),
      ...sec(['Em','C','G','D'], [
        'E5 - - - B4 - E5 - G5 - - - F#5 - E5 -',
        'E5 - - - C5 - E5 - G5 - - - - - . .',
        'D5 - - - B4 - D5 - G5 - A5 - B5 - - -',
        'A5 - - - F#5 - - - D5 - E5 - F#5 - - -']),
      ...sec(['Em','C','G','D'], [
        'B5 - - - G5 - - - E5 - G5 - B5 - - -',
        'C6 - - - B5 - G5 - E5 - - - G5 - - -',
        'B5 - A5 - G5 - - - D5 - G5 - B5 - - -',
        'A5 - - - - - - - F#5 - - - D5 - - -']),
      ...sec(['Am','C','D','B7'], [
        'A4 - C5 - E5 - A5 - - - G5 - E5 - - -',
        'G5 - E5 - C5 - E5 - G5 - - - C6 - - -',
        'D6 - - - A5 - F#5 - D5 - F#5 - A5 - - -',
        'D#5 - - - F#5 - - - B5 - - - A5 - F#5 -']),
    ],
  },
  perseguicao: {
    nome: 'Sirene na Avenida', bpm: 162, baixo: 'pulso', arpejo: ['sobe', 62], bateria: 'perseg',
    timbreLead: .125, repetirDe: 0,
    compassos: [
      ...sec(['Dm','Dm','Bb','C'], [
        'D5 . D5 . F5 . D5 . A5 - - - G5 . F5 .',
        'E5 . F5 . E5 . D5 . C5 - - - A4 - - -',
        'D5 . D5 . F5 . D5 . Bb5 - - - A5 . F5 .',
        'G5 - - - E5 - - - C5 - E5 - G5 - - -']),
      ...sec(['Dm','Dm','Gm','A'], [
        'A5 . A5 . G5 . F5 . E5 . F5 . D5 - - -',
        'D5 . F5 . A5 . D6 - - - C6 . A5 . . .',
        'Bb5 - - - G5 - D5 - G5 - A5 - Bb5 - - -',
        'C#6 - - - A5 - E5 - C#5 - E5 - A5 - - -']),
      ...sec(['Bb','C','Dm','Dm','Bb','C','A','A7'], [
        'F5 - - - D5 - F5 - Bb5 - - - A5 - G5 -',
        'E5 - - - C5 - E5 - G5 - - - - - . .',
        'F5 - E5 - D5 - A4 - D5 - F5 - A5 - - -',
        'D6 - - - - - - - A5 - - - - - . .',
        'D6 - - - Bb5 - - - F5 - - - D5 - - -',
        'E6 - - - C6 - - - G5 - - - E5 - - -',
        'C#6 - - - - - - - A5 - - - E5 - - -',
        'A5 . A5 . G5 . G5 . F5 . F5 . E5 . C#5 .']),
    ],
  },
};
// camadas: a partir de qual intensidade cada canal entra
const CAMADAS = {baixo: 0, bat: 0, chimbal: .2, arp: .4, lead: .6, extra: .85};
const VOL = {baixo: .15, arp: .12, lead: .26, extra: .09, bumbo: .65, caixa: .36, chimbal: .09, aberto: .09, prato: .18};

/* ---------- pré-processa uma faixa em eventos por compasso ---------- */
function prepararFaixa(id) {
  const f = FAIXAS[id];
  if (!f) throw new Error('Música: faixa desconhecida "' + id + '"');
  if (f._comp) return f;
  f._comp = f.compassos.map((c, idx) => {
    const a = acorde(c.a), ev = [];
    for (const [p, m, d] of BAIXO[f.baixo](a)) ev.push({passo: p, canal: 'baixo', midi: m, dur: d});
    for (const [p, m, d] of ARPEJO[f.arpejo[0]](a, f.arpejo[1])) ev.push({passo: p, canal: 'arp', midi: m, dur: d});
    for (const n of lerMelodia(c.m)) {
      ev.push({passo: n.passo, canal: 'lead', midi: n.midi, dur: n.dur});
      ev.push({passo: n.passo, canal: 'extra', midi: n.midi - 12, dur: n.dur, dobra: true});
    }
    for (const [p, peca, canal] of BATERIA[f.bateria]()) ev.push({passo: p, canal, peca});
    if (idx % 8 === 0 || idx === f.repetirDe) ev.push({passo: 0, canal: 'extra', peca: 'prato'});
    const porPasso = Array.from({length: 16}, () => []);
    for (const e of ev) porPasso[e.passo].push(e);
    return porPasso;
  });
  return f;
}

/* ---------- motor de som ---------- */
function criarMotor(ctx, destino) {
  const ondas = {};
  function pulso(duty) {
    if (ondas[duty]) return ondas[duty];
    const N = 40, re = new Float32Array(N), im = new Float32Array(N);
    for (let n = 1; n < N; n++) re[n] = 2 * Math.sin(n * Math.PI * duty) / (n * Math.PI);
    return (ondas[duty] = ctx.createPeriodicWave(re, im));
  }
  let ruido = null;
  function bufRuido() {
    if (ruido) return ruido;
    ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = ruido.getChannelData(0); let s = 22222;
    for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
    return ruido;
  }
  function tom(saida, m, t, dur, onda, vol, opc) {
    opc = opc || {};
    const o = ctx.createOscillator(), g = ctx.createGain();
    if (typeof onda === 'number') o.setPeriodicWave(pulso(onda)); else o.type = onda;
    o.frequency.setValueAtTime(hz(m), t);
    if (opc.desliza) o.frequency.exponentialRampToValueAtTime(hz(m + opc.desliza), t + dur);
    const fim = t + dur * (opc.gate || .9);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + .004);
    if (opc.decai) g.gain.setTargetAtTime(vol * opc.decai, t + .01, dur * .5);
    g.gain.setTargetAtTime(0, fim, .018);
    if (dur > .28 && opc.vibrato !== false) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(14, t + .25);
      lfo.connect(lg).connect(o.detune); lfo.start(t); lfo.stop(fim + .2);
    }
    o.connect(g).connect(saida);
    o.start(t); o.stop(fim + .2);
  }
  function bateria(saida, peca, t, escala) {
    const v = VOL[peca] * (escala || 1);
    if (peca === 'bumbo') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .11);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .17);
      o.connect(g).connect(saida); o.start(t); o.stop(t + .2);
      return;
    }
    const src = ctx.createBufferSource(); src.buffer = bufRuido();
    src.playbackRate.value = peca === 'caixa' ? .7 : 1;
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    let dec = .04;
    if (peca === 'caixa') { f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = .7; dec = .13;
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle';
      o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(120, t + .06);
      og.gain.setValueAtTime(v * .9, t); og.gain.exponentialRampToValueAtTime(.001, t + .08);
      o.connect(og).connect(saida); o.start(t); o.stop(t + .1);
    } else if (peca === 'chimbal') { f.type = 'highpass'; f.frequency.value = 7000; dec = .035; }
    else if (peca === 'aberto') { f.type = 'highpass'; f.frequency.value = 6500; dec = .2; }
    else { f.type = 'highpass'; f.frequency.value = 4500; dec = .9; } // prato
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + dec);
    const ofs = Math.random() * .5;
    src.connect(f).connect(g).connect(saida); src.start(t, ofs, dec + .05);
  }

  // uma "sessão" = uma faixa tocando, com seus próprios canais (permite crossfade)
  function criarSessao(id, intensidade) {
    const f = prepararFaixa(id);
    const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(destino);
    const canais = {};
    for (const c in CAMADAS) {
      canais[c] = ctx.createGain();
      canais[c].gain.value = intensidade >= CAMADAS[c] ? 1 : 0;
      canais[c].connect(bus);
    }
    return {id, f, bus, canais, passo: 0, durPasso: 60 / f.bpm / 4, intensidade};
  }
  function tocarPasso(s, t) {
    const f = s.f, n = f._comp.length;
    let idx = Math.floor(s.passo / 16);
    if (idx >= n) idx = f.repetirDe + (idx - n) % (n - f.repetirDe);
    const evs = f._comp[idx][s.passo % 16], dp = s.durPasso;
    for (const e of evs) {
      const saida = s.canais[e.canal];
      if (e.peca) { bateria(saida, e.peca, t); continue; }
      if (e.canal === 'baixo') tom(saida, e.midi, t, e.dur * dp, 'triangle', VOL.baixo, {gate: .85, vibrato: false});
      else if (e.canal === 'arp') tom(saida, e.midi, t, dp, .125, VOL.arp, {gate: .7, vibrato: false});
      else if (e.canal === 'lead') tom(saida, e.midi, t, e.dur * dp, f.timbreLead, VOL.lead, {gate: .92, decai: .7});
      else if (e.dobra) tom(saida, e.midi, t, e.dur * dp, .25, VOL.extra, {gate: .9, decai: .6, vibrato: false});
    }
    s.passo++;
  }
  function intensidade(s, v, tempo) {
    s.intensidade = v;
    const t = ctx.currentTime;
    for (const c in CAMADAS) {
      const g = s.canais[c].gain, alvo = v >= CAMADAS[c] ? 1 : 0;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(alvo, t + (tempo == null ? 1.2 : tempo));
    }
  }
  // efeitos curtos (vinhetas)
  function efeito(saida, nome, t) {
    const b = 60 / 150 / 4;
    if (nome === 'vitoria') {
      ['C5','E5','G5','C6','E6'].forEach((n, i) => tom(saida, midi(n), t + i * b, b, .5, .18, {gate: .9, vibrato: false}));
      const t2 = t + 5 * b;
      ['C6','E6','G6'].forEach(n => tom(saida, midi(n), t2, 1.1, .25, .11, {decai: .5}));
      tom(saida, midi('C3'), t2, 1.1, 'triangle', .2, {vibrato: false});
      bateria(saida, 'prato', t2); bateria(saida, 'bumbo', t2);
    } else if (nome === 'preso') {
      ['D4','C#4','C4','B3'].forEach((n, i) => tom(saida, midi(n), t + i * b * 3, b * 3, .5, .18, {gate: .85, vibrato: false}));
      tom(saida, midi('B3'), t + 12 * b, 1, .5, .16, {desliza: -12});
      tom(saida, midi('D2'), t, 12 * b + 1, 'triangle', .2, {vibrato: false});
      bateria(saida, 'caixa', t + 12 * b); bateria(saida, 'prato', t + 12 * b, .7);
    } else if (nome === 'heat') {
      for (let i = 0; i < 2; i++) { tom(saida, midi('A5'), t + i * .24, .1, .5, .2, {vibrato: false}); tom(saida, midi('E6'), t + i * .24 + .12, .1, .5, .2, {vibrato: false}); }
    } else if (nome === 'largada') {
      tom(saida, midi('C5'), t, .18, .5, .2, {vibrato: false}); tom(saida, midi('C5'), t + .5, .18, .5, .2, {vibrato: false});
      tom(saida, midi('C5'), t + 1, .18, .5, .2, {vibrato: false}); tom(saida, midi('C6'), t + 1.5, .5, .5, .22, {vibrato: false});
    } else throw new Error('Música: efeito desconhecido "' + nome + '"');
  }
  return {criarSessao, tocarPasso, intensidade, efeito};
}

/* ---------- API pública ---------- */
const ADIANTE = .12, TICK = 25;
const M = {
  _ctx: null, _motor: null, _master: null, _fx: null, _sessao: null, _timer: null, _prox: 0,
  _vol: .6, _mudo: false, _pausado: false,

  iniciar(opc) {
    opc = opc || {};
    if (!this._ctx) {
      const AC = raiz.AudioContext || raiz.webkitAudioContext;
      if (!opc.contexto && !AC) return false;
      this._ctx = opc.contexto || new AC();
      const comp = this._ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .15;
      this._master = this._ctx.createGain();
      this._master.gain.value = this._mudo ? 0 : this._vol;
      this._master.connect(comp).connect(opc.destino || this._ctx.destination);
      this._fx = this._ctx.createGain(); this._fx.connect(this._master);
      this._motor = criarMotor(this._ctx, this._master);
    }
    if (this._ctx.state === 'suspended' && this._ctx.resume) this._ctx.resume();
    return true;
  },
  faixas() { return Object.keys(FAIXAS).map(id => ({id, nome: FAIXAS[id].nome, bpm: FAIXAS[id].bpm})); },
  estado() { const s = this._sessao; return {faixa: s ? s.id : null, tocando: !!s && !this._pausado, intensidade: s ? s.intensidade : 0, mudo: this._mudo, volume: this._vol}; },

  tocar(id, opc) {
    opc = opc || {};
    if (!this._ctx && !this.iniciar()) return;
    if (this._sessao && this._sessao.id === id && !opc.reiniciar) { if (opc.intensidade != null) this.intensidade(opc.intensidade); return; }
    const fade = opc.fade == null ? .6 : opc.fade;
    this._soltar(fade);
    const s = this._motor.criarSessao(id, opc.intensidade == null ? 1 : opc.intensidade);
    if (fade > 0) { const t = this._ctx.currentTime; s.bus.gain.setValueAtTime(0, t); s.bus.gain.linearRampToValueAtTime(1, t + fade); }
    this._sessao = s; this._pausado = false;
    this._prox = this._ctx.currentTime + .06;
    this._ligarRelogio();
  },
  parar(fade) { this._soltar(fade == null ? .8 : fade); this._sessao = null; this._desligarRelogio(); },
  intensidade(v) { v = Math.max(0, Math.min(1, +v || 0)); if (this._sessao) this._motor.intensidade(this._sessao, v); },
  efeito(nome) { if (!this._ctx && !this.iniciar()) return; this._motor.efeito(this._fx, nome, this._ctx.currentTime + .02); },
  volume(v) { this._vol = Math.max(0, Math.min(1, +v)); this._rampaMaster(); },
  mudo(b) { this._mudo = !!b; this._rampaMaster(); },
  pausar() { this._pausado = true; if (this._sessao) { const g = this._sessao.bus.gain, t = this._ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .15); } },
  retomar() {
    if (!this._pausado || !this._sessao) { this._pausado = false; return; }
    this._pausado = false; const g = this._sessao.bus.gain, t = this._ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + .3);
    this._prox = t + .05;
  },

  // Renderiza sem tocar (para testes e para conferir volume). Retorna Promise<AudioBuffer>.
  renderizar(id, segundos, intensidade) {
    const OAC = raiz.OfflineAudioContext || raiz.webkitOfflineAudioContext;
    const ctx = new OAC(2, Math.ceil(44100 * segundos), 44100);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .15;
    const master = ctx.createGain(); master.gain.value = .6; master.connect(comp).connect(ctx.destination);
    const motor = criarMotor(ctx, master), s = motor.criarSessao(id, intensidade == null ? 1 : intensidade);
    for (let t = .05; t < segundos; t += s.durPasso) motor.tocarPasso(s, t);
    return ctx.startRendering();
  },
  renderizarEfeito(nome, segundos) {
    const OAC = raiz.OfflineAudioContext || raiz.webkitOfflineAudioContext;
    const ctx = new OAC(2, Math.ceil(44100 * segundos), 44100), g = ctx.createGain(); g.gain.value = .6; g.connect(ctx.destination);
    criarMotor(ctx, g).efeito(g, nome, .02); return ctx.startRendering();
  },

  _rampaMaster() { if (!this._master) return; const t = this._ctx.currentTime, g = this._master.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(this._mudo ? 0 : this._vol, t + .1); },
  _soltar(fade) {
    const s = this._sessao; if (!s) return;
    const t = this._ctx.currentTime, g = s.bus.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + Math.max(.02, fade));
    setTimeout(() => { try { s.bus.disconnect(); } catch (e) {} }, (fade + .5) * 1000);
  },
  _ligarRelogio() {
    if (this._timer) return;
    this._timer = setInterval(() => {
      const s = this._sessao; if (!s || this._pausado) return;
      const agora = this._ctx.currentTime;
      if (this._prox < agora - .2) this._prox = agora + .05; // aba ficou em segundo plano: pula, não acumula
      while (this._prox < agora + ADIANTE) { this._motor.tocarPasso(s, this._prox); this._prox += s.durPasso; }
    }, TICK);
  },
  _desligarRelogio() { clearInterval(this._timer); this._timer = null; },
  _FAIXAS: FAIXAS, _CAMADAS: CAMADAS, _VOL: VOL,
};

raiz.Musica = M;
if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
