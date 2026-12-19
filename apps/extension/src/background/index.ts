// PAWBIT extension service worker (Manifest V3).
// MV3 workers stop when idle, so every piece of state lives in chrome.storage.local
// and every wake-up recomputes what it needs from stored timestamps.
import { dateKeyFor, getActiveEvents, setEngineLocale } from '@pawbit/engine';
import {
  ApiError,
  apiCareAction,
  apiInventory,
  apiLogin,
  apiLogout,
  apiMe,
  apiNotifications,
  apiPet,
  apiPets,
  apiQuests,
  apiRegister,
  errorText,
  setApiLocale,
} from '../lib/api';
import { makeT, normalizeLocale, type Locale } from '../lib/i18n';
import { estimatePet, moodLabel, stageLabel, warningsFor, characterName } from '../lib/estimate';
import type { BackgroundMessage, BackgroundResponse } from '../lib/messages';
import {
  clearAuthCache,
  ensureDefaults,
  getPrefs,
  getSnapshot,
  isExcluded,
  normalizeBase,
  rawGet,
  rawSet,
  savePrefs,
} from '../lib/storage';
import type { ActionResponse, InventoryData, MeData, NotificationEntry, PetDetail } from '../lib/types';

const SYNC_ALARM = 'pawbit-sync';
const REMINDER_ALARM = 'pawbit-reminder';
const MIN_SYNC_GAP_MS = 45_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

let inflightSync: Promise<{ ok: boolean; error?: string }> | null = null;

function clientTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function tzOf(me: MeData | null): string {
  return me?.profile?.timezone || clientTimezone();
}

async function currentLocale(): Promise<Locale> {
  try {
    const locale = normalizeLocale((await getPrefs()).locale);
    setEngineLocale(locale);
    setApiLocale(locale);
    return locale;
  } catch {
    return 'en';
  }
}

void getPrefs()
  .then((p) => {
    setApiLocale(p.locale);
    setEngineLocale(p.locale);
  })
  .catch(() => undefined);

// ── Alarms ──────────────────────────────────────────────────────────────

async function setupAlarms(): Promise<void> {
  try {
    await chrome.alarms.create(SYNC_ALARM, { periodInMinutes: 1, delayInMinutes: 1 });
    await chrome.alarms.create(REMINDER_ALARM, { periodInMinutes: 30, delayInMinutes: 5 });
  } catch {
    /* alarms API unavailable in tests */
  }
}

// ── Notifications helpers ───────────────────────────────────────────────

async function systemNotify(key: string, title: string, message: string, ttlMs: number, force = false): Promise<boolean> {
  try {
    const data = await rawGet(['reminderLog']);
    const log: Record<string, number> = { ...(data.reminderLog || {}) };
    const now = Date.now();
    if (!force && log[key] && now - log[key] < ttlMs) return false;
    log[key] = now;
    for (const k of Object.keys(log)) if (now - log[k] > 7 * DAY) delete log[k];
    await rawSet({ reminderLog: log });
    await chrome.notifications.create(`pawbit:${key}`, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title,
      message,
      priority: 1,
    });
    return true;
  } catch {
    return false;
  }
}

// ── Sync ────────────────────────────────────────────────────────────────

async function updateBadge(): Promise<void> {
  try {
    const data = await rawGet(['token', 'me', 'activePet']);
    if (!data.token || !data.activePet) {
      await chrome.action.setBadgeText({ text: '' });
      return;
    }
    const detail = data.activePet as PetDetail;
    const pet = estimatePet(detail.pet, tzOf(data.me as MeData | null));
    if (pet.stage === 'egg') {
      await chrome.action.setBadgeText({ text: '' });
      return;
    }
    const warnings = warningsFor(pet);
    const critical = pet.sick || warnings.some((w) => w.severity === 'critical');
    await chrome.action.setBadgeBackgroundColor({ color: critical ? '#E8505F' : '#D9931A' });
    await chrome.action.setBadgeTextColor?.({ color: '#FFFFFF' });
    await chrome.action.setBadgeText({ text: pet.sick || warnings.length > 0 ? '!' : '' });
  } catch {
    /* badge is best-effort */
  }
}

async function maybeEventNotification(me: MeData): Promise<void> {
  const prefs = await getPrefs();
  if (!prefs.notif.events) return;
  const t = makeT(normalizeLocale(prefs.locale));
  try {
    const dateKey = dateKeyFor(Date.now(), tzOf(me));
    const events = getActiveEvents(dateKey);
    if (events.length === 0) return;
    const ev = events[0];
    await systemNotify(`event:${ev.id}:${dateKey}`, t('bg.event.title', { name: ev.name }), ev.tagline || ev.description || t('bg.event.fallback'), 20 * HOUR);
  } catch {
    /* non-critical */
  }
}

const SOCIAL_KINDS = new Set(['friend', 'gift', 'social']);

async function processServerNotifications(list: NotificationEntry[]): Promise<void> {
  try {
    const prefs = await getPrefs();
    const t = makeT(normalizeLocale(prefs.locale));
    const data = await rawGet(['notifiedServerNotifIds']);
    const seen: number[] = Array.isArray(data.notifiedServerNotifIds) ? data.notifiedServerNotifIds : [];
    const unread = list.filter((n) => !n.readAt && SOCIAL_KINDS.has(n.kind));
    const fresh = unread.filter((n) => !seen.includes(n.id));
    const allIds = list.map((n) => n.id).slice(0, 80);
    await rawSet({ notifiedServerNotifIds: Array.from(new Set([...seen, ...allIds])).slice(-120) });
    // The very first sync only records what already exists, so users are not greeted with old items.
    if (!Array.isArray(data.notifiedServerNotifIds)) return;
    if (!prefs.notif.social || fresh.length === 0) return;
    const first = fresh[0];
    const title = fresh.length === 1 ? first.title : t('bg.social.many', { count: fresh.length });
    const body = fresh.length === 1 ? first.body : t('bg.social.combined', { title: first.title, body: first.body });
    await systemNotify(`social:${Math.floor(Date.now() / 60_000)}`, title, body, 5 * 60_000, true);
  } catch {
    /* non-critical */
  }
}

async function syncAll(force = false): Promise<{ ok: boolean; error?: string }> {
  if (inflightSync && !force) return inflightSync;
  const data = await rawGet(['token', 'lastSyncAt', 'activePetId', 'activePet']);
  if (!data.token) return { ok: true };
  if (!force && data.lastSyncAt && Date.now() - data.lastSyncAt < MIN_SYNC_GAP_MS && data.activePet) return { ok: true };
  if (inflightSync) return inflightSync;

  inflightSync = (async () => {
    try {
      const me = await apiMe();
      const petsRes = await apiPets();
      const pets = petsRes.pets || [];
      let activePetId: string | null = data.activePetId || null;
      if (!activePetId || !pets.some((p) => p.id === activePetId)) activePetId = pets[0]?.id || null;
      let activePet: PetDetail | null = null;
      if (activePetId) {
        const detail = await apiPet(activePetId);
        activePet = { ...detail, fetchedAt: Date.now() };
      }
      const [inventory, quests, notifications] = await Promise.all([
        apiInventory().catch(() => null),
        apiQuests().catch(() => null),
        apiNotifications().catch(() => null),
      ]);
      const now = Date.now();
      await rawSet({
        me,
        pets,
        activePetId,
        activePet,
        inventory: inventory ? { ...inventory, fetchedAt: now } : null,
        quests: quests ? { ...quests, fetchedAt: now } : null,
        notifications: notifications ? { ...notifications, fetchedAt: now } : null,
        lastSyncAt: now,
        lastSyncError: null,
      });
      await updateBadge();
      if (notifications) await processServerNotifications(notifications.notifications || []);
      await maybeEventNotification(me);
      return { ok: true };
    } catch (err) {
      const locale = await currentLocale();
      if (err instanceof ApiError && err.status === 401) {
        await clearAuthCache();
        await updateBadge();
        return { ok: false, error: errorText(err, locale) };
      }
      const message = errorText(err, locale);
      await rawSet({ lastSyncError: message });
      return { ok: false, error: message };
    } finally {
      inflightSync = null;
    }
  })();

  return inflightSync;
}

async function setActivePet(petId: string): Promise<BackgroundResponse> {
  try {
    const detail = await apiPet(petId);
    await rawSet({ activePetId: petId, activePet: { ...detail, fetchedAt: Date.now() } });
    await updateBadge();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorText(err, await currentLocale()), code: err instanceof ApiError ? err.code : 'error' };
  }
}

// ── Care actions ────────────────────────────────────────────────────────

async function doCare(action: string, foodId?: string, itemId?: string): Promise<BackgroundResponse<ActionResponse>> {
  const data = await rawGet(['token', 'activePetId', 'activePet', 'inventory', 'me', 'quests']);
  const locale0 = await currentLocale();
  const t0 = makeT(locale0);
  if (!data.token) return { ok: false, error: t0('bg.errors.notSignedIn'), code: 'no_token' };
  const detail = data.activePet as PetDetail | null;
  const petId = data.activePetId || detail?.pet?.id;
  if (!petId) return { ok: false, error: t0('bg.errors.noPet'), code: 'no_pet' };

  let res: ActionResponse;
  try {
    res = await apiCareAction(petId, action, { foodId, itemId });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) await updateBadge();
    return { ok: false, error: errorText(err, locale0), code: err instanceof ApiError ? err.code : 'error' };
  }

  // Update caches from the authoritative server response.
  const me = data.me as MeData | null;
  const patch: Record<string, unknown> = {};
  if (detail && res.pet) {
    const equipped = res.pet.equipped ?? detail.pet.equipped ?? detail.equipped ?? [];
    patch.activePet = {
      ...detail,
      pet: { ...res.pet, equipped },
      equipped,
      fetchedAt: Date.now(),
    };
  }
  if (res.wallet) {
    if (me) patch.me = { ...me, wallet: res.wallet };
    if (data.inventory) patch.inventory = { ...data.inventory, wallet: res.wallet };
  }
  if (res.quests) patch.quests = { ...(data.quests || {}), quests: res.quests, fetchedAt: Date.now() };
  // A pet that is much too full (reason 'full') refuses the snack and the server keeps the food in the bag.
  if (res.ok && action === 'feed' && foodId && res.reason !== 'full' && data.inventory) {
    const inv = (patch.inventory as InventoryData | undefined) || (data.inventory as InventoryData);
    patch.inventory = { ...inv, foods: (inv.foods || []).map((f) => (f.id === foodId ? { ...f, quantity: Math.max(0, f.quantity - 1) } : f)) };
  }
  if (res.ok && action === 'medicine' && itemId && data.inventory) {
    const inv = (patch.inventory as InventoryData | undefined) || (data.inventory as InventoryData);
    patch.inventory = { ...inv, items: (inv.items || []).map((it) => (it.id === itemId ? { ...it, quantity: Math.max(0, it.quantity - 1) } : it)) };
  }
  await rawSet(patch);

  if (res.ok) {
    const prefs = await getPrefs();
    const locale = normalizeLocale(prefs.locale);
    const t = makeT(locale);
    if (prefs.notif.achievements && res.achievements && res.achievements.length > 0) {
      const seenData = await rawGet(['notifiedAchievements']);
      const seen: string[] = Array.isArray(seenData.notifiedAchievements) ? seenData.notifiedAchievements : [];
      for (const a of res.achievements) {
        if (seen.includes(a.id)) continue;
        seen.push(a.id);
        await systemNotify(
          `ach:${a.id}`,
          t('bg.ach.title'),
          t('bg.ach.body', {
            name: a.name,
            coins: a.coins,
            gemPart: a.gems ? t('bg.ach.gemPart', { gems: a.gems }) : '',
            xp: a.xp,
          }),
          30 * DAY,
        );
      }
      await rawSet({ notifiedAchievements: seen.slice(-250) });
    }
    if (prefs.notif.achievements && res.evolvedTo && res.pet) {
      await systemNotify(
        `evo:${res.pet.id}:${res.evolvedTo}`,
        t('bg.evo.title', { name: res.pet.name }),
        t('bg.evo.body', { stage: stageLabel(res.evolvedTo, locale) }),
        30 * DAY,
      );
    }
    if (res.hatched && res.pet) {
      await systemNotify(
        `hatch:${res.pet.id}`,
        t('bg.hatch.title', { name: res.pet.name }),
        t('bg.hatch.body', { stage: stageLabel(res.pet.stage, locale) }),
        30 * DAY,
      );
    }
  }
  await updateBadge();
  return { ok: true, data: res };
}

// ── Reminders ───────────────────────────────────────────────────────────

async function runReminders(now: number): Promise<void> {
  const prefs = await getPrefs();
  if (!prefs.notif.reminders) return;
  const locale = normalizeLocale(prefs.locale);
  const t = makeT(locale);
  const data = await rawGet(['token', 'me', 'activePet']);
  if (!data.token || !data.activePet) return;
  const detail = data.activePet as PetDetail;
  const pet = estimatePet(detail.pet, tzOf(data.me as MeData | null));
  const name = pet.name || t('bg.notify.yourCompanion');

  if (pet.stage === 'egg') {
    if (pet.hatchAt && now >= pet.hatchAt) {
      await systemNotify(`hatch-ready:${pet.id}`, t('bg.reminder.hatch.title', { name }), t('bg.reminder.hatch.body'), 6 * HOUR);
    }
    return;
  }
  if (pet.sleeping) return;
  if (pet.sick) {
    await systemNotify(`sick:${pet.id}`, t('bg.reminder.sick.title', { name }), t('bg.reminder.sick.body'), 8 * HOUR);
    return;
  }
  const warnings = warningsFor(pet);
  if (warnings.length === 0) return;
  const order = ['health', 'hunger', 'thirst', 'energy', 'happiness', 'hygiene'];
  warnings.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  const top = warnings[0];
  const key = order.includes(top.key) ? top.key : 'default';
  const title = t(`bg.reminder.${key}.title`, { name });
  const body = t(`bg.reminder.${key}.body`, { name });
  await systemNotify(`${top.key}:${pet.id}:${top.severity}`, title, body, 6 * HOUR);
}

async function browserGreeting(): Promise<void> {
  const prefs = await getPrefs();
  if (!prefs.notif.browserGreeting) return;
  const locale = normalizeLocale(prefs.locale);
  const t = makeT(locale);
  const data = await rawGet(['token', 'me', 'activePet']);
  if (!data.token || !data.activePet) return;
  const me = data.me as MeData | null;
  const detail = data.activePet as PetDetail;
  const pet = estimatePet(detail.pet, tzOf(me));
  const tz = tzOf(me);
  const dateKey = dateKeyFor(Date.now(), tz);
  const name = pet.name || t('bg.notify.yourCompanion');
  const body =
    pet.stage === 'egg'
      ? t('bg.greeting.egg')
      : t('bg.greeting.body', {
          name,
          character: characterName(pet.characterId),
          mood: moodLabel(pet, locale).toLocaleLowerCase(locale),
        });
  await systemNotify(`greeting:${dateKey}`, t('bg.greeting.title', { name }), body, 16 * HOUR);
}

// ── Overlay injection ───────────────────────────────────────────────────

async function hasSitePermission(): Promise<boolean> {
  try {
    return await chrome.permissions.contains({ origins: ['http://*/*', 'https://*/*'] });
  } catch {
    return false;
  }
}

async function injectInto(tabId: number, url?: string): Promise<void> {
  try {
    if (url) {
      if (!/^https?:/i.test(url)) return;
      const u = new URL(url);
      const prefs = await getPrefs();
      if (isExcluded(u.hostname, prefs.excludedSites)) return;
    }
    const [check] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => Boolean((window as unknown as { __pawbitCompanionInjected?: boolean }).__pawbitCompanionInjected),
    });
    if (check?.result) return;
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  } catch {
    /* restricted page or tab closed — ignore */
  }
}

async function maybeInjectForTab(tabId: number, url?: string): Promise<void> {
  const snap = await getSnapshot();
  if (!snap.token || !snap.prefs.overlayEnabled || !snap.activePet) return;
  if (!(await hasSitePermission())) return;
  await injectInto(tabId, url);
}

async function injectOverlayAll(): Promise<void> {
  const snap = await getSnapshot();
  if (!snap.token || !snap.prefs.overlayEnabled || !snap.activePet) return;
  if (!(await hasSitePermission())) return;
  let tabs: chrome.tabs.Tab[] = [];
  try {
    tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
  } catch {
    tabs = [];
  }
  for (const tab of tabs) {
    if (typeof tab.id === 'number') await injectInto(tab.id, tab.url);
  }
}

// ── Messages ────────────────────────────────────────────────────────────

async function handleMessage(msg: BackgroundMessage, sender: chrome.runtime.MessageSender): Promise<BackgroundResponse> {
  switch (msg.type) {
    case 'LOGIN': {
      const base = normalizeBase(msg.apiBase || '') || (await getPrefs()).apiBase;
      try {
        const res = await apiLogin(base, msg.email, msg.password);
        const { token, ...me } = res;
        await savePrefs({ apiBase: base });
        await rawSet({ token, me, lastSyncError: null });
        await syncAll(true);
        await injectOverlayAll();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: errorText(err, await currentLocale()), code: err instanceof ApiError ? err.code : 'error' };
      }
    }
    case 'REGISTER': {
      const base = normalizeBase(msg.apiBase || '') || (await getPrefs()).apiBase;
      try {
        const res = await apiRegister(base, msg.email, msg.password, msg.displayName, {
          acceptTerms: msg.acceptTerms === true,
          acceptPrivacy: msg.acceptPrivacy === true,
          ageBand: msg.ageBand,
          parentalConsent: msg.parentalConsent === true,
        });
        const { token, ...me } = res;
        await savePrefs({ apiBase: base });
        await rawSet({ token, me, lastSyncError: null });
        await syncAll(true);
        await injectOverlayAll();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: errorText(err, await currentLocale()), code: err instanceof ApiError ? err.code : 'error' };
      }
    }
    case 'LOGOUT': {
      const data = await rawGet(['token']);
      const prefs = await getPrefs();
      if (data.token) await apiLogout(String(data.token), prefs.apiBase);
      await clearAuthCache();
      await updateBadge();
      return { ok: true };
    }
    case 'SYNC': {
      const res = await syncAll(Boolean(msg.force));
      return res.ok ? { ok: true } : { ok: false, error: res.error || makeT(await currentLocale())('bg.errors.syncFailed') };
    }
    case 'CARE_ACTION': {
      return doCare(msg.action, msg.foodId, msg.itemId);
    }
    case 'SET_ACTIVE_PET': {
      const res = await setActivePet(msg.petId);
      if (res.ok) await injectOverlayAll();
      return res;
    }
    case 'OPEN_WEB': {
      const prefs = await getPrefs();
      const path = msg.path && msg.path.startsWith('/') ? msg.path : '/';
      await chrome.tabs.create({ url: `${prefs.appBase}${path}` });
      return { ok: true };
    }
    case 'OPEN_OPTIONS': {
      await chrome.runtime.openOptionsPage();
      return { ok: true };
    }
    case 'OPEN_SIDE_PANEL': {
      if (msg.tab) await rawSet({ panelTab: msg.tab });
      try {
        if (sender.tab?.windowId != null) {
          await chrome.sidePanel.open({ windowId: sender.tab.windowId });
          return { ok: true };
        }
      } catch {
        /* needs a user gesture or unsupported — fall back to a tab */
      }
      await chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel.html') });
      return { ok: true };
    }
    case 'REFRESH_OVERLAY': {
      await injectOverlayAll();
      return { ok: true };
    }
    default:
      return { ok: false, error: makeT(await currentLocale())('bg.errors.unknownMessage'), code: 'unknown_message' };
  }
}

// ── Event listeners (registered synchronously at top level) ─────────────

chrome.runtime.onInstalled.addListener((details) => {
  void (async () => {
    await ensureDefaults();
    await setupAlarms();
    try {
      await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
    } catch {
      /* older Chrome */
    }
    if (details.reason === 'install') {
      await rawSet({ installedAt: Date.now() });
    }
    await updateBadge();
  })();
});

chrome.runtime.onStartup.addListener(() => {
  void (async () => {
    await ensureDefaults();
    await setupAlarms();
    try {
      await syncAll(true);
    } catch {
      /* offline start */
    }
    await browserGreeting();
    await injectOverlayAll();
  })();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  void (async () => {
    if (alarm.name === SYNC_ALARM) {
      await syncAll(false);
    } else if (alarm.name === REMINDER_ALARM) {
      await syncAll(true);
      await runReminders(Date.now());
    }
  })();
});

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  const msg = message as BackgroundMessage;
  if (!msg || typeof msg !== 'object' || typeof (msg as { type?: unknown }).type !== 'string') return false;
  handleMessage(msg, sender)
    .then((res) => sendResponse(res))
    .catch(async (err) => sendResponse({ ok: false, error: errorText(err, await currentLocale()) }));
  return true;
});

chrome.notifications.onClicked.addListener((notificationId) => {
  if (!notificationId.startsWith('pawbit:')) return;
  void (async () => {
    try {
      await chrome.notifications.clear(notificationId);
      const prefs = await getPrefs();
      await chrome.tabs.create({ url: `${prefs.appBase}/dashboard` });
    } catch {
      /* ignore */
    }
  })();
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete' || !tab.url) return;
  void maybeInjectForTab(tabId, tab.url);
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  void (async () => {
    try {
      const tab = await chrome.tabs.get(tabId);
      if (tab.url) await maybeInjectForTab(tabId, tab.url);
    } catch {
      /* tab closed */
    }
  })();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.prefs) {
    const next = (changes.prefs.newValue || {}) as { locale?: string };
    setApiLocale(next.locale);
    setEngineLocale(next.locale);
  }
  if (changes.prefs || changes.token || changes.activePet) {
    void injectOverlayAll();
    void updateBadge();
  }
});

try {
  chrome.permissions.onAdded.addListener(() => {
    void injectOverlayAll();
  });
} catch {
  /* permissions API unavailable */
}

