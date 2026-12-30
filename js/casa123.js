'use strict';
/* Casa 123: a central da casa.
   Tudo fica no documento da casa (o mesmo que já sincroniza entre os dois celulares).
   Os perfis pessoais de finanças saíram do app, mas os dados deles continuam guardados
   neste aparelho e na nuvem, sem nenhuma exclusão: a versão antiga em ./antigo/ ainda abre. */

UI.profile = 'casa';
if (!LS.get('c123:started', false)) { UI.view = 'inicio'; LS.set('c123:started', true); }
const C = 'casa';
const WHO = { thais: { name: 'Thaís', short: 'T' }, romulo: { name: 'Rômulo', short: 'R' }, ambos: { name: 'Os dois', short: '2' } };
const WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dPlus = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
const mPlus = (iso, n) => { const d = new Date(iso + 'T12:00:00'), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, daysIn(isoOf(d).slice(0, 7)))); return isoOf(d); };
const daysTo = iso => Math.round((new Date(iso + 'T12:00:00') - new Date(todayISO() + 'T12:00:00')) / 864e5);
const whenTxt = iso => { const n = daysTo(iso); return n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : n === -1 ? 'Ontem' : n < 0 ? `${-n} dias atrás` : n < 7 ? WEEK[new Date(iso + 'T12:00:00').getDay()] : dateBR(iso); };
const recTime = t => { t = String(t || '').trim(); return /^\d+$/.test(t) ? `${t} min` : t; };
const photoHTML = (ids, cls = 'ph', view = true) => (ids && ids.length ? `<span class="${cls} rc-list" data-p="casa"><span class="rc-thumb" ${view ? 'data-act="rc-view" role="button" tabindex="0" aria-label="Ver foto"' : ''} data-id="${ids[0]}" data-p="casa">${ic('image', 22)}</span></span>` : `<span class="${cls} empty-ph" aria-hidden="true">${ic('image', 22)}</span>`);
const sel = (opts, cur) => opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(cur ?? '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`; }).join('');
const pillHTML = (txt, kind) => `<span class="pill ${kind}">${esc(txt)}</span>`;
const whoChip = w => `<span class="who ${w || 'ambos'}" title="${esc((WHO[w] || WHO.ambos).name)}">${(WHO[w] || WHO.ambos).short}</span>`;

/* ---------------- formulário genérico ---------------- */
function fieldHTML(f, st) {
  const v = st[f.k] ?? f.def ?? '', id = `ff-${f.k}`, full = f.full ? ' full' : '';
  const lab = `<span>${esc(f.label)}</span>`;
  if (f.type === 'textarea') return `<label class="field full">${lab}<textarea class="input" id="${id}" rows="${f.rows || 4}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea>${f.hint ? `<small class="muted">${esc(f.hint)}</small>` : ''}</label>`;
  if (f.type === 'select') return `<label class="field${full}">${lab}<select class="input" id="${id}">${sel(f.options, v)}</select></label>`;
  if (f.type === 'money') return `<label class="field${full}">${lab}${moneyField(id, v || '')}</label>`;
  if (f.type === 'days') return `<div class="field full" id="${id}">${lab}<div class="chips">${WEEK.map((d, i) => `<label class="chip day"><input type="checkbox" value="${i}" ${(v || []).map(Number).includes(i) ? 'checked' : ''}> ${d}</label>`).join('')}</div></div>`;
  if (f.type === 'photos') return `<div class="field full">${lab}${receiptsHTML(st._photos, { p: C }).replace('<span>Comprovante</span>', '<span>Adicionar foto</span>')}</div>`;
  return `<label class="field${full}">${lab}<input class="input" id="${id}" type="${f.type || 'text'}" value="${esc(v)}" placeholder="${esc(f.ph || '')}" ${f.type === 'number' ? 'inputmode="decimal" step="any"' : ''}></label>`;
}
function readFields(m, fields, st) {
  for (const f of fields) {
    if (f.type === 'photos') continue;
    if (f.type === 'days') { st[f.k] = [...m.querySelectorAll(`#ff-${f.k} input:checked`)].map(x => Number(x.value)); continue; }
    const el = m.querySelector(`#ff-${f.k}`); if (!el) continue;
    st[f.k] = f.type === 'money' ? parseMoney(el.value) : f.type === 'number' ? (el.value === '' ? '' : Number(String(el.value).replace(',', '.'))) : el.value;
  }
}
/* cfg: { title, coll, item, fields, show(st) -> fields visíveis, prepare(st) -> item final, after(item), delMsg } */
function openForm(cfg) {
  const st = { ...(cfg.item || {}) }; st._photos = [...(st.photos || [])];
  const draw = () => {
    const fields = cfg.show ? cfg.show(st) : cfg.fields;
    const m = openModal(`${modalHead(cfg.title)}<div class="modal-body stack">${cfg.intro || ''}<div class="fields">${fields.map(f => fieldHTML(f, st)).join('')}</div></div>
      <div class="modal-foot">${st.id ? '<button class="btn danger" id="ff-del" style="margin-right:auto">Excluir</button>' : ''}<button class="btn line" data-act="close">Cancelar</button><button class="btn" id="ff-ok">Salvar</button></div>`);
    const sync = () => readFields(m, fields, st);
    bindReceipts(m, C, st._photos, () => { sync(); draw(); });
    fields.filter(f => f.redraw).forEach(f => m.querySelector(`#ff-${f.k}`)?.addEventListener('change', () => { sync(); draw(); }));
    m.querySelector('#ff-del')?.addEventListener('click', () => confirmModal(cfg.delMsg || `Excluir “${esc(st.name || 'este item')}”?`, 'Excluir', () => { del(C, cfg.coll, st.id); toast('Excluído'); }));
    m.querySelector('#ff-ok').addEventListener('click', () => {
      sync();
      if (!String(st.name || '').trim()) { toast('Dê um nome'); m.querySelector('#ff-name')?.focus(); return; }
      const out = { ...st, name: String(st.name).trim(), photos: [...st._photos] }; delete out._photos;
      if (!out.photos.length) delete out.photos;
      const item = put(C, cfg.coll, cfg.prepare ? cfg.prepare(out) : out);
      if (out.photos) rehomeReceipts(out.photos, C);
      closeModal(); toast('Salvo'); cfg.after && cfg.after(item); render();
    });
    setTimeout(() => m.querySelector('#ff-name')?.focus(), 30);
  };
  draw();
}

/* ---------------- tarefas ---------------- */
const FREQ = [['uma', 'Uma vez'], ['dia', 'Todo dia'], ['semana', 'Dias da semana'], ['quinzena', 'A cada 15 dias'], ['mes', 'Todo mês']];
const ROOMS = ['Cozinha', 'Sala', 'Quarto', 'Banheiro', 'Lavanderia', 'Área externa', 'Escritório', 'Casa toda'];
function choreNext(c, from) {
  if (c.freq === 'dia') return dPlus(from, 1);
  if (c.freq === 'quinzena') return dPlus(from, 14);
  if (c.freq === 'mes') return mPlus(from, 1);
  if (c.freq === 'semana') {
    const days = (c.days && c.days.length ? c.days : [new Date(from + 'T12:00:00').getDay()]).map(Number);
    let d = from; for (let i = 0; i < 8; i++) { d = dPlus(d, 1); if (days.includes(new Date(d + 'T12:00:00').getDay())) return d; }
  }
  return null;
}
function firstDue(c) {
  if (c.freq !== 'semana' || !c.days?.length) return c.next || todayISO();
  const t = todayISO(); return c.days.map(Number).includes(new Date(t + 'T12:00:00').getDay()) ? t : choreNext(c, t);
}
const chores = () => all(C, 'chores');
const choresToday = () => chores().filter(c => !c.done && c.next && c.next <= todayISO()).sort((a, b) => a.next.localeCompare(b.next));
const choresDoneToday = () => chores().filter(c => c.lastDone === todayISO() && !(c.next && c.next <= todayISO()));
function choreDone(id) {
  const c = getItem(C, 'chores', id); if (!c) return;
  const t = todayISO(), nx = choreNext(c, t);
  put(C, 'chores', { ...c, prevNext: c.next, prevLast: c.lastDone || null, lastDone: t, next: nx, done: !nx });
  toast(nx ? `Feito! Volta ${whenTxt(nx).toLowerCase()}` : 'Feito!'); render();
}
function choreUndo(id) {
  const c = getItem(C, 'chores', id); if (!c) return;
  put(C, 'chores', { ...c, next: c.prevNext || todayISO(), lastDone: c.prevLast || null, done: false }); render();
}
function choreRow(c, { done = false } = {}) {
  const late = !done && c.next < todayISO();
  return `<div class="row-item">
    <button class="check ${done ? 'on' : ''}" data-act="${done ? 'ch-undo' : 'ch-done'}" data-id="${c.id}" aria-label="${done ? 'Desfazer' : 'Marcar como feita'}">${ic('check', 16)}</button>
    <div class="grow" data-act="ch-edit" data-id="${c.id}" role="button" tabindex="0"><div class="ri-t ${done ? 'striked' : ''}">${esc(c.name)}</div>
      <div class="ri-s">${esc((FREQ.find(f => f[0] === c.freq) || FREQ[0])[1])}${c.freq === 'semana' && c.days?.length ? ` (${c.days.map(d => WEEK[d]).join(', ')})` : ''}${c.room ? ` · ${esc(c.room)}` : ''}${!done && c.next ? ` · ${late ? `<b class="late-t">${whenTxt(c.next)}</b>` : whenTxt(c.next)}` : ''}</div></div>
    ${whoChip(c.who)}</div>`;
}
function openChore(id) {
  const c = id ? getItem(C, 'chores', id) : { who: 'ambos', freq: 'semana', days: [new Date().getDay()], next: todayISO() };
  openForm({
    title: id ? 'Editar tarefa' : 'Nova tarefa', coll: 'chores', item: c,
    show: st => [
      { k: 'name', label: 'Tarefa', full: true, ph: 'Ex.: Trocar a roupa de cama' },
      { k: 'who', label: 'Quem faz', type: 'select', options: [['thais', 'Thaís'], ['romulo', 'Rômulo'], ['ambos', 'Os dois']] },
      { k: 'room', label: 'Cômodo', type: 'select', options: [['', '—'], ...ROOMS] },
      { k: 'freq', label: 'Repetir', type: 'select', options: FREQ, redraw: true },
      ...(st.freq === 'semana' ? [{ k: 'days', label: 'Em quais dias', type: 'days' }] : [{ k: 'next', label: st.freq === 'uma' ? 'Para quando' : 'Próxima vez', type: 'date' }]),
      { k: 'notes', label: 'Observações', type: 'textarea', rows: 2 },
    ],
    prepare: it => { if (!id || it.freq !== c.freq || JSON.stringify(it.days) !== JSON.stringify(c.days)) { it.next = firstDue(it); it.done = false; } return it; },
  });
}
VIEWS.tarefas = () => {
  const f = UI.chf || 'hoje', t = todayISO();
  const list = f === 'hoje' ? choresToday() : chores().filter(c => !c.done && (f === 'todas' || c.who === f || c.who === 'ambos')).sort((a, b) => (a.next || '9').localeCompare(b.next || '9'));
  const doneT = f === 'hoje' ? choresDoneToday() : [];
  const tabs = [['hoje', 'Hoje'], ['todas', 'Todas'], ['thais', 'Thaís'], ['romulo', 'Rômulo']];
  const by = p => chores().filter(c => !c.done && (c.who === p || c.who === 'ambos') && c.next && c.next <= dPlus(t, 6)).length;
  return `<div class="grid g3">
    <div class="card hero"><div class="label">Hoje</div><div class="big">${choresDoneToday().length} de ${choresToday().length + choresDoneToday().length}</div><div class="small">tarefas feitas</div>
      <div class="hero-bar"><i style="width:${(choresToday().length + choresDoneToday().length) ? Math.round(choresDoneToday().length / (choresToday().length + choresDoneToday().length) * 100) : 0}%"></i></div></div>
    <div class="card stat"><div class="label">${whoChip('thais')} Thaís</div><div class="val">${by('thais')}</div><div class="sub">tarefas nos próximos 7 dias</div></div>
    <div class="card stat"><div class="label">${whoChip('romulo')} Rômulo</div><div class="val">${by('romulo')}</div><div class="sub">tarefas nos próximos 7 dias</div></div></div>
  <div class="card section"><div class="card-title"><div class="tabs">${tabs.map(([k, l]) => `<button class="${f === k ? 'active' : ''}" data-act="ch-f" data-f="${k}">${l}</button>`).join('')}</div><button class="btn sm" data-act="ch-new">${ic('plus', 16)} Tarefa</button></div>
    ${list.length ? list.map(c => choreRow(c)).join('') : `<div class="empty">${ic('circle-check', 30)}<div>${f === 'hoje' ? (chores().length ? 'Nada pendente para hoje.' : 'Cadastre as tarefas da casa, com quem faz e de quanto em quanto tempo.') : 'Nenhuma tarefa aqui.'}</div></div>`}
    ${doneT.length ? `<div class="sub-h">Feitas hoje</div>${doneT.map(c => choreRow(c, { done: true })).join('')}` : ''}
    ${!chores().length ? `<div class="sub-h">Sugestões</div><div class="chips">${['Lavar a louça', 'Tirar o lixo', 'Limpar o banheiro', 'Trocar a roupa de cama', 'Regar as plantas', 'Aspirar a casa', 'Lavar roupa', 'Limpar a geladeira'].map(s => `<button class="chip" data-act="ch-sug" data-n="${s}">+ ${s}</button>`).join('')}</div>` : ''}</div>`;
};

/* ---------------- mercado ---------------- */
const SHOP_SEC = ['Hortifrúti', 'Açougue e frios', 'Padaria', 'Mercearia', 'Bebidas', 'Limpeza', 'Higiene', 'Farmácia', 'Casa', 'Pet', 'Outros'];
const shopItems = () => all(C, 'shop');
function shopAdd(name, qty, section) {
  name = String(name || '').trim(); if (!name) return;
  const ex = shopItems().find(i => !i.done && i.name.toLowerCase() === name.toLowerCase());
  if (ex) { toast(`${name} já está na lista`); return; }
  put(C, 'shop', { name, qty: qty || '', section: section || guessSection(name), done: false });
  const h = kvGet(C, 'shopHist', []); if (!h.some(x => x.n.toLowerCase() === name.toLowerCase())) kvSet(C, 'shopHist', [{ n: name, s: section || guessSection(name) }, ...h].slice(0, 60));
}
const SEC_WORDS = { 'Hortifrúti': 'banana maçã tomate alface cebola alho batata cenoura limão fruta verdura legume ovo ovos', 'Açougue e frios': 'carne frango peixe presunto queijo mussarela peito linguiça', 'Padaria': 'pão bolo', 'Bebidas': 'água refrigerante suco cerveja vinho café leite', 'Limpeza': 'detergente sabão amaciante desinfetante esponja água sanitária multiuso papel toalha saco de lixo', 'Higiene': 'shampoo condicionador sabonete pasta escova papel higiênico desodorante absorvente', 'Farmácia': 'remédio dipirona curativo', 'Pet': 'ração areia' };
function guessSection(n) { n = n.toLowerCase(); for (const [s, w] of Object.entries(SEC_WORDS)) if (w.split(' ').some(x => x.length > 2 && n.includes(x))) return s; return 'Mercearia'; }
VIEWS.mercado = () => {
  const items = shopItems(), open = items.filter(i => !i.done), got = items.filter(i => i.done);
  const secs = SHOP_SEC.filter(s => open.some(i => (i.section || 'Outros') === s));
  const hist = kvGet(C, 'shopHist', []).filter(h => !open.some(i => i.name.toLowerCase() === h.n.toLowerCase())).slice(0, 18);
  return `<div class="card add-bar"><input class="input grow" id="sh-name" placeholder="Adicionar item (ex.: café)" autocomplete="off">
      <input class="input" id="sh-qty" placeholder="Qtd." style="max-width:96px"><select class="input" id="sh-sec" style="max-width:170px"><option value="">Setor automático</option>${sel(SHOP_SEC)}</select>
      <button class="btn" data-act="sh-add">${ic('plus', 16)} Adicionar</button></div>
    ${hist.length ? `<div class="section"><div class="sub-h">Comprar de novo</div><div class="chips">${hist.map(h => `<button class="chip" data-act="sh-again" data-n="${esc(h.n)}" data-s="${esc(h.s)}">+ ${esc(h.n)}</button>`).join('')}</div></div>` : ''}
    <div class="grid g2 section">${secs.map(s => `<div class="card"><div class="card-title"><h3>${esc(s)}</h3><span class="muted small">${open.filter(i => (i.section || 'Outros') === s).length}</span></div>
      ${open.filter(i => (i.section || 'Outros') === s).map(i => `<div class="row-item"><button class="check round" data-act="sh-tog" data-id="${i.id}" aria-label="Marcar ${esc(i.name)}">${ic('check', 14)}</button><div class="grow" data-act="sh-edit" data-id="${i.id}" role="button" tabindex="0"><div class="ri-t">${esc(i.name)}</div>${i.note ? `<div class="ri-s">${esc(i.note)}</div>` : ''}</div><span class="muted small">${esc(i.qty || '')}</span></div>`).join('')}</div>`).join('') || `<div class="card empty" style="grid-column:1/-1">${ic('shopping-basket', 30)}<div>A lista está vazia. Vale para tudo da casa: mercado, limpeza, farmácia e o que mais precisar.</div></div>`}</div>
    ${got.length ? `<div class="card section"><div class="card-title"><h3>No carrinho (${got.length})</h3><button class="btn sm line" data-act="sh-clear">Limpar comprados</button></div>
      ${got.map(i => `<div class="row-item"><button class="check round on" data-act="sh-tog" data-id="${i.id}" aria-label="Desmarcar ${esc(i.name)}">${ic('check', 14)}</button><div class="grow ri-t striked">${esc(i.name)}</div><span class="muted small">${esc(i.qty || '')}</span></div>`).join('')}</div>` : ''}`;
};
function openShopItem(id) {
  openForm({ title: 'Item da lista', coll: 'shop', item: getItem(C, 'shop', id), fields: [
    { k: 'name', label: 'Item', full: true }, { k: 'qty', label: 'Quantidade' }, { k: 'section', label: 'Setor', type: 'select', options: SHOP_SEC },
    { k: 'note', label: 'Marca ou observação', full: true, ph: 'Ex.: Pilão, pacote de 500 g' }] });
}

/* ---------------- receitas ---------------- */
const REC_CATS = ['Café da manhã', 'Almoço', 'Jantar', 'Lanche', 'Sobremesa', 'Bebida', 'Molhos e básicos'];
const lines = s => String(s || '').split('\n').map(x => x.replace(/^\s*(\d+[.)-]|[-•*])\s*/, '').trim()).filter(Boolean);
VIEWS.receitas = () => {
  const q = (UI.rq || '').toLowerCase(), cat = UI.rc || '';
  const list = all(C, 'recipes').filter(r => (!cat || r.category === cat) && (!q || (r.name + ' ' + (r.ingredients || '')).toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="card add-bar"><input class="input grow" data-input="rq" value="${esc(UI.rq || '')}" placeholder="Buscar receita ou ingrediente"><button class="btn" data-act="rec-new">${ic('plus', 16)} Receita</button></div>
    <div class="chips section">${[['', 'Todas'], ...REC_CATS.map(c => [c, c])].map(([k, l]) => `<button class="chip ${cat === k ? 'active' : ''}" data-act="rec-cat" data-c="${esc(k)}">${esc(l)}</button>`).join('')}</div>
    <div class="cards-grid section">${list.map(r => `<button class="rcard" data-act="rec-open" data-id="${r.id}">${photoHTML(r.photos, 'rcard-ph', false)}<span class="rcard-b"><b>${esc(r.name)}</b><span class="muted small">${[r.category, r.time && esc(recTime(r.time)), r.servings && `${esc(r.servings)} porções`].filter(Boolean).join(' · ')}</span></span></button>`).join('') || `<div class="card empty" style="grid-column:1/-1">${ic('chef-hat', 30)}<div>${all(C, 'recipes').length ? 'Nenhuma receita encontrada.' : 'Guarde aqui as receitas de vocês, com os ingredientes e o passo a passo.'}</div></div>`}</div>`;
};
function openRecipeEdit(id) {
  openForm({ title: id ? 'Editar receita' : 'Nova receita', coll: 'recipes', item: id ? getItem(C, 'recipes', id) : { category: 'Almoço' }, after: it => openRecipe(it.id), fields: [
    { k: 'name', label: 'Nome da receita', full: true }, { k: 'category', label: 'Tipo', type: 'select', options: REC_CATS },
    { k: 'time', label: 'Tempo de preparo', ph: 'Ex.: 40 min' }, { k: 'servings', label: 'Rende (porções)', type: 'number' }, { k: 'link', label: 'Link do vídeo ou site (opcional)', full: true, ph: 'https://' },
    { k: 'photos', label: 'Fotos', type: 'photos' },
    { k: 'ingredients', label: 'Ingredientes', type: 'textarea', rows: 6, ph: 'Um por linha\n2 xícaras de farinha\n3 ovos', hint: 'Um ingrediente por linha.' },
    { k: 'steps', label: 'Modo de preparo', type: 'textarea', rows: 8, ph: 'Um passo por linha\nBata os ovos com o açúcar.\nAcrescente a farinha aos poucos.', hint: 'Um passo por linha: eles viram uma lista numerada.' },
    { k: 'notes', label: 'Dicas', type: 'textarea', rows: 2 }] });
}
function openRecipe(id) {
  const r = getItem(C, 'recipes', id); if (!r) return;
  const ing = lines(r.ingredients), steps = lines(r.steps), link = /^https:\/\//.test(r.link || '') ? r.link : '';
  const m = openModal(`${modalHead(esc(r.name))}<div class="modal-body stack">
    ${r.photos?.length ? `<div class="rec-photos">${receiptsHTML(r.photos, { edit: false, p: C })}</div>` : ''}
    <div class="muted small">${[r.category, recTime(r.time), r.servings && `${r.servings} porções`].filter(Boolean).map(esc).join(' · ')}</div>
    ${ing.length ? `<div><h4>Ingredientes</h4><div class="stack" style="gap:6px">${ing.map((x, i) => `<label class="row small"><input type="checkbox" data-ing="${i}" checked><span class="grow">${esc(x)}</span></label>`).join('')}</div></div>` : ''}
    ${steps.length ? `<div><h4>Modo de preparo</h4><ol class="steps">${steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}
    ${r.notes ? `<div class="card soft small">${esc(r.notes)}</div>` : ''}
    ${link ? `<a class="btn line" href="${esc(link)}" target="_blank" rel="noopener">${ic('external-link', 16)} Abrir vídeo ou site</a>` : ''}</div>
    <div class="modal-foot"><button class="btn line" id="rv-edit" style="margin-right:auto">${ic('pencil', 16)} Editar</button>${ing.length ? `<button class="btn" id="rv-shop">${ic('shopping-basket', 16)} Marcados para a lista</button>` : ''}</div>`);
  hydrateReceipts(m);
  m.querySelector('#rv-edit').addEventListener('click', () => { closeModal(); openRecipeEdit(id); });
  m.querySelector('#rv-shop')?.addEventListener('click', () => {
    const pick = [...m.querySelectorAll('[data-ing]:checked')].map(x => ing[x.dataset.ing]);
    pick.forEach(x => shopAdd(x, '', guessSection(x))); closeModal(); toast(`${pick.length} itens na lista de mercado`); render();
  });
}

/* ---------------- enxoval ---------------- */
const ENX_TYPES = ['Eletro', 'Eletrônico', 'Móvel', 'Utensílio', 'Cama, mesa e banho', 'Decoração', 'Limpeza e organização', 'Outro'];
const ENX_PRIO = [['alta', 'Precisa já'], ['media', 'Logo'], ['baixa', 'Pode esperar']];
const enx = () => all(C, 'enxoval');
const enxCost = i => (i.gift && i.status === 'comprado' ? 0 : Number(i.status === 'comprado' ? (i.paid || i.price) : i.price) || 0) * (Number(i.qty) || 1);
VIEWS.enxoval = () => {
  const items = enx(), room = UI.er || '', st = UI.es || 'todos';
  const list = items.filter(i => (!room || i.room === room) && (st === 'todos' || i.status === st || (st === 'quero' && i.status !== 'comprado'))).sort((a, b) => (a.status === 'comprado') - (b.status === 'comprado') || ['alta', 'media', 'baixa'].indexOf(a.prio || 'media') - ['alta', 'media', 'baixa'].indexOf(b.prio || 'media') || a.name.localeCompare(b.name));
  const bought = items.filter(i => i.status === 'comprado'), left = items.filter(i => i.status !== 'comprado');
  const rooms = ROOMS.filter(r => items.some(i => i.room === r));
  return `<div class="grid g3">
    <div class="card hero"><div class="label">Enxoval</div><div class="big">${bought.length} de ${items.length}</div><div class="small">itens comprados</div><div class="hero-bar"><i style="width:${items.length ? Math.round(bought.length / items.length * 100) : 0}%"></i></div></div>
    <div class="card stat"><div class="label">Já compramos</div><div class="val num pos">${money(sum(bought, enxCost))}</div><div class="sub">${bought.length} itens</div></div>
    <div class="card stat"><div class="label">Falta comprar</div><div class="val num" style="color:#8A5A00">${money(sum(left, enxCost))}</div><div class="sub">${left.length} itens${left.some(i => !i.price) ? ', alguns sem preço' : ''}</div></div></div>
  <div class="card section"><div class="card-title"><div class="tabs">${[['todos', 'Todos'], ['quero', 'Falta comprar'], ['comprado', 'Comprados']].map(([k, l]) => `<button class="${st === k ? 'active' : ''}" data-act="en-st" data-v="${k}">${l}</button>`).join('')}</div><div class="row" style="gap:8px"><button class="btn sm line" data-act="en-gifts">${ic('gift', 16)} Lista de presentes</button><button class="btn sm" data-act="en-new">${ic('plus', 16)} Item</button></div></div>
    ${rooms.length > 1 ? `<div class="chips" style="margin-bottom:12px">${[['', 'Todos os cômodos'], ...rooms.map(r => [r, r])].map(([k, l]) => `<button class="chip ${room === k ? 'active' : ''}" data-act="en-room" data-v="${esc(k)}">${esc(l)}</button>`).join('')}</div>` : ''}
    <div class="cards-grid">${list.map(i => `<div class="ecard ${i.status === 'comprado' ? 'is-done' : ''}">${!(i.photos && i.photos.length) && giftImg(i) ? `<span class="ecard-ph"><img src="${esc(giftImg(i))}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>` : photoHTML(i.photos, 'ecard-ph')}
      <div class="ecard-b" data-act="en-edit" data-id="${i.id}" role="button" tabindex="0"><div class="row between" style="gap:6px"><b>${esc(i.name)}</b>${i.status === 'comprado' ? pillHTML('Comprado', 'ok') : i.prio === 'alta' ? pillHTML('Precisa já', 'late') : ''}</div>
        <div class="muted small">${[i.brand && esc(i.brand), i.model && esc(i.model)].filter(Boolean).join(' · ') || '&nbsp;'}</div>
        <div class="muted small">${[i.room, i.type, i.store].filter(Boolean).map(esc).join(' · ')}</div>${i.gift ? `<div class="gift-tag">${ic('gift', 13)} Lista de presentes</div>` : ''}
        <div class="row between" style="margin-top:6px"><b class="num">${enxCost(i) ? money(enxCost(i)) : '<span class="muted">sem preço</span>'}</b>${Number(i.qty) > 1 ? `<span class="small muted">${i.qty} un.</span>` : ''}</div></div>
      <div class="ecard-f">${/^https:\/\//.test(i.link || '') ? `<a class="icon-btn" href="${esc(i.link)}" target="_blank" rel="noopener" aria-label="Abrir link do produto">${ic('external-link', 16)}</a>` : '<span></span>'}<button class="btn sm ${i.status === 'comprado' ? 'line' : ''}" data-act="en-tog" data-id="${i.id}">${i.status === 'comprado' ? 'Desfazer' : i.gift ? 'Ganhamos' : 'Comprei'}</button></div></div>`).join('') || `<div class="empty" style="grid-column:1/-1">${ic('sofa', 30)}<div>${items.length ? 'Nada aqui.' : 'Anote tudo o que a casa nova precisa: eletros, móveis, utensílios, com a marca que vocês querem, foto, link e preço.'}</div></div>`}</div>
    ${!items.length ? `<div class="sub-h">Sugestões</div><div class="chips">${['Geladeira', 'Fogão', 'Micro-ondas', 'Máquina de lavar', 'Aspirador', 'Air fryer', 'Liquidificador', 'Jogo de panelas', 'Jogo de cama', 'Toalhas', 'Sofá', 'Cama'].map(s => `<button class="chip" data-act="en-sug" data-n="${s}">+ ${s}</button>`).join('')}</div>` : ''}</div>`;
};
function openEnx(id, name) {
  const elet = ['Geladeira', 'Fogão', 'Micro-ondas', 'Máquina de lavar', 'Aspirador', 'Air fryer', 'Liquidificador'];
  const it = id ? getItem(C, 'enxoval', id) : { name: name || '', status: 'quero', prio: 'media', qty: 1, type: elet.includes(name) ? 'Eletro' : '', room: ['Geladeira', 'Fogão', 'Micro-ondas', 'Air fryer', 'Liquidificador', 'Jogo de panelas'].includes(name) ? 'Cozinha' : '' };
  openForm({ title: id ? 'Item do enxoval' : 'Novo item do enxoval', coll: 'enxoval', item: it,
    show: st => [
      { k: 'name', label: 'O que é', full: true, ph: 'Ex.: Geladeira' },
      { k: 'brand', label: 'Marca que queremos', ph: 'Ex.: Brastemp' }, { k: 'model', label: 'Modelo, cor ou tamanho', ph: 'Ex.: Frost free 400 L inox' },
      { k: 'room', label: 'Cômodo', type: 'select', options: [['', '—'], ...ROOMS] }, { k: 'type', label: 'Tipo', type: 'select', options: [['', '—'], ...ENX_TYPES] },
      { k: 'price', label: 'Preço', type: 'money' }, { k: 'qty', label: 'Quantidade', type: 'number' },
      { k: 'store', label: 'Loja', ph: 'Ex.: Magalu' }, { k: 'link', label: 'Link do produto', ph: 'https://' },
      { k: 'prio', label: 'Prioridade', type: 'select', options: ENX_PRIO }, { k: 'status', label: 'Situação', type: 'select', options: [['quero', 'Falta comprar'], ['comprado', 'Comprado']], redraw: true },
      ...(st.status === 'comprado' ? [{ k: 'paid', label: 'Quanto pagamos', type: 'money' }, { k: 'boughtAt', label: 'Data da compra', type: 'date' }] : []),
      { k: 'photos', label: 'Fotos do produto', type: 'photos' },
      { k: 'notes', label: 'Observações', type: 'textarea', rows: 2 }],
    prepare: x => { if (x.status === 'comprado' && !x.boughtAt) x.boughtAt = todayISO(); return x; } });
}

/* ---------------- importar a lista de presentes do site do casamento (casar.com) ----------------
   O app lê a página pública de presentes direto do aparelho; nada da lista fica guardado no código. */
const GIFT_HOST = 'noivos.casar.com';
const giftImg = i => (typeof i.imgUrl === 'string' && i.imgUrl.startsWith('https://' + GIFT_HOST + '/thumb/') ? i.imgUrl : '');
const GIFT_SKIP = /caixa surpresa|\bcota|lua de mel|\bvale\b|\bpix\b|dinheiro|contribui|experi[eê]ncia|ajuda para/i;
function giftUrlOf(txt) {
  let u; try { u = new URL(String(txt || '').trim()); } catch { return ''; }
  if (u.protocol !== 'https:' || u.hostname !== GIFT_HOST) return '';
  const slug = u.pathname.split('/').filter(Boolean)[0]; if (!slug || !/^[\w-]+$/.test(slug)) return '';
  return `https://${GIFT_HOST}/${slug}/presentes`;
}
function jsonAt(txt, start) { // lê um array JSON começando em txt[start] === '['
  let depth = 0, str = false, esc2 = false;
  for (let k = start; k < txt.length; k++) {
    const ch = txt[k];
    if (str) { if (esc2) esc2 = false; else if (ch === '\\') esc2 = true; else if (ch === '"') str = false; continue; }
    if (ch === '"') str = true; else if (ch === '[' || ch === '{') depth++; else if (ch === ']' || ch === '}') { depth--; if (!depth) return JSON.parse(txt.slice(start, k + 1)); }
  }
  throw new Error('fim');
}
function parseGifts(html) {
  const t = html.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const k = t.indexOf('setGiftsData('); if (k < 0) throw new Error('sem lista');
  return jsonAt(t, k + 'setGiftsData('.length);
}
function giftGuess(name) {
  const n = name.toLowerCase(), has = (...w) => w.some(x => n.includes(x));
  let type = 'Utensílio', room = 'Cozinha';
  if (has('air fryer', 'batedeira', 'cafeteira', 'espremedor', 'grill', 'lava-louça', 'lava louça', 'liquidificador', 'micro-ondas', 'mixer', 'panela de pressão elétrica', 'processador', 'purificador')) type = 'Eletro';
  if (has('lava e seca', 'máquina de lavar')) { type = 'Eletro'; room = 'Lavanderia'; }
  if (has('ferro de passar')) { type = 'Eletro'; room = 'Lavanderia'; }
  if (has('robô aspirador', 'aspirador')) { type = 'Eletro'; room = 'Casa toda'; }
  if (has('smart tv', 'echo', 'alexa')) { type = 'Eletrônico'; room = 'Sala'; }
  if (has('fechadura')) { type = 'Eletrônico'; room = 'Casa toda'; }
  if (has('chuveiro')) { type = 'Eletro'; room = 'Banheiro'; }
  if (has('sofá')) { type = 'Móvel'; room = 'Sala'; }
  if (has('edredom', 'lençol', 'jogo de cama')) { type = 'Cama, mesa e banho'; room = 'Quarto'; }
  if (has('toalha')) { type = 'Cama, mesa e banho'; room = 'Banheiro'; }
  if (has('kit banheiro')) { type = 'Cama, mesa e banho'; room = 'Banheiro'; }
  if (has('kit limpeza', 'lixeira', 'escada')) { type = 'Limpeza e organização'; room = has('lixeira') ? 'Cozinha' : 'Casa toda'; }
  if (has('porta retrato', 'vaso')) { type = 'Decoração'; room = 'Sala'; }
  const brand = (name.match(/\b(Electrolux|Tramontina|Wolff|Lyor|LYOR|Samsung|Xiaomi|Philco|Polishop|Lorenzetti|Ezviz|Amazon|Oxford|Smart WD11T)\b/i) || [])[1] || '';
  return { type, room, brand: brand && brand !== 'Smart WD11T' ? brand[0].toUpperCase() + brand.slice(1).toLowerCase().replace('lyor', 'Lyor') : '' };
}
function openGiftImport() {
  const saved = kvGet(C, 'giftUrl', '');
  const m = openModal(`${modalHead('Lista de presentes')}<div class="modal-body stack">
    <p class="muted small">Cole o link do site do casamento. O app lê a página de presentes e mostra o que vai entrar no enxoval antes de salvar. Nada muda no site.</p>
    <label class="field"><span>Link do site</span><input class="input" id="gf-url" inputmode="url" placeholder="https://noivos.casar.com/..." value="${esc(saved)}"></label>
    <div id="gf-out"></div></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="gf-go">Buscar presentes</button></div>`);
  let found = null;
  const go = m.querySelector('#gf-go'), out = m.querySelector('#gf-out');
  go.addEventListener('click', async () => {
    if (found) return importGifts(found.filter((g, n) => m.querySelector(`#gf-c${n}`)?.checked));
    const url = giftUrlOf(m.querySelector('#gf-url').value);
    if (!url) { out.innerHTML = `<div class="confirm-banner">Esse link não parece ser do site do casamento (noivos.casar.com).</div>`; return; }
    go.disabled = true; go.textContent = 'Buscando...';
    try {
      const r = await fetch(url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(r.status);
      const raw = parseGifts(await r.text());
      kvSet(C, 'giftUrl', url);
      const have = enx(), srcs = new Set(have.map(i => i.src).filter(Boolean)), names = new Set(have.filter(i => !i.src).map(i => i.name.trim().toLowerCase()));
      const skipped = [], dupes = [];
      found = [];
      raw.forEach(g => {
        const name = String(g.nome || '').replace(/\s+/g, ' ').trim(); if (!name) return;
        if (GIFT_SKIP.test(name)) { skipped.push(name); return; }
        const src = 'casar:' + g.id;
        if (srcs.has(src) || names.has(name.toLowerCase())) { dupes.push(name); return; }
        const img = /^[\w.-]+$/.test(g.img || '') && /^\d+$/.test(g.id_wed || '') ? `https://${GIFT_HOST}/thumb/400x400x1/dados/sitenoivos/wed${g.id_wed}/presentes/${g.img}` : '';
        found.push({ name, price: Math.round(Number(g.valor_final || g.valor_venda) * 100) / 100 || 0, imgUrl: img, src, ...giftGuess(name) });
      });
      out.innerHTML = `<div class="gift-sum"><b>${found.length} presentes para adicionar</b>${dupes.length ? `<span>${dupes.length} já estavam no enxoval e ficam como estão.</span>` : ''}${skipped.length ? `<span>${skipped.length} ficam de fora porque são cotas em dinheiro (${esc(skipped.slice(0, 3).join(', '))}${skipped.length > 3 ? '...' : ''}).</span>` : ''}</div>
        <div class="gift-list">${found.map((g, n) => `<label class="gift-row"><input type="checkbox" id="gf-c${n}" checked>${g.imgUrl ? `<img src="${esc(g.imgUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="gi">${ic('gift', 16)}</span>`}<span class="grow"><b>${esc(g.name)}</b><small>${esc(g.room)} · ${esc(g.type)}</small></span><b class="num">${money(g.price)}</b></label>`).join('')}</div>`;
      go.textContent = found.length ? `Adicionar ${found.length} ao enxoval` : 'Nada novo para adicionar'; go.disabled = !found.length;
    } catch (e) { found = null; go.disabled = false; go.textContent = 'Buscar presentes'; out.innerHTML = `<div class="confirm-banner">Não consegui ler a lista agora. Confira o link e a internet e tente de novo.</div>`; }
  });
}
function importGifts(list) {
  if (!list.length) { closeModal(); return; }
  list.forEach(g => put(C, 'enxoval', { name: g.name, brand: g.brand, room: g.room, type: g.type, price: g.price, qty: 1, store: '', status: 'quero', prio: 'media', gift: true, src: g.src, imgUrl: g.imgUrl }));
  closeModal(); UI.view = 'enxoval'; render(); toast(`${list.length} presentes adicionados ao enxoval`);
}

/* ---------------- manutenção, garantias e contatos ---------------- */
const maintNext = m => (m.last ? mPlus(m.last, Number(m.every) || 12) : m.first || todayISO());
const maintState = m => { const n = daysTo(maintNext(m)); return n < 0 ? 'late' : n <= 30 ? 'pend' : 'ok'; };
VIEWS.manutencao = () => {
  const list = all(C, 'maint').sort((a, b) => maintNext(a).localeCompare(maintNext(b)));
  return `<div class="card section" style="margin-top:0"><div class="card-title"><div><h3>Manutenção da casa</h3><div class="muted small">O que precisa ser feito de tempos em tempos, com a data da próxima vez.</div></div><button class="btn sm" data-act="mt-new">${ic('plus', 16)} Item</button></div>
    ${list.map(m => { const s = maintState(m); return `<div class="row-item"><span class="dot-ic">${ic('wrench', 16)}</span><div class="grow" data-act="mt-edit" data-id="${m.id}" role="button" tabindex="0"><div class="ri-t">${esc(m.name)}</div><div class="ri-s">A cada ${Number(m.every) || 12} ${Number(m.every) === 1 ? 'mês' : 'meses'}${m.last ? ` · última em ${dateBR(m.last)}` : ''}${m.who ? ` · ${esc(m.who)}` : ''}</div></div>
      <div style="text-align:right">${pillHTML(s === 'late' ? 'Atrasada' : dateBR(maintNext(m)), s)}</div><button class="btn sm line" data-act="mt-done" data-id="${m.id}">Feito</button></div>`; }).join('') || `<div class="empty">${ic('wrench', 30)}<div>Nenhum item ainda.</div></div>`}
    ${list.length < 3 ? `<div class="sub-h">Sugestões</div><div class="chips">${[['Limpar filtro do ar-condicionado', 3], ['Trocar refil do filtro de água', 6], ['Limpar a caixa d’água', 6], ['Dedetização', 12], ['Revisão do gás', 12], ['Limpar calhas e ralos', 6], ['Trocar pilhas dos detectores', 12]].map(([n, e]) => `<button class="chip" data-act="mt-sug" data-n="${n}" data-e="${e}">+ ${n}</button>`).join('')}</div>` : ''}</div>`;
};
function openMaint(id, name, every) {
  openForm({ title: id ? 'Manutenção' : 'Nova manutenção', coll: 'maint', item: id ? getItem(C, 'maint', id) : { name: name || '', every: Number(every) || 6, first: todayISO() }, fields: [
    { k: 'name', label: 'O que fazer', full: true }, { k: 'every', label: 'A cada quantos meses', type: 'number' },
    { k: 'last', label: 'Última vez (se souber)', type: 'date' }, { k: 'who', label: 'Quem faz ou empresa', ph: 'Ex.: Refrigeração Silva' }, { k: 'cost', label: 'Custo médio', type: 'money' },
    { k: 'notes', label: 'Observações', type: 'textarea', rows: 2 }] });
}
const warEnd = w => (w.bought ? mPlus(w.bought, Number(w.months) || 12) : '');
VIEWS.garantias = () => {
  const list = all(C, 'warranty').sort((a, b) => (warEnd(a) || '9').localeCompare(warEnd(b) || '9'));
  return `<div class="card" ><div class="card-title"><div><h3>Garantias e manuais</h3><div class="muted small">Guarde a nota fiscal e o manual de cada aparelho, e veja até quando vai a garantia.</div></div><button class="btn sm" data-act="wr-new">${ic('plus', 16)} Produto</button></div>
    ${list.map(w => { const e = warEnd(w), n = e ? daysTo(e) : null; return `<div class="row-item">${photoHTML(w.photos, 'ph sm')}<div class="grow" data-act="wr-edit" data-id="${w.id}" role="button" tabindex="0"><div class="ri-t">${esc(w.name)}</div><div class="ri-s">${[w.store, w.bought && `comprado em ${dateBR(w.bought)}`].filter(Boolean).map(esc).join(' · ')}</div></div>
      ${e ? pillHTML(n < 0 ? 'Garantia vencida' : `Até ${dateBR(e)}`, n < 0 ? 'gray' : n <= 60 ? 'pend' : 'ok') : ''}</div>`; }).join('') || `<div class="empty">${ic('shield-check', 30)}<div>Nenhum produto ainda. Ao marcar um item do enxoval como comprado, cadastre aqui a garantia dele.</div></div>`}</div>`;
};
function openWarranty(id, from) {
  openForm({ title: id ? 'Garantia' : 'Nova garantia', coll: 'warranty', item: id ? getItem(C, 'warranty', id) : { name: from?.name || '', store: from?.store || '', bought: from?.boughtAt || todayISO(), months: 12 }, fields: [
    { k: 'name', label: 'Produto', full: true }, { k: 'store', label: 'Loja' }, { k: 'bought', label: 'Data da compra', type: 'date' },
    { k: 'months', label: 'Garantia (meses)', type: 'number' }, { k: 'serial', label: 'Nº de série (opcional)' },
    { k: 'photos', label: 'Nota fiscal, manual e certificado (foto ou PDF)', type: 'photos' }, { k: 'notes', label: 'Observações', type: 'textarea', rows: 2 }] });
}
const telHref = p => String(p || '').replace(/[^\d+]/g, '');
VIEWS.contatos = () => {
  const list = all(C, 'contacts').sort((a, b) => (a.kind === 'info') - (b.kind === 'info') || a.name.localeCompare(b.name));
  const ppl = list.filter(c => c.kind !== 'info'), info = list.filter(c => c.kind === 'info');
  return `<div class="grid g2"><div class="card"><div class="card-title"><div><h3>Contatos da casa</h3><div class="muted small">Síndico, eletricista, encanador, diarista, veterinário…</div></div><button class="btn sm" data-act="ct-new">${ic('plus', 16)} Contato</button></div>
    ${ppl.map(c => `<div class="row-item"><span class="dot-ic">${ic('user', 16)}</span><div class="grow" data-act="ct-edit" data-id="${c.id}" role="button" tabindex="0"><div class="ri-t">${esc(c.name)}</div><div class="ri-s">${[c.role, c.phone].filter(Boolean).map(esc).join(' · ')}</div></div>${telHref(c.phone) ? `<a class="icon-btn" href="tel:${esc(telHref(c.phone))}" aria-label="Ligar para ${esc(c.name)}">${ic('phone', 16)}</a>` : ''}</div>`).join('') || `<div class="empty">${ic('phone', 28)}<div>Nenhum contato ainda.</div></div>`}</div>
    <div class="card"><div class="card-title"><div><h3>Informações da casa</h3><div class="muted small">Wi-Fi, medidas dos cômodos, códigos, horários do condomínio…</div></div><button class="btn sm" data-act="in-new">${ic('plus', 16)} Anotação</button></div>
    ${info.map(c => `<div class="row-item"><span class="dot-ic">${ic('file-text', 16)}</span><div class="grow" data-act="in-edit" data-id="${c.id}" role="button" tabindex="0"><div class="ri-t">${esc(c.name)}</div><div class="ri-s pre">${esc(c.text || '')}</div></div></div>`).join('') || `<div class="empty">${ic('file-text', 28)}<div>Nada anotado ainda.</div></div>`}</div></div>`;
};
const openContact = id => openForm({ title: id ? 'Contato' : 'Novo contato', coll: 'contacts', item: id ? getItem(C, 'contacts', id) : {}, fields: [{ k: 'name', label: 'Nome', full: true }, { k: 'role', label: 'O que faz', ph: 'Ex.: Eletricista' }, { k: 'phone', label: 'Telefone', type: 'tel' }, { k: 'notes', label: 'Observações', type: 'textarea', rows: 2 }] });
const openInfo = id => openForm({ title: id ? 'Anotação' : 'Nova anotação', coll: 'contacts', item: id ? getItem(C, 'contacts', id) : { kind: 'info' }, fields: [{ k: 'name', label: 'Título', full: true, ph: 'Ex.: Wi-Fi' }, { k: 'text', label: 'Texto', type: 'textarea', rows: 5, ph: 'Rede: …\nSenha: …' }] });

/* ---------------- contas da casa (usa os gastos fixos da casa) ---------------- */
const BILL_SUG = [['Energia elétrica', 'consumo'], ['Água', 'consumo'], ['Gás', 'consumo'], ['Internet', 'consumo'], ['Condomínio', 'outros'], ['Aluguel', 'outros'], ['IPTU', 'outros'], ['Celular', 'consumo'], ['Streaming', 'assinatura']];
function billRow(x) {
  const { f } = x, ym = UI.month, n = fixedNumber(f, ym), paid = x.s === 'pago', dd = paid ? 0 : daysTo(x.due);
  const pill = paid ? pillHTML(`Paga em ${dateBR(x.tx.date).slice(0, 5)}`, 'ok') : x.s === 'atrasado' ? pillHTML(dd === -1 ? 'Venceu ontem' : `Atrasada ${-dd} dias`, 'late') : pillHTML(dd === 0 ? 'Vence hoje' : dd === 1 ? 'Vence amanhã' : `Vence em ${dd} dias`, dd <= 5 ? 'pend' : 'gray');
  return `<div class="row-item bill ${paid ? 'is-paid' : ''}"><span class="dot-ic">${ic((FIXED_GROUPS[f.group] || FIXED_GROUPS.outros).icon, 17)}</span>
    <div class="grow" data-act="fixed-edit" data-id="${f.id}" role="button" tabindex="0"><div class="ri-t">${esc(f.name)}</div><div class="ri-s">Vence dia ${f.dueDay}${n ? ` · parcela ${n}/${f.financing.total}` : ''}${f.split?.length ? ` · dividida com ${esc(f.split.map(s => s.name).join(', '))}` : ''}</div></div>
    <div class="bill-r"><b class="num">${money(paid ? x.tx.amount : fixedMyShare(f))}</b>${!paid && f.split?.length ? `<span class="ri-s">sua parte de ${money(f.amount)}</span>` : ''}${pill}</div>
    ${paid ? `<button class="icon-btn" title="Desfazer pagamento" aria-label="Desfazer pagamento" data-act="fixed-unpay" data-id="${f.id}">${ic('undo-2', 17)}</button>` : `<button class="btn sm" data-act="fixed-pay" data-id="${f.id}">Pagar</button>`}</div>`;
}
VIEWS.contas = () => {
  const ym = UI.month, mName = MONTHS[Number(ym.slice(5)) - 1];
  const list = all(C, 'fixed').filter(f => fixedActiveIn(f, ym)).map(f => ({ f, ...fixedStatus(f, ym, C) }));
  const pend = list.filter(x => x.s !== 'pago').sort((a, b) => a.due.localeCompare(b.due)), paid = list.filter(x => x.s === 'pago');
  const late = pend.filter(x => x.s === 'atrasado');
  const have = new Set(all(C, 'fixed').map(f => f.name.toLowerCase()));
  const sug = BILL_SUG.filter(([n]) => !have.has(n.toLowerCase()));
  return `<div class="kpis">
    <div class="card kpi"><span>Contas de ${mName}</span><b class="num">${money(sum(list, x => (x.s === 'pago' ? x.tx.amount : x.f.amount)))}</b><small>${list.length} ${list.length === 1 ? 'conta' : 'contas'}</small></div>
    <div class="card kpi"><span>Já pago</span><b class="num pos">${money(sum(paid, x => x.tx.amount))}</b><small>${paid.length} de ${list.length} pagas</small></div>
    <div class="card kpi"><span>Falta pagar</span><b class="num" style="color:${late.length ? '#B42318' : '#8A5A00'}">${money(sum(pend, x => fixedMyShare(x.f)))}</b><small>${late.length ? `${late.length} atrasada${late.length > 1 ? 's' : ''}` : pend.length ? `próxima: ${esc(pend[0].f.name)}, ${whenTxt(pend[0].due).toLowerCase()}` : 'tudo pago'}</small></div></div>
  <div class="card section"><div class="card-title"><h3>A pagar em ${mName}</h3><button class="btn sm" data-act="fixed-new">${ic('plus', 16)} Conta</button></div>
    ${pend.length ? pend.map(billRow).join('') : `<div class="empty">${ic('circle-check', 28)}<div>${list.length ? 'Todas as contas do mês estão pagas.' : 'Cadastre as contas da casa: luz, água, internet, condomínio…'}</div></div>`}
    ${sug.length ? `<div class="sub-h">Adicionar rápido</div><div class="chips">${sug.map(([n, g]) => `<button class="chip" data-act="fixed-new" data-g="${g}" data-name="${n}">+ ${n}</button>`).join('')}</div>` : ''}</div>
  ${paid.length ? `<div class="card section"><div class="card-title"><h3>Pagas</h3><span class="muted small">${paid.length}</span></div>${paid.map(billRow).join('')}</div>` : ''}
  ${splitBoard(C)}`;
};
VIEWS.extrato = () => VIEWS.transacoes(C);
const billsOpen = ym => all(C, 'fixed').filter(f => fixedActiveIn(f, ym)).map(f => ({ f, ...fixedStatus(f, ym, C) })).filter(x => x.s !== 'pago').sort((a, b) => a.due.localeCompare(b.due));

/* ---------------- início ---------------- */
VIEWS.inicio = () => {
  const t = todayISO(), d = new Date(t + 'T12:00:00'), h = new Date().getHours();
  const hello = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const td = choresToday(), dn = choresDoneToday(), bills = billsOpen(curMonth()), soon = bills.filter(b => daysTo(b.due) <= 7);
  const shop = shopItems().filter(i => !i.done), items = enx(), bought = items.filter(i => i.status === 'comprado');
  const wed = all(C, 'wedding'), wTot = sum(wed, w => w.total), wPaid = sum(wed.map(weddingSplit), x => Math.min(x.paidUs, x.ours) + Math.min(x.paidGift, x.gift));
  const mt = all(C, 'maint').filter(m => maintState(m) !== 'ok').sort((a, b) => maintNext(a).localeCompare(maintNext(b)));
  const tile = (v, icon, label, big, sub, tone = '') => `<button class="card tile" data-act="nav" data-v="${v}"><span class="tile-h"><span class="dot-ic">${ic(icon, 18)}</span>${label}<span class="tile-go">${ic('arrow-up-right', 15)}</span></span><span class="tile-v ${tone}">${big}</span><span class="tile-s">${sub}</span></button>`;
  return `<div class="hello"><h1>${hello}!</h1><div class="muted">${['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'][d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()}</div></div>
  <div class="card hero today">
    <div class="row between wrap"><div><div class="label">Hoje na casa</div><div class="big">${td.length ? `${td.length} ${td.length === 1 ? 'tarefa' : 'tarefas'} para hoje` : dn.length ? 'Tudo feito hoje!' : 'Nenhuma tarefa para hoje'}</div></div><button class="btn lime sm" data-act="ch-new">${ic('plus', 16)} Tarefa</button></div>
    <div class="today-list">${td.slice(0, 6).map(c => `<div class="today-item"><button class="check" data-act="ch-done" data-id="${c.id}" aria-label="Marcar ${esc(c.name)} como feita">${ic('check', 15)}</button><span class="grow">${esc(c.name)}${c.next < t ? ' <small>(atrasada)</small>' : ''}</span>${whoChip(c.who)}</div>`).join('')}
      ${td.length > 6 ? `<button class="link-btn light" data-act="nav" data-v="tarefas">ver mais ${td.length - 6}</button>` : ''}</div></div>
  <div class="tiles section">
    ${tile('contas', 'receipt', 'Contas a pagar', bills.length ? money(sum(bills, b => fixedMyShare(b.f))) : 'Tudo pago', bills.length ? `${bills.length} ${bills.length === 1 ? 'conta' : 'contas'}${soon.length ? `, ${soon.length} vence${soon.length > 1 ? 'm' : ''} em 7 dias` : ''}` : all(C, 'fixed').length ? 'neste mês' : 'cadastre luz, água, internet…', bills.some(b => b.s === 'atrasado') ? 'neg' : '')}
    ${tile('mercado', 'shopping-basket', 'Lista de mercado', `${shop.length} ${shop.length === 1 ? 'item' : 'itens'}`, shop.length ? shop.slice(0, 3).map(i => esc(i.name)).join(', ') + (shop.length > 3 ? '…' : '') : 'a lista está vazia')}
    ${tile('enxoval', 'sofa', 'Enxoval', items.length ? `${Math.round(bought.length / items.length * 100)}%` : '—', items.length ? `${bought.length} de ${items.length} itens comprados` : 'comece a lista da casa nova')}
    ${tile('casamento', 'rings', 'Casamento', wTot ? `${Math.round(wPaid / wTot * 100)}% pago` : '—', wTot ? `${money(wPaid)} de ${money(wTot)}` : 'fornecedores e pagamentos')}
    ${tile('receitas', 'chef-hat', 'Receitas', String(all(C, 'recipes').length), 'receitas guardadas')}
    ${tile('manutencao', 'wrench', 'Manutenção', mt.length ? esc(mt[0].name) : 'Em dia', mt.length ? (maintState(mt[0]) === 'late' ? 'atrasada' : `até ${dateBR(maintNext(mt[0]))}`) : 'nada nos próximos 30 dias', mt.length && maintState(mt[0]) === 'late' ? 'neg' : '')}
  </div>
  ${bills.length ? `<div class="card section"><div class="card-title"><h3>Próximas contas</h3><button class="btn sm ghost" data-act="nav" data-v="contas">Ver todas</button></div>${bills.slice(0, 4).map(billRow).join('')}</div>` : ''}
  ${splitBoard(C)}`;
};

/* ---------------- ajustes ---------------- */
const ORIG_PERFIL = VIEWS.perfil;
VIEWS.ajustes = () => {
  let html = ORIG_PERFIL(C);
  const a = html.indexOf('<div class="card"><h3>Perfis</h3>'), b = html.indexOf('<div class="card"><h3>Sincronização');
  if (a >= 0 && b > a) html = html.slice(0, a) + html.slice(b);
  const l1 = html.indexOf('<div class="card"><div class="card-title"><h3>Lojas cadastradas'), l2 = html.indexOf('<div class="card"><h3>Backup');
  if (l1 >= 0 && l2 > l1) html = html.slice(0, l1) + html.slice(l2);
  html = html.replace('Os perfis pessoais continuam criptografados dentro dela.', 'Guarda tudo da casa em um arquivo.').replace('<h3>Categorias</h3>', '<h3>Categorias dos gastos</h3>');
  return html.replace('<div class="grid g2">', `<div class="grid g2">
    <div class="card"><h3>Proteção</h3><p class="small muted">Um PIN opcional para abrir o app neste aparelho.</p><button class="btn sm" data-act="casa-pin">${kvGet(C, 'casaPin', null) ? 'Trocar ou remover o PIN' : 'Criar PIN da casa'}</button></div>
    <div class="card"><h3>Finanças pessoais</h3><p class="small muted">Os perfis pessoais da Thaís e do Rômulo saíram do app, mas nada foi apagado: os dados continuam guardados neste aparelho e na nuvem, protegidos pelo PIN de cada um. Se precisar consultar, abra a versão antiga.</p><a class="btn sm line" href="./antigo/">${ic('external-link', 16)} Abrir a versão antiga</a></div>`);
};

/* ---------------- menu e tela ---------------- */
const ADD_MENU = [
  ['Rotina', [['ch-new', 'list-checks', 'Tarefa', 'Quem faz e quando repete']]],
  ['Cozinha', [['sh-focus', 'shopping-basket', 'Item no mercado', 'Vai para a lista de compras'], ['rec-new', 'chef-hat', 'Receita', 'Ingredientes e modo de preparo']]],
  ['Casa nova', [['en-new', 'sofa', 'Item do enxoval', 'Marca, foto e preço']]],
  ['Finanças', [['fixed-new', 'receipt', 'Conta da casa', 'Luz, água, internet...'], ['new-tx', 'wallet', 'Gasto da casa', 'Compra ou despesa do dia'], ['fab-wed', 'rings', 'Gasto do casamento', 'Pagamento a um fornecedor']]],
];
const NAV = [
  ['Visão geral', [['inicio', 'house', 'Início']]],
  ['Rotina', [['tarefas', 'list-checks', 'Tarefas']]],
  ['Cozinha', [['mercado', 'shopping-basket', 'Lista de mercado'], ['receitas', 'chef-hat', 'Receitas']]],
  ['Casa nova', [['enxoval', 'sofa', 'Enxoval'], ['manutencao', 'wrench', 'Manutenção'], ['garantias', 'shield-check', 'Garantias e manuais'], ['contatos', 'phone', 'Contatos e informações']]],
  ['Finanças', [['contas', 'receipt', 'Contas da casa'], ['casamento', 'rings', 'Casamento'], ['extrato', 'wallet', 'Gastos da casa']]],
  ['Apoio', [['ajustes', 'settings', 'Ajustes']]],
];
const NAV_FLAT = NAV.flatMap(g => g[1]);
const LOGO_SYM = (c1 = '#252E29', c2 = '#314C3B') => `<svg class="sym" viewBox="0 0 100 100" aria-hidden="true"><path fill="${c1}" d="M0 0H100V44L68 16 24 52V100H0Z"/><path fill="${c2}" d="M42 100V64L71 40 100 64V100Z"/></svg>`;
const LOGO = (light = false) => `<span class="logo123">${LOGO_SYM(light ? '#F5F5ED' : '#252E29', light ? '#C8D97B' : '#314C3B')}<span class="lw" style="color:${light ? '#F5F5ED' : '#252E29'}">CASA</span><span class="ln" style="color:${light ? '#C8D97B' : '#314C3B'}">123</span></span>`;
navItems = () => NAV_FLAT.map(([v, i, l]) => [v, ic(i), l]);
function render() {
  UI.profile = C; document.body.dataset.theme = 'c123';
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = '#252E29';
  if (!LS.get('household', '') && !LS.get('welcomed', false) && Sync.cfg().url) { $('#app').innerHTML = welcomeScreen(); return; }
  if (kvGet(C, 'casaPin', null) && !UI.casaOk) { $('#app').innerHTML = casaLock(); return; }
  if (!VIEWS[UI.view] || !NAV_FLAT.some(n => n[0] === UI.view)) UI.view = 'inicio';
  const cur = NAV_FLAT.find(n => n[0] === UI.view);
  const showMonth = ['contas', 'extrato'].includes(UI.view);
  const mob = [['inicio', 'house', 'Início'], ['tarefas', 'list-checks', 'Tarefas'], ['__new'], ['mercado', 'shopping-basket', 'Mercado'], ['__more', 'menu', 'Mais']];
  $('#app').innerHTML = `
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">${LOGO(true)}</div>
      <div class="nav-wrap" data-sort="nav">${navOrdered().map(([g, its]) => `<div class="nav-grp" data-sid="${esc(g)}"><div class="nav-g">${g}</div><div class="nav-its" data-sort="nav:${esc(g)}">${its.map(([v, i, l]) => `<button class="nav-item ${UI.view === v ? 'active' : ''}" data-act="nav" data-v="${v}"><span class="ic">${ic(i, 19)}</span>${l}</button>`).join('')}</div></div>`).join('')}</div>
      <div class="spacer"></div>
      <div class="small row sync-l"><span id="sync-dot" class="sync-dot"></span>${Sync.enabled() ? 'Sincronizado entre os celulares' : 'Só neste aparelho'}</div>
    </aside>
    <main class="main">
      <div class="topbar"><div class="mob-logo">${LOGO()}</div>${UI.view === 'inicio' ? '' : `<h2 class="page-title">${cur[2]}</h2>`}<span class="grow"></span>${showMonth ? monthPickerHTML() : ''}<button class="icon-btn eye-btn" data-act="eye" aria-pressed="${moneyHidden()}" aria-label="${moneyHidden() ? 'Mostrar valores' : 'Ocultar valores'}" title="${moneyHidden() ? 'Mostrar valores' : 'Ocultar valores'}">${ic(moneyHidden() ? 'eye-off' : 'eye', 18)}</button><button class="btn add-top" data-act="fab">${ic('plus', 18)} Adicionar</button></div>
      ${!Sync.enabled() && Sync.cfg().url ? `<div class="note-bar"><span class="pi">${ic('wifi', 16)}</span><span class="grow">Os dados estão salvos só neste aparelho e ainda não aparecem no celular do outro.</span><button class="btn sm line" data-act="nav" data-v="ajustes">Conectar</button></div>` : ''}
      <div id="view">${VIEWS[UI.view](C)}</div>
    </main>
  </div>
  <nav class="bottom-nav">${mob.map(([v, i, l]) => v === '__new' ? `<button class="mid" data-act="fab" aria-label="Adicionar">${ic('plus', 24)}</button>` : v === '__more' ? `<button class="${UI.more ? 'active' : ''}" data-act="more"><span class="ic">${ic(i)}</span>${l}</button>` : `<button class="${UI.view === v && !UI.more ? 'active' : ''}" data-act="nav" data-v="${v}"><span class="ic">${ic(i)}</span>${l}</button>`).join('')}</nav>
  ${UI.fab ? `<div class="pop-scrim" data-act="fab"></div><div class="add-pop" role="dialog" aria-label="Adicionar"><div class="pop-head"><b>Adicionar</b><button class="icon-btn" data-act="fab" aria-label="Fechar">${ic('x', 16)}</button></div>${ADD_MENU.map(([g, its]) => `<div class="pop-g"><h4>${g}</h4><div class="pop-list">${its.map(([a, i, l, h]) => `<button data-act="${a}"><span class="pi">${ic(i, 18)}</span><span class="pt"><b>${l}</b><small>${h}</small></span></button>`).join('')}</div></div>`).join('')}</div>` : ''}
  ${UI.more ? `<div class="pop-scrim" data-act="more"></div><div class="add-pop more-pop" role="dialog" aria-label="Todas as áreas" data-sort="nav"><div class="pop-head"><b>Todas as áreas</b><button class="icon-btn" data-act="more" aria-label="Fechar">${ic('x', 16)}</button></div>${navOrdered().map(([g, its]) => `<div class="pop-g" data-sid="${esc(g)}"><h4>${g}</h4><div class="pop-list" data-sort="nav:${esc(g)}">${its.map(([v, i, l]) => `<button class="${UI.view === v ? 'active' : ''}" data-act="nav" data-v="${v}"><span class="pi">${ic(i, 18)}</span><span class="pt"><b>${l}</b></span></button>`).join('')}</div></div>`).join('')}</div>` : ''}`;
  Sync.setStatus(Sync.status);
  hydrateReceipts($('#view'));
  arrangeAll($('#app'));
  maskMoney($('#app'));
}

Object.assign(ACTIONS, {
  nav: d => { UI.view = d.v; UI.fab = false; UI.more = false; render(); window.scrollTo(0, 0); },
  more: () => { UI.more = !UI.more; UI.fab = false; render(); },
  fab: () => { UI.fab = !UI.fab; UI.more = false; render(); },
  'ch-new': () => { UI.fab = false; render(); openChore(); },
  'ch-edit': d => openChore(d.id), 'ch-done': d => choreDone(d.id), 'ch-undo': d => choreUndo(d.id),
  'ch-f': d => { UI.chf = d.f; render(); },
  'ch-sug': d => { const c = { name: d.n, who: 'ambos', freq: 'semana', days: [new Date().getDay()] }; c.next = firstDue(c); put(C, 'chores', c); toast(`${d.n}: toque para ajustar quem faz e quando`); render(); },
  'sh-add': () => { const n = $('#sh-name'); shopAdd(n.value, $('#sh-qty').value, $('#sh-sec').value); render(); setTimeout(() => $('#sh-name')?.focus(), 20); },
  'sh-again': d => { shopAdd(d.n, '', d.s); render(); },
  'sh-focus': () => { UI.fab = false; UI.view = 'mercado'; render(); setTimeout(() => $('#sh-name')?.focus(), 30); },
  'sh-tog': d => { const i = getItem(C, 'shop', d.id); if (i) put(C, 'shop', { ...i, done: !i.done, doneAt: i.done ? null : todayISO() }); render(); },
  'sh-edit': d => openShopItem(d.id),
  'sh-clear': () => { shopItems().filter(i => i.done).forEach(i => del(C, 'shop', i.id)); toast('Comprados tirados da lista'); render(); },
  'rec-new': () => { UI.fab = false; render(); openRecipeEdit(); },
  'rec-open': d => openRecipe(d.id), 'rec-cat': d => { UI.rc = d.c; render(); },
  'en-new': () => { UI.fab = false; render(); openEnx(); }, 'en-sug': d => openEnx(null, d.n), 'en-edit': d => openEnx(d.id),
  'en-st': d => { UI.es = d.v; render(); }, 'en-room': d => { UI.er = d.v; render(); },
  'en-tog': d => {
    const i = getItem(C, 'enxoval', d.id); if (!i) return;
    if (i.status === 'comprado') { put(C, 'enxoval', { ...i, status: 'quero' }); render(); return; }
    if (i.gift) { put(C, 'enxoval', { ...i, status: 'comprado', boughtAt: todayISO(), paid: 0 }); render(); toast(`${i.name}: ganhamos!`); return; }
    const it = put(C, 'enxoval', { ...i, status: 'comprado', boughtAt: todayISO(), paid: i.paid || i.price }); render();
    if (['Eletro', 'Eletrônico'].includes(i.type)) confirmModal(`${esc(i.name)} comprado! Quer cadastrar a garantia e guardar a nota fiscal?`, 'Cadastrar garantia', () => openWarranty(null, it), false);
    else toast(`${i.name}: comprado`);
  },
  'en-gifts': () => openGiftImport(),
  'mt-new': () => openMaint(), 'mt-sug': d => openMaint(null, d.n, d.e), 'mt-edit': d => openMaint(d.id),
  'mt-done': d => { const m = getItem(C, 'maint', d.id); if (m) { put(C, 'maint', { ...m, last: todayISO() }); toast(`Próxima em ${dateBR(maintNext({ ...m, last: todayISO() }))}`); render(); } },
  'wr-new': () => openWarranty(), 'wr-edit': d => openWarranty(d.id),
  'ct-new': () => openContact(), 'ct-edit': d => openContact(d.id), 'in-new': () => openInfo(), 'in-edit': d => openInfo(d.id),
  'fixed-new': d => { UI.fab = false; render(); openFixed(null, d.g, d.name); },
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'sh-name') { e.preventDefault(); ACTIONS['sh-add'](); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('input', e => {
  if (e.target.dataset.input === 'rq') { UI.rq = e.target.value; const pos = e.target.selectionStart; render(); const i = $('[data-input=rq]'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } }
});

/* ---------------- conta da casa (um e-mail e uma senha para os dois) ----------------
   Usa o login por e-mail do Supabase. A conta guarda só o código da casa (nos dados do usuário);
   os dados continuam no mesmo lugar. A senha não fica salva no aparelho. */
const newHouseholdCode = () => randB64(15).replace(/[+/=]/g, '').slice(0, 18);
async function authCall(path, body, token, method = 'POST') {
  const c = Sync.cfg();
  const r = await fetch(`${c.url}/auth/v1/${path}`, { method, headers: { apikey: c.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = String(j.msg || j.error_description || j.message || j.error || '').toLowerCase();
    throw new Error(m.includes('invalid login') ? 'E-mail ou senha incorretos.' : m.includes('not confirmed') ? 'Falta confirmar o e-mail: abra a mensagem que chegou na caixa de entrada (ou no spam) e toque no link.'
      : m.includes('already') ? 'Esse e-mail já tem conta. Use Entrar.' : m.includes('password') ? 'A senha precisa ter pelo menos 6 caracteres.' : m.includes('rate') || r.status === 429 ? 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.' : (j.msg || j.message || 'Não deu certo. Tente de novo.'));
  }
  return j;
}
function switchHousehold(hh) {
  const old = LS.get('household', '');
  if (old && old !== hh) { LS.set('env-backup:' + old, { thais: LS.get('env:thais', null), romulo: LS.get('env:romulo', null), at: Date.now() }); PEOPLE.forEach(p => DB.pending.delete(p)); }
  LS.set('household', hh); DB.pending.add('casa'); LS.set('pending', [...DB.pending]);
}
async function accountSignIn(email, password) {
  const j = await authCall('token?grant_type=password', { email, password });
  let hh = j.user?.user_metadata?.household; const cur = LS.get('household', '');
  if (!hh) { hh = cur || newHouseholdCode(); await authCall('user', { data: { household: hh } }, j.access_token, 'PUT'); }
  if (hh !== cur) switchHousehold(hh);
  LS.set('account', email); LS.set('welcomed', true);
  await Sync.run(); return true;
}
async function accountSignUp(email, password) {
  const hh = LS.get('household', '') || newHouseholdCode();
  const j = await authCall('signup?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { email, password, data: { household: hh } });
  if (!LS.get('household', '')) switchHousehold(hh);
  LS.set('welcomed', true);
  if (j.access_token) { LS.set('account', email); await Sync.run(); return 'in'; }
  LS.set('accountPending', email); return 'confirm';
}
function openAccount(mode = 'in') {
  const pend = LS.get('accountPending', '');
  const m = openModal(`${modalHead(mode === 'up' ? 'Criar a conta da casa' : 'Entrar com a conta da casa')}<div class="modal-body stack">
    <p class="small muted">${mode === 'up' ? 'Use o e-mail que vocês dois usam juntos. Crie a conta <b>no aparelho que já tem tudo</b> (o celular): o que está nele vai junto para a conta.' : 'O mesmo e-mail e a mesma senha nos dois celulares e no notebook. Tudo o que estiver neste aparelho se junta ao que já está na conta, sem apagar nada.'}</p>
    <label class="field"><span>E-mail</span><input class="input" id="ac-email" type="email" autocomplete="username" value="${esc(pend || LS.get('account', ''))}"></label>
    <label class="field"><span>Senha</span><input class="input" id="ac-pass" type="password" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" minlength="6"></label>
    ${mode === 'up' ? '<label class="field"><span>Repita a senha</span><input class="input" id="ac-pass2" type="password" autocomplete="new-password"></label>' : ''}
    <div class="small neg" id="ac-err" role="alert"></div>
    <button type="button" class="link-btn small" id="ac-swap">${mode === 'up' ? 'Já criamos a conta: entrar' : 'Ainda não temos conta: criar'}</button></div>
    <div class="modal-foot"><button class="btn line" data-act="close">Cancelar</button><button class="btn" id="ac-ok">${mode === 'up' ? 'Criar conta' : 'Entrar'}</button></div>`, { sm: true });
  m.querySelector('#ac-swap').addEventListener('click', () => openAccount(mode === 'up' ? 'in' : 'up'));
  const go = async () => {
    const email = val(m, '#ac-email').trim().toLowerCase(), pass = val(m, '#ac-pass'), err = m.querySelector('#ac-err'), btn = m.querySelector('#ac-ok');
    err.textContent = '';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = 'Confira o e-mail.'; return; }
    if (pass.length < 6) { err.textContent = 'A senha precisa ter pelo menos 6 caracteres.'; return; }
    if (mode === 'up' && pass !== val(m, '#ac-pass2')) { err.textContent = 'As duas senhas estão diferentes.'; return; }
    btn.disabled = true; btn.textContent = 'Aguarde…';
    try {
      if (mode === 'up') {
        const r = await accountSignUp(email, pass);
        closeModal(); render();
        if (r === 'confirm') confirmModal(`Conta criada! Enviamos um e-mail para <b>${esc(email)}</b>. Abra a mensagem e toque no link para confirmar. Depois entre aqui e no outro aparelho com o e-mail e a senha.`, 'Entendi', () => {}, false);
        else toast('Conta criada e conectada');
      } else { await accountSignIn(email, pass); LS.del('accountPending'); closeModal(); toast('Conectado à conta da casa'); render(); }
    } catch (e) { err.textContent = e.message || 'Não deu certo. Tente de novo.'; btn.disabled = false; btn.textContent = mode === 'up' ? 'Criar conta' : 'Entrar'; }
  };
  m.querySelector('#ac-ok').addEventListener('click', go);
  m.querySelector('#ac-pass').addEventListener('keydown', e => { if (e.key === 'Enter' && mode === 'in') go(); });
  setTimeout(() => m.querySelector(pend || LS.get('account', '') ? '#ac-pass' : '#ac-email')?.focus(), 30);
}
const accountCardHTML = () => {
  const acc = LS.get('account', ''), pend = LS.get('accountPending', '');
  return `<div class="card"><h3>Conta da casa</h3>${acc
    ? `<p class="small muted">Conectado como <b>${esc(acc)}</b>. Nos outros aparelhos, é só entrar com o mesmo e-mail e senha.</p><button class="btn sm line" data-act="acc-out">Esquecer a conta neste aparelho</button>`
    : `<p class="small muted">${pend ? `Falta confirmar o e-mail <b>${esc(pend)}</b>: toque no link que chegou e depois entre.` : 'Um e-mail e uma senha para vocês dois. Entrando com a mesma conta, celulares e notebook mostram sempre as mesmas informações.'}</p>
      <div class="row wrap"><button class="btn sm" data-act="acc-in">Entrar</button><button class="btn sm line" data-act="acc-up">Criar a conta</button></div>`}</div>`;
};
const AJUSTES_V1 = VIEWS.ajustes;
VIEWS.ajustes = () => AJUSTES_V1().replace('<div class="grid g2">', `<div class="ajustes-list">${accountCardHTML()}<div class="card" data-sid="organizar"><h3>${ic('move', 18)} Mudar as coisas de lugar</h3><p class="small muted">No computador, clique e arraste qualquer cartão, item de lista ou aba do menu. No celular, segure um instante e arraste. A ordem fica salva para a casa.</p><button class="btn sm line" data-act="layout-reset">Voltar tudo à ordem original</button></div>`);
Object.assign(ACTIONS, {
  'acc-in': () => openAccount('in'), 'acc-up': () => openAccount('up'),
  'acc-out': () => confirmModal('Esquecer a conta neste aparelho? Os dados continuam aqui e na nuvem, e o aparelho continua sincronizando.', 'Esquecer', () => { LS.del('account'); }, false),
  'welcome-login': () => { render(); openAccount('in'); },
});
/* Telas de entrada no mesmo formato do Planner: capa escura + formulário */
const entrarHTML = inner => `<div class="entrar"><div class="capa">${LOGO(true)}<p>A casa de vocês, organizada num lugar só.</p><small>Tarefas, mercado, receitas, enxoval, contas e casamento.</small></div><div class="entrar-f">${inner}</div></div>`;
welcomeScreen = () => entrarHTML(`<h1>Bem-vindos</h1><p class="muted">Entrem com o e-mail da casa para tudo aparecer igual nos dois celulares e no notebook.</p>
  <div class="passos">
    <button data-act="welcome-login"><span class="pi">${ic('user', 20)}</span><b>Entrar com o e-mail da casa</b><small>Já temos a conta</small></button>
    <button data-act="welcome-join"><span class="pi">${ic('share-2', 20)}</span><b>Usar link de convite</b><small>Recebi o link de outro aparelho</small></button>
    <button data-act="welcome-create"><span class="pi">${ic('house', 20)}</span><b>Criar a casa online</b><small>Primeira vez, sem conta</small></button>
  </div>
  <button class="btn ghost" data-act="welcome-skip">Agora não, usar só neste aparelho</button>`);
function casaLock() {
  const dots = [0, 1, 2, 3].map(i => `<i class="${i < UI.pin.length ? 'on' : ''}"></i>`).join('');
  return entrarHTML(`<h1>Olá de novo</h1><p class="muted">${UI.pinBusy ? 'Abrindo...' : 'Digite o PIN da casa para entrar.'}</p>
    <div class="pin-dots" id="pin-dots">${dots}</div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-act="pin" data-k="${n}">${n}</button>`).join('')}<span></span><button data-act="pin" data-k="0">0</button><button class="plain" data-act="pin" data-k="del" aria-label="Apagar">${ic('delete')}</button></div>`);
}


/* ================= Mudar de lugar: clicar e arrastar (computador) ou segurar e arrastar (celular) =================
   Vale para o menu, os cartões e blocos de cada tela e os itens das listas. A ordem fica salva na casa. */
const SORT_ITEM = '.nav-grp, .nav-item, .pop-g, .more-pop .pop-list > button, #view .card, #view .row-item, #view .wed-row:not(.head), #view .ecard, #view .rcard, #view .tile, #view .today-item, #view .tx, #view .owe-row';
const ordAll = () => kvGet(C, 'layout', {}) || {};
function ordSet(k, ids) { kvSet(C, 'layout', { ...ordAll(), [k]: ids }); }
function ordSort(arr, key, idOf) {
  const o = ordAll()[key]; if (!Array.isArray(o) || !o.length) return arr;
  const pos = new Map(o.map((id, n) => [id, n])), at = (x, n) => (pos.has(idOf(x)) ? pos.get(idOf(x)) : 1e6 + n);
  return arr.map((x, n) => [x, at(x, n)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
}
function navOrdered() { return ordSort(NAV, 'nav', g => g[0]).map(([g, its]) => [g, ordSort(its, 'nav:' + g, i => i[0])]); }
const sortItems = box => [...box.children].filter(c => c.matches(SORT_ITEM));
function sortId(el) {
  if (el.dataset.sid) return el.dataset.sid;
  if (el.dataset.v) return 'v:' + el.dataset.v;
  const d = el.matches('[data-id]') ? el : el.querySelector('[data-id]'); if (d) return 'id:' + d.dataset.id;
  const h = el.querySelector('h3, .label, .tile-h, .ri-t, b'); return 't:' + (h ? h.textContent : el.textContent).replace(/\s+/g, ' ').trim().slice(0, 48);
}
function sortKey(box) {
  if (box.dataset.sort) return box.dataset.sort;
  const card = box.closest('.card') !== box ? box.closest('.card') : null;
  const head = card ? (card.querySelector('h3')?.textContent || '').trim() : '';
  const sig = head + '|' + box.className;
  const same = [...document.querySelectorAll('#view ' + (box.className ? '.' + box.className.trim().split(/\s+/).join('.') : 'div'))].filter(b => b.parentElement && ((b.closest('.card') !== b ? b.closest('.card') : null)?.querySelector('h3')?.textContent || '').trim() === head);
  return UI.view + '|' + sig + '|' + Math.max(0, same.indexOf(box));
}
function arrangeAll(root) {
  const boxes = new Set([...root.querySelectorAll(SORT_ITEM)].map(e => e.parentElement));
  boxes.forEach(box => {
    const items = sortItems(box); if (items.length < 2) return;
    box.dataset.skey = sortKey(box);
    const sorted = ordSort(items, box.dataset.skey, sortId); if (sorted.every((x, n) => x === items[n])) return;
    const marks = items.map(it => { const m = document.createComment(''); box.insertBefore(m, it); return m; });
    sorted.forEach((it, n) => box.insertBefore(it, marks[n])); marks.forEach(m => m.remove());
  });
}
const DRAG = { el: null, box: null, sx: 0, sy: 0, timer: 0, touch: false, moved: false, x: 0, y: 0 };
function dragCandidate(t) {
  if (!t || t.closest('input, textarea, select, label, [contenteditable], #modal-root, .add-pop:not(.more-pop), .topbar, .bottom-nav')) return null;
  const el = t.closest(SORT_ITEM); if (!el || sortItems(el.parentElement).length < 2) return null;
  return el;
}
function dragBegin() {
  const d = DRAG; if (!d.el) return;
  d.box = d.el.parentElement; d.box.dataset.skey = d.box.dataset.skey || sortKey(d.box);
  d.el.classList.add('dragging'); document.body.classList.add('is-dragging'); d.moved = true;
  if (d.touch && navigator.vibrate) navigator.vibrate(12);
}
function dragMove(x, y) {
  const d = DRAG; d.x = x; d.y = y;
  const under = document.elementFromPoint(x, y)?.closest(SORT_ITEM);
  if (under && under !== d.el && under.parentElement === d.box) {
    const r = under.getBoundingClientRect(), me = d.el.getBoundingClientRect();
    const sameRow = Math.abs(r.top - me.top) < Math.min(r.height, me.height) / 2;
    const after = sameRow ? x > r.left + r.width / 2 : y > r.top + r.height / 2;
    d.box.insertBefore(d.el, after ? under.nextSibling : under);
  }
  if (y < 70) window.scrollBy(0, -12); else if (y > innerHeight - 90) window.scrollBy(0, 12);
}
function dragEnd() {
  const d = DRAG; clearTimeout(d.timer);
  if (d.el && d.moved) {
    d.el.classList.remove('dragging'); document.body.classList.remove('is-dragging');
    const key = d.box.dataset.skey; ordSet(key, sortItems(d.box).map(sortId));
    const swallow = e => { e.stopPropagation(); e.preventDefault(); };
    window.addEventListener('click', swallow, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 60);
    if (key.startsWith('nav')) render();
  }
  d.el = null; d.box = null; d.moved = false;
}
document.addEventListener('mousedown', e => {
  if (e.button !== 0) return; const el = dragCandidate(e.target); if (!el) return;
  Object.assign(DRAG, { el, sx: e.clientX, sy: e.clientY, touch: false, moved: false });
});
document.addEventListener('mousemove', e => {
  const d = DRAG; if (!d.el || d.touch) return;
  if (!d.moved) { if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 7) return; dragBegin(); window.getSelection()?.removeAllRanges(); }
  e.preventDefault(); dragMove(e.clientX, e.clientY);
});
document.addEventListener('mouseup', () => { if (DRAG.el && !DRAG.touch) dragEnd(); });
document.addEventListener('touchstart', e => {
  if (e.touches.length !== 1) return; const el = dragCandidate(e.target); if (!el) return;
  const t = e.touches[0]; clearTimeout(DRAG.timer);
  Object.assign(DRAG, { el, sx: t.clientX, sy: t.clientY, touch: true, moved: false });
  DRAG.timer = setTimeout(dragBegin, 420);
}, { passive: true });
document.addEventListener('touchmove', e => {
  const d = DRAG; if (!d.el || !d.touch) return; const t = e.touches[0];
  if (!d.moved) { if (Math.hypot(t.clientX - d.sx, t.clientY - d.sy) > 9) { clearTimeout(d.timer); d.el = null; } return; }
  e.preventDefault(); dragMove(t.clientX, t.clientY);
}, { passive: false });
document.addEventListener('touchend', () => { if (DRAG.el && DRAG.touch) dragEnd(); });
document.addEventListener('touchcancel', () => { if (DRAG.el && DRAG.touch) { DRAG.moved = false; DRAG.el?.classList.remove('dragging'); document.body.classList.remove('is-dragging'); DRAG.el = null; clearTimeout(DRAG.timer); } });
document.addEventListener('contextmenu', e => { if (DRAG.moved || (DRAG.touch && DRAG.el)) e.preventDefault(); });

/* ================= Olho: ocultar os valores em dinheiro (vale só neste aparelho) ================= */
const moneyHidden = () => !!LS.get('hideMoney', false);
const HIDE_RE = /[-−]?R\$\s?[-−]?\s?\d[\d.]*,\d{2}/g;
function maskMoney(root) {
  if (!moneyHidden() || !root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const hits = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) if (/R\$\s?[-−]?\s?\d/.test(n.nodeValue) && !n.parentElement?.closest('input, textarea, script, style')) hits.push(n);
  hits.forEach(n => { HIDE_RE.lastIndex = 0; n.nodeValue = n.nodeValue.replace(HIDE_RE, 'R$ •••••'); });
}
new MutationObserver(ms => { if (!moneyHidden()) return; ms.forEach(m => m.addedNodes.forEach(n => maskMoney(n.nodeType === 3 ? n.parentElement : n))); }).observe(document.body, { childList: true, subtree: true });
ACTIONS.eye = () => { LS.set('hideMoney', !moneyHidden()); render(); toast(moneyHidden() ? 'Valores ocultos neste aparelho' : 'Valores à mostra'); };
ACTIONS['layout-reset'] = () => confirmModal('Voltar tudo para a ordem original? O menu, os cartões e as listas voltam ao lugar de antes.', 'Voltar ao original', () => { kvSet(C, 'layout', {}); render(); toast('Ordem original de volta'); }, false);
