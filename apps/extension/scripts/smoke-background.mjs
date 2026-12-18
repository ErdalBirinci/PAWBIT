// Headless smoke test for the built background service worker (dist/background.js).
// It stubs the chrome.* APIs used by the worker and drives real login, sync, care
// actions, chat, quests, reminders and overlay injection against a running PAWBIT
// API server (the server and its DB stay authoritative).
//
// Usage (PowerShell / bash):
//   PAWBIT_SMOKE_API=http://127.0.0.1:8787 PAWBIT_SMOKE_DB=path/to/pawbit.db node scripts/smoke-background.mjs
// Start the server first and point PAWBIT_SMOKE_DB at the same SQLite file.
import { pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const here = dirname(fileURLToPath(import.meta.url));
const bgPath = resolve(here, '..', 'dist', 'background.js');
const API = (process.env.PAWBIT_SMOKE_API || 'http://127.0.0.1:8787').replace(/\/+$/, '');
const DB_PATH = process.env.PAWBIT_SMOKE_DB || '';

const store = {};
const listeners = { storage: [] };
const notifications = [];
const createdTabs = [];
const injected = [];
let badgeText = '';
let badgeColor = '';

function fireStorage(changes) {
  for (const l of listeners.storage) l(changes, 'local');
}

globalThis.chrome = {
  storage: {
    local: {
      get: async (keys) => {
        if (keys == null) return { ...store };
        const arr = Array.isArray(keys) ? keys : [keys];
        const out = {};
        for (const k of arr) if (k in store) out[k] = store[k];
        return out;
      },
      set: async (vals) => {
        const changes = {};
        for (const [k, v] of Object.entries(vals)) {
          changes[k] = { oldValue: store[k], newValue: v };
          store[k] = v;
        }
        fireStorage(changes);
      },
      remove: async (keys) => {
        const arr = Array.isArray(keys) ? keys : [keys];
        const changes = {};
        for (const k of arr) {
          if (k in store) {
            changes[k] = { oldValue: store[k], newValue: undefined };
            delete store[k];
          }
        }
        fireStorage(changes);
      },
    },
    onChanged: { addListener: (fn) => listeners.storage.push(fn) },
  },
  runtime: {
    onInstalled: { addListener: (fn) => (listeners.installed = fn) },
    onStartup: { addListener: (fn) => (listeners.startup = fn) },
    onMessage: { addListener: (fn) => (listeners.message = fn) },
    getURL: (p) => `chrome-extension://smoketest/${p}`,
    openOptionsPage: async () => {},
  },
  alarms: { create: async () => {}, onAlarm: { addListener: (fn) => (listeners.alarm = fn) } },
  notifications: {
    create: async (id, opts) => {
      notifications.push({ id, title: opts.title, message: opts.message });
    },
    onClicked: { addListener: (fn) => (listeners.notifClick = fn) },
    clear: async () => {},
  },
  action: {
    setBadgeText: async ({ text }) => (badgeText = text),
    setBadgeBackgroundColor: async ({ color }) => (badgeColor = color),
    setBadgeTextColor: async () => {},
  },
  tabs: {
    query: async () => [{ id: 5, url: 'https://example.com/page', windowId: 1 }],
    create: async (x) => createdTabs.push(x),
    onUpdated: { addListener: (fn) => (listeners.tabUpdated = fn) },
    onActivated: { addListener: () => {} },
    get: async (id) => ({ id, url: 'https://example.com/' }),
  },
  scripting: {
    executeScript: async (opts) => {
      injected.push(opts.files ? 'files' : 'func');
      return [{ result: false }];
    },
  },
  permissions: {
    contains: async ({ origins }) => (origins || []).includes('http://*/*'),
    onAdded: { addListener: () => {} },
    onRemoved: { addListener: () => {} },
  },
  sidePanel: { setPanelBehavior: async () => {}, open: async () => {} },
  windows: { getCurrent: async () => ({ id: 1 }) },
};

await import(pathToFileURL(bgPath).href + `?t=${Date.now()}`);

function send(msg) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('message handler timeout: ' + msg.type)), 15000);
    listeners.message(msg, {}, (res) => {
      clearTimeout(timer);
      resolve(res);
    });
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, cond, extra = '') {
  results.push({ name, ok: !!cond, extra });
  console.log(`${cond ? 'PASS' : 'FAIL'} - ${name}${extra ? ' - ' + extra : ''}`);
}

check('onMessage listener registered', typeof listeners.message === 'function');
check('alarm listener registered', typeof listeners.alarm === 'function');

if (listeners.installed) listeners.installed({ reason: 'install' });
await sleep(400);
check('default prefs stored on install', !!store.prefs && store.prefs.overlayEnabled === false && store.prefs.apiBase === 'http://localhost:8787');

const email = `ext-smoke-${Date.now()}@pawbit.test`;
let res = await send({ type: 'REGISTER', email, password: 'correct-horse-battery', displayName: 'Ext Tester', apiBase: API, acceptTerms: true, acceptPrivacy: true, ageBand: 'adult' });
check('REGISTER via background succeeds', res.ok === true && !!store.token && store.me?.user?.email === email, res.error || '');
check('REGISTER stores apiBase pref', store.prefs.apiBase === API);
check('me has starter wallet', store.me?.wallet?.coins === 150 && store.me?.wallet?.gems === 5);
check('fresh account has zero pets after sync', Array.isArray(store.pets) && store.pets.length === 0);

const token = store.token;
const adoptRes = await fetch(`${API}/api/pets/adopt`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify({ characterId: 'fixo', name: 'Foxy' }),
});
const adopted = await adoptRes.json();
check('adopt API works', adoptRes.status === 201 && !!adopted.pet?.id, `status ${adoptRes.status}`);
const petId = adopted.pet.id;
if (DB_PATH) {
  const db = new DatabaseSync(DB_PATH);
  db.prepare('UPDATE pets SET hatch_at = ? WHERE id = ?').run(Date.now() - 1000, petId);
  db.close();
}

res = await send({ type: 'SYNC', force: true });
check('SYNC returns ok', res.ok === true, res.error || '');
check('SYNC caches hatched pet', store.pets?.length === 1 && store.activePet?.pet?.stage === 'baby' && store.activePetId === petId, `stage=${store.activePet?.pet?.stage}`);
check('SYNC caches inventory', (store.inventory?.foods || []).length >= 4 && (store.inventory?.items || []).length >= 3);
check('SYNC caches quests', (store.quests?.quests || []).length === 7);
check('SYNC caches notifications', Array.isArray(store.notifications?.notifications) && store.notifications.notifications.length >= 1);
check('SYNC caches habitat', store.activePet?.habitat?.wallpaper === 'wall-starlight' && Array.isArray(store.activePet?.habitat?.placed));

if (store.activePet?.pet?.sleeping) {
  const wake = await send({ type: 'CARE_ACTION', action: 'wake' });
  check('wake action works', wake.ok && wake.data?.ok === true, wake.error || wake.data?.message || '');
}
const applesBefore = store.inventory.foods.find((f) => f.id === 'apple')?.quantity ?? 0;
res = await send({ type: 'CARE_ACTION', action: 'water' });
check('CARE_ACTION water ok', res.ok && res.data?.ok === true, res.error || res.data?.message || '');
check('cached pet reflects water action', (store.activePet?.pet?.careCounts?.water || 0) === 1);

res = await send({ type: 'CARE_ACTION', action: 'feed', foodId: 'apple' });
check('CARE_ACTION feed apple ok', res.ok && res.data?.ok === true, res.error || res.data?.message || '');
const applesAfter = store.inventory.foods.find((f) => f.id === 'apple')?.quantity ?? 0;
check('feeding consumes one apple in cache', applesAfter === applesBefore - 1, `${applesBefore} -> ${applesAfter}`);
check('feeding grants xp', (res.data?.xpGained || 0) > 0, `xp=+${res.data?.xpGained}`);

res = await send({ type: 'SYNC', force: true });
const serverPet = store.activePet?.pet;
check('server state agrees after sync', serverPet?.careCounts?.water === 1 && serverPet?.careCounts?.feed === 1);
check('badge reflects care state', badgeText === '' || badgeText === '!', `badge="${badgeText}" color=${badgeColor}`);

const goodToken = store.token;
res = await send({ type: 'LOGIN', email, password: 'wrong-password-123', apiBase: API });
check('wrong password rejected', res.ok === false && /not correct/i.test(res.error || ''), res.error || '');
check('wrong password keeps existing session', store.token === goodToken);

res = await send({ type: 'SYNC', force: true });
const readyQuest = (store.quests?.quests || []).find((q) => q.id === 'water');
if (readyQuest && readyQuest.complete && !readyQuest.claimed) {
  const claim = await fetch(`${API}/api/quests/${readyQuest.id}/claim`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' });
  check('quest claim API works', claim.status === 200);
  await send({ type: 'SYNC', force: true });
  check('quest marked claimed after sync', store.quests.quests.find((q) => q.id === 'water')?.claimed === true);
} else {
  check('quest board loaded', Array.isArray(store.quests?.quests), `water complete=${readyQuest?.complete} claimed=${readyQuest?.claimed}`);
}

const chat = await fetch(`${API}/api/pets/${petId}/chat`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Hello Foxy!' }) });
const chatBody = await chat.json();
check('chat API returns persona reply', chat.status === 200 && typeof chatBody.reply === 'string' && chatBody.reply.length > 5, `provider=${chatBody.provider}`);

res = await send({ type: 'OPEN_WEB', path: '/dashboard' });
check('OPEN_WEB creates tab', res.ok && createdTabs.some((t) => String(t.url).endsWith('/dashboard')), JSON.stringify(createdTabs.slice(-1)));

if (DB_PATH && listeners.alarm) {
  await fetch(`${API}/api/pets/${petId}/actions`, { method: 'POST', headers: { Authorization: `Bearer ${store.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'wake' }) });
  const db2 = new DatabaseSync(DB_PATH);
  const row = db2.prepare('SELECT stats_json FROM pets WHERE id = ?').get(petId);
  const stats = JSON.parse(row.stats_json);
  stats.hunger = 12;
  stats.health = 80;
  db2.prepare('UPDATE pets SET stats_json = ?, sleeping = 0, wake_until = ? WHERE id = ?').run(JSON.stringify(stats), Date.now() + 3 * 3600_000, petId);
  db2.close();
  await send({ type: 'SYNC', force: true });
  const before = notifications.length;
  listeners.alarm({ name: 'pawbit-reminder' });
  await sleep(2500);
  const after = notifications.slice(before);
  check('reminder alarm fires care notification', after.some((n) => /hungry/i.test(n.title) || /hungry|snack/i.test(n.message)), JSON.stringify(after.map((n) => n.title)));
  check('notification mentions pet name', after.some((n) => `${n.title} ${n.message}`.includes('Foxy')));

  // A pet that is much too full refuses the snack; the server keeps the food and the cached bag stays in step.
  const db3 = new DatabaseSync(DB_PATH);
  const row3 = db3.prepare('SELECT stats_json FROM pets WHERE id = ?').get(petId);
  const stats3 = JSON.parse(row3.stats_json);
  stats3.hunger = 97;
  stats3.health = 100;
  db3.prepare('UPDATE pets SET stats_json = ?, sleeping = 0, wake_until = ?, sick = 0, sick_since = NULL WHERE id = ?').run(JSON.stringify(stats3), Date.now() + 3 * 3600_000, petId);
  db3.close();
  await send({ type: 'SYNC', force: true });
  const applesFull = store.inventory.foods.find((f) => f.id === 'apple')?.quantity ?? 0;
  res = await send({ type: 'CARE_ACTION', action: 'feed', foodId: 'apple' });
  const applesRefused = store.inventory.foods.find((f) => f.id === 'apple')?.quantity ?? -1;
  check('too-full refusal keeps the food in cache', res.ok && res.data?.ok === true && res.data?.reaction === 'full' && applesRefused === applesFull, `reaction=${res.data?.reaction} reason=${res.data?.reason} ${applesFull} -> ${applesRefused}`);
} else {
  check('reminder alarm check skipped (needs PAWBIT_SMOKE_DB)', true);
}

store.prefs = { ...store.prefs, overlayEnabled: true, excludedSites: [] };
const injectedBefore = injected.length;
fireStorage({ prefs: { oldValue: {}, newValue: store.prefs } });
await sleep(600);
check('enabling overlay injects content script into allowed tab', injected.length > injectedBefore && injected.includes('files'), JSON.stringify(injected.slice(injectedBefore)));

const sessionBeforeLogout = store.token;
res = await send({ type: 'LOGOUT' });
check('LOGOUT clears token and caches', res.ok && !store.token && (store.pets || []).length === 0 && !store.activePet);
const revokedRes = await fetch(`${API}/api/auth/me`, { headers: { Authorization: `Bearer ${sessionBeforeLogout}` } });
check('LOGOUT revokes the server session', revokedRes.status === 401, `status ${revokedRes.status}`);

res = await send({ type: 'LOGIN', email, password: 'correct-horse-battery', apiBase: API });
check('LOGIN after logout works', res.ok === true && !!store.token && store.me?.user?.email === email, res.error || '');
check('pet synced after login', store.pets?.length === 1 && store.activePet?.pet?.name === 'Foxy');

res = await send({ type: 'SET_ACTIVE_PET', petId });
check('SET_ACTIVE_PET ok', res.ok === true);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log('FAILED:', failed.map((f) => f.name).join('; '));
  process.exit(1);
}
process.exit(0);
