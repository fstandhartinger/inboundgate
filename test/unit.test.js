import test from 'node:test';
import assert from 'node:assert/strict';
process.env.APP_SECRET = 'x'.repeat(32); process.env.BASE_URL = 'https://gate.example';
const { fieldsOf, segments, mask, emailOf } = await import('../src/extract.js');
const { routeOf } = await import('../src/score.js');
const { isPrivate, checkUrl } = await import('../src/deliver.js');
const { seal, open } = await import('../src/util.js');
const { extractAddress, encodeHeader, formatMime } = await import('../src/mail.js');

test('Typeform payload', () => {
  const f = fieldsOf({ event_id: 'x', form_response: { definition: { fields: [{ id: 'a', title: 'Company' }, { id: 'b', title: 'What do you need?' }] }, answers: [{ type: 'text', text: 'Acme', field: { id: 'a' } }, { type: 'choice', choice: { label: 'A demo' }, field: { id: 'b' } }, { type: 'email', email: 'jo@acme.example', field: { id: 'c', ref: 'email' } }] } });
  assert.deepEqual(f.map((x) => [x.label, x.value]), [['Company', 'Acme'], ['What do you need?', 'A demo'], ['email', 'jo@acme.example']]);
  assert.equal(emailOf(f), 'jo@acme.example');
});
test('Tally payload resolves options', () => {
  const f = fieldsOf({ eventType: 'FORM_RESPONSE', data: { responseId: '1', fields: [{ label: 'Budget', value: ['o2'], options: [{ id: 'o1', text: 'low' }, { id: 'o2', text: '10k' }] }, { label: 'Msg', value: 'Hi' }] } });
  assert.deepEqual(f.map((x) => x.value), ['10k', 'Hi']);
});
test('Webflow, HubSpot and generic payloads drop technical fields but keep real ones', () => {
  assert.deepEqual(fieldsOf({ triggerType: 'form_submission', payload: { name: 'Contact', siteId: '1', data: { 'Company type': 'Agency', Message: 'Hello' }, id: 'z' } }).map((x) => x.label), ['Company type', 'Message']);
  assert.deepEqual(fieldsOf({ vid: 1, properties: { company: { value: 'Acme', versions: [] }, message: { value: 'Demo please' } } }).map((x) => x.value), ['Acme', 'Demo please']);
  assert.deepEqual(fieldsOf({ fields: [{ name: 'message', value: 'Need a quote' }], utm_source: 'x', pageUrl: 'https://a' }).map((x) => x.value).slice(0, 1), ['Need a quote']);
});
test('masking and quotes', () => {
  assert.equal(mask('Mail jo@acme.de or call +49 151 2345678901, 120 people, 01.03.2027'), 'Mail [e-mail address at acme.de] or call [phone number], 120 people, 01.03.2027');
  assert.match(mask('a@gmail.com'), /private/);
  const s = segments([{ label: 'Full name', value: 'Jo Doe' }, { label: 'message', value: 'We have 80 people. Call me at +49 151 23456789! Budget is approved and we would like to begin in March.' }]);
  assert.equal(s.length, 3); assert.match(s[1].text, /\[phone number\]/); assert.match(s[1].quote, /\+49/);
});
test('budget ranges are not taken for phone numbers', () => assert.equal(mask('Budget 10.000 - 20.000 EUR, 1.500.000 units'), 'Budget 10.000 - 20.000 EUR, 1.500.000 units'));
test('phone formats, not dates', () => { for (const x of ['+49 851 1234567', '0851/1234567', '(0851) 1234-567', '555-123-4567', '(555) 123-4567', '0049 151 23456789']) assert.equal(mask('Tel ' + x + ' ok'), 'Tel [phone number] ok', x); assert.equal(mask('01.03.2027 - 05.03.2027'), '01.03.2027 - 05.03.2027'); });
test('routes', () => {
  const r = (f, i, j, kind = 'prospect', t) => routeOf({ icp_fit: f, buying_intent: i, spam_or_student: j, kind }, t);
  assert.equal(r(0.9, 0.9, 0.1), 'hot_sales'); assert.equal(r(0.1, 0.9, 0.1), 'review'); assert.equal(r(0.9, 0.2, 0.1), 'nurture');
  assert.equal(r(0.9, 0.9, 0.9), 'spam'); assert.equal(r(0.9, 0.9, 0.1, 'existing_customer'), 'review'); assert.equal(r(0.75, 0.75, 0, 'prospect', { hot: 0.9 }), 'review');
});
test('destinations cannot point inside', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.18.0.1', '192.168.1.1', '169.254.169.254', '100.64.1.1', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', '::ffff:a00:1', '64:ff9b::a00:1']) assert.ok(isPrivate(ip), ip);
  for (const ip of ['8.8.8.8', '65.108.15.165', '2a01:4f9::1']) assert.ok(!isPrivate(ip), ip);
  for (const u of ['http://a.com', 'https://127.0.0.1/x', 'https://localhost/x', 'https://u:p@a.com', 'https://a.com:8443', 'https://[::1]/', 'https://gate.example/hook/x', 'nope', 'https://2130706433/']) assert.throws(() => checkUrl(u), undefined, u);
  assert.ok(checkUrl('https://hooks.slack.com/services/x'));
});
test('sealed values open again', () => { const s = seal('geheim ü'); assert.notEqual(s, 'geheim ü'); assert.equal(open(s), 'geheim ü'); });

test('long sentences and long leads: nothing is dropped silently', () => {
  const long = 'we are looking at many options and ' .repeat(60) + 'please send a quote for 20,000 euros';
  const a = segments([{ label: 'message', value: long }]);
  assert.ok(a.length > 4 && !a.truncated && a.every((x) => x.quote.length <= 340)); assert.equal(a.map((x) => x.quote).join(' '), long.trim()); assert.match(a.at(-1).quote, /20,000 euros$/);
  const lines = segments([{ label: 'message', value: Array.from({ length: 190 }, (_, i) => `Line number ${i} of a list`).join('\n') }]);
  assert.ok(lines.length <= 48); assert.match(lines.at(-1).quote, /number 189/); assert.ok(lines.every((x) => x.quote.length < 400));
  assert.equal(lines.map((x) => x.quote).join(' ').match(/number/g).length, 190);
  assert.equal(segments([{ label: 'message', value: 'word '.repeat(4000) }]).truncated, true);
});

test('SES MIME formatting encodes non-ASCII subjects, dot-stuffs body and rejects header injection', () => {
  assert.equal(extractAddress('InboundGate <login@mail.decisionmodels.io>'), 'login@mail.decisionmodels.io');
  assert.throws(() => extractAddress('bad\r\naddress@example.com'));
  assert.match(encodeHeader('Ihr Zugangslink für InboundGate'), /^=\?UTF-8\?B\?/);
  assert.equal(encodeHeader('Your InboundGate access link'), 'Your InboundGate access link');
  const mime = formatMime({
    from: 'InboundGate <login@mail.decisionmodels.io>',
    to: 'user@example.com',
    replyTo: 'info@decisionmodels.io',
    subject: 'Ihr Zugangslink für InboundGate',
    text: 'Line 1\n.dotline\nLine 3',
  });
  assert.match(mime, /\r\n\r\nLine 1\r\n\.\.dotline\r\nLine 3\r\n\.\r\n$/);
});
