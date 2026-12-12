/* ============================================================
   ASFALTO NEON — Cenário das pistas (Muse, visual)
   Contrato: CONTRATO.md, seção 3.
   window.Cenario3D = { vestirPista(pista, cena, opcoes) ->
     { grupo, atualizar(dt, tempo), aplicarModo(modo), remover() } }
   Amostras aceitas nos dois formatos:
     contrato: {x, y, z, tx, tz, nx, nz, arco, curva}
     jogo atual: {p:{x,y,z}, tan:{x,z}, nor:{x,z}, arc, kappa}
   Regra de colisão: asfalto até meiaLargura, barreira logo depois,
   nada sólido dentro da pista. Arte original, pt-BR, offline.
   ============================================================ */
(function () {
  'use strict';

  function rngSemente(semente) {
    var a = (semente >>> 0) || 123456789;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function normalizarAmostras(pista) {
    var brutas = (pista && pista.amostras) || [];
    return brutas.map(function (s) {
      if (s.p) return { x: s.p.x, y: s.p.y || 0, z: s.p.z,
        tx: s.tan.x, tz: s.tan.z, nx: s.nor.x, nz: s.nor.z,
        arco: s.arc || 0, curva: s.kappa || 0 };
      return { x: s.x, y: s.y || 0, z: s.z, tx: s.tx, tz: s.tz,
        nx: s.nx, nz: s.nz, arco: s.arco || 0, curva: s.curva || 0 };
    });
  }
  function texturaCanvas(w, h, desenhar, repetir) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    try {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      desenhar(c.getContext('2d'), w, h);
      var t = new THREE.CanvasTexture(c);
      if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 4;
      if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    } catch (e) { return null; }
  }

  var TEMAS = {
    costa: { chaoDia: 0xe3c184, chaoNoite: 0x2e2a22, saiaDia: 0xd9bd7e, saiaNoite: 0x27231c,
      barreira: ['#f4f6f8', '#0e9bb5'], zebraDia: ['#f4f6f8', '#ff7a59'],
      zebraNoite: ['#d8f6ff', '#00c2d8'], arvore: 0x2e9e5b, tronco: 0x8a6a45, montanha: 0x5589a8 },
    cidade: { chaoDia: 0x3a4258, chaoNoite: 0x11142a, saiaDia: 0x4a5268, saiaNoite: 0x1a1e33,
      barreira: ['#2a2f45', '#00e5ff'], zebraDia: ['#f4f6f8', '#e33b3b'],
      zebraNoite: ['#00e5ff', '#ff2e9e'], arvore: 0x2f8f57, tronco: 0x6b4a2f, montanha: 0x2c3e5e },
    serra: { chaoDia: 0x2e6b3e, chaoNoite: 0x0a1f13, saiaDia: 0x27592f, saiaNoite: 0x0d2417,
      barreira: ['#f4f6f8', '#e86a17'], zebraDia: ['#f4f6f8', '#c0392b'],
      zebraNoite: ['#ffd166', '#f4f6f8'], arvore: 0x1e5c38, tronco: 0x5a4030, montanha: 0x36586a }
  };
  var PALETA = {
    dia: { ceu: 0x87c5ee, nevoa: 0xbfe0f2, perto: 170, longe: 860,
      hemiCeu: 0xcfe8ff, hemiChao: 0x6a8a5a, hemiInt: 0.82,
      sol: 0xfff2d8, solInt: 1.08, solPos: [180, 260, 90], lampada: 0x8a93a8 },
    noite: { ceu: 0x05071c, nevoa: 0x0a0f2e, perto: 80, longe: 540,
      hemiCeu: 0x2a3766, hemiChao: 0x0b0e18, hemiInt: 0.55,
      sol: 0x9db8ff, solInt: 0.30, solPos: [-140, 220, -90], lampada: 0xffd98a }
  };

  function vestirPista(pista, cena, opcoes) {
    var T = THREE, o = opcoes || {};
    var tema = TEMAS[pista && pista.tema] ? pista.tema : 'costa';
    var th = TEMAS[tema];
    var meia = (pista && pista.meiaLargura) || 7.4;
    var detalhe = o.detalhe === 'medio' ? 'medio' : 'alto';
    var amostras = normalizarAmostras(pista);
    var rng = rngSemente((pista && pista.semente) || 24680);
    var grupo = new T.Group();
    var descartaveis = [];       /* geometrias/materiais/texturas criados aqui */
    var animados = { agua: null, espuma: null, letreiros: [], semaforos: [], mar: null };
    var mats = {};               /* materiais que mudam dia/noite */
    var removido = false;

    function registrar(x) { if (x) descartaveis.push(x); return x; }
    function lambert(cor, extra) {
      var m = new T.MeshLambertMaterial(Object.assign({ color: cor }, extra || {}));
      return registrar(m);
    }
    function basico(cor, extra) {
      var m = new T.MeshBasicMaterial(Object.assign({ color: cor }, extra || {}));
      return registrar(m);
    }

    /* limites do circuito, para mar, montanhas e prédios */
    var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9, somaY = 0;
    amostras.forEach(function (s) {
      minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
      minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z); somaY += s.y;
    });
    if (!amostras.length) { minX = -200; maxX = 200; minZ = -200; maxZ = 200; }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var raio = Math.max(maxX - minX, maxZ - minZ) / 2 + 60;
    var yBase = amostras.length ? somaY / amostras.length : 0;
    function pertoDaPista(x, z, dist) {
      var d2 = dist * dist;
      for (var i = 0; i < amostras.length; i += 4) {
        var dx = amostras[i].x - x, dz = amostras[i].z - z;
        if (dx * dx + dz * dz < d2) return true;
      }
      return false;
    }

    /* ---------- fitas ao longo da pista ---------- */
    function fita(offA, offB, yA, yB, escalaV, corPorVertice) {
      var n = amostras.length, pos = [], uv = [], col = [], idx = [];
      var comprimento = (pista && pista.comprimento) ||
        (n ? amostras[n - 1].arco + 2 : 0);
      for (var i = 0; i <= n; i++) {
        var s = amostras[i % n];
        pos.push(s.x + s.nx * offA, s.y + yA, s.z + s.nz * offA,
                 s.x + s.nx * offB, s.y + yB, s.z + s.nz * offB);
        var v = (i === n ? comprimento : s.arco) / (escalaV || 14);
        uv.push(0, v, 1, v);
        if (corPorVertice) {
          var c = corPorVertice(i);
          col.push(c.r, c.g, c.b, c.r, c.g, c.b);
        }
        if (i < n) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      if (corPorVertice) geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      geo.setIndex(idx); geo.computeVertexNormals();
      return registrar(geo);
    }

    /* ---------- texturas desenhadas em canvas ---------- */
    var texAsfalto = registrar(texturaCanvas(256, 256, function (g, w, h) {
      g.fillStyle = '#3c4048'; g.fillRect(0, 0, w, h);
      var r = rngSemente(42);
      for (var i = 0; i < 2400; i++) {
        g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.16)';
        g.fillRect(r() * w, r() * h, 2, 2);
      }
      g.fillStyle = 'rgba(0,0,0,.18)';
      g.fillRect(w * 0.18, 0, w * 0.16, h); g.fillRect(w * 0.66, 0, w * 0.16, h);
      g.fillStyle = '#f4f6f8'; g.fillRect(6, 0, 7, h); g.fillRect(w - 13, 0, 7, h);
      g.fillStyle = 'rgba(244,246,248,.92)';
      g.fillRect(w / 3 - 3, 20, 6, h * 0.3); g.fillRect(2 * w / 3 - 3, 20, 6, h * 0.3);
    }, true));
    function texBarreira(c1, c2) {
      return registrar(texturaCanvas(128, 64, function (g, w, h) {
        g.fillStyle = c1; g.fillRect(0, 0, w, h); g.fillStyle = c2;
        for (var x = -h; x < w; x += 42) {
          g.beginPath(); g.moveTo(x, h); g.lineTo(x + 21, h);
          g.lineTo(x + 21 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill();
        }
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, h - 7, w, 7);
      }, true));
    }
    var texPredio = registrar(texturaCanvas(128, 256, function (g, w, h) {
      g.fillStyle = '#aebdd0'; g.fillRect(0, 0, w, h);
      var r = rngSemente(777);
      for (var y = 10; y < h - 14; y += 22) for (var x = 10; x < w - 14; x += 22) {
        var acesa = r();
        g.fillStyle = acesa > 0.62 ? '#ffd98a' : (acesa > 0.3 ? '#5d7694' : '#42566e');
        g.fillRect(x, y, 13, 15);
      }
    }, true));
    var texXadrez = registrar(texturaCanvas(128, 128, function (g, w, h) {
      for (var y = 0; y < 4; y++) for (var x = 0; x < 8; x++) {
        g.fillStyle = (x + y) % 2 ? '#111318' : '#f4f6f8';
        g.fillRect(x * 16, y * 32, 16, 32);
      }
    }, true));
    var texBrilho = registrar(texturaCanvas(128, 128, function (g) {
      var gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.4, 'rgba(255,255,255,.45)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }));
    function texLetreiro(palavra, cor) {
      return registrar(texturaCanvas(256, 128, function (g, w, h) {
        g.fillStyle = '#0d0f26'; g.fillRect(0, 0, w, h);
        g.strokeStyle = cor; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
        g.font = '900 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.shadowColor = cor; g.shadowBlur = 18; g.fillStyle = '#ffffff';
        g.fillText(palavra, w / 2, h / 2 + 2);
      }));
    }
    var texAgua = registrar(texturaCanvas(256, 256, function (g, w, h) {
      g.fillStyle = '#1787b8'; g.fillRect(0, 0, w, h);
      var r = rngSemente(314);
      for (var i = 0; i < 130; i++) {
        g.strokeStyle = 'rgba(255,255,255,' + (0.10 + r() * 0.25).toFixed(2) + ')';
        g.lineWidth = 2; g.beginPath();
        var y = r() * h, x = r() * w, comp = 18 + r() * 46;
        g.moveTo(x, y); g.quadraticCurveTo(x + comp / 2, y - 4 - r() * 5, x + comp, y);
        g.stroke();
      }
    }, true));
    if (texAgua) texAgua.repeat.set(10, 10);

    /* ---------- chão, asfalto, zebras, saia e barreira ---------- */
    mats.chao = lambert(th.chaoDia);
    var chao = new T.Mesh(registrar(new T.CircleGeometry(raio + 720, 40)), mats.chao);
    chao.rotation.x = -Math.PI / 2;
    chao.position.set(cx, (tema === 'serra' ? yBase - 10 : -0.14), cz);
    grupo.add(chao);

    if (amostras.length) {
      grupo.add(new T.Mesh(fita(-meia, meia, 0.02, 0.02, 14),
        registrar(new T.MeshLambertMaterial(texAsfalto ? { map: texAsfalto } : { color: 0x3c4048 }))));
      mats.zebra = registrar(new T.MeshLambertMaterial({ vertexColors: true }));
      var corZebra = function (i) {
        return new T.Color(th.zebraDia[Math.floor(i / 5) % 2]);
      };
      var zebraE = new T.Mesh(fita(-meia - 1.05, -meia, 0.03, 0.03, 14, corZebra), mats.zebra);
      var zebraD = new T.Mesh(fita(meia, meia + 1.05, 0.03, 0.03, 14, corZebra), mats.zebra);
      zebraE.userData.ehZebra = zebraD.userData.ehZebra = true;
      grupo.add(zebraE); grupo.add(zebraD);
      mats.saia = lambert(th.saiaDia);
      grupo.add(new T.Mesh(fita(-meia - 10, -meia - 1.05, -2.8, 0, 14), mats.saia));
      grupo.add(new T.Mesh(fita(meia + 1.05, meia + 10, 0, -2.8, 14), mats.saia));
      var matBarreira = registrar(new T.MeshLambertMaterial({
        map: texBarreira(th.barreira[0], th.barreira[1]), side: T.DoubleSide }));
      grupo.add(new T.Mesh(fita(-meia - 1.05, -meia - 1.05, 0.95, 0.02, 7), matBarreira));
      grupo.add(new T.Mesh(fita(meia + 1.05, meia + 1.05, 0.02, 0.95, 7), matBarreira));

      /* calçada (cidade) / calçadão (costa), fora da barreira */
      if (tema === 'cidade' || tema === 'costa') {
        mats.calcada = lambert(tema === 'costa' ? 0xcbb59a : 0x59637a);
        grupo.add(new T.Mesh(fita(-meia - 4.6, -meia - 1.2, 0.06, 0.06, 8), mats.calcada));
        grupo.add(new T.Mesh(fita(meia + 1.2, meia + 4.6, 0.06, 0.06, 8), mats.calcada));
      }

      /* linha de largada xadrez + pórtico com faixa */
      var s0 = amostras[0], rumo = Math.atan2(s0.tx, s0.tz);
      if (texXadrez) texXadrez.repeat.set(3, 1);
      var largada = new T.Mesh(registrar(new T.PlaneGeometry(meia * 2, 3.4)),
        basico(0xffffff, texXadrez ? { map: texXadrez } : {}));
      largada.rotation.x = -Math.PI / 2; largada.rotation.z = -rumo;
      largada.position.set(s0.x, s0.y + 0.045, s0.z); grupo.add(largada);
      var matPoste = lambert(0x2a2f45);
      [-1, 1].forEach(function (lado) {
        var poste = new T.Mesh(registrar(new T.CylinderGeometry(0.28, 0.34, 8.6, 8)), matPoste);
        poste.position.set(s0.x + s0.nx * lado * (meia + 1.8), s0.y + 4.3,
          s0.z + s0.nz * lado * (meia + 1.8));
        grupo.add(poste);
      });
      var texFaixa = registrar(texturaCanvas(1024, 128, function (g, w, h) {
        g.fillStyle = '#141433'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#ff2e7e'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
        g.font = '900 72px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#ffe259'; g.fillText('ASFALTO NEON 3D', w / 2, h / 2 + 4);
      }));
      var faixa = new T.Mesh(registrar(new T.BoxGeometry((meia + 1.8) * 2, 1.9, 0.4)),
        basico(0xffffff, texFaixa ? { map: texFaixa } : {}));
      faixa.position.set(s0.x, s0.y + 8.2, s0.z);
      faixa.rotation.y = rumo + Math.PI / 2;
      grupo.add(faixa);
    }

    /* ---------- montanhas ao fundo ---------- */
    var dummy = new T.Object3D(), corTmp = new T.Color();
    mats.montanha = lambert(th.montanha);
    var nMont = detalhe === 'medio' ? 26 : 42;
    var montanhas = new T.InstancedMesh(
      registrar(new T.ConeGeometry(1, 1, 7)), mats.montanha, nMont);
    for (var mi = 0; mi < nMont; mi++) {
      var ang = mi / nMont * Math.PI * 2 + rng() * 0.12;
      var dist = raio + 430 + rng() * 200, altM = 90 + rng() * 140;
      dummy.position.set(cx + Math.cos(ang) * dist, altM / 2 - 16, cz + Math.sin(ang) * dist);
      dummy.scale.set(150 + rng() * 160, altM, 150 + rng() * 160);
      dummy.rotation.set(0, rng() * 3, 0); dummy.updateMatrix();
      montanhas.setMatrixAt(mi, dummy.matrix);
    }
    grupo.add(montanhas);

    /* ---------- mar e praia (costa) ---------- */
    if (tema === 'costa') {
      mats.mar = registrar(new T.MeshLambertMaterial(
        texAgua ? { map: texAgua, color: 0x9fd8ef } : { color: 0x1e9bc6 }));
      var mar = new T.Mesh(registrar(new T.PlaneGeometry(900, (maxZ - minZ) + 1400)), mats.mar);
      mar.rotation.x = -Math.PI / 2;
      mar.position.set(maxX + 430, -0.04, cz);
      grupo.add(mar); animados.mar = mar; animados.agua = texAgua;
      mats.espuma = basico(0xffffff, { transparent: true, opacity: 0.55, depthWrite: false });
      var espuma = new T.Mesh(registrar(new T.PlaneGeometry(20, (maxZ - minZ) + 900)), mats.espuma);
      espuma.rotation.x = -Math.PI / 2;
      espuma.position.set(maxX + 26, 0.0, cz);
      grupo.add(espuma); animados.espuma = espuma;
      /* guarda-sóis coloridos na areia, fora da pista e fora do mar */
      var nSol = detalhe === 'medio' ? 24 : 46;
      var sois = new T.InstancedMesh(registrar(new T.ConeGeometry(2.1, 0.8, 9)),
        lambert(0xffffff), nSol);
      var paletaSol = [0xff2e7e, 0xffb300, 0x00b4d8, 0x7b1fa2, 0xff6b35, 0x39c26a];
      var colocados = 0, guarda = 0;
      while (colocados < nSol && guarda++ < 600 && amostras.length) {
        var sa = amostras[Math.floor(rng() * amostras.length)];
        var ladoS = rng() < 0.5 ? -1 : 1, offS = ladoS * (meia + 7 + rng() * 24);
        var xs = sa.x + sa.nx * offS, zs = sa.z + sa.nz * offS;
        if (xs > maxX + 14 || pertoDaPista(xs, zs, meia + 4)) continue;
        dummy.position.set(xs, sa.y + 1.75, zs); dummy.scale.set(1, 1, 1);
        dummy.rotation.set((rng() - 0.5) * 0.3, rng() * 3, (rng() - 0.5) * 0.3);
        dummy.updateMatrix(); sois.setMatrixAt(colocados, dummy.matrix);
        sois.setColorAt(colocados, corTmp.setHex(paletaSol[colocados % paletaSol.length]));
        colocados++;
      }
      sois.count = colocados; grupo.add(sois);
    }

    /* ---------- prédios e letreiros (cidade; alguns na costa) ---------- */
    if (tema === 'cidade' || tema === 'costa') {
      mats.predio = registrar(new T.MeshLambertMaterial({
        map: texPredio, emissive: 0x000000, emissiveMap: texPredio }));
      var nPred = tema === 'cidade' ? (detalhe === 'medio' ? 90 : 150)
                                   : (detalhe === 'medio' ? 26 : 44);
      var predios = new T.InstancedMesh(registrar(new T.BoxGeometry(1, 1, 1)), mats.predio, nPred);
      var colocP = 0; guarda = 0;
      while (colocP < nPred && guarda++ < 3200) {
        var xp = cx + (rng() - 0.5) * (raio * 2 + 260);
        var zp = cz + (rng() - 0.5) * (raio * 2 + 260);
        if (tema === 'costa' && xp > maxX + 8) continue;      /* prédio não entra no mar */
        if (pertoDaPista(xp, zp, meia + 30)) continue;
        var wp = 15 + rng() * 17, dp = 15 + rng() * 17, hp = 20 + rng() * 58;
        dummy.position.set(xp, hp / 2 - 0.2, zp);
        dummy.scale.set(wp, hp, dp);
        dummy.rotation.set(0, Math.floor(rng() * 4) * Math.PI / 2, 0);
        dummy.updateMatrix(); predios.setMatrixAt(colocP, dummy.matrix);
        predios.setColorAt(colocP,
          corTmp.setHSL(0.6 + rng() * 0.12, 0.22 + rng() * 0.25, 0.55 + rng() * 0.4));
        colocP++;
      }
      predios.count = colocP; grupo.add(predios);

      var palavras = [['TURBO', '#ff2e9e'], ['NEON', '#00e5ff'], ['V8', '#ffd21e'],
        ['PISTA', '#39ff6a'], ['ÓLEO MAX', '#ff8a1e'], ['RÁPIDO', '#9b30ff'],
        ['HOTEL', '#ff4757'], ['BAR', '#4de8ff'], ['PRAIA', '#2dd4bf'], ['GARAGEM', '#facc15']];
      var nLet = tema === 'cidade' ? 18 : 8;
      for (var li = 0; li < nLet && amostras.length; li++) {
        var sl = amostras[Math.floor(rng() * amostras.length)];
        var ladoL = rng() < 0.5 ? -1 : 1, offL = ladoL * (meia + 13 + rng() * 7);
        var palavra = palavras[li % palavras.length];
        var matLet = basico(0xffffff, { map: texLetreiro(palavra[0], palavra[1]),
          transparent: true });
        var letreiro = new T.Mesh(registrar(new T.PlaneGeometry(11, 5.5)), matLet);
        letreiro.position.set(sl.x + sl.nx * offL, sl.y + 5.4, sl.z + sl.nz * offL);
        if (letreiro.lookAt) letreiro.lookAt(sl.x, sl.y + 4.4, sl.z);
        grupo.add(letreiro);
        animados.letreiros.push({ mat: matLet, fase: rng() * 6.28 });
        var posteL = new T.Mesh(registrar(new T.CylinderGeometry(0.16, 0.2, 5.4, 6)), lambert(0x2a2f45));
        posteL.position.set(letreiro.position.x, sl.y + 2.2, letreiro.position.z);
        grupo.add(posteL);
      }
    }

    /* ---------- semáforos (cidade) ---------- */
    if (tema === 'cidade' && amostras.length) {
      var passoSem = detalhe === 'medio' ? 95 : 64;
      for (var si = 0; si < amostras.length; si += passoSem) {
        var ss = amostras[si], ladoSem = (si / passoSem) % 2 ? 1 : -1;
        var offSem = ladoSem * (meia + 2.6);
        var xs2 = ss.x + ss.nx * offSem, zs2 = ss.z + ss.nz * offSem;
        var posteS = new T.Mesh(registrar(new T.CylinderGeometry(0.12, 0.16, 5.6, 6)), lambert(0x39415c));
        posteS.position.set(xs2, ss.y + 2.8, zs2); grupo.add(posteS);
        var caixaSem = new T.Mesh(registrar(new T.BoxGeometry(0.55, 1.35, 0.4)), lambert(0x14161c));
        caixaSem.position.set(xs2, ss.y + 5.5, zs2);
        caixaSem.rotation.y = Math.atan2(ss.tx, ss.tz) + Math.PI;
        grupo.add(caixaSem);
        var luzes = [];
        [0xff3348, 0xffc21e, 0x2ee66b].forEach(function (corLuz, k) {
          var matLuz = basico(corLuz);
          var esferaLuz = new T.Mesh(registrar(new T.SphereGeometry(0.16, 10, 8)), matLuz);
          esferaLuz.position.set(
            xs2 - ss.tx * 0.24, ss.y + 5.92 - k * 0.42, zs2 - ss.tz * 0.24);
          grupo.add(esferaLuz);
          luzes.push({ mat: matLuz, cor: corLuz });
        });
        animados.semaforos.push({ luzes: luzes, fase: (si / passoSem) % 3 });
      }
    }

    /* ---------- árvores: coqueiros, pinheiros, árvores de rua ---------- */
    var pontosArvore = [];
    for (var ai = 0; ai < amostras.length; ai += 7) {
      if (rng() < 0.42) continue;
      var sa2 = amostras[ai], ladoA = rng() < 0.5 ? -1 : 1;
      var offA = ladoA * (meia + 6 + rng() * 18);
      var xa = sa2.x + sa2.nx * offA, za = sa2.z + sa2.nz * offA;
      if (tema === 'costa' && xa > maxX + 12) continue;    /* não plantar no mar */
      if (pertoDaPista(xa, za, meia + 3.5)) continue;
      pontosArvore.push({ x: xa, z: za, y: sa2.y });
    }
    if (pontosArvore.length) {
      var troncos = new T.InstancedMesh(
        registrar(new T.CylinderGeometry(0.20, 0.34, 1, 6)), lambert(th.tronco), pontosArvore.length);
      var geoCopa = tema === 'serra' ? new T.ConeGeometry(2.3, 7.5, 8)
        : tema === 'costa' ? new T.ConeGeometry(3.2, 1.4, 9)
        : new T.SphereGeometry(2.5, 9, 7);
      var copas = new T.InstancedMesh(registrar(geoCopa), lambert(th.arvore), pontosArvore.length);
      var copas2 = tema === 'serra' || tema === 'costa'
        ? new T.InstancedMesh(registrar(new T.ConeGeometry(
            tema === 'serra' ? 1.7 : 2.4, tema === 'serra' ? 5.2 : 1.1, 8)),
            lambert(th.arvore), pontosArvore.length)
        : null;
      pontosArvore.forEach(function (ponto, i) {
        var altTronco = tema === 'costa' ? 4.8 + rng() * 1.8 : 2.6 + rng() * 1.2;
        var inclina = tema === 'costa' ? (rng() - 0.5) * 0.24 : 0;
        dummy.position.set(ponto.x, ponto.y + altTronco / 2, ponto.z);
        dummy.scale.set(1, altTronco, 1);
        dummy.rotation.set(inclina, rng() * 3, (rng() - 0.5) * 0.14);
        dummy.updateMatrix(); troncos.setMatrixAt(i, dummy.matrix);
        var esc = 0.85 + rng() * 0.7;
        var topoX = ponto.x + Math.sin(inclina) * altTronco * 0.6;
        dummy.position.set(topoX, ponto.y + altTronco + (tema === 'serra' ? 3.1 : 1.1), ponto.z);
        dummy.scale.set(esc, esc, esc); dummy.rotation.set(0, rng() * 3, 0);
        dummy.updateMatrix(); copas.setMatrixAt(i, dummy.matrix);
        copas.setColorAt(i, corTmp.setHSL(0.33 + rng() * 0.06, 0.5, 0.30 + rng() * 0.22));
        if (copas2) {
          dummy.position.y += tema === 'serra' ? 2.6 : 0.55;
          dummy.scale.set(esc * 0.8, esc * 0.8, esc * 0.8);
          dummy.updateMatrix(); copas2.setMatrixAt(i, dummy.matrix);
          copas2.setColorAt(i, corTmp.setHSL(0.34 + rng() * 0.05, 0.52, 0.34 + rng() * 0.2));
        }
      });
      grupo.add(troncos); grupo.add(copas);
      if (copas2) grupo.add(copas2);
    }

    /* ---------- pedras (serra) ---------- */
    if (tema === 'serra' && amostras.length) {
      var nPedras = detalhe === 'medio' ? 40 : 70;
      var pedras = new T.InstancedMesh(
        registrar(new T.DodecahedronGeometry(1.6, 0)), lambert(0x6e7a84), nPedras);
      for (var pi = 0; pi < nPedras; pi++) {
        var sp = amostras[Math.floor(rng() * amostras.length)];
        var ladoP = rng() < 0.5 ? -1 : 1, offP = ladoP * (meia + 5 + rng() * 20);
        var escP = 0.6 + rng() * 1.9;
        dummy.position.set(sp.x + sp.nx * offP, sp.y + escP * 0.5, sp.z + sp.nz * offP);
        dummy.scale.set(escP, escP * 0.75, escP);
        dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
        dummy.updateMatrix(); pedras.setMatrixAt(pi, dummy.matrix);
      }
      grupo.add(pedras);
    }

    /* ---------- postes de luz ---------- */
    if (amostras.length) {
      var indicesPoste = [];
      for (var qi = 0; qi < amostras.length; qi += 26) indicesPoste.push(qi);
      var postes = new T.InstancedMesh(
        registrar(new T.CylinderGeometry(0.13, 0.18, 6.4, 6)), lambert(0x39415c), indicesPoste.length);
      mats.lampada = basico(0x8a93a8);
      var cabecas = new T.InstancedMesh(
        registrar(new T.SphereGeometry(0.34, 8, 6)), mats.lampada, indicesPoste.length);
      indicesPoste.forEach(function (indice, k) {
        var sp2 = amostras[indice], ladoQ = k % 2 ? 1 : -1, offQ = ladoQ * (meia + 2.3);
        var xq = sp2.x + sp2.nx * offQ, zq = sp2.z + sp2.nz * offQ;
        dummy.position.set(xq, sp2.y + 3.2, zq); dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
        postes.setMatrixAt(k, dummy.matrix);
        dummy.position.y = sp2.y + 6.5; dummy.updateMatrix();
        cabecas.setMatrixAt(k, dummy.matrix);
      });
      grupo.add(postes); grupo.add(cabecas);
    }

    /* ---------- céu: estrelas, sol, lua e luzes ---------- */
    var posEstrelas = [], rngEst = rngSemente(99);
    for (var ei = 0; ei < 700; ei++) {
      var aE = rngEst() * Math.PI * 2, eE = Math.acos(rngEst() * 0.92), rE = 1500;
      posEstrelas.push(cx + Math.cos(aE) * Math.sin(eE) * rE,
        Math.cos(eE) * rE + 40, cz + Math.sin(aE) * Math.sin(eE) * rE);
    }
    var geoEstrelas = new T.BufferGeometry();
    geoEstrelas.setAttribute('position', new T.Float32BufferAttribute(posEstrelas, 3));
    registrar(geoEstrelas);
    var estrelas = new T.Points(geoEstrelas, registrar(new T.PointsMaterial({
      color: 0xffffff, size: 2.6, sizeAttenuation: false,
      transparent: true, opacity: 0.9, fog: false })));
    estrelas.visible = false; grupo.add(estrelas);
    function spriteCeu(cor, escala) {
      var sp3 = new T.Sprite(registrar(new T.SpriteMaterial({
        map: texBrilho, color: cor, transparent: true, opacity: 0.95,
        fog: false, depthWrite: false })));
      sp3.scale.set(escala, escala, 1);
      grupo.add(sp3); return sp3;
    }
    var solSprite = spriteCeu(0xffe9a8, 420);
    solSprite.position.set(cx + 520, 430, cz - 620);
    var luaSprite = spriteCeu(0xdfe8ff, 190);
    luaSprite.position.set(cx - 480, 470, cz - 560);
    luaSprite.visible = false;

    var hemi = new T.HemisphereLight(0xcfe8ff, 0x6a8a5a, 0.82); grupo.add(hemi);
    var sol = new T.DirectionalLight(0xfff2d8, 1.08);
    sol.position.set(180, 260, 90); grupo.add(sol);
    grupo.add(new T.AmbientLight(0xffffff, 0.12));

    if (cena && cena.add) cena.add(grupo);

    function aplicarModo(modo) {
      var noite = modo === 'noite';
      var pal = noite ? PALETA.noite : PALETA.dia;
      if (cena) {
        if (!cena.background || !cena.background.setHex) cena.background = new T.Color(pal.ceu);
        else cena.background.setHex(pal.ceu);
        var perto = tema === 'serra' && noite ? 55 : pal.perto;
        var longe = tema === 'serra' ? (noite ? 430 : 700) : pal.longe;
        if (!cena.fog) cena.fog = new T.Fog(pal.nevoa, perto, longe);
        else { cena.fog.color.setHex(pal.nevoa); cena.fog.near = perto; cena.fog.far = longe; }
      }
      hemi.color.setHex(pal.hemiCeu); hemi.groundColor.setHex(pal.hemiChao);
      hemi.intensity = pal.hemiInt;
      sol.color.setHex(pal.sol); sol.intensity = pal.solInt;
      sol.position.set(pal.solPos[0], pal.solPos[1], pal.solPos[2]);
      estrelas.visible = noite; luaSprite.visible = noite; solSprite.visible = !noite;
      if (mats.chao) mats.chao.color.setHex(noite ? th.chaoNoite : th.chaoDia);
      if (mats.saia) mats.saia.color.setHex(noite ? th.saiaNoite : th.saiaDia);
      if (mats.calcada) mats.calcada.color.setHex(
        noite ? 0x23283d : (tema === 'costa' ? 0xcbb59a : 0x59637a));
      if (mats.mar) mats.mar.color.setHex(noite ? 0x14425f : 0x9fd8ef);
      if (mats.espuma) { mats.espuma.opacity = noite ? 0.28 : 0.55;
        animados.espumaBase = noite ? 0.28 : 0.55; }
      if (mats.lampada) mats.lampada.color.setHex(pal.lampada);
      if (mats.predio) mats.predio.emissive.setHex(noite ? 0x8a6a30 : 0x000000);
      if (mats.montanha) {
        mats.montanha.color.setHex(th.montanha);
        if (noite) mats.montanha.color.multiplyScalar(0.38);
      }
      /* zebras neon à noite: recolore os vértices */
      var coresZebra = noite ? th.zebraNoite : th.zebraDia;
      grupo.traverse(function (obj) {
        if (!obj.userData || !obj.userData.ehZebra || !obj.geometry) return;
        var attr = obj.geometry.getAttribute && obj.geometry.getAttribute('color');
        if (!attr) return;
        var c = new T.Color();
        for (var i = 0; i < attr.count; i += 2) {
          c.set(coresZebra[Math.floor((i / 2) / 5) % 2]);
          attr.setXYZ(i, c.r, c.g, c.b);
          attr.setXYZ(i + 1, c.r, c.g, c.b);
        }
        attr.needsUpdate = true;
      });
    }
    aplicarModo(o.modo === 'noite' ? 'noite' : 'dia');

    return {
      grupo: grupo,
      atualizar: function (dt, tempo) {
        if (removido) return;
        var t = typeof tempo === 'number' ? tempo : 0;
        if (animados.agua) {          /* água andando */
          animados.agua.offset.x = (t * 0.014) % 1;
          animados.agua.offset.y = (t * 0.009) % 1;
        }
        if (animados.espuma) {        /* espuma indo e voltando na areia */
          animados.espuma.position.x = maxX + 26 + Math.sin(t * 0.55) * 5;
          animados.espuma.material.opacity =
            (animados.espumaBase || 0.5) + Math.sin(t * 1.1) * 0.08;
        }
        for (var i = 0; i < animados.letreiros.length; i++) {
          var letreiro = animados.letreiros[i];
          letreiro.mat.opacity = 0.86 + Math.sin(t * 2.2 + letreiro.fase) * 0.14;
        }
        for (var j = 0; j < animados.semaforos.length; j++) {
          var sem = animados.semaforos[j];
          var fase = Math.floor(t / 2.4 + sem.fase) % 3;  /* 0 verde, 1 amarelo, 2 vermelho */
          var acesa = fase === 0 ? 2 : fase === 1 ? 1 : 0;
          sem.luzes.forEach(function (luz, k) {
            luz.mat.color.setHex(k === acesa ? luz.cor : 0x1c2027);
          });
        }
      },
      aplicarModo: aplicarModo,
      remover: function () {
        if (removido) return;
        removido = true;
        if (grupo.parent && grupo.parent.remove) grupo.parent.remove(grupo);
        else if (cena && cena.remove) cena.remove(grupo);
        descartaveis.forEach(function (item) {
          if (item && item.dispose) { try { item.dispose(); } catch (e) {} }
        });
        descartaveis.length = 0;
      }
    };
  }

  window.Cenario3D = { vestirPista: vestirPista };
})();
