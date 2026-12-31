// Alarms of a Kiosk Satellite kiosk (the Android app that shows Panagerry on the Echo Shows).
// The alarms live on the kiosk and ring there with no network or Home Assistant: Panagerry
// only lists and changes them, through the same Home Assistant events as Kiosk Satellite's
// own alarms script: `kiosk_satellite_alarm` {id, action, time, days, label, kiosk} asks,
// and the kiosk named in `kiosk` answers with `kiosk_satellite_alarm_result` {id, ok, ...}.
// `esphome.kiosk_satellite_alarm` says an alarm changed or rang, so the lists refresh then.
// The kiosk only listens with an administrator's token (Kiosk Satellite's rule).
import { untrack } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { send, subscribe, onConnect, conn } from './ha.svelte.js';
import { screenName } from './notify.svelte.js';

/** kiosk name (as asked) → { alarms, error, loading, at, name }; name = the kiosk's own name, from its answer */
export const kioskAlarms = new SvelteMap();

/** This page is open in the Kiosk Satellite app, the only place where ks:// links do anything.
 *  The app gives pages a `kioskSatellite` object; inside Home Assistant we are a frame, and it
 *  may be on Home Assistant's page only (same origin through ingress, so it can be read). */
export const inKioskApp = (() => {
  for (const w of [() => window, () => window.parent, () => window.top]) {
    try { if (w().kioskSatellite) return true; } catch {}
  }
  return false;
})();

const CACHE = 'hd-kiosk-alarms';
try {
  for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(CACHE) || '{}'))) kioskAlarms.set(k, { alarms: v.alarms || [], error: '', loading: false, at: v.at || 0, name: v.name || '' });
} catch {}
function save() {
  try { localStorage.setItem(CACHE, JSON.stringify(Object.fromEntries([...kioskAlarms].map(([k, v]) => [k, { alarms: v.alarms, at: v.at, name: v.name }])))); } catch {}
}

/** The kiosk a card means: its own setting, else this screen's name ("show8" finds "Echo Show 8"). */
export const kioskOf = (props) => String(props?.kiosk || '').trim() || screenName() || '';

const waiting = new Map();
// Changes asked by any screen (this one, another, the alarms script): when the kiosk has
// answered one, reload the lists shown here.
const changing = new Set();
subscribe({ type: 'subscribe_events', event_type: 'kiosk_satellite_alarm' }, (ev) => {
  const d = ev?.data || {};
  if (d.id && d.action !== 'list') changing.add(d.id);
});
subscribe({ type: 'subscribe_events', event_type: 'kiosk_satellite_alarm_result' }, (ev) => {
  const d = ev?.data || {};
  if (changing.delete(d.id)) refreshAll(100);
  const w = waiting.get(d.id);
  if (!w) return;
  waiting.delete(d.id);
  clearTimeout(w.timer);
  w.ok(d);
});

/** One request to a kiosk; resolves with its answer, rejects when none comes in 8 s. */
export function ask(kiosk, action, data = {}) {
  const id = `panagerry-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  return new Promise((ok, bad) => {
    const timer = setTimeout(() => {
      waiting.delete(id);
      bad(new Error(`${kiosk || 'The kiosk'} didn't answer. Check its name, that it is on, and that its Home Assistant token is an administrator's.`));
    }, 8000);
    waiting.set(id, { ok, timer });
    send({ type: 'fire_event', event_type: 'kiosk_satellite_alarm', event_data: { id, action, kiosk, time: '', days: [], label: '', ...data } })
      .catch((e) => { clearTimeout(timer); waiting.delete(id); bad(e); });
  });
}

const entry = (k) => kioskAlarms.get(k) || { alarms: [], error: '', loading: false, at: 0, name: '' };

/** Reload one kiosk's list. */
export async function refresh(kiosk) {
  if (!kiosk) return;
  kioskAlarms.set(kiosk, { ...entry(kiosk), loading: true });
  try {
    const r = await ask(kiosk, 'list');
    if (r.ok === false) throw new Error(r.error || 'failed');
    const fresh = { alarms: r.alarms || [], error: '', loading: false, at: Date.now(), name: r.kiosk || '' };
    kioskAlarms.set(kiosk, fresh);
    // Cards may call the same kiosk by different names ("Show8", "Echo Show 8 Kiosk"): one list for all.
    if (fresh.name) for (const [k, v] of [...kioskAlarms]) if (k !== kiosk && v.name === fresh.name) kioskAlarms.set(k, { ...fresh, loading: v.loading });
    save();
  } catch (e) {
    kioskAlarms.set(kiosk, { ...entry(kiosk), error: e.message || String(e), loading: false });
  }
}

/** Change an alarm (set, delete, turn_on, turn_off), then reload the list. Returns the answer. */
export async function change(kiosk, action, data) {
  const r = await ask(kiosk, action, data);
  if (r.ok === false) throw new Error(r.error || 'failed');
  await refresh(kiosk);
  return r;
}

// Kiosks some card on this page shows, with how many cards show each.
const wanted = new Map();
/** A card shows this kiosk's alarms: keep its list loaded. Returns the release function.
 *  Cards call this inside an $effect, and refresh() writes the entry read here: untracked, or
 *  the effect would run again on every answer, and with no connection (requests fail at once)
 *  loop for ever and freeze the page. onConnect below loads the list once connected. */
export function follow(kiosk) {
  if (!kiosk) return () => {};
  wanted.set(kiosk, (wanted.get(kiosk) || 0) + 1);
  untrack(() => {
    if (conn.connected && !kioskAlarms.get(kiosk)?.loading) refresh(kiosk); // not connected yet: onConnect asks
  });
  return () => {
    const n = (wanted.get(kiosk) || 1) - 1;
    n ? wanted.set(kiosk, n) : wanted.delete(kiosk);
  };
}

let soon;
const refreshAll = (wait = 300) => {
  clearTimeout(soon);
  soon = setTimeout(() => { for (const k of wanted.keys()) refresh(k); }, wait);
};
// An alarm changed or rang somewhere (the event names the kiosk only by device id): reload.
subscribe({ type: 'subscribe_events', event_type: 'esphome.kiosk_satellite_alarm' }, () => refreshAll());
onConnect(() => refreshAll(1500));
// Next rings move on by themselves (a one time alarm turns off after it rings).
setInterval(() => { if (document.visibilityState === 'visible') refreshAll(0); }, 15 * 60000);

/** "Monday 2026-12-28 06:30" (the kiosk's local time) → Date, or null. */
export function nextRing(a) {
  const m = /(\d{4})-(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2})/.exec(a?.next_ring || '');
  return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : null;
}

/** Switched-on alarms, soonest first. */
export const activeAlarms = (list) =>
  (list || []).filter((a) => a.on).sort((x, y) => (nextRing(x)?.getTime() ?? Infinity) - (nextRing(y)?.getTime() ?? Infinity));

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
/** Repeat days as text in the page's language: "Mon–Fri", "Sat, Sun", "Once", "Every day". */
export function daysText(days) {
  if (!Array.isArray(days) || !days.length || days === 'once') return label('once');
  const set = new Set(days);
  if (set.size === 7) return label('daily');
  const short = (d) => new Date(2024, 0, 1 + DAYS.indexOf(d)).toLocaleDateString([], { weekday: 'short' });
  const idx = DAYS.filter((d) => set.has(d));
  if (idx.length === 5 && ['mon', 'tue', 'wed', 'thu', 'fri'].every((d) => set.has(d))) return `${short('mon')}–${short('fri')}`;
  return idx.map(short).join(', ');
}
function label(k) {
  const it = (navigator.language || '').startsWith('it');
  return { once: it ? 'Una volta' : 'Once', daily: it ? 'Tutti i giorni' : 'Every day' }[k];
}
