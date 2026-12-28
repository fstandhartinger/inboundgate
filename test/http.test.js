// Runs the real server against a local Postgres, with stand-ins for the model, HubSpot and a customer endpoint.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
const DB = process.env.TEST_DATABASE_URL;
if (!DB) { test('http tests need TEST_DATABASE_URL', { skip: true }, () => {}); } else {
  const got = []; let modelUp = true, hsStatus = 200;
  const fake = http.createServer((req, res) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
    const d = b ? JSON.parse(b) : {}; const send = (s, o, h = {}) => { res.writeHead(s, { 'content-type': 'application/json', ...h }); res.end(JSON.stringify(o)); };
    if (req.url === '/model') {
      if (!modelUp) return send(503, {});
      got.push({ model: d });
      const good = /demo/i.test(JSON.stringify(d.state)); const ans = {};
      for (const [k, x] of Object.entries(d.questions)) ans[k] = x.type === 'noul' ? { type: 'noul', noul: good ? 0.95 : 0.05 } : k === 'kind' ? { type: 'choice', choice: 'prospect', probabilities: { prospect: 0.95, existing_customer: 0.01, vendor_pitch: 0.01, job_seeker: 0.01, student_or_research: 0.01, spam: 0.01 } } : { type: 'choice', choice: 'line_1', probabilities: { line_1: 0.9 } };
      return send(200, { answers: ans }, { 's1-latency-ms': '61.2' });
    }
    got.push({ url: req.url, headers: req.headers, body: b });
    if (req.url.startsWith('/crm')) return send(hsStatus, {});
    send(200, {});
  }); }).listen(0);
  await new Promise((r) => fake.once('listening', r));
  const F = `http://127.0.0.1:${fake.address().port}`, P = 18099, B = `http://127.0.0.1:${P}`;
  Object.assign(process.env, { DATABASE_URL: DB, APP_SECRET: 's'.repeat(40), S1_API_KEY: 'k', S1_API_URL: F + '/model', HUBSPOT_API_URL: F, BASE_URL: B, PORT: String(P), ALLOW_PRIVATE_DEST: '1', INTERNAL_TOKEN: 'int-token' });
  const { pool } = await import('../src/db.js');
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await import('../src/server.js');
  await new Promise((r) => setTimeout(r, 300));
  let jar = '';
  const ICP = 'We sell support software to SaaS companies in Europe.';
  const call = async (m, p, body, h = {}) => { const r = await fetch(B + p, { method: m, headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie: jar, ...h }, body: body && JSON.stringify(body), redirect: 'manual' }); const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; } return { s: r.status, d, h: r.headers }; };
  const wait = async (f) => { for (let i = 0; i < 40; i++) { const x = f(); if (x) return x; await new Promise((r) => setTimeout(r, 50)); } };
  let gate;
  test('all pages render with one h1, title, description and canonical', async () => {
    const map = (await call('GET', '/sitemap.xml')).d; const urls = [...map.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    assert.equal(urls.length, 20);
    for (const u of urls) { const r = await fetch(u), t = await r.text(); assert.equal(r.status, 200, u); assert.equal((t.match(/<h1/g) || []).length, 1, u); assert.match(t, new RegExp(`<link rel="canonical" href="${u}">`)); const ti = t.match(/<title>(.*?)<\/title>/)[1].replace(/&amp;/g, '&'); assert.ok(ti.length <= 62, `${ti.length} ${ti}`); const de = t.match(/name="description" content="(.*?)"/)[1]; assert.ok(de.length <= 200, `${de.length} ${u}`); assert.ok(!t.includes('undefined'), u); for (const j of t.matchAll(/ld\+json">(.*?)<\/script>/g)) JSON.parse(j[1]); }
    assert.equal((await call('GET', '/nope')).s, 404);
  });
  test('older host redirects pages but serves api, hooks and signed-in gates', async () => {
    const old = (m, path, h = {}) => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port: P, method: m, path, headers: { host: 'leadintent.app.mintapis.com', ...h } }, (x) => { x.resume(); ok({ s: x.statusCode, l: x.headers.location }); }); r.on('error', no); r.end(m === 'POST' ? '{}' : undefined); });
    for (const x of ['/', '/de/app', '/app', '/privacy?a=1']) assert.deepEqual(await old('GET', x), { s: 301, l: B + x });
    assert.equal((await old('GET', '/app', { cookie: 'ig=x' })).s, 200);
    assert.equal((await old('GET', '/healthz')).s, 200);
    assert.match((await old('GET', '/welcome?session_id=x')).l, /^\/app\?welcome=/);
    assert.notEqual((await old('POST', '/hook/none')).s, 301);
    const j = { 'content-type': 'application/json' };
    assert.equal((await old('POST', '/api/score', { ...j, origin: 'https://leadintent.app.mintapis.com' })).s, 400);
    assert.equal((await old('POST', '/api/score', { ...j, origin: 'https://evil.example' })).s, 403);
  });
  test('demo validates input and needs a same-origin JSON call', async () => {
    assert.equal((await call('POST', '/api/score', { icp: 'short', messages: ['x'] })).d.error.code, 'bad_icp');
    assert.equal((await call('POST', '/api/score', { icp: ICP, messages: [' '] })).d.error.code, 'empty');
    assert.equal((await call('POST', '/api/score', { icp: ICP, messages: ['demo'] }, { origin: 'https://evil.example' })).s, 403);
    const r = await call('POST', '/api/score', { icp: ICP, messages: ['We want a demo.', 'Just looking'] });
    assert.deepEqual(r.d.results.map((x) => x.route), ['hot_sales', 'nurture']);
  });
  test('gate needs acceptance, then works and stores no text', async () => {
    assert.equal((await call('POST', '/api/gates', { icp: ICP })).d.error.code, 'need_agree');
    const r = await call('POST', '/api/gates', { icp: ICP, agree: true }); assert.equal(r.s, 200);
    jar = r.h.get('set-cookie').split(';')[0]; gate = r.d.gate; assert.match(r.d.access, /#key=/);
    assert.equal((await call('POST', '/api/gates', { icp: ICP, agree: true })).s, 402);
    const x = await call('POST', gate.url.replace(B, ''), { name: 'Jo Secret', email: 'jo@acme.example', message: 'We want a demo of geheimwort.' });
    assert.equal(x.d.route, 'hot_sales'); assert.equal(x.d.usage.used, 1); assert.equal(x.d.lead_email, 'jo@acme.example');
    const sent = JSON.stringify(got.filter((g) => g.model).slice(-2)); assert.ok(!sent.includes('Jo Secret') && !sent.includes('jo@') && sent.includes('acme.example'));
    const dump = JSON.stringify([(await pool.query('SELECT * FROM decisions')).rows, (await pool.query('SELECT * FROM gates')).rows, (await pool.query('SELECT * FROM accounts')).rows]);
    assert.ok(!dump.includes('geheimwort') && !dump.includes('jo@acme') && !dump.includes(gate.url.split('/').at(-1)));
  });
  test('form posts, junk bodies and unknown tokens', async () => {
    const p = gate.url; let r = await fetch(p, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'message=A+demo+please' }); assert.equal((await r.json()).route, 'hot_sales');
    r = await fetch(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' }); assert.equal(r.status, 400);
    r = await fetch(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); assert.equal((await r.json()).reason, 'no_text');
    r = await fetch(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'x'.repeat(300000) }) }).catch(() => ({ status: 413 })); assert.equal(r.status, 413);
    assert.equal((await fetch(B + '/hook/' + 'a'.repeat(32), { method: 'POST', body: '{}' })).status, 404);
  });
  test('free plan: one target, signed; paid features refused', async () => {
    assert.equal((await call('POST', '/api/gate', { id: gate.id, icp: ICP, dest: { hot_sales: F + '/hot' } })).d.error.code, 'plan_needed');
    assert.equal((await call('POST', '/api/gate', { id: gate.id, icp: ICP, hubspot: 'pat-eu1-' + 'a'.repeat(30) })).d.error.code, 'plan_needed');
    assert.equal((await call('POST', '/api/gate', { id: gate.id, icp: ICP, dest: { all: F + '/all' } })).s, 200);
    got.length = 0; await fetch(gate.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'demo now', x: 1 }) });
    const m = await wait(() => got.find((g) => g.url === '/all')); const [t, v1] = m.headers['x-inboundgate-signature'].split(',').map((x) => x.split('=')[1]);
    assert.equal(v1, crypto.createHmac('sha256', gate.sign).update(`${t}.${m.body}`).digest('hex')); assert.equal(JSON.parse(m.body).lead.x, 1);
  });
  test('model outage and quota never lose a lead', async () => {
    const post = (msg) => fetch(gate.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: msg }) }).then((r) => r.json());
    const used = (await call('GET', '/api/me')).d.used; modelUp = false; got.length = 0; const r = await post('demo'); modelUp = true;
    assert.deepEqual([r.scored, r.reason, r.route], [false, 'scoring_unavailable', 'review']); assert.ok(await wait(() => got.find((g) => g.url === '/all')));
    assert.equal((await call('GET', '/api/me')).d.used, used);
    await pool.query('UPDATE usage SET n=50'); const o = await post('demo'); assert.equal(o.reason, 'monthly_limit'); assert.equal(o.route, 'review'); await pool.query('UPDATE usage SET n=1');
  });
  test('Pro: HubSpot fields, contact update, per-route target; downgrade stops them', async () => {
    await pool.query(`UPDATE accounts SET plan='pro'`); got.length = 0;
    const key = 'pat-eu1-' + 'a'.repeat(30); hsStatus = 401; assert.equal((await call('POST', '/api/gate', { id: gate.id, icp: ICP, hot: 70, junk: 80, hubspot: key })).d.error.code, 'hubspot_auth'); hsStatus = 200;
    const r = await call('POST', '/api/gate', { id: gate.id, icp: ICP, hot: 70, junk: 80, dest: { hot_sales: F + '/hot' }, hubspot: key }); assert.equal(r.d.gate.hubspot, true); assert.ok(!JSON.stringify(r.d).includes(key));
    assert.equal(got.filter((g) => g.url === '/crm/v3/properties/contacts').length, 6); got.length = 0;
    await fetch(gate.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'demo now', email: 'A@acme.example' }) });
    const u = await wait(() => got.find((g) => g.url?.endsWith('/batch/upsert'))); const i = JSON.parse(u.body).inputs[0]; assert.equal(i.id, 'a@acme.example'); assert.equal(i.properties.inboundgate_icp_fit, '95'); assert.ok(Object.values(i.properties).every((v) => typeof v === 'string')); assert.ok(await wait(() => got.find((g) => g.url === '/hot')));
    await pool.query(`UPDATE accounts SET plan='free'`); got.length = 0; await fetch(gate.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'demo now', email: 'a@acme.example' }) }); await new Promise((x) => setTimeout(x, 300)); assert.ok(!got.some((g) => g.url === '/hot' || /crm/.test(g.url || '')));
  });
  test('other accounts cannot touch a gate; links open the account; deletion removes all', async () => {
    const mine = jar; jar = ''; const o = await call('POST', '/api/gates', { icp: ICP, agree: true }); jar = o.h.get('set-cookie').split(';')[0];
    assert.equal((await call('POST', '/api/gate', { id: gate.id, icp: ICP })).s, 404); await call('POST', '/api/gate/delete', { id: gate.id }); jar = mine; assert.equal((await call('GET', '/api/me')).d.gates.length, 1);
    jar = ''; assert.equal((await call('GET', '/api/me')).s, 401); assert.equal((await call('POST', '/api/open', { key: 'wrong' })).s, 401); assert.equal((await call('POST', '/api/open', { key: mine.split('=')[1] })).s, 200);
    jar = mine; await call('POST', '/api/account/delete', {}); assert.equal((await fetch(gate.url, { method: 'POST', body: '{}' })).status, 404); assert.equal((await pool.query('SELECT count(*)::int n FROM acceptances')).rows[0].n, 2);
  });
  test('a webhook in use keeps its account; an unused one is removed after 90 days', async () => {
    const old = jar; jar = ''; const o = await call('POST', '/api/gates', { icp: ICP, agree: true });
    const { cleanup } = await import('../src/db.js');
    const age = () => pool.query(`UPDATE accounts SET seen_at=now() - interval '100 days' WHERE id=(SELECT account_id FROM gates WHERE id=$1)`, [o.d.gate.id]);
    const left = async () => (await pool.query('SELECT 1 FROM gates WHERE id=$1', [o.d.gate.id])).rowCount;
    await age(); await fetch(o.d.gate.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"message":"We want a demo next week"}' }); await cleanup(); assert.equal(await left(), 1);
    await age(); await cleanup(); assert.equal(await left(), 0); jar = old;
  });
  test('internal numbers need the token; own and bot traffic is not counted', async () => {
    assert.equal((await call('GET', '/internal/funnel')).s, 404);
    const ua = { 'user-agent': 'Mozilla/5.0 (X11) Firefox/140' }; await call('GET', '/?utm_source=Test', null, ua); await call('GET', '/', null, { ...ua, cookie: 'ig_int=1' }); await call('GET', '/', null, { 'user-agent': 'Googlebot' }); await new Promise((r) => setTimeout(r, 100));
    const f = (await call('GET', '/internal/funnel', null, { authorization: 'Bearer int-token' })).d.funnel.filter((x) => x.event === 'visit'); assert.deepEqual(f.map((x) => [x.source, x.n]), [['test', 1]]);
  });
  test('demo rate limit', async () => { let s; for (let i = 0; i < 25; i++) s = (await call('POST', '/api/score', { icp: ICP, messages: ['demo'] })).s; assert.equal(s, 429); });
  test.after(async () => { setTimeout(() => process.exit(process.exitCode || 0), 200); });
}
