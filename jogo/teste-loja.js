// Teste da loja (carrinho). Rodar: node jogo/teste-loja.js
const Loja = require('./loja.js');
let falhas = 0;
const ok = (c, m) => { console.log((c ? '  ✅ ' : '  ❌ ') + m); if (!c) falhas++; };
const save = {money: 3000, rep: 100, owned: ['falcao'], selected: 'falcao', upgrades: {}, custom: {},
  parts: {paint: [], stripes: ['none', 'dupla'], spoiler: ['none', 'baixo'], neon: ['none']}};
let gravou = 0;
Loja.configurar({
  save, salvar: () => gravou++,
  carros: [{id: 'falcao', nome: 'Falcão', preco: 0, repMin: 0, cor: '#ff8a1e'}, {id: 'vetor', nome: 'Vetor', preco: 9000, repMin: 0, cor: '#1e9bff'},
           {id: 'kobra', nome: 'Kobra', preco: 2000, repMin: 600, cor: '#e8232e'}],
  grupos: [
    {id: 'pintura', nome: 'Pintura', chave: 'paint', itens: [{id: 'azul', nome: 'Azul', preco: 300, cor: '#1e9bff'}, {id: 'preto', nome: 'Preto', preco: 600, cor: '#111'}]},
    {id: 'faixa', nome: 'Faixas', chave: 'stripes', itens: [{id: 'none', nome: 'Sem', preco: 0}, {id: 'dupla', nome: 'Dupla', preco: 400}, {id: 'xadrez', nome: 'Xadrez', preco: 700}]},
    {id: 'aerofolio', nome: 'Aerofólio', chave: 'spoiler', itens: [{id: 'none', nome: 'Sem', preco: 0}, {id: 'baixo', nome: 'Baixo', preco: 600}, {id: 'gt', nome: 'GT', preco: 1300}]},
    {id: 'neon', nome: 'Neon', chave: 'neon', itens: [{id: 'none', nome: 'Desligado', preco: 0}, {id: 'ciano', nome: 'Ciano', preco: 800, cor: '#0ff'}]},
  ],
  melhorias: [{id: 'motor', nome: 'Motor'}, {id: 'pneus', nome: 'Pneus'}], custoMelhoria: [700, 1200, 1900, 2800, 4000],
  padraoVisual: () => ({paint: null, stripes: 'dupla', spoiler: 'baixo', neon: 'none', plate: ''}),
});
let avisos = 0; Loja.ouvir(() => avisos++);

console.log('1. Provar sem pagar');
Loja.abrir('falcao');
Loja.provar('pintura', 'azul'); Loja.provar('faixa', 'xadrez'); Loja.provar('neon', 'ciano');
let c = Loja.carrinho();
ok(c.itens.length === 3 && c.total === 1800, 'carrinho com 3 itens, total 1800 (' + c.total + ')');
ok(save.money === 3000 && save.parts.paint.length === 0, 'nada foi cobrado nem salvo ainda');
ok(Loja.rascunho().opcoes.pintura === '#1e9bff' && Loja.rascunho().opcoes.neon === '#0ff', 'a prévia mostra azul com neon ciano');
ok(avisos > 0, 'a tela é avisada das mudanças');

console.log('2. Trocar peça do mesmo grupo substitui no carrinho');
Loja.provar('pintura', 'preto'); c = Loja.carrinho();
ok(c.itens.filter(i => i.grupo === 'pintura').length === 1 && c.total === 2100, 'só uma pintura no carrinho (total ' + c.total + ')');

console.log('3. Peça que já é sua não cobra');
Loja.provar('faixa', 'none'); c = Loja.carrinho();
ok(!c.itens.some(i => i.grupo === 'faixa') && c.total === 1400, 'faixa "sem" é grátis (total ' + c.total + ')');

console.log('4. Remover item volta à peça salva');
Loja.provar('faixa', 'xadrez'); Loja.remover('faixa'); c = Loja.carrinho();
ok(Loja.rascunho().visual.stripes === 'dupla' && !c.itens.some(i => i.grupo === 'faixa'), 'faixa voltou para a dupla salva');

console.log('5. Melhorias entram no carrinho por nível');
Loja.provar('motor', 2); c = Loja.carrinho();
ok(c.itens.some(i => i.grupo === 'motor' && i.preco === 1900), 'motor nível 2 = 700 + 1200');

console.log('6. Sem dinheiro não paga');
ok(c.total === 3300 && !c.podePagar && c.falta === 300, 'total 3300 > 3000: falta 300');
let r = Loja.pagar();
ok(!r.ok && r.motivo === 'saldo' && save.money === 3000, 'pagar() recusa e não cobra nada');

console.log('7. Tira um item e paga');
Loja.remover('neon'); c = Loja.carrinho();
ok(c.podePagar && c.total === 2500, 'agora cabe (2500)');
r = Loja.pagar();
ok(r.ok && save.money === 500, 'pagou: sobrou 500');
ok(save.parts.paint.includes('preto') && save.custom.falcao.paint === 'preto' && save.upgrades.falcao.motor === 2, 'peças, visual e melhoria salvos');
ok(gravou === 1, 'gravou o save uma vez');
ok(Loja.carrinho().itens.length === 0, 'carrinho vazio depois de pagar');

console.log('8. Sair sem comprar desfaz a prévia');
Loja.provar('aerofolio', 'gt'); Loja.descartar();
ok(Loja.rascunho().visual.spoiler === 'baixo' && Loja.carrinho().itens.length === 0, 'aerofólio voltou ao salvo');

console.log('9. Carro que você não tem entra no carrinho com as peças');
save.money = 20000; Loja.abrir('vetor'); Loja.provar('pintura', 'azul'); c = Loja.carrinho();
ok(c.itens[0].grupo === 'carro' && c.total === 9300, 'Vetor 9000 + pintura azul 300');
r = Loja.pagar();
ok(r.ok && save.owned.includes('vetor') && save.selected === 'vetor' && save.money === 10700, 'comprou o carro, a peça, e já está usando');

console.log('10. REP insuficiente bloqueia o carro');
Loja.abrir('kobra'); r = Loja.pagar();
ok(!r.ok && r.motivo === 'rep' && !save.owned.includes('kobra'), 'Kobra exige 600 REP: recusado');

console.log('11. Placa é grátis e limpa');
Loja.abrir('vetor'); Loja.placa('diego!!22'); c = Loja.carrinho();
ok(Loja.rascunho().visual.plate === 'DIEGO22' && c.total === 0 && c.podePagar, 'placa DIEGO22, grátis, dá pra aplicar');
r = Loja.pagar(); ok(r.ok && save.custom.vetor.plate === 'DIEGO22', 'placa salva');

console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTUDO OK');
process.exit(falhas ? 1 : 0);
