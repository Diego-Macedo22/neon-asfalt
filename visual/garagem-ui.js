/* ============================================================
   ASFALTO NEON — Tela da garagem com carrinho (Muse, visual)
   Contrato: CONTRATO.md, seção 4.
   window.GaragemUI = { montar(elementoRaiz, Loja, Carros3D),
                        abrir(), fechar() }
   A tela só conversa com a Loja: não mexe no save direto.
   CSS injetado aqui, classes começando por gar-.
   Funciona com toque, celular de pé e deitado: a prévia 3D e o
   resumo do carrinho ficam grudados no topo no celular.
   ============================================================ */
(function () {
  'use strict';

  var raiz = null, Loja = null, Carros3D = null;
  var aberta = false, abaAtual = 'carros', desinscrever = null;
  var els = {};
  var previa = null;          /* {rend, cena, cam, carro, chave, angulo, raf, ultimo} */
  var mensagem = '';          /* recado depois de pagar / erro */

  function esc(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function dinheiro(v) {
    var n = Math.round(+v || 0);
    return '$' + n.toLocaleString('pt-BR');
  }

  var CSS = [
    '.gar-tela{position:absolute;inset:0;display:none;flex-direction:column;',
    'background:radial-gradient(120% 90% at 50% 0%,#1d2450 0%,#0d1026 62%);',
    'color:#eef2ff;font-family:inherit;overflow:hidden;z-index:30}',
    '.gar-tela.gar-aberta{display:flex}',
    '.gar-topo{display:flex;align-items:center;gap:10px;padding:10px 14px;',
    'background:rgba(10,13,34,.72);border-bottom:1px solid rgba(255,255,255,.14)}',
    '.gar-titulo{font-size:22px;font-weight:900;letter-spacing:.04em;margin:0}',
    '.gar-saldo{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}',
    '.gar-chip{background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.18);',
    'border-radius:999px;padding:5px 12px;font-weight:800;font-size:14px;white-space:nowrap}',
    '.gar-chip b{color:#ffd94d}.gar-chip .gar-rep{color:#7dd3fc}',
    '.gar-corpo{flex:1;display:flex;min-height:0}',
    '.gar-col-previa{width:min(44%,520px);display:flex;flex-direction:column;gap:10px;',
    'padding:12px;min-height:0}',
    '.gar-previa-caixa{position:relative;border-radius:16px;overflow:hidden;',
    'border:1px solid rgba(255,255,255,.22);background:#10142e;flex:1;min-height:190px}',
    '.gar-previa-caixa canvas{width:100%;height:100%;display:block;touch-action:none}',
    '.gar-previa-nome{position:absolute;left:12px;top:10px;font-weight:900;font-size:18px;',
    'text-shadow:0 2px 10px rgba(0,0,0,.8);pointer-events:none}',
    '.gar-previa-nome small{display:block;font-size:13px;font-weight:700;color:#bcd0ff}',
    '.gar-col-lista{flex:1;min-width:0;display:flex;flex-direction:column;min-height:0}',
    '.gar-abas{display:flex;gap:8px;padding:12px 12px 8px;overflow-x:auto;scrollbar-width:none}',
    '.gar-abas::-webkit-scrollbar{display:none}',
    '.gar-aba{flex:0 0 auto;border:1px solid rgba(255,255,255,.22);cursor:pointer;',
    'background:rgba(255,255,255,.08);color:#eef2ff;border-radius:999px;',
    'padding:9px 15px;font-weight:800;font-size:15px;min-height:44px}',
    '.gar-aba.gar-ativa{background:#ff2e7e;border-color:#ff2e7e;color:#fff}',
    '.gar-aba .gar-ponto{color:#ffd94d}',
    '.gar-conteudo{flex:1;overflow-y:auto;padding:4px 12px 16px;-webkit-overflow-scrolling:touch}',
    '.gar-grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}',
    '.gar-cartao{background:rgba(255,255,255,.07);border:2px solid rgba(255,255,255,.14);',
    'border-radius:16px;padding:12px;text-align:left;color:inherit;width:100%;cursor:pointer}',
    '.gar-cartao.gar-editando{border-color:#00e5ff}',
    '.gar-cartao.gar-selecionado{border-color:#39ff6a}',
    '.gar-cartao-foto{height:58px;border-radius:11px;display:flex;align-items:center;',
    'justify-content:center;font-size:30px;margin-bottom:8px}',
    '.gar-cartao-nome{font-weight:900;font-size:17px}',
    '.gar-cartao-marca{font-size:13px;color:#bcd0ff;font-weight:700}',
    '.gar-cartao-desc{font-size:14px;opacity:.85;margin:4px 0 8px}',
    '.gar-barra-linha{display:flex;align-items:center;gap:8px;font-size:11px;',
    'font-weight:800;letter-spacing:.06em;margin:3px 0}',
    '.gar-barra-linha span{width:92px;opacity:.8}',
    '.gar-barra{flex:1;height:8px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden}',
    '.gar-barra i{display:block;height:100%;background:linear-gradient(90deg,#00e5ff,#39ff6a)}',
    '.gar-preco{font-weight:900;color:#ffd94d;margin-top:8px}',
    '.gar-preco .gar-rep{color:#7dd3fc}',
    '.gar-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;',
    'border:0;border-radius:12px;padding:11px 16px;font-weight:900;font-size:15px;',
    'cursor:pointer;min-height:46px;background:rgba(255,255,255,.12);color:#eef2ff}',
    '.gar-btn:disabled{opacity:.45;cursor:default}',
    '.gar-btn.gar-primario{background:#22c55e;color:#06130a}',
    '.gar-btn.gar-perigo{background:rgba(255,71,87,.18);color:#ffb3ab}',
    '.gar-cartao .gar-btn{width:100%;margin-top:10px}',
    '.gar-itens{display:flex;flex-wrap:wrap;gap:10px}',
    '.gar-item{border:2px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);',
    'color:#eef2ff;border-radius:14px;padding:10px 13px;min-height:52px;cursor:pointer;',
    'font-weight:800;font-size:15px;display:flex;align-items:center;gap:9px}',
    '.gar-item.gar-usando{border-color:#00e5ff;background:rgba(0,229,255,.16)}',
    '.gar-item .gar-amostra{width:26px;height:26px;border-radius:50%;flex:0 0 auto;',
    'border:2px solid rgba(255,255,255,.5)}',
    '.gar-item .gar-item-preco{color:#ffd94d;font-size:13px}',
    '.gar-item .gar-tem{color:#39ff6a}',
    '.gar-nota{opacity:.85;font-size:14px;margin:8px 0}',
    '.gar-melhoria{display:flex;align-items:center;gap:12px;padding:12px;',
    'background:rgba(255,255,255,.07);border-radius:14px;margin-bottom:10px}',
    '.gar-melhoria-info{flex:1;min-width:0}.gar-melhoria-info small{display:block;opacity:.8}',
    '.gar-pips{letter-spacing:3px;color:rgba(255,255,255,.25);font-size:18px}',
    '.gar-pips .gar-on{color:#ffd94d}.gar-pips .gar-novo{color:#00e5ff}',
    '.gar-passo{display:flex;align-items:center;gap:8px}',
    '.gar-passo button{width:46px;height:46px;border-radius:12px;border:0;cursor:pointer;',
    'background:rgba(255,255,255,.14);color:#fff;font-size:22px;font-weight:900}',
    '.gar-passo button:disabled{opacity:.4}',
    '.gar-passo small{min-width:82px;text-align:center;font-weight:800}',
    '.gar-placa{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:6px}',
    '.gar-placa input{font:inherit;font-weight:900;letter-spacing:.18em;text-transform:uppercase;',
    'background:#f4f6f8;color:#14161c;border:3px solid #14161c;border-radius:8px;',
    'padding:9px 12px;width:170px;text-align:center;font-size:18px}',
    '.gar-carrinho{background:rgba(10,13,34,.78);border:1px solid rgba(255,255,255,.18);',
    'border-radius:16px;padding:12px}',
    '.gar-carrinho h3{margin:0 0 8px;font-size:17px}',
    '.gar-carrinho-item{display:flex;align-items:center;gap:8px;padding:7px 0;',
    'border-bottom:1px dashed rgba(255,255,255,.16);font-weight:700}',
    '.gar-carrinho-item span{flex:1;min-width:0}',
    '.gar-carrinho-item button{width:40px;height:40px;border-radius:10px;border:0;cursor:pointer;',
    'background:rgba(255,71,87,.2);color:#ffb3ab;font-weight:900;font-size:16px}',
    '.gar-total{display:flex;justify-content:space-between;font-size:19px;font-weight:900;padding:10px 0 2px}',
    '.gar-falta{color:#ff9b9b;font-weight:800;margin:4px 0}',
    '.gar-recado{font-weight:800;margin:6px 0;color:#7CFC9A}',
    '.gar-acoes{display:flex;gap:10px;margin-top:10px;flex-wrap:wrap}',
    '.gar-acoes .gar-btn{flex:1}',
    '.gar-mini{display:none}',
    /* celular de pé: prévia grudada no topo, lista rolando embaixo */
    '@media (max-width:760px){',
    '.gar-corpo{flex-direction:column}',
    '.gar-col-previa{width:auto;padding:10px 12px 4px;flex:0 0 auto}',
    '.gar-previa-caixa{flex:none;height:31vh;min-height:170px}',
    '.gar-carrinho{display:none}',
    '.gar-mini{display:flex;align-items:center;gap:10px;background:rgba(10,13,34,.85);',
    'border:1px solid rgba(255,255,255,.2);border-radius:14px;padding:8px 10px;font-weight:800}',
    '.gar-mini span{flex:1;min-width:0}.gar-mini small{color:#ff9b9b}',
    '.gar-grade{grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}',
    '.gar-titulo{font-size:19px}}',
    /* celular deitado: prévia à esquerda, sem tapar o carrinho */
    '@media (max-height:500px) and (orientation:landscape){',
    '.gar-col-previa{width:42%;padding:8px}',
    '.gar-previa-caixa{min-height:120px}',
    '.gar-carrinho{padding:8px}.gar-topo{padding:6px 12px}}'
  ].join('');

  function montar(elementoRaiz, loja, carros3d) {
    raiz = elementoRaiz; Loja = loja; Carros3D = carros3d;
    if (!raiz || !Loja) return;
    if (typeof document !== 'undefined' && !document.getElementById('gar-estilo')) {
      var estilo = document.createElement('style');
      estilo.id = 'gar-estilo'; estilo.textContent = CSS;
      (document.head || raiz).appendChild(estilo);
    }
    raiz.innerHTML =
      '<div class="gar-tela" role="dialog" aria-label="Garagem">' +
        '<div class="gar-topo"><h2 class="gar-titulo">🔧 Garagem</h2>' +
          '<div class="gar-saldo"></div></div>' +
        '<div class="gar-corpo">' +
          '<div class="gar-col-previa">' +
            '<div class="gar-previa-caixa"><div class="gar-previa-nome"></div></div>' +
            '<div class="gar-mini"></div>' +
            '<div class="gar-carrinho"></div>' +
          '</div>' +
          '<div class="gar-col-lista">' +
            '<div class="gar-abas" role="tablist"></div>' +
            '<div class="gar-conteudo"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    els = {
      tela: raiz.querySelector('.gar-tela'),
      saldo: raiz.querySelector('.gar-saldo'),
      previaCaixa: raiz.querySelector('.gar-previa-caixa'),
      previaNome: raiz.querySelector('.gar-previa-nome'),
      mini: raiz.querySelector('.gar-mini'),
      carrinho: raiz.querySelector('.gar-carrinho'),
      abas: raiz.querySelector('.gar-abas'),
      conteudo: raiz.querySelector('.gar-conteudo')
    };
    if (previa && previa.canvas && previa.canvas.parentNode !== els.previaCaixa)
      els.previaCaixa.appendChild(previa.canvas); /* remontar em outra raiz */
    if (desinscrever) { try { desinscrever(); } catch (e) {} desinscrever = null; }
    if (Loja.ouvir) desinscrever = Loja.ouvir(function () { if (aberta) desenhar(); }) || null;
    if (aberta) { els.tela.classList.add('gar-aberta'); desenhar(); iniciarPrevia(); }
  }

  function abrir() {
    if (!raiz || !Loja) return;
    if (!Loja.editando || !Loja.editando()) {
      var cat = Loja.catalogo();
      var atual = cat.carros.filter(function (c) { return c.selecionado; })[0] || cat.carros[0];
      if (atual) Loja.abrir(atual.id);
    }
    aberta = true; mensagem = '';
    els.tela.classList.add('gar-aberta');
    desenhar(); iniciarPrevia();
  }
  function fechar() {
    aberta = false;
    if (els.tela) els.tela.classList.remove('gar-aberta');
    pararPrevia();
  }
  function sairSemComprar() {
    if (Loja && Loja.descartar) Loja.descartar();
    fechar();
  }

  /* ---------- prévia 3D girando ---------- */
  function iniciarPrevia() {
    if (!els.previaCaixa || typeof THREE === 'undefined' || !Carros3D) return;
    if (!previa) {
      try {
        var canvas = document.createElement('canvas');
        els.previaCaixa.appendChild(canvas);
        var rend = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
        if (THREE.sRGBEncoding !== undefined) rend.outputEncoding = THREE.sRGBEncoding;
        rend.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
        var cena = new THREE.Scene();
        cena.background = new THREE.Color(0x10142e);
        cena.fog = new THREE.Fog(0x10142e, 26, 60);
        var cam = new THREE.PerspectiveCamera(42, 2, 0.1, 120);
        cam.position.set(5.6, 2.7, -6.4); cam.lookAt(0, 0.75, 0);
        cena.add(new THREE.HemisphereLight(0xcfe8ff, 0x2a2f45, 0.95));
        var luz = new THREE.DirectionalLight(0xfff2d8, 1.15);
        luz.position.set(6, 10, -4); cena.add(luz);
        var luz2 = new THREE.DirectionalLight(0x7ab8ff, 0.5);
        luz2.position.set(-7, 5, 6); cena.add(luz2);
        var chao = new THREE.Mesh(new THREE.CircleGeometry(9, 36),
          new THREE.MeshLambertMaterial({ color: 0x232946 }));
        chao.rotation.x = -Math.PI / 2; cena.add(chao);
        var anel = new THREE.Mesh(new THREE.RingGeometry(4.35, 4.6, 48),
          new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide }));
        anel.rotation.x = -Math.PI / 2; anel.position.y = 0.02; cena.add(anel);
        previa = { canvas: canvas, rend: rend, cena: cena, cam: cam,
          carro: null, chave: '', angulo: 0.6, raf: 0, ultimo: 0 };
        /* arrastar para girar com o dedo */
        var arrastando = false, ultimoX = 0;
        canvas.addEventListener('pointerdown', function (ev) {
          arrastando = true; ultimoX = ev.clientX;
          if (canvas.setPointerCapture) canvas.setPointerCapture(ev.pointerId);
        });
        canvas.addEventListener('pointermove', function (ev) {
          if (!arrastando || !previa) return;
          previa.angulo += (ev.clientX - ultimoX) * 0.012;
          ultimoX = ev.clientX;
        });
        ['pointerup', 'pointercancel'].forEach(function (nome) {
          canvas.addEventListener(nome, function () { arrastando = false; });
        });
      } catch (e) { previa = null; return; }
    }
    atualizarCarroPrevia();
    if (!previa.raf) {
      previa.ultimo = 0;
      var passo = function (agora) {
        if (!aberta || !previa) { if (previa) previa.raf = 0; return; }
        var dt = previa.ultimo ? Math.min(0.05, (agora - previa.ultimo) / 1000) : 0.016;
        previa.ultimo = agora;
        previa.angulo += dt * 0.55;
        if (previa.carro) {
          previa.carro.rotation.y = previa.angulo;
          var u = previa.carro.userData || {};
          var rasc = Loja.rascunho();
          if (rasc && rasc.opcoes && rasc.opcoes.arcoiris && u.neonMesh) {
            var c = new THREE.Color().setHSL((agora / 2800) % 1, 1, 0.6);
            u.neonMesh.material.color.copy(c);
            if (u.neonLight) u.neonLight.color.copy(c);
          }
        }
        var w = previa.canvas.clientWidth, h = previa.canvas.clientHeight;
        if (w && h) {
          var pr = previa.rend.getPixelRatio ? previa.rend.getPixelRatio() : 1;
          if (previa.canvas.width !== Math.round(w * pr)) {
            previa.rend.setSize(w, h, false);
            previa.cam.aspect = w / h; previa.cam.updateProjectionMatrix();
          }
          previa.rend.render(previa.cena, previa.cam);
        }
        previa.raf = requestAnimationFrame(passo);
      };
      previa.raf = requestAnimationFrame(passo);
    }
  }
  function pararPrevia() {
    if (previa && previa.raf) cancelAnimationFrame(previa.raf);
    if (previa) previa.raf = 0;
  }
  function atualizarCarroPrevia() {
    if (!previa || !Carros3D) return;
    var rasc = Loja.rascunho();
    if (!rasc) return;
    var chave = JSON.stringify([rasc.modelo, rasc.opcoes]);
    if (previa.carro && previa.chave === chave) return;
    previa.chave = chave;
    if (previa.carro) previa.cena.remove(previa.carro);
    previa.carro = Carros3D.criarCarro3D(rasc.modelo, rasc.opcoes);
    previa.carro.rotation.y = previa.angulo;
    previa.cena.add(previa.carro);
  }

  /* ---------- desenho da tela ---------- */
  function desenhar() {
    if (!aberta || !Loja || !els.tela) return;
    var cat = Loja.catalogo(), cr = Loja.carrinho(), rasc = Loja.rascunho();
    if (!rasc) return;
    var editando = cat.carros.filter(function (c) { return c.id === rasc.modelo; })[0] || {};
    els.saldo.innerHTML =
      '<span class="gar-chip">💵 <b>' + dinheiro(cr.saldo) + '</b></span>' +
      (cr.repNecessario ? '<span class="gar-chip">★ REP <span class="gar-rep">' +
        Math.max(0, cr.repNecessario - (cr.faltaRep || 0)) + '</span></span>' : '');
    els.previaNome.innerHTML = esc(editando.nome || rasc.modelo) +
      '<small>' + esc([editando.marca, editando.categoria].filter(Boolean).join(' · ')) +
      (editando.tem ? '' : ' · provando') + '</small>';
    desenharCarrinho(cr);
    desenharAbas(cat, cr);
    if (abaAtual === 'carros') desenharCarros(cat);
    else if (abaAtual === 'melhorias') desenharMelhorias(cat);
    else desenharGrupo(cat, rasc);
    atualizarCarroPrevia();
  }

  function desenharCarrinho(cr) {
    var html = '<h3>🛒 Carrinho</h3>';
    if (!cr.itens.length) {
      html += '<p class="gar-nota">' + (cr.mudou
        ? 'Só peças que já são suas: é grátis aplicar.'
        : 'Escolha peças, carros ou melhorias: aparecem na prévia e entram aqui. Você só paga no fim.') + '</p>';
    }
    cr.itens.forEach(function (item) {
      html += '<div class="gar-carrinho-item"><span>' + esc(item.nome) + '</span><b>' +
        dinheiro(item.preco) + '</b><button type="button" data-gar-remover="' +
        esc(item.grupo) + '" aria-label="Tirar ' + esc(item.nome) + ' do carrinho">✕</button></div>';
    });
    html += '<div class="gar-total"><span>Total</span><span>' + dinheiro(cr.total) + '</span></div>';
    html += '<p class="gar-nota">Seu saldo: <b>' + dinheiro(cr.saldo) + '</b></p>';
    if (cr.falta > 0) html += '<p class="gar-falta">Faltam ' + dinheiro(cr.falta) +
      ' — tire algum item do carrinho.</p>';
    if (cr.faltaRep > 0) html += '<p class="gar-falta">Este carro pede ★ ' +
      cr.repNecessario + ' REP (faltam ' + cr.faltaRep + ').</p>';
    if (mensagem) html += '<p class="gar-recado">' + esc(mensagem) + '</p>';
    html += '<div class="gar-acoes">' +
      '<button type="button" class="gar-btn gar-primario" data-gar-pagar' +
        (cr.podePagar ? '' : ' disabled') + '>' +
        (cr.total ? 'Pagar ' + dinheiro(cr.total) : 'Aplicar') + '</button>' +
      '<button type="button" class="gar-btn" data-gar-descartar' +
        (cr.mudou ? '' : ' disabled') + '>Desfazer</button>' +
      '<button type="button" class="gar-btn gar-perigo" data-gar-sair>Sair sem comprar</button>' +
      '</div>';
    els.carrinho.innerHTML = html;
    els.mini.innerHTML = '<span>🛒 ' + cr.itens.length +
      (cr.itens.length === 1 ? ' item' : ' itens') + ' · ' + dinheiro(cr.total) +
      (cr.falta > 0 ? ' <small>(faltam ' + dinheiro(cr.falta) + ')</small>' : '') + '</span>' +
      '<button type="button" class="gar-btn gar-primario" data-gar-pagar' +
      (cr.podePagar ? '' : ' disabled') + '>' + (cr.total ? 'Pagar' : 'Aplicar') + '</button>' +
      '<button type="button" class="gar-btn gar-perigo" data-gar-sair>Sair</button>';
    [els.carrinho, els.mini].forEach(function (caixa) {
      caixa.querySelectorAll('[data-gar-remover]').forEach(function (btn) {
        btn.onclick = function () { mensagem = ''; Loja.remover(btn.getAttribute('data-gar-remover')); };
      });
      caixa.querySelectorAll('[data-gar-pagar]').forEach(function (btn) {
        btn.onclick = pagar;
      });
      caixa.querySelectorAll('[data-gar-descartar]').forEach(function (btn) {
        btn.onclick = function () { mensagem = ''; Loja.descartar(); };
      });
      caixa.querySelectorAll('[data-gar-sair]').forEach(function (btn) {
        btn.onclick = sairSemComprar;
      });
    });
  }
  function pagar() {
    var r = Loja.pagar();
    if (r && r.ok) mensagem = r.pago ? '✅ Pago ' + dinheiro(r.pago) + '! Ficou do seu jeito.'
                                      : '✅ Visual aplicado!';
    else if (r && r.motivo === 'rep') mensagem = '★ REP insuficiente para este carro.';
    else if (r && r.motivo === 'saldo') mensagem = '💵 Dinheiro insuficiente' +
      (r.falta ? ': faltam ' + dinheiro(r.falta) + '.' : '.');
    else mensagem = 'Nada para pagar ainda.';
    desenhar();
  }

  function desenharAbas(cat, cr) {
    var abas = [{ id: 'carros', nome: '🏎️ Carros' }];
    (cat.grupos || []).forEach(function (g) { abas.push({ id: g.id, nome: g.nome }); });
    if (cat.melhorias && cat.melhorias.length)
      abas.push({ id: 'melhorias', nome: '⚙️ Melhorias' });
    if (!abas.some(function (a) { return a.id === abaAtual; })) abaAtual = 'carros';
    var noCarrinho = {};
    cr.itens.forEach(function (i) { noCarrinho[i.grupo] = true; });
    els.abas.innerHTML = '';
    abas.forEach(function (aba) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gar-aba' + (aba.id === abaAtual ? ' gar-ativa' : '');
      btn.setAttribute('role', 'tab');
      btn.innerHTML = esc(aba.nome) + (noCarrinho[aba.id] ? ' <span class="gar-ponto">●</span>' : '');
      btn.onclick = function () { abaAtual = aba.id; desenhar(); };
      els.abas.appendChild(btn);
    });
  }

  function barra(rotulo, valor) {
    var pct = Math.round(Math.max(0, Math.min(1, +valor || 0)) * 100);
    return '<div class="gar-barra-linha"><span>' + esc(rotulo) + '</span>' +
      '<div class="gar-barra"><i style="width:' + pct + '%"></i></div></div>';
  }
  function desenharCarros(cat) {
    els.conteudo.innerHTML = '<div class="gar-grade"></div>';
    var grade = els.conteudo.querySelector('.gar-grade');
    cat.carros.forEach(function (carro) {
      var card = document.createElement('div');
      card.className = 'gar-cartao' + (carro.editando ? ' gar-editando' : '') +
        (carro.selecionado ? ' gar-selecionado' : '');
      var cor = carro.cor || '#334155', cor2 = carro.cor2 || cor;
      var at = carro.atributos || {};
      card.innerHTML =
        '<div class="gar-cartao-foto" style="background:linear-gradient(160deg,' +
          esc(cor) + ',' + esc(cor2) + ')">🏎️</div>' +
        '<div class="gar-cartao-nome">' + esc(carro.nome) + '</div>' +
        '<div class="gar-cartao-marca">' +
          esc([carro.marca, carro.categoria].filter(Boolean).join(' · ')) + '</div>' +
        (carro.descricao ? '<div class="gar-cartao-desc">' + esc(carro.descricao) + '</div>' : '') +
        (carro.atributos
          ? barra('VELOCIDADE', at.velocidade) + barra('ACELERAÇÃO', at.aceleracao) +
            barra('DIREÇÃO', at.controle) + barra('PESO', at.peso)
          : '') +
        (carro.tem ? '' : '<div class="gar-preco">' + dinheiro(carro.preco) +
          (carro.repMin ? ' + <span class="gar-rep">★ ' + carro.repMin + ' REP</span>' : '') + '</div>');
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'gar-btn';
      if (carro.selecionado && carro.editando) { btn.textContent = '✅ Seu carro'; btn.disabled = true; }
      else if (carro.tem) btn.textContent = carro.selecionado ? 'Editar este' : 'Usar este carro';
      else btn.textContent = carro.editando ? '🛒 No carrinho' : 'Provar';
      btn.onclick = function (ev) {
        ev.stopPropagation(); mensagem = '';
        if (carro.tem && !carro.selecionado) Loja.selecionar(carro.id);
        else Loja.abrir(carro.id);
      };
      card.onclick = function () {
        if (!carro.editando) { mensagem = ''; Loja.abrir(carro.id); }
      };
      card.appendChild(btn);
      grade.appendChild(card);
    });
  }

  function desenharGrupo(cat, rasc) {
    var grupo = (cat.grupos || []).filter(function (g) { return g.id === abaAtual; })[0];
    if (!grupo) { abaAtual = 'carros'; desenharCarros(cat); return; }
    var editando = cat.carros.filter(function (c) { return c.id === rasc.modelo; })[0] || {};
    var itens = grupo.itens.slice();
    if (grupo.id === 'pintura' && !itens.some(function (i) { return i.id === null; })) {
      itens.unshift({ id: null, nome: 'Original', preco: 0,
        cor: editando.cor, tem: true, usando: grupo.atual == null });
    }
    els.conteudo.innerHTML =
      '<p class="gar-nota">Toque para provar na prévia. Peça com ✓ já é sua ' +
      '(vale para todos os carros); as outras entram no carrinho e você só paga no fim.</p>' +
      '<div class="gar-itens"></div>';
    var caixa = els.conteudo.querySelector('.gar-itens');
    itens.forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gar-item' + (item.usando ? ' gar-usando' : '');
      var amostra = '';
      if (item.cor) {
        amostra = '<span class="gar-amostra" style="background:' +
          (item.id === 'arcoiris'
            ? 'linear-gradient(90deg,#ff2e7e,#ffd21e,#39ff6a,#00e5ff,#9b30ff)'
            : esc(item.cor)) + '"></span>';
      }
      btn.innerHTML = amostra + '<span>' + esc(item.nome) + '</span>' +
        (item.tem && item.preco ? '<span class="gar-tem">✓ sua</span>' : '') +
        (!item.tem && item.preco
          ? '<span class="gar-item-preco">' + dinheiro(item.preco) + '</span>' : '');
      btn.setAttribute('aria-label', grupo.nome + ': ' + item.nome +
        (item.tem ? ' (já é sua)' : ' por ' + dinheiro(item.preco)));
      btn.onclick = function () { mensagem = ''; Loja.provar(grupo.id, item.id); };
      caixa.appendChild(btn);
    });
    /* placa grátis, junto das peças visuais */
    var placaHtml = document.createElement('div');
    placaHtml.innerHTML =
      '<p class="gar-nota" style="margin-top:18px"><b>🔢 Placa</b> — grátis, ' +
      'até 8 letras/números. Confirme e toque em Aplicar.</p>' +
      '<div class="gar-placa"><input maxlength="8" aria-label="Texto da placa" ' +
      'placeholder="NEON"><span class="gar-nota">aparece atrás do carro</span></div>';
    var input = placaHtml.querySelector('input');
    input.value = (rasc.visual && rasc.visual.plate) || '';
    input.addEventListener('input', function () {
      var v = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      if (input.value !== v) input.value = v;
    });
    input.addEventListener('change', function () { mensagem = ''; Loja.placa(input.value); });
    els.conteudo.appendChild(placaHtml);
  }

  function desenharMelhorias(cat) {
    els.conteudo.innerHTML =
      '<p class="gar-nota">Valem só para este carro. Use + e − para montar; ' +
      'o preço entra no carrinho e você paga no fim.</p>';
    (cat.melhorias || []).forEach(function (m) {
      var linha = document.createElement('div');
      linha.className = 'gar-melhoria';
      var pips = '';
      for (var i = 0; i < m.max; i++) {
        pips += '<span class="' + (i < m.atual ? (i >= m.salvo ? 'gar-novo' : 'gar-on') : '') + '">●</span>';
      }
      linha.innerHTML =
        '<div class="gar-melhoria-info"><b>' + esc(m.nome) + '</b>' +
        (m.desc ? '<small>' + esc(m.desc) + '</small>' : '') + '</div>' +
        '<div class="gar-pips">' + pips + '</div>';
      var passo = document.createElement('div');
      passo.className = 'gar-passo';
      var menos = document.createElement('button');
      menos.type = 'button'; menos.textContent = '−'; menos.disabled = m.atual <= m.salvo;
      menos.setAttribute('aria-label', 'Tirar um nível de ' + m.nome);
      menos.onclick = function () { mensagem = ''; Loja.provar(m.id, m.atual - 1); };
      var preco = document.createElement('small');
      preco.textContent = m.atual >= m.max ? 'MÁXIMO'
        : 'próx. ' + dinheiro(m.precoProximo);
      var mais = document.createElement('button');
      mais.type = 'button'; mais.textContent = '+'; mais.disabled = m.atual >= m.max;
      mais.setAttribute('aria-label', 'Adicionar um nível de ' + m.nome +
        (m.precoProximo ? ' por ' + dinheiro(m.precoProximo) : ''));
      mais.onclick = function () { mensagem = ''; Loja.provar(m.id, m.atual + 1); };
      passo.appendChild(menos); passo.appendChild(preco); passo.appendChild(mais);
      linha.appendChild(passo);
      els.conteudo.appendChild(linha);
    });
  }

  window.GaragemUI = { montar: montar, abrir: abrir, fechar: fechar };
})();
