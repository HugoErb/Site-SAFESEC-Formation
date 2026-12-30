'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.ADMIN_EMAIL = 'admin@example.fr';
process.env.SENDER_EMAIL = 'site@example.fr';
const { createApp } = require('../app');

const contact = {
  nometprenom: 'Jeanne Test',
  adresseemail: 'jeanne@example.fr',
  telephone: '06 12 34 56 78',
  message: 'Bonjour'
};
const trainingRequest = {
  ville: 'Rochefort',
  codepostal: '17300',
  pays: 'France',
  adressedelaformation: '1 rue du Test',
  nom: 'NOM-LIBRE',
  email: 'jeanne@example.fr',
  telephone: '06 12 34 56 78',
  entreprise: 'Entreprise Test',
  numerosiret: '12345678901234',
  formationchoisie: 'FORMATION-LIBRE',
  nombredepersonnes: '8',
  metierforme: 'Accueil',
  datesouhaiteedelaformation: '01/02/2027'
};

function createDist(t) {
  const distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'safesec-dist-'));
  t.after(() => fs.rmSync(distDir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(distDir, 'assets', 'pdf'), { recursive: true });
  for (const file of ['index.html', 'main.5e369fc5290a22cf.js', 'robots.txt', 'assets/logo.webp', 'assets/pdf/CV.pdf']) {
    fs.writeFileSync(path.join(distDir, file), 'contenu');
  }
  return distDir;
}

/** Démarre l'application avec un faux client Resend qui enregistre les messages. */
async function start(t, { fail = () => false } = {}) {
  const sent = [];
  const resend = {
    emails: {
      send: async (message) => {
        sent.push(message);
        return fail(message) ? { error: { message: 'échec simulé' } } : { data: { id: '1' }, error: null };
      }
    }
  };
  const server = createApp({ resend, distDir: createDist(t) }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    sent,
    get: (url) => fetch(base + url, { redirect: 'manual' }),
    post: (url, body, ip = '203.0.113.1') => fetch(base + url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
      body: JSON.stringify(body)
    })
  };
}

test('limite les envois par visiteur et non pour tout le site', async (t) => {
  const { post } = await start(t);
  for (let i = 0; i < 5; i++) {
    assert.equal((await post('/send-mail', contact)).status, 200);
  }
  assert.equal((await post('/send-mail', contact)).status, 429);
  assert.equal((await post('/send-mail', contact, '203.0.113.2')).status, 200);
});

test('ne décompte pas les saisies refusées', async (t) => {
  const { post } = await start(t);
  for (let i = 0; i < 6; i++) {
    assert.equal((await post('/send-mail', {})).status, 400);
  }
  assert.equal((await post('/send-mail', contact)).status, 200);
});

test('décompte les envois en échec', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { post } = await start(t, { fail: () => true });
  for (let i = 0; i < 5; i++) {
    assert.equal((await post('/send-mail', contact)).status, 500);
  }
  assert.equal((await post('/send-mail', contact)).status, 429);
});

test('ne redirige jamais vers un autre site', async (t) => {
  const { get } = await start(t);
  for (const url of ['//example.com/', '/%5Cexample.com/', '/\\example.com/', '/inconnue/']) {
    const response = await get(url);
    assert.equal(response.status, 404, url);
    assert.equal(response.headers.get('location'), null, url);
  }
});

test('retire la barre finale des pages connues en gardant les paramètres', async (t) => {
  const { get } = await start(t);
  const response = await get('/training-form/?formation=a?b');
  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), '/training-form?formation=a?b');
});

test('sert les pages connues et répond 404 aux autres', async (t) => {
  const { get } = await start(t);
  for (const url of ['/', '/home', '/training-form', '/legal-information']) {
    assert.equal((await get(url)).status, 200, url);
  }
  assert.equal((await get('/inconnue')).status, 404);
});

test('transmet les informations complémentaires longues', async (t) => {
  const { post, sent } = await start(t);
  const details = 'x'.repeat(3000);
  const response = await post('/send-mail-training-request', { ...trainingRequest, informationscomplementaires: details });
  assert.equal(response.status, 200);
  assert.ok(sent.find(({ to }) => to === 'admin@example.fr').html.includes(details));
});

test('échappe le HTML saisi dans le message à l’administrateur', async (t) => {
  const { post, sent } = await start(t);
  await post('/send-mail-training-request', { ...trainingRequest, ville: '<img src=x>' });
  const { html } = sent.find(({ to }) => to === 'admin@example.fr');
  assert.ok(html.includes('&lt;img src=x&gt;'));
  assert.ok(!html.includes('<img'));
});

test('ne reprend aucun texte libre dans la confirmation', async (t) => {
  const { post, sent } = await start(t);
  await post('/send-mail-training-request', trainingRequest);
  const confirmation = JSON.stringify(sent.find(({ to }) => to === 'jeanne@example.fr'));
  assert.ok(!confirmation.includes('NOM-LIBRE'));
  assert.ok(!confirmation.includes('FORMATION-LIBRE'));
});

test('accepte la demande quand seule la confirmation échoue', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { post } = await start(t, { fail: ({ to }) => to === 'jeanne@example.fr' });
  assert.equal((await post('/send-mail', contact)).status, 200);
});

test('n’envoie pas de confirmation quand l’administrateur n’a rien reçu', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { post, sent } = await start(t, { fail: ({ to }) => to === 'admin@example.fr' });
  assert.equal((await post('/send-mail', contact)).status, 500);
  assert.equal(sent.length, 1);
});

test('ne met en cache un an que les fichiers à empreinte', async (t) => {
  const { get } = await start(t);
  const expected = {
    '/main.5e369fc5290a22cf.js': 'public, max-age=31536000, immutable',
    '/assets/logo.webp': 'public, max-age=86400',
    '/robots.txt': 'public, max-age=86400',
    '/assets/pdf/CV.pdf': 'no-cache',
    '/': 'no-cache',
    '/home': 'no-cache',
    '/inconnue': 'no-cache'
  };
  for (const [url, cacheControl] of Object.entries(expected)) {
    assert.equal((await get(url)).headers.get('cache-control'), cacheControl, url);
  }
});
