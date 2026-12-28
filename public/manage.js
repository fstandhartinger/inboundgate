(() => {
  const D = JSON.parse(document.getElementById('data').textContent), M = D.m, de = D.lang === 'de';
  const app = document.getElementById('app');
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'cls') e.className = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); }
    e.append(...kids.flat().filter((x) => x != null && x !== false)); return e;
  };
  const rich = (tag, html) => { const e = document.createElement(tag); e.innerHTML = html; return e; }; // only our own static copy
  async function call(path, body, method = 'POST') {
    const r = await fetch(path, { method, headers: { 'x-lang': D.lang, ...(method === 'POST' ? { 'content-type': 'application/json' } : {}) }, body: method === 'POST' ? JSON.stringify(body || {}) : undefined }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    if (!r?.ok) throw { status: r?.status, code: d?.error?.code, message: d?.error?.message || M.err };
    return d;
  }
  const pct = (x) => (x == null ? '–' : Math.round(x * 100) + (de ? ' %' : '%'));
  const copyBtn = (get) => h('button', { type: 'button', cls: 'btn ghost', onclick: async (e) => { const b = e.target, t = b.textContent; try { await navigator.clipboard.writeText(typeof get === 'function' ? await get() : get); b.textContent = D.copied; } catch (x) { b.textContent = x.message || M.err; } setTimeout(() => { b.textContent = t; }, 1600); } }, D.copy);
  let n = 0;
  const field = (label, input, hint) => { input.id = 'f' + (++n); const hid = hint && 'h' + n; if (hint) input.setAttribute('aria-describedby', hid); return h('div', { cls: 'field' }, h('label', { htmlFor: input.id }, label), input, hint && h('p', { cls: 'fine', id: hid }, hint)); };
  const go = async (path, body, err) => { try { location.href = (await call(path, body)).url; } catch (e) { err.textContent = e.message; } };

  function login(note) {
    const mail = h('input', { type: 'email', autocomplete: 'email', required: true }), msg = h('p', { role: 'status' });
    app.replaceChildren(h('h1', {}, M.title), note ? h('p', { cls: 'err' }, note) : null, h('div', { cls: 'panel' }, h('h2', {}, M.none), h('p', {}, M.noneP), h('p', {}, h('a', { cls: 'btn', href: D.home + '#tool' }, M.create))),
      h('form', { cls: 'panel', onsubmit: async (e) => { e.preventDefault(); try { await call('/api/login', { email: mail.value }); msg.className = 'ok'; msg.textContent = M.sent; } catch (x) { msg.className = 'err'; msg.textContent = x.message; } } }, h('h2', {}, M.login), field(M.email, mail), h('button', { cls: 'btn' }, M.send), msg));
  }

  function gateForm(me) {
    const icp = h('textarea', { rows: 3, maxLength: 800, value: D.samples.saas.icp }), name = h('input', { maxLength: 60 }), box = h('input', { type: 'checkbox' }), err = h('p', { cls: 'err', role: 'alert' });
    return h('form', { cls: 'panel', onsubmit: async (e) => { e.preventDefault(); if (!me.accepted && !box.checked) { err.textContent = M.needAgree; return; } try { await call('/api/gates', { icp: icp.value, name: name.value, agree: me.accepted || box.checked }); load(); } catch (x) { err.textContent = x.message; } } },
      h('h2', {}, me.gates.length ? M.newGate : M.first), field(M.name, name), field(M.icp, icp), me.accepted ? null : h('label', { cls: 'check' }, box, rich('span', M.agree)), h('button', { cls: 'btn' }, me.gates.length ? M.newGate : M.first), err);
  }

  function gate(g, me) {
    const paid = me.plan !== 'free', dis = { disabled: !paid };
    const name = h('input', { value: g.name, maxLength: 60 }), icp = h('textarea', { rows: 3, maxLength: 800, value: g.icp }), all = h('input', { type: 'url', value: g.dest.all || '', placeholder: 'https://' });
    const per = ['hot_sales', 'review', 'nurture', 'spam'].map((r) => [r, h('input', { type: 'url', value: g.dest[r] || '', placeholder: 'https://', ...dis })]);
    const hs = h('input', { type: 'text', cls: 'masked mono', autocomplete: 'off', spellcheck: false, placeholder: g.hubspot ? '••••••••' : 'pat-…', name: 'inboundgate-hubspot-key', 'data-1p-ignore': '', 'data-lpignore': 'true', ...dis });
    const hot = h('input', { type: 'number', min: 50, max: 99, value: g.hot, ...dis }), junk = h('input', { type: 'number', min: 50, max: 99, value: g.junk, ...dis });
    const msg = h('p', { role: 'status', cls: '' }), body = (x) => ({ id: g.id, name: name.value, icp: icp.value, dest: { all: all.value, ...Object.fromEntries(per.map(([k, i]) => [k, i.value])) }, hot: hot.value, junk: junk.value, ...x });
    const save = async (x) => { msg.className = ''; msg.textContent = '…'; try { await call('/api/gate', body(x)); await load(g.id); } catch (e) { msg.className = 'err'; msg.textContent = e.message; } };
    const test = h('button', { type: 'button', cls: 'btn ghost', onclick: async () => { test.disabled = true; test.textContent = M.testing; try { await call('/api/gate/test', { id: g.id }); await load(); } catch (e) { msg.className = 'err'; msg.textContent = e.message; test.disabled = false; test.textContent = M.test; } } }, M.test);
    const lock = paid ? null : h('span', { cls: 'lock' }, M.pro);
    return h('section', { cls: 'panel gate', id: g.id }, h('h2', {}, g.name),
      h('div', { cls: 'copy' }, h('label', { htmlFor: 'u' + g.id }, M.url), h('input', { id: 'u' + g.id, cls: 'mono', readOnly: true, value: g.url }), copyBtn(g.url)),
      h('form', { onsubmit: (e) => { e.preventDefault(); save({ hubspot: hs.value }); } }, field(M.name, name), field(M.icp, icp), field(M.target, all, M.targetH),
        h('fieldset', {}, h('legend', {}, M.perRoute, ' ', lock), h('div', { cls: 'grid2' }, per.map(([k, i]) => field(D.lanes[k], i)))),
        h('fieldset', {}, h('legend', {}, 'HubSpot ', lock?.cloneNode(true)), field(M.hs, hs, g.hubspot ? M.hsOn : M.hsH), g.hubspot ? h('button', { type: 'button', cls: 'link', onclick: () => save({ hubspotOff: true }) }, M.hsOff) : null),
        h('fieldset', {}, h('legend', {}, (de ? 'Schwellen in %' : 'Thresholds in %') + ' ', lock?.cloneNode(true)), h('div', { cls: 'grid2' }, field(M.hot, hot), field(M.junk, junk))),
        h('div', { cls: 'acts' }, h('button', { cls: 'btn' }, M.save), test, msg)),
      h('h3', {}, M.recent), h('p', { cls: 'fine' }, M.recentP),
      g.recent.length ? h('div', { cls: 'scroll', tabIndex: 0, role: 'region', 'aria-label': M.recent }, h('table', {}, h('thead', {}, h('tr', {}, [M.time, M.route, M.fit, M.intent, M.delivery].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, g.recent.map((r) => h('tr', {}, h('td', {}, new Date(r.at).toLocaleString(D.lang, { dateStyle: 'short', timeStyle: 'short' })), h('td', {}, h('span', { cls: 'tag ' + r.route }, D.lanes[r.route])), h('td', {}, pct(r.fit)), h('td', {}, pct(r.intent)), h('td', { cls: 'mono' }, r.delivery || '–')))))) : h('p', {}, M.recentNone),
      h('details', {}, h('summary', {}, M.sign), h('div', { cls: 'copy' }, h('input', { cls: 'mono', readOnly: true, value: g.sign, ariaLabel: M.sign }), copyBtn(g.sign))),
      h('p', {}, h('button', { type: 'button', cls: 'link danger', onclick: async () => { if (confirm(M.delQ)) { await call('/api/gate/delete', { id: g.id }).catch(() => {}); load(); } } }, M.del)));
  }

  async function load(savedId) {
    let me;
    try { me = await call('/api/me', null, 'GET'); } catch (e) { return e.status === 401 ? login() : login(e.message); }
    const wel = new URLSearchParams(location.search).get('welcome'), err = h('p', { cls: 'err', role: 'alert' }), paid = me.plan !== 'free';
    const plan = h('section', { cls: 'panel plan-row' }, h('div', {}, h('h2', {}, M.plan + ': ' + D.planNames[me.plan]), h('p', {}, M.used.replace('{n}', me.used.toLocaleString(D.lang)).replace('{m}', me.limit.toLocaleString(D.lang))), h('progress', { max: me.limit, value: me.used, ariaLabel: M.plan }),
      me.ends ? h('p', { cls: 'fine' }, M.cancel.replace('{d}', new Date(me.ends).toLocaleDateString(D.lang))) : null, me.status === 'past_due' ? h('p', { cls: 'err' }, M.due) : null),
      h('div', { cls: 'acts' }, paid || me.billing ? h('button', { cls: 'btn ghost', type: 'button', onclick: () => go('/api/portal', {}, err) }, M.billing) : null, paid ? null : [h('button', { cls: 'btn', type: 'button', onclick: () => go('/api/checkout', { plan: 'pro' }, err) }, D.proCta + ' · €39'.replace('€39', de ? '39 €' : '€39')), h('button', { cls: 'btn ghost', type: 'button', onclick: () => go('/api/checkout', { plan: 'agency' }, err) }, D.agencyCta + (de ? ' · 119 €' : ' · €119'))]), err);
    app.replaceChildren(...[h('h1', {}, M.title), wel && paid ? h('p', { cls: 'ok note', role: 'status' }, M.welcome) : wel ? h('p', { cls: 'note', role: 'status' }, M.pending) : null, plan, ...me.gates.map((g) => gate(g, me)),
      me.gates.length < me.maxGates ? gateForm(me) : null,
      h('section', { cls: 'panel' }, h('h2', {}, M.key), h('p', {}, M.keyP), h('div', { cls: 'acts' }, (() => { const b = copyBtn(async () => (await call('/api/access')).access); b.textContent = M.show; return b; })(), h('button', { type: 'button', cls: 'link', onclick: async () => { await call('/api/logout'); login(); } }, M.logout), h('button', { type: 'button', cls: 'link danger', onclick: async () => { if (confirm(M.delAccQ)) { try { await call('/api/account/delete'); location.href = D.home; } catch (e) { alert(e.message); } } } }, M.delAcc)))].filter(Boolean));
    if (savedId) { const s = document.querySelector('#' + CSS.escape(savedId) + ' [role=status]'); if (s) { s.className = 'ok'; s.textContent = M.saved; } }
    if (wel && !paid) setTimeout(() => load(), 5000);
  }
  (async () => {
    const f = new URLSearchParams(location.hash.slice(1));
    if (f.get('key') || f.get('token')) {
      app.replaceChildren(h('h1', {}, M.title), h('p', {}, M.opening));
      history.replaceState(null, '', location.pathname + location.search);
      try { await call('/api/open', { key: f.get('key'), token: f.get('token') }); } catch (e) { return login(e.code === 'bad_link' ? M.badlink : e.message); }
    }
    load();
  })();
})();
