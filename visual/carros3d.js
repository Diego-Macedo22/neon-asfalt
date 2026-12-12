/* ============================================================
   ASFALTO NEON — Carros 3D detalhados (Muse, visual)
   Contrato: CONTRATO.md, seção 2.
   window.Carros3D = { criarCarro3D(modelo, opcoes), modelos() }
   Frente do carro = +Z local, centro entre eixos em (0,0,0),
   rodas encostando no chão (y=0). Arte e marcas originais.
   three.js r128 já está na página como THREE. Sem import, offline.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- catálogo de formas (medidas em metros) ---------- */
  /* perfil: [z (frente +), altura] do contorno lateral da carroceria,
     do para-choque traseiro até a ponta do nariz. A cabine é outra
     extrusão, mais estreita, por cima. */
  var MODELOS = {
    falcao: { nome: 'Falcão Hatch', marca: 'Andina', categoria: 'hatch',
      comp: 4.15, larg: 1.82, alt: 1.42, entreEixos: 2.55, raioRoda: 0.34, largRoda: 0.24,
      cor: '#ff8a1e', cor2: '#c24e00', cabineZ: -0.18, cabineComp: 2.05, cabineAlt: 0.52, cabineLarg: 0.80,
      perfil: [[-2.07,0.34],[-2.08,0.72],[-1.92,0.88],[-1.05,0.94],[0.55,0.92],[1.55,0.80],[2.02,0.62],[2.08,0.40],[1.95,0.26],[-1.95,0.24]],
      escapamentos: 1, grade: 'pequena' },
    vetor: { nome: 'Vetor GT', marca: 'Vetor', categoria: 'cupê',
      comp: 4.55, larg: 1.94, alt: 1.30, entreEixos: 2.72, raioRoda: 0.36, largRoda: 0.28,
      cor: '#1e9bff', cor2: '#0b4f9e', cabineZ: -0.32, cabineComp: 1.95, cabineAlt: 0.46, cabineLarg: 0.78,
      perfil: [[-2.27,0.32],[-2.28,0.70],[-2.05,0.86],[-0.9,0.90],[0.75,0.84],[1.75,0.68],[2.22,0.52],[2.28,0.36],[2.1,0.24],[-2.1,0.22]],
      escapamentos: 2, grade: 'larga' },
    kobra: { nome: 'Kobra V8', marca: 'Vandal Motors', categoria: 'muscle',
      comp: 4.82, larg: 2.02, alt: 1.36, entreEixos: 2.88, raioRoda: 0.38, largRoda: 0.32,
      cor: '#e8232e', cor2: '#7d0d16', cabineZ: -0.48, cabineComp: 1.85, cabineAlt: 0.48, cabineLarg: 0.80,
      perfil: [[-2.41,0.34],[-2.42,0.78],[-2.2,0.94],[-0.7,0.96],[1.05,0.92],[2.05,0.84],[2.38,0.70],[2.42,0.42],[2.25,0.26],[-2.25,0.24]],
      escapamentos: 2, grade: 'muscle' },
    aurora: { nome: 'Aurora S9', marca: 'Aurora Dynamics', categoria: 'supercarro',
      comp: 4.62, larg: 2.04, alt: 1.16, entreEixos: 2.78, raioRoda: 0.36, largRoda: 0.32,
      cor: '#9b30ff', cor2: '#3d0a73', cabineZ: -0.10, cabineComp: 1.90, cabineAlt: 0.40, cabineLarg: 0.76,
      perfil: [[-2.31,0.30],[-2.32,0.62],[-2.0,0.78],[-0.6,0.82],[0.95,0.72],[1.95,0.52],[2.28,0.38],[2.3,0.28],[2.05,0.18],[-2.05,0.18]],
      escapamentos: 2, grade: 'baixa', asaPadrao: true },
    soberano: { nome: 'Soberano GT', marca: 'Aveline', categoria: 'esportivo inglês',
      comp: 4.72, larg: 1.96, alt: 1.32, entreEixos: 2.82, raioRoda: 0.37, largRoda: 0.30,
      cor: '#14532d', cor2: '#0a2e1a', cabineZ: -0.42, cabineComp: 1.92, cabineAlt: 0.46, cabineLarg: 0.78,
      perfil: [[-2.36,0.32],[-2.37,0.74],[-2.12,0.90],[-0.8,0.93],[0.85,0.86],[1.85,0.72],[2.3,0.56],[2.37,0.38],[2.18,0.24],[-2.18,0.22]],
      escapamentos: 2, grade: 'oval' },
    atlas: { nome: 'Atlas V8', marca: 'Terranova', categoria: 'SUV grandão',
      comp: 4.95, larg: 2.08, alt: 1.86, entreEixos: 2.95, raioRoda: 0.42, largRoda: 0.32,
      cor: '#334155', cor2: '#111827', cabineZ: -0.22, cabineComp: 2.95, cabineAlt: 0.78, cabineLarg: 0.88,
      perfil: [[-2.47,0.40],[-2.48,0.95],[-2.3,1.08],[-0.6,1.10],[1.25,1.06],[2.15,0.94],[2.44,0.74],[2.48,0.46],[2.3,0.30],[-2.3,0.28]],
      escapamentos: 2, grade: 'suv', suv: true },
    trovao: { nome: 'Trovão 440', marca: 'Vandal Motors', categoria: 'muscle americano',
      comp: 5.05, larg: 2.04, alt: 1.38, entreEixos: 2.98, raioRoda: 0.39, largRoda: 0.34,
      cor: '#f59e0b', cor2: '#7c2d12', cabineZ: -0.55, cabineComp: 1.80, cabineAlt: 0.48, cabineLarg: 0.82,
      perfil: [[-2.52,0.34],[-2.53,0.82],[-2.3,0.98],[-0.8,1.0],[1.15,0.96],[2.2,0.88],[2.5,0.72],[2.53,0.42],[2.35,0.26],[-2.35,0.24]],
      escapamentos: 2, grade: 'muscle', tomadaAr: true },
    agulha: { nome: 'Agulha R', marca: 'Nimbus', categoria: 'hatch esportivo',
      comp: 4.05, larg: 1.84, alt: 1.40, entreEixos: 2.52, raioRoda: 0.35, largRoda: 0.27,
      cor: '#eab308', cor2: '#713f12', cabineZ: -0.22, cabineComp: 1.95, cabineAlt: 0.50, cabineLarg: 0.80,
      perfil: [[-2.02,0.34],[-2.03,0.74],[-1.85,0.90],[-0.95,0.95],[0.55,0.90],[1.5,0.76],[1.97,0.58],[2.03,0.38],[1.9,0.25],[-1.9,0.23]],
      escapamentos: 2, grade: 'pequena' },
    policia: { nome: 'Viatura', marca: 'Andina', categoria: 'polícia',
      comp: 4.72, larg: 1.96, alt: 1.48, entreEixos: 2.82, raioRoda: 0.37, largRoda: 0.29,
      cor: '#f2f5f9', cor2: '#1b2a8f', cabineZ: -0.28, cabineComp: 2.15, cabineAlt: 0.52, cabineLarg: 0.82,
      perfil: [[-2.36,0.34],[-2.37,0.78],[-2.12,0.94],[-0.8,0.97],[0.85,0.90],[1.85,0.76],[2.3,0.60],[2.37,0.40],[2.18,0.26],[-2.18,0.24]],
      escapamentos: 2, grade: 'larga', policia: true },
    trafego_sedan: { nome: 'Sedã de rua', marca: 'Andina', categoria: 'tráfego',
      comp: 4.62, larg: 1.86, alt: 1.44, entreEixos: 2.74, raioRoda: 0.35, largRoda: 0.25,
      cor: '#94a3b8', cor2: '#475569', cabineZ: -0.25, cabineComp: 2.15, cabineAlt: 0.52, cabineLarg: 0.82,
      perfil: [[-2.31,0.34],[-2.32,0.76],[-2.05,0.92],[-0.8,0.95],[0.8,0.88],[1.85,0.72],[2.26,0.56],[2.32,0.38],[2.14,0.25],[-2.14,0.23]],
      escapamentos: 1, grade: 'pequena' },
    trafego_hatch: { nome: 'Hatch de rua', marca: 'Nimbus', categoria: 'tráfego',
      comp: 4.0, larg: 1.78, alt: 1.46, entreEixos: 2.48, raioRoda: 0.33, largRoda: 0.23,
      cor: '#a8a29e', cor2: '#57534e', cabineZ: -0.20, cabineComp: 2.0, cabineAlt: 0.54, cabineLarg: 0.82,
      perfil: [[-2.0,0.34],[-2.01,0.74],[-1.82,0.90],[-0.9,0.94],[0.5,0.90],[1.48,0.74],[1.95,0.56],[2.01,0.38],[1.88,0.25],[-1.88,0.23]],
      escapamentos: 1, grade: 'pequena' },
    trafego_van: { nome: 'Van de entrega', marca: 'Terranova', categoria: 'tráfego',
      comp: 4.9, larg: 2.0, alt: 2.05, entreEixos: 3.0, raioRoda: 0.38, largRoda: 0.28,
      cor: '#cbd5e1', cor2: '#64748b', cabineZ: 1.55, cabineComp: 1.25, cabineAlt: 0.72, cabineLarg: 0.88,
      perfil: [[-2.45,0.38],[-2.46,1.02],[-2.3,1.14],[1.15,1.12],[2.05,0.92],[2.42,0.68],[2.46,0.44],[2.3,0.30],[-2.3,0.28]],
      escapamentos: 1, grade: 'suv', van: true },
    trafego_caminhao: { nome: 'Caminhão baú', marca: 'Terranova', categoria: 'tráfego',
      comp: 6.4, larg: 2.25, alt: 2.85, entreEixos: 3.9, raioRoda: 0.46, largRoda: 0.34,
      cor: '#e2e8f0', cor2: '#334155', cabineZ: 2.35, cabineComp: 1.35, cabineAlt: 0.95, cabineLarg: 0.90,
      perfil: [[-3.2,0.42],[-3.21,1.05],[-3.0,1.18],[1.65,1.16],[2.7,1.0],[3.14,0.74],[3.21,0.48],[3.0,0.32],[-3.0,0.30]],
      escapamentos: 1, grade: 'suv', caminhao: true }
  };
  var ORDEM = ['falcao','vetor','kobra','aurora','soberano','atlas','trovao','agulha',
               'policia','trafego_sedan','trafego_hatch','trafego_van','trafego_caminhao'];

  /* ---------- caches compartilhados (desempenho no celular) ---------- */
  var geoCache = {}, texCache = {};
  function geo(chave, criar) {
    if (!geoCache[chave]) geoCache[chave] = criar();
    return geoCache[chave];
  }
  var MAT = null;
  function materiais() {
    if (MAT) return MAT;
    var T = THREE;
    MAT = {
      pneu: new T.MeshLambertMaterial({ color: 0x14151a }),
      escuro: new T.MeshLambertMaterial({ color: 0x1b1e28 }),
      plastico: new T.MeshLambertMaterial({ color: 0x262b36 }),
      cromo: new T.MeshPhongMaterial({ color: 0xd7dee8, shininess: 85, specular: 0xffffff }),
      aroClaro: new T.MeshPhongMaterial({ color: 0xb9c4d1, shininess: 70, specular: 0x99aabb }),
      aroEscuro: new T.MeshPhongMaterial({ color: 0x2b3038, shininess: 55, specular: 0x667788 }),
      aroDourado: new T.MeshPhongMaterial({ color: 0xc9a24b, shininess: 75, specular: 0xffe9a8 }),
      bau: new T.MeshLambertMaterial({ color: 0xe8ebef }),
      vidroNormal: new T.MeshPhongMaterial({ color: 0x1b2f4a, shininess: 95, specular: 0xaaccff }),
      vidroFume: new T.MeshPhongMaterial({ color: 0x070b14, shininess: 110, specular: 0x8899bb }),
      vidroEspelhado: new T.MeshPhongMaterial({ color: 0x7dd3fc, shininess: 140, specular: 0xffffff }),
      sombra: null, branco: new T.MeshLambertMaterial({ color: 0xf4f6f8 })
    };
    MAT.sombra = new T.MeshBasicMaterial({ map: texturaBrilho(), color: 0x000000,
      transparent: true, opacity: 0.40, depthWrite: false });
    return MAT;
  }
  function texturaCanvas(w, h, desenhar) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    try {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      desenhar(c.getContext('2d'), w, h);
      var t = new THREE.CanvasTexture(c);
      if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
      return t;
    } catch (e) { return null; }
  }
  function texturaBrilho() {
    if (texCache.brilho !== undefined) return texCache.brilho;
    texCache.brilho = texturaCanvas(128, 128, function (g) {
      var gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.45, 'rgba(255,255,255,.45)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
    return texCache.brilho;
  }
  function texturaPlaca(texto) {
    var limpo = String(texto || 'NEON').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'NEON';
    if (texCache['placa:' + limpo]) return texCache['placa:' + limpo];
    var t = texturaCanvas(256, 80, function (g, w, h) {
      g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1b4fa0'; g.fillRect(0, 0, w, 20);
      g.fillStyle = '#fff'; g.font = '700 13px sans-serif';
      g.textAlign = 'center'; g.fillText('BRASIL', w / 2, 15);
      g.fillStyle = '#14161c'; g.font = '900 42px sans-serif';
      g.fillText(limpo, w / 2, 65);
      g.strokeStyle = '#14161c'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4);
    });
    if (t) texCache['placa:' + limpo] = t;
    return t;
  }
  function texturaXadrez() {
    if (texCache.xadrez !== undefined) return texCache.xadrez;
    var t = texturaCanvas(64, 64, function (g) {
      for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) {
        g.fillStyle = (x + y) % 2 ? '#111318' : '#f4f6f8';
        g.fillRect(x * 16, y * 16, 16, 16);
      }
    });
    if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 7); }
    texCache.xadrez = t;
    return t;
  }

  /* ---------- ajudantes de forma ---------- */
  function caixa(pai, w, h, d, mat, x, y, z, rx, ry, rz) {
    var m = new THREE.Mesh(geo('box:' + w.toFixed(3) + ',' + h.toFixed(3) + ',' + d.toFixed(3),
      function () { return new THREE.BoxGeometry(w, h, d); }), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
    pai.add(m); return m;
  }
  function esfera(pai, r, mat, x, y, z, sx, sy, sz, seg) {
    seg = seg || 12;
    var m = new THREE.Mesh(geo('sph:' + r.toFixed(3) + ':' + seg,
      function () { return new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)); }), mat);
    m.position.set(x, y, z); m.scale.set(sx || 1, sy || 1, sz || 1);
    pai.add(m); return m;
  }
  function cilindro(pai, r1, r2, h, mat, x, y, z, rx, ry, rz, seg) {
    seg = seg || 12;
    var m = new THREE.Mesh(geo('cyl:' + r1.toFixed(3) + ',' + r2.toFixed(3) + ',' + h.toFixed(3) + ':' + seg,
      function () { return new THREE.CylinderGeometry(r1, r2, h, seg); }), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
    pai.add(m); return m;
  }
  /* Extrusão do perfil lateral: forma em (z longitudinal, y altura),
     extrudada na largura. Curvas suaves entre os pontos do perfil. */
  function perfilExtrudado(pontos, largura, chanfro, chave) {
    return geo('perfil:' + chave, function () {
      var s = new THREE.Shape();
      s.moveTo(pontos[0][0], pontos[0][1]);
      for (var i = 1; i < pontos.length; i++) {
        var p = pontos[i], ant = pontos[i - 1];
        var mx = (ant[0] + p[0]) / 2, my = (ant[1] + p[1]) / 2;
        if (i === 1) s.lineTo(mx, my);
        s.quadraticCurveTo(ant[0], ant[1], mx, my);
        if (i === pontos.length - 1) s.lineTo(p[0], p[1]);
      }
      s.closePath();
      var profundidade = Math.max(0.1, largura - chanfro * 2);
      var g = new THREE.ExtrudeGeometry(s, {
        depth: profundidade, bevelEnabled: true, bevelThickness: chanfro,
        bevelSize: chanfro * 0.9, bevelSegments: 2, steps: 1, curveSegments: 6
      });
      g.translate(0, 0, -profundidade / 2);
      g.rotateY(-Math.PI / 2); /* forma X -> mundo +Z (frente), extrusão -> X */
      return g;
    });
  }
  function perfilCabine(spec, detalhe) {
    var c = spec.cabineComp / 2, base = spec.perfil[3][1] - 0.06, topo = base + spec.cabineAlt;
    var recuo = spec.suv || spec.van || spec.caminhao ? 0.18 : 0.55;
    var pts = [
      [-c, base], [-c + 0.12, topo - 0.10], [-c + recuo, topo],
      [c - recuo - 0.15, topo], [c - 0.08, base + 0.10], [c, base]
    ];
    return { geo: perfilExtrudado(pts, spec.larg * spec.cabineLarg, 0.09,
      'cabine:' + spec.nome + ':' + detalhe), base: base, topo: topo };
  }

  /* ---------- rodas ---------- */
  var RODAS = {
    padrao:  { nome: 'Aro padrão', raios: 5, mat: 'aroClaro', pneu: 1 },
    estrela: { nome: 'Estrela cromada', raios: 5, mat: 'cromo', pneu: 1, largo: true },
    turbina: { nome: 'Turbina escura', raios: 9, mat: 'aroEscuro', pneu: 1, torcido: true },
    classica:{ nome: 'Clássica dourada', raios: 12, mat: 'aroDourado', pneu: 0.92, fino: true },
    trilha:  { nome: 'Trilha reforçada', raios: 6, mat: 'aroEscuro', pneu: 1.18, cravos: true }
  };
  function fazerRoda(spec, tipo, detalhe, lado) {
    var M = materiais(), cfg = RODAS[tipo] || RODAS.padrao;
    var r = spec.raioRoda, larg = spec.largRoda * (cfg.largo ? 1.12 : 1);
    var giro = new THREE.Group();
    var seg = detalhe === 'medio' ? 14 : 20;
    var pneu = new THREE.Mesh(geo('pneu:' + r.toFixed(3) + ',' + larg.toFixed(3) + ':' + seg + ':' + cfg.pneu,
      function () { return new THREE.CylinderGeometry(r, r, larg, seg); }), M.pneu);
    pneu.rotation.z = Math.PI / 2; giro.add(pneu);
    /* ombro do pneu, para não parecer um disco chapado */
    var ombro = new THREE.Mesh(geo('ombro:' + r.toFixed(3) + ':' + seg, function () {
      return new THREE.TorusGeometry(r * 0.86, r * 0.16, 8, seg);
    }), M.pneu);
    ombro.rotation.y = Math.PI / 2; ombro.scale.z = larg / (r * 0.32) * 0.9; giro.add(ombro);
    var aroR = r * (cfg.fino ? 0.58 : 0.64);
    var aro = new THREE.Mesh(geo('aro:' + aroR.toFixed(3) + ',' + larg.toFixed(3),
      function () { return new THREE.CylinderGeometry(aroR, aroR, larg * 0.72, seg); }), M[cfg.mat]);
    aro.rotation.z = Math.PI / 2; giro.add(aro);
    var n = detalhe === 'medio' ? Math.min(cfg.raios, 6) : cfg.raios;
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2;
      var raio = caixa(giro, larg * 0.8, aroR * 1.72, cfg.fino ? 0.035 : 0.07, M[cfg.mat],
        lado * larg * 0.18, 0, 0, a, 0, cfg.torcido ? 0.35 : 0);
      raio.rotation.order = 'YXZ';
    }
    cilindro(giro, r * 0.20, r * 0.20, larg * 0.9, M.escuro, 0, 0, 0, 0, 0, Math.PI / 2, 10);
    if (cfg.cravos && detalhe !== 'medio') {
      for (var k = 0; k < 12; k++) {
        var ang = k / 12 * Math.PI * 2;
        caixa(giro, larg * 1.02, 0.07, 0.11, M.pneu, 0,
          Math.sin(ang) * r * 0.99, Math.cos(ang) * r * 0.99, -ang, 0, 0);
      }
    }
    return giro;
  }

  /* ---------- detalhes por tipo ---------- */
  function gradeEFrente(g, spec, paint2, detalhe) {
    var M = materiais(), W = spec.larg, frente = spec.comp / 2, y = spec.perfil[6][1] - 0.12;
    if (spec.grade === 'oval') {
      esfera(g, 0.42, M.cromo, 0, y, frente - 0.02, 1.25, 0.62, 0.22, 16);
      esfera(g, 0.36, M.escuro, 0, y, frente + 0.015, 1.18, 0.54, 0.18, 16);
    } else if (spec.grade === 'muscle') {
      caixa(g, W * 0.82, 0.30, 0.10, M.escuro, 0, y + 0.02, frente - 0.01);
      if (detalhe !== 'medio') for (var i = -3; i <= 3; i++)
        caixa(g, 0.045, 0.26, 0.04, M.cromo, i * W * 0.11, y + 0.02, frente + 0.045);
      caixa(g, W * 0.9, 0.09, 0.12, M.cromo, 0, 0.34, frente + 0.01); /* para-choque cromado */
    } else if (spec.grade === 'suv') {
      caixa(g, W * 0.62, 0.42, 0.10, M.escuro, 0, y + 0.08, frente - 0.01);
      caixa(g, W * 0.62, 0.09, 0.05, M.cromo, 0, y + 0.08, frente + 0.045);
      caixa(g, W * 0.92, 0.22, 0.16, M.plastico, 0, 0.38, frente - 0.03);
    } else if (spec.grade === 'baixa') {
      caixa(g, W * 0.72, 0.16, 0.10, M.escuro, 0, 0.34, frente - 0.02);
      caixa(g, W * 0.98, 0.07, 0.34, paint2, 0, 0.20, frente - 0.10); /* splitter */
    } else {
      caixa(g, W * (spec.grade === 'larga' ? 0.66 : 0.5), 0.20, 0.09, M.escuro, 0, y, frente - 0.01);
      caixa(g, W * 0.9, 0.18, 0.14, paint2, 0, 0.34, frente - 0.04);
    }
    if (spec.tomadaAr) { /* capô do muscle americano */
      caixa(g, 0.62, 0.14, 0.85, paint2, 0, spec.perfil[4][1] + 0.05, 1.05);
      caixa(g, 0.5, 0.10, 0.12, M.escuro, 0, spec.perfil[4][1] + 0.07, 1.46);
    }
  }
  function aerofolio(g, spec, tipo, paint2) {
    if (!tipo || tipo === 'none' || spec.van || spec.caminhao || spec.suv) return;
    var M = materiais(), W = spec.larg, z = -spec.comp / 2 + 0.30;
    var alturas = { baixo: 1.02, alto: 1.22, gt: 1.34, duplo: 1.30, rival: 1.28 };
    var y = alturas[tipo] || 1.05, largura = W * (tipo === 'gt' || tipo === 'rival' ? 1.02 : 0.92);
    var asa = function (yy, zz, ww, prof) {
      caixa(g, 0.08, yy - 0.78, 0.30, M.escuro, -ww * 0.34, (yy + 0.78) / 2, zz);
      caixa(g, 0.08, yy - 0.78, 0.30, M.escuro, ww * 0.34, (yy + 0.78) / 2, zz);
      var lamina = caixa(g, ww, 0.06, prof, paint2, 0, yy, zz, -0.18);
      caixa(g, 0.05, 0.28, prof * 1.12, paint2, -ww / 2, yy - 0.07, zz);
      caixa(g, 0.05, 0.28, prof * 1.12, paint2, ww / 2, yy - 0.07, zz);
      return lamina;
    };
    if (tipo === 'duplo') { asa(1.04, z + 0.05, W * 0.9, 0.38); asa(y, z - 0.04, largura, 0.46); }
    else asa(y, z, largura, tipo === 'gt' || tipo === 'rival' ? 0.52 : 0.42);
  }
  function faixas(g, spec, tipo, cab) {
    if (!tipo || tipo === 'none' || spec.van || spec.caminhao) return;
    var M = materiais();
    var mat = tipo === 'xadrez'
      ? new THREE.MeshLambertMaterial({ map: texturaXadrez(), color: 0xffffff })
      : M.branco;
    var topo = spec.perfil[3][1] + 0.015, teto = cab.topo + 0.045;
    var add = function (x, w) {
      /* três trechos acompanhando a altura: porta-malas, teto e capô inclinado */
      caixa(g, w, 0.025, spec.comp * 0.34, mat, x, spec.perfil[2][1] + 0.02, -spec.comp * 0.30);
      caixa(g, w, 0.025, spec.cabineComp * 0.78, mat, x, teto, spec.cabineZ);
      caixa(g, w, 0.025, spec.comp * 0.40, mat, x,
        (spec.perfil[4][1] + spec.perfil[6][1]) / 2 + 0.03, spec.comp * 0.28, 0.20);
    };
    if (tipo === 'dupla') { add(-0.30, 0.32); add(0.30, 0.32); }
    else if (tipo === 'central' || tipo === 'xadrez') add(0, 0.5);
    else if (tipo === 'larga') add(0, 1.02);
    else if (tipo === 'lateral') {
      for (var s = -1; s <= 1; s += 2)
        caixa(g, 0.03, 0.20, spec.comp * 0.8, mat, s * (spec.larg / 2 + 0.012), 0.62, 0);
    }
  }

  /* ---------- montagem ---------- */
  function criarCarro3D(modelo, opcoes) {
    var spec = MODELOS[modelo] || MODELOS.falcao;
    var o = opcoes || {};
    var detalhe = o.detalhe === 'medio' ? 'medio' : 'alto';
    var M = materiais(), T = THREE;
    var g = new T.Group();
    var W = spec.larg, L = spec.comp;
    var paint = new T.MeshPhongMaterial({
      color: new T.Color(o.pintura || spec.cor),
      shininess: o.fosco ? 6 : 62, specular: o.fosco ? 0x111111 : 0x46586c
    });
    var paint2 = new T.MeshPhongMaterial({
      color: new T.Color(o.pintura2 || spec.cor2 || o.pintura || spec.cor),
      shininess: o.fosco ? 6 : 55, specular: 0x3d4a5c
    });
    var vidro = o.vidro === 'fume' ? M.vidroFume
      : o.vidro === 'espelhado' ? M.vidroEspelhado : M.vidroNormal;

    /* sombra falsa + neon embaixo */
    var sombra = new T.Mesh(geo('plano:' + (W * 1.55).toFixed(2) + ',' + (L * 1.16).toFixed(2),
      function () { return new T.PlaneGeometry(W * 1.55, L * 1.16); }), M.sombra);
    sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.025; g.add(sombra);
    var neonMesh = null, neonLight = null;
    if (o.neon || o.arcoiris) {
      neonMesh = new T.Mesh(geo('plano:' + (W * 2.15).toFixed(2) + ',' + (L * 1.38).toFixed(2),
        function () { return new T.PlaneGeometry(W * 2.15, L * 1.38); }),
        new T.MeshBasicMaterial({ map: texturaBrilho(),
          color: new T.Color(o.neon || '#ffffff'), transparent: true, opacity: 0.55,
          blending: T.AdditiveBlending, depthWrite: false }));
      neonMesh.rotation.x = -Math.PI / 2; neonMesh.position.y = 0.045; g.add(neonMesh);
      if (o.luzNeon) {
        neonLight = new T.PointLight(new T.Color(o.neon || '#ffffff'), 0.9, 9);
        neonLight.position.y = 0.5; g.add(neonLight);
      }
    }

    /* carroceria extrudada (curvas, não caixa) */
    var corpo = new T.Mesh(perfilExtrudado(spec.perfil, W, 0.11, 'corpo:' + modelo), paint);
    g.add(corpo);
    /* saias laterais e para-choques */
    caixa(g, W * 0.99, 0.20, L * 0.96, M.plastico, 0, 0.30, 0);
    caixa(g, W * 0.97, 0.30, 0.42, paint2, 0, 0.44, -L / 2 + 0.12);
    if (detalhe !== 'medio') for (var s = -1; s <= 1; s += 2) {
      caixa(g, 0.035, 0.07, L * 0.62, paint2, s * (W / 2 + 0.008), 0.72, -0.1); /* vinco lateral */
      caixa(g, 0.03, 0.045, 0.34, M.escuro, s * (W / 2 + 0.015), 0.86, spec.cabineZ - 0.55); /* maçaneta */
    }

    /* cabine de vidro + teto pintado + colunas */
    var cab = perfilCabine(spec, detalhe);
    var cabine = new T.Mesh(cab.geo, vidro);
    cabine.position.z = spec.cabineZ; g.add(cabine);
    var teto = caixa(g, W * spec.cabineLarg * 0.82, 0.07, spec.cabineComp * 0.72,
      paint, 0, cab.topo + 0.015, spec.cabineZ - 0.05);
    teto.scale.x = 0.96;
    if (spec.suv || spec.van || spec.caminhao) /* rack / friso do teto alto */
      caixa(g, W * 0.7, 0.06, spec.cabineComp * 0.8, M.escuro, 0, cab.topo + 0.07, spec.cabineZ);
    if (spec.van || spec.caminhao) { /* baú atrás da cabine */
      var bauComp = spec.caminhao ? 4.6 : 3.4, bauAlt = spec.caminhao ? 1.85 : 1.55;
      caixa(g, W * 0.96, bauAlt, bauComp, M.bau, 0, 0.55 + bauAlt / 2, -L / 2 + bauComp / 2 + 0.05);
      caixa(g, W * 0.97, 0.16, bauComp, paint2, 0, 0.72, -L / 2 + bauComp / 2 + 0.05);
      if (detalhe !== 'medio') for (var b = 0; b < 4; b++)
        caixa(g, W * 0.97, 0.035, 0.05, M.plastico, 0, 0.95 + b * 0.38, -L / 2 + 0.04);
    }

    /* para-lamas arredondados e caixa de roda escura */
    var eixoZ = spec.entreEixos / 2;
    [[-1, eixoZ], [1, eixoZ], [-1, -eixoZ], [1, -eixoZ]].forEach(function (p) {
      var disco = new T.Mesh(geo('disco:' + spec.raioRoda.toFixed(3), function () {
        return new T.CircleGeometry(spec.raioRoda * 1.22, 18);
      }), M.escuro);
      disco.position.set(p[0] * (W / 2 - 0.015), spec.raioRoda, p[1]);
      disco.rotation.y = p[0] > 0 ? Math.PI / 2 : -Math.PI / 2;
      g.add(disco);
      esfera(g, spec.raioRoda * 1.28, paint, p[0] * (W / 2 - 0.10), spec.raioRoda + 0.10, p[1],
        0.42, 0.72, 1.05, detalhe === 'medio' ? 10 : 14);
    });

    gradeEFrente(g, spec, paint2, detalhe);
    faixas(g, spec, o.faixa, cab);
    aerofolio(g, spec, o.aerofolio || (spec.asaPadrao && !o.aerofolio ? 'baixo' : o.aerofolio), paint2);

    /* retrovisores */
    if (detalhe !== 'medio' || spec.suv || spec.van || spec.caminhao) {
      for (var m = -1; m <= 1; m += 2) {
        caixa(g, 0.20, 0.045, 0.06, M.escuro, m * (W / 2 + 0.06), cab.base + 0.34,
          spec.cabineZ + spec.cabineComp * 0.34);
        caixa(g, 0.07, 0.17, 0.26, paint, m * (W / 2 + 0.17), cab.base + 0.36,
          spec.cabineZ + spec.cabineComp * 0.34);
        caixa(g, 0.02, 0.13, 0.21, M.cromo, m * (W / 2 + 0.21), cab.base + 0.36,
          spec.cabineZ + spec.cabineComp * 0.34);
      }
    }

    /* faróis, lanternas, piscas */
    var headMat = new T.MeshBasicMaterial({ color: 0xfff6cf });
    var tailMat = new T.MeshBasicMaterial({ color: 0x8f1220 });
    var yFarol = spec.perfil[6][1] + 0.10;
    for (var f = -1; f <= 1; f += 2) {
      esfera(g, 0.17, headMat, f * W * 0.34, yFarol, L / 2 - 0.04, 1.45, 0.62, 0.45, 14);
      if (detalhe !== 'medio')
        caixa(g, W * 0.30, 0.045, 0.04, headMat, f * W * 0.30, yFarol + 0.14, L / 2 - 0.01);
      caixa(g, W * 0.34, 0.14, 0.07, tailMat, f * W * 0.28, 0.74, -L / 2 - 0.045);
    }
    if (spec.caminhao || spec.van)
      caixa(g, W * 0.8, 0.10, 0.06, tailMat, 0, 0.55, -L / 2 - 0.05);

    /* escapamentos + chamas do nitro */
    var flames = [], nEsc = spec.escapamentos || 1;
    for (var e = 0; e < nEsc; e++) {
      var ex = nEsc === 1 ? W * 0.30 : (e === 0 ? -W * 0.30 : W * 0.30);
      cilindro(g, 0.07, 0.085, 0.32, M.cromo, ex, 0.30, -L / 2 - 0.10, Math.PI / 2, 0, 0, 10);
      var chama = new T.Mesh(geo('chama', function () { return new T.ConeGeometry(0.17, 1.5, 10); }),
        new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85,
          blending: T.AdditiveBlending, depthWrite: false }));
      chama.rotation.x = -Math.PI / 2;
      chama.position.set(ex, 0.30, -L / 2 - 0.95);
      chama.visible = false; g.add(chama); flames.push(chama);
    }

    /* placa traseira */
    if (o.placa !== null && o.placa !== undefined) {
      var texPlaca = texturaPlaca(o.placa);
      var placa = new T.Mesh(geo('placa', function () { return new T.PlaneGeometry(0.88, 0.28); }),
        texPlaca ? new T.MeshBasicMaterial({ map: texPlaca }) : M.branco);
      placa.position.set(0, 0.50, -L / 2 - 0.16); placa.rotation.y = Math.PI; g.add(placa);
    }

    /* polícia: faixa azul, giroflex e quebra-mato */
    var lightBar = null;
    if (spec.policia) {
      caixa(g, W * 1.005, 0.34, L * 0.72, paint2, 0, 0.62, -0.1);
      caixa(g, 1.18, 0.13, 0.44, M.escuro, 0, cab.topo + 0.10, spec.cabineZ);
      var red = new T.MeshBasicMaterial({ color: 0xff2233 });
      var blue = new T.MeshBasicMaterial({ color: 0x2266ff });
      caixa(g, 0.54, 0.18, 0.42, red, -0.30, cab.topo + 0.15, spec.cabineZ);
      caixa(g, 0.54, 0.18, 0.42, blue, 0.30, cab.topo + 0.15, spec.cabineZ);
      lightBar = { red: red, blue: blue };
      caixa(g, W * 0.7, 0.34, 0.08, M.escuro, 0, 0.48, L / 2 + 0.10);
    }

    /* rodas: dianteiras esterçam, todas giram */
    var wheels = [], steerGroups = [];
    var tipoRoda = RODAS[o.rodas] ? o.rodas : 'padrao';
    [[-1, eixoZ], [1, eixoZ], [-1, -eixoZ], [1, -eixoZ]].forEach(function (p, i) {
      var steer = new T.Group();
      steer.position.set(p[0] * (W / 2 - spec.largRoda / 2 + 0.03), spec.raioRoda, p[1]);
      var giro = fazerRoda(spec, tipoRoda, detalhe, p[0]);
      steer.add(giro); g.add(steer);
      wheels.push(giro);
      if (i < 2) steerGroups.push(steer);
    });

    g.userData = {
      wheels: wheels, steerGroups: steerGroups, flames: flames,
      tailMat: tailMat, headMat: headMat,
      neonMesh: neonMesh, neonLight: neonLight, lightBar: lightBar,
      paintMat: paint,
      dimensoes: {
        comprimento: spec.comp, largura: spec.larg, altura: spec.alt,
        entreEixos: spec.entreEixos, raioRoda: spec.raioRoda
      },
      modelo: modelo in MODELOS ? modelo : 'falcao'
    };
    return g;
  }

  window.Carros3D = {
    criarCarro3D: criarCarro3D,
    modelos: function () { return ORDEM.slice(); },
    /* extras úteis para a garagem e para o Claude preencher a loja */
    catalogo: function () {
      return ORDEM.map(function (id) {
        var s = MODELOS[id];
        return { id: id, nome: s.nome, marca: s.marca, categoria: s.categoria,
          cor: s.cor, cor2: s.cor2,
          dimensoes: { comprimento: s.comp, largura: s.larg, altura: s.alt,
            entreEixos: s.entreEixos, raioRoda: s.raioRoda } };
      });
    },
    rodas: function () {
      return Object.keys(RODAS).map(function (id) { return { id: id, nome: RODAS[id].nome }; });
    }
  };
})();
