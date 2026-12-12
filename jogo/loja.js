/* ============================================================
   ASFALTO NEON — Loja da garagem: carrinho de compras (Claude)
   Você monta o carro do jeito que quiser vendo a prévia, cada peça que
   ainda não é sua entra no carrinho com o preço, dá pra tirar item, e
   só paga no fim. Se o dinheiro (ou o REP) não der, não deixa pagar.

   Só lógica: não desenha nada. A tela (visual/garagem-ui.js, da Muse,
   ou a garagem simples do index.html) só chama estas funções.

   O jogo configura uma vez:
   Loja.configurar({
     save, salvar,                         // o objeto de save e a função que grava
     carros: [{id, nome, marca, categoria, descricao, preco, repMin, cor, cor2, atributos}],
     grupos: [{id, nome, chave, itens: [{id, nome, preco, cor}]}],   // chave = nome no save (paint, stripes...)
     melhorias: [{id, nome}], custoMelhoria: [700, 1200, ...],       // nível 1..5
     padraoVisual: carId => ({paint:null, stripes:'dupla', ...}),
   });
   Depois (ver CONTRATO.md, seção 4): abrir, catalogo, provar, placa, rascunho,
   carrinho, remover, descartar, pagar, selecionar, ouvir.
   ============================================================ */
(function (raiz) {
'use strict';

const L = {cfg: null, rasc: null, ouvintes: []};

function avisar() { for (const f of L.ouvintes) { try { f(); } catch (e) { /* tela com erro não derruba a loja */ } } }
function S() { return L.cfg.save; }
function carro(id) { return L.cfg.carros.find(c => c.id === id) || null; }
function grupo(id) { return L.cfg.grupos.find(g => g.id === id) || null; }
function item(g, id) { return g.itens.find(i => i.id === id) || null; }
function temCarro(id) { return S().owned.includes(id); }
function partes(g) { const s = S(); s.parts = s.parts || {}; if (!Array.isArray(s.parts[g.chave])) s.parts[g.chave] = []; return s.parts[g.chave]; }
function temPeca(g, id) { const it = item(g, id); return !it || !it.preco || partes(g).includes(id); }
function visualSalvo(carId) {
  const s = S(); s.custom = s.custom || {};
  if (!s.custom[carId] || typeof s.custom[carId] !== 'object') s.custom[carId] = Object.assign({}, L.cfg.padraoVisual(carId));
  return s.custom[carId];
}
function nivelSalvo(carId, id) { const u = (S().upgrades || {})[carId]; return u && u[id] ? u[id] : 0; }
function custoNiveis(de, ate) { let t = 0; for (let n = de; n < ate; n++) t += L.cfg.custoMelhoria[n] || 0; return t; }
function limpaPlaca(t) { return String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7); }

const Loja = {
  configurar(cfg) { L.cfg = cfg; L.rasc = null; },

  // começa a editar um carro: o rascunho parte do visual salvo dele
  abrir(carId) {
    const c = carro(carId) || carro(S().selected) || L.cfg.carros[0];
    const vis = Object.assign({}, L.cfg.padraoVisual(c.id), visualSalvo(c.id));
    const niv = {};
    for (const m of L.cfg.melhorias) niv[m.id] = nivelSalvo(c.id, m.id);
    L.rasc = {carId: c.id, visual: vis, melhorias: niv};
    avisar();
    return Loja.rascunho();
  },

  catalogo() {
    const r = L.rasc;
    return {
      carros: L.cfg.carros.map(c => Object.assign({}, c, {tem: temCarro(c.id), selecionado: S().selected === c.id, editando: r && r.carId === c.id})),
      grupos: L.cfg.grupos.map(g => ({id: g.id, nome: g.nome, atual: r ? r.visual[g.chave] : null,
        itens: g.itens.map(i => Object.assign({}, i, {tem: temPeca(g, i.id), usando: !!r && r.visual[g.chave] === i.id}))})),
      melhorias: L.cfg.melhorias.map(m => ({id: m.id, nome: m.nome, desc: m.desc, salvo: r ? nivelSalvo(r.carId, m.id) : 0,
        atual: r ? r.melhorias[m.id] : 0, max: L.cfg.custoMelhoria.length,
        precoProximo: r && r.melhorias[m.id] < L.cfg.custoMelhoria.length ? L.cfg.custoMelhoria[r.melhorias[m.id]] : null})),
    };
  },

  // prova uma peça (grupo de visual) ou um nível de melhoria; não cobra nada ainda
  provar(grupoId, valor) {
    if (!L.rasc) Loja.abrir(S().selected);
    const m = L.cfg.melhorias.find(x => x.id === grupoId);
    if (m) {
      const n = Math.max(nivelSalvo(L.rasc.carId, m.id), Math.min(L.cfg.custoMelhoria.length, Math.round(+valor || 0)));
      L.rasc.melhorias[m.id] = n; avisar(); return true;
    }
    const g = grupo(grupoId);
    if (!g) return false;
    if (valor !== null && !item(g, valor)) return false;
    L.rasc.visual[g.chave] = valor; avisar(); return true;
  },

  placa(texto) { if (!L.rasc) Loja.abrir(S().selected); L.rasc.visual.plate = limpaPlaca(texto); avisar(); return L.rasc.visual.plate; },

  // o carro de prévia: passe direto para Carros3D.criarCarro3D(modelo, opcoes)
  rascunho() {
    if (!L.rasc) return null;
    const r = L.rasc, c = carro(r.carId), v = r.visual, opc = {};
    const cor = (gid, chave) => { const g = grupo(gid); const it = g && item(g, v[chave]); return it && it.cor; };
    opc.pintura = cor('pintura', 'paint') || c.cor;
    opc.pintura2 = c.cor2 || opc.pintura;
    opc.faixa = v.stripes || 'none';
    opc.aerofolio = v.spoiler || 'none';
    const neon = cor('neon', 'neon');
    opc.neon = v.neon && v.neon !== 'none' ? (neon || '#ffffff') : null;
    opc.arcoiris = v.neon === 'arcoiris';
    opc.placa = v.plate || null;
    if (v.rodas) opc.rodas = v.rodas;
    if (v.vidro) opc.vidro = v.vidro;
    opc.luzNeon = true; opc.detalhe = 'alto';
    return {modelo: c.id, opcoes: opc, visual: Object.assign({}, v), melhorias: Object.assign({}, r.melhorias)};
  },

  carrinho() {
    const s = S(), r = L.rasc, itens = [];
    let rep = 0;
    if (r) {
      const c = carro(r.carId);
      if (!temCarro(c.id)) { itens.push({grupo: 'carro', id: c.id, nome: c.nome, preco: c.preco || 0}); rep = c.repMin || 0; }
      for (const g of L.cfg.grupos) {
        const id = r.visual[g.chave];
        if (id == null || temPeca(g, id)) continue;
        const it = item(g, id);
        itens.push({grupo: g.id, id, nome: g.nome + ': ' + it.nome, preco: it.preco});
      }
      for (const m of L.cfg.melhorias) {
        const de = nivelSalvo(r.carId, m.id), ate = r.melhorias[m.id];
        if (ate > de) itens.push({grupo: m.id, id: ate, nome: m.nome + ' nível ' + ate, preco: custoNiveis(de, ate)});
      }
    }
    const total = itens.reduce((t, i) => t + i.preco, 0);
    const falta = Math.max(0, total - s.money), faltaRep = Math.max(0, rep - s.rep);
    const mudou = !!r && (JSON.stringify(r.visual) !== JSON.stringify(Object.assign({}, L.cfg.padraoVisual(r.carId), visualSalvo(r.carId))) || itens.length > 0);
    return {itens, total, saldo: s.money, falta, repNecessario: rep, faltaRep, podePagar: mudou && falta === 0 && faltaRep === 0, mudou};
  },

  // tira do carrinho: a peça volta a ser a que estava salva
  remover(grupoId) {
    if (!L.rasc) return;
    const r = L.rasc;
    if (grupoId === 'carro') { Loja.abrir(S().selected); return; }
    const m = L.cfg.melhorias.find(x => x.id === grupoId);
    if (m) r.melhorias[m.id] = nivelSalvo(r.carId, m.id);
    else { const g = grupo(grupoId); if (g) r.visual[g.chave] = visualSalvo(r.carId)[g.chave]; }
    avisar();
  },

  descartar() { if (L.rasc) Loja.abrir(L.rasc.carId); },

  pagar() {
    if (!L.rasc) return {ok: false, motivo: 'vazio'};
    const cr = Loja.carrinho(), s = S(), r = L.rasc;
    if (!cr.mudou) return {ok: false, motivo: 'vazio'};
    if (cr.faltaRep > 0) return {ok: false, motivo: 'rep', falta: cr.faltaRep};
    if (cr.falta > 0) return {ok: false, motivo: 'saldo', falta: cr.falta};
    s.money -= cr.total;
    if (!temCarro(r.carId)) s.owned.push(r.carId);
    for (const g of L.cfg.grupos) {
      const id = r.visual[g.chave];
      if (id != null && !temPeca(g, id)) partes(g).push(id);
    }
    s.upgrades = s.upgrades || {};
    s.upgrades[r.carId] = Object.assign(s.upgrades[r.carId] || {}, r.melhorias);
    s.custom[r.carId] = Object.assign(visualSalvo(r.carId), r.visual);
    s.selected = r.carId;
    L.cfg.salvar();
    avisar();
    return {ok: true, pago: cr.total, itens: cr.itens.length};
  },

  selecionar(carId) {
    if (!temCarro(carId)) return false;
    S().selected = carId; L.cfg.salvar(); Loja.abrir(carId); return true;
  },

  ouvir(fn) { L.ouvintes.push(fn); return () => { L.ouvintes = L.ouvintes.filter(f => f !== fn); }; },
  editando() { return L.rasc ? L.rasc.carId : null; },
};

raiz.Loja = Loja;
if (typeof module !== 'undefined' && module.exports) module.exports = Loja;
})(typeof window !== 'undefined' ? window : globalThis);
