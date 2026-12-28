(() => {
  const D = JSON.parse(document.getElementById('data')?.textContent || 'null');
  if (!D) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const u = D.tool, de = D.lang === 'de';
  const src = new URLSearchParams(location.search).get('utm_source') || document.referrer || '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const pct = (x) => Math.round(x * 100) + (de ? ' %' : '%');
  async function call(path, body) {
    let r;
    try { r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-lang': D.lang }, body: JSON.stringify({ ...body, src }) }); } catch { throw { code: 'net', message: u.err.net }; }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw { ...d.error, message: (u.err[d.error?.code] || d.error?.message || u.err.net).replace('{s}', d.error?.retry || 60) };
    return d;
  }

  // Checkout buttons exist on every page with prices
  $$('[data-plan]').forEach((b) => b.addEventListener('click', async () => {
    const err = $('#perr'); err.textContent = ''; b.disabled = true; b.classList.add('busy');
    try { location.href = (await call('/api/checkout', { plan: b.dataset.plan })).url; } catch (e) { err.textContent = e.message; b.disabled = false; b.classList.remove('busy'); }
  }));
  addEventListener('pageshow', () => $$('[data-plan]').forEach((b) => { b.disabled = false; b.classList.remove('busy'); }));

  const form = $('#score');
  if (!form) return;
  const list = $('#msgs'), icp = $('#icp'), status = $('#status'), go = $('#go'), next = $('#next'), add = $('#add');
  let mode = 'saas', touched = false, seq = 0;
  const fit = (t) => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 320) + 'px'; };
  const fitAll = () => [icp, ...$$('textarea', list)].forEach(fit); // again once the font is there or the width changes
  const syncRows = () => { const n = list.children.length; add.hidden = n >= 5; $$('.x', list).forEach((x) => { x.hidden = n < 2; }); };
  const reset = (li) => { const r = $('.res', li); r.hidden = true; r.replaceChildren(); li.className = 'msg'; };
  function row(text = '') {
    const li = list.children[0].cloneNode(true), t = $('textarea', li), id = 'mm' + (++seq);
    reset(li); t.value = text; t.id = id; $('label', li).htmlFor = id; $('label', li).textContent = (de ? 'Anfrage ' : 'Message ') + (list.children.length + 1);
    return li;
  }
  const fill = (msgs) => { const rows = msgs.map(row); list.replaceChildren(...rows); $$('textarea', list).forEach(fit); syncRows(); };
  list.addEventListener('input', (e) => { fit(e.target); reset(e.target.closest('li')); touched = true; });
  list.addEventListener('click', (e) => { if (e.target.closest('.x') && list.children.length > 1) { e.target.closest('li').remove(); syncRows(); } });
  icp.addEventListener('input', () => { fit(icp); });
  let rt;
  document.fonts?.ready.then(fitAll);
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(fitAll, 120); });
  add.addEventListener('click', () => { const li = row(); list.append(li); syncRows(); $('textarea', li).focus(); });
  $('#clear').addEventListener('click', () => { fill(['']); touched = true; const g = $('.herogo'); if (g) g.textContent = u.run; $('textarea', list).focus(); });
  $$('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    mode = b.dataset.preset; $$('[data-preset]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    icp.value = D.samples[mode].icp; fit(icp);
    if (!touched) fill(D.samples[mode].messages); else $$('li', list).forEach(reset);
    status.className = ''; status.textContent = u.note;
  }));

  function bar(name, val, cls) {
    const d = el('div', 'bar ' + cls), t = el('span', 'n', name), v = el('b', '', pct(val)), g = el('i');
    g.style.setProperty('--v', val); d.append(t, g, v); return d;
  }
  function show(li, r) {
    const box = $('.res', li); box.replaceChildren();
    if (!r) return;
    li.className = 'msg ' + r.route;
    const top = el('div', 'verdict'); top.append(el('strong', 'tag', D.lanes[r.route]), el('p', '', D.actions[r.route]));
    const bars = el('div', 'bars'); bars.append(bar(u.fit, r.scores.icp_fit, 'f'), bar(u.intent, r.scores.buying_intent, 'i'), bar(u.junk, r.scores.spam_or_student, 'j'));
    box.append(top, bars);
    const proof = r.evidence.intent || (r.route === 'spam' ? null : r.evidence.sender);
    if (proof) { const q = el('p', 'proof'); q.append(el('span', '', r.evidence.intent ? u.proof : u.sender), el('q', '', proof)); box.append(q); } else if (r.route !== 'spam') box.append(el('p', 'proof none', u.noProof));
    box.hidden = false;
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); status.className = '';
    const rows = $$('li', list), used = rows.filter((li) => $('textarea', li).value.trim());
    const fail = (m, f) => { status.className = 'err'; status.textContent = m; f?.focus(); };
    if (icp.value.trim().length < 15) return fail(u.err.icp, icp);
    if (!used.length) return fail(u.err.empty, $('textarea', list));
    go.disabled = true; go.textContent = u.running; go.classList.add('busy'); list.classList.add('scoring');
    try {
      const d = await call('/api/score', { icp: icp.value, messages: used.map((li) => $('textarea', li).value) });
      rows.forEach(reset); d.results.forEach((r, i) => show(used[i], r));
      status.className = 'ok'; status.textContent = (used.length === 1 ? u.doneOne : u.done).replace('{n}', used.length).replace('{ms}', d.ms);
      next.hidden = false;
      const top = list.getBoundingClientRect().top; if (top < 0 || top > innerHeight * 0.6) list.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    } catch (x) { fail(x.message); }
    go.disabled = false; go.textContent = u.run; go.classList.remove('busy'); list.classList.remove('scoring');
  });

  // Webhook in one step
  const create = $('#create'), made = $('#made'), cerr = $('#cerr');
  const field = (label, value, secret) => {
    const w = el('div', 'copy'), id = 'c' + (++seq), l = el('label', '', label), i = el('input'), b = el('button', 'btn ghost', u.copy);
    l.htmlFor = id; i.id = id; i.readOnly = true; i.value = value; i.className = 'mono'; if (secret) i.autocomplete = 'off'; b.type = 'button';
    b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(value); } catch { i.select(); document.execCommand('copy'); } b.textContent = u.copied; setTimeout(() => { b.textContent = u.copy; }, 1500); });
    w.append(l, i, b); return w;
  };
  create.addEventListener('submit', async (e) => {
    e.preventDefault(); cerr.textContent = '';
    if (!$('#agree').checked) { cerr.textContent = u.needAgree; $('#agree').focus(); return; }
    if (icp.value.trim().length < 15) { cerr.textContent = u.err.icp; icp.focus(); return; }
    const b = $('button', create); b.disabled = true; b.textContent = u.creating;
    try {
      const d = await call('/api/gates', { icp: icp.value, agree: true });
      const msg = (list.querySelector('textarea').value || D.samples.saas.messages[0]).replace(/\s+/g, ' ').replace(/'/g, '’').slice(0, 300);
      const h = el('h3', '', u.created); h.tabIndex = -1;
      made.replaceChildren(h, field('Webhook URL', d.gate.url), el('p', '', u.where));
      if (d.access) made.append(field(u.key, d.access, true));
      const det = el('details'), pre = el('pre'); det.append(el('summary', '', u.test)); pre.append(el('code', '', `curl -X POST '${d.gate.url}' \\\n  -H 'content-type: application/json' \\\n  -d '${JSON.stringify({ message: msg })}'`)); det.append(pre);
      const act = el('p', 'acts'), a = el('a', 'btn', u.open); a.href = D.appUrl; act.append(a); made.append(det, act);
      if ($('[data-plan="pro"]')) { const p = el('p', 'fine', u.pro + ' '), pb = el('button', 'link', u.proBtn); pb.type = 'button'; pb.addEventListener('click', () => $('[data-plan="pro"]').click()); p.append(pb); made.append(p); }
      create.hidden = true; made.hidden = false; h.focus();
    } catch (x) {
      cerr.textContent = x.message + ' ';
      if (x.code === 'gate_limit') { const a = el('a', '', u.open); a.href = D.appUrl; cerr.append(a); }
    }
    b.disabled = false; b.textContent = u.create;
  });
  // "Get a free webhook" opens the last step directly
  $$('[data-free]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); next.hidden = false; next.scrollIntoView({ block: 'center', behavior: 'smooth' }); $('#agree').focus({ preventScroll: true }); }));
  if (location.hash === '#tool' && document.referrer.startsWith(location.origin)) next.hidden = false;
  $$('textarea').forEach(fit); syncRows();
  document.fonts?.ready.then(() => $$('textarea').forEach(fit));
})();
