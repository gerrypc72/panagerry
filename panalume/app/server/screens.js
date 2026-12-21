// Panagerry: one select entity per named screen in Home Assistant,
// select.panagerry_<screen>_view, through Home Assistant's own MQTT integration
// (MQTT discovery). Options are the views, the state is the view that screen shows,
// and picking an option fires panagerry_navigate for that screen, exactly as an
// automation would. No broker address or password here: everything goes through
// Home Assistant's websocket (mqtt.publish to send, mqtt/subscribe to receive).
// Without the MQTT integration it says so once in the log and does nothing.
import fs from 'node:fs';
import path from 'node:path';
import { WebSocket } from 'ws';

const PREFIX = 'panagerry';
const DISCOVERY = 'homeassistant';
const OFFLINE_AFTER = 20e3; // a reload or a short drop doesn't flip the entity to unavailable
const FORGET_AFTER = 30 * 86400e3; // a screen not seen for 30 days (e.g. renamed) loses its entity

export const slugOf = (name) => String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);

export function startScreens({ haUrl, token, dataDir }) {
  const file = path.join(dataDir, 'screens.json');
  let known = {}; // slug → { name, views, view }
  try { known = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch {}
  const saveKnown = () => { try { fs.writeFileSync(file, JSON.stringify(known)); } catch (e) { console.error('screens:', e.message); } };

  const clients = new Map(); // live websocket → slug
  const sent = new Map(); // topic → last payload published (cleared on reconnect)
  const offTimers = new Map();

  let ha = null;
  let ready = false; // connected, and MQTT is there
  let nextId = 1;
  const waiting = new Map();
  let warned = '';
  const warnOnce = (t) => { if (warned !== t) { warned = t; console.warn('Screens (select entities):', t); } };

  const call = (msg) => new Promise((ok, fail) => {
    if (!ha || ha.readyState !== WebSocket.OPEN) return fail(new Error('not connected'));
    const id = nextId++;
    waiting.set(id, { ok, fail });
    ha.send(JSON.stringify({ id, ...msg }));
  });

  const publish = (topic, payload) => {
    if (!ready || sent.get(topic) === payload) return;
    sent.set(topic, payload);
    call({ type: 'call_service', domain: 'mqtt', service: 'publish', service_data: { topic, payload, retain: true } })
      .catch((e) => { sent.delete(topic); console.error('Screens: publish', topic, e.message); });
  };

  const online = (slug) => [...clients.values()].includes(slug);

  function publishScreen(slug) {
    const s = known[slug];
    if (!s || !s.views?.length) return;
    const base = `${PREFIX}/${slug}`;
    const device = { identifiers: [`${PREFIX}_${slug}`], name: `Panagerry ${slug}`, manufacturer: 'Panagerry', model: `Screen "${s.name}"` };
    publish(`${DISCOVERY}/select/${PREFIX}_${slug}/view/config`, JSON.stringify({
      name: 'View',
      unique_id: `${PREFIX}_${slug}_view`,
      icon: 'mdi:view-dashboard-outline',
      options: s.views,
      command_topic: `${base}/view/set`,
      state_topic: `${base}/view`,
      availability_topic: `${base}/available`,
      device,
    }));
    // Status: the view on screen as a sensor (for history, the logbook and conditions),
    // and whether the screen is connected (diagnostic, never unavailable itself).
    publish(`${DISCOVERY}/sensor/${PREFIX}_${slug}/current_view/config`, JSON.stringify({
      name: 'Current view',
      unique_id: `${PREFIX}_${slug}_current_view`,
      icon: 'mdi:monitor-dashboard',
      state_topic: `${base}/view`,
      availability_topic: `${base}/available`,
      device,
    }));
    publish(`${DISCOVERY}/binary_sensor/${PREFIX}_${slug}/connected/config`, JSON.stringify({
      name: 'Connected',
      unique_id: `${PREFIX}_${slug}_connected`,
      device_class: 'connectivity',
      entity_category: 'diagnostic',
      state_topic: `${base}/available`,
      payload_on: 'online',
      payload_off: 'offline',
      device,
    }));
    if (s.view && s.views.includes(s.view)) publish(`${base}/view`, s.view);
    availability(slug);
  }

  function availability(slug) {
    clearTimeout(offTimers.get(slug));
    const topic = `${PREFIX}/${slug}/available`;
    if (online(slug)) return publish(topic, 'online');
    offTimers.set(slug, setTimeout(() => { if (!online(slug)) publish(topic, 'offline'); }, OFFLINE_AFTER));
  }

  // Empty retained messages take the entity (and its old state) out of Home Assistant.
  function forget(slug) {
    for (const t of [`${DISCOVERY}/select/${PREFIX}_${slug}/view/config`, `${DISCOVERY}/sensor/${PREFIX}_${slug}/current_view/config`,
      `${DISCOVERY}/binary_sensor/${PREFIX}_${slug}/connected/config`, `${PREFIX}/${slug}/view`, `${PREFIX}/${slug}/available`]) publish(t, '');
    delete known[slug];
    saveKnown();
    console.log(`Screens: forgot "${slug}" (not seen for 30 days)`);
  }

  async function onCommand(ev) {
    const m = /^panagerry\/([^/]+)\/view\/set$/.exec(ev?.topic || '');
    const s = m && known[m[1]];
    if (!s) return;
    const view = String(ev.payload ?? '').trim();
    if (!view) return;
    try {
      await call({ type: 'fire_event', event_type: 'panagerry_navigate', event_data: { screen: s.name, view, exact: true } });
    } catch (e) { console.error('Screens: fire_event', e.message); }
  }

  function connect() {
    ready = false;
    sent.clear();
    for (const w of waiting.values()) w.fail(new Error('reconnect'));
    waiting.clear();
    const ws = new WebSocket(haUrl.replace(/^http/, 'ws') + '/api/websocket', { handshakeTimeout: 10000 });
    ha = ws;
    let subId = 0;
    ws.on('message', async (data) => {
      let msg;
      try { msg = JSON.parse(data.toString()); } catch { return; }
      if (msg.type === 'auth_required') return ws.send(JSON.stringify({ type: 'auth', access_token: token }));
      if (msg.type === 'auth_invalid') { warnOnce('Home Assistant refused the token'); return ws.close(); }
      if (msg.type === 'auth_ok') {
        try {
          const cfg = await call({ type: 'get_config' });
          if (!cfg?.components?.includes('mqtt')) { warnOnce('the MQTT integration is not set up in Home Assistant, so no select.panagerry_*_view entities (panagerry_navigate events still work)'); ws.close(); return; }
          subId = nextId;
          await call({ type: 'mqtt/subscribe', topic: `${PREFIX}/+/view/set` });
          ready = true;
          warned = '';
          console.log(`Screens: MQTT ready, ${Object.keys(known).length} screen(s) known`);
          for (const slug of Object.keys(known)) {
            if (Date.now() - (known[slug].seen || 0) > FORGET_AFTER) forget(slug);
            else publishScreen(slug);
          }
        } catch (e) {
          warnOnce(`MQTT not usable (${e.message})`);
          ws.close();
        }
        return;
      }
      if (msg.type === 'event' && msg.id === subId) return onCommand(msg.event);
      if (msg.type === 'result' && waiting.has(msg.id)) {
        const w = waiting.get(msg.id);
        waiting.delete(msg.id);
        msg.success ? w.ok(msg.result) : w.fail(new Error(msg.error?.message || 'failed'));
      }
    });
    ws.on('error', () => {});
    ws.on('close', () => {
      if (ha !== ws) return;
      ready = false;
      // No MQTT: look again now and then (it may be set up later); otherwise reconnect soon.
      setTimeout(connect, warned ? 10 * 60e3 : 15e3);
    });
  }
  if (token) connect();

  const clean = (r) => {
    if (!r || typeof r !== 'object') return null;
    const name = String(r.name || '').trim().slice(0, 64);
    const slug = slugOf(name);
    if (!slug) return null;
    const views = Array.isArray(r.views) ? [...new Set(r.views.map((v) => String(v).slice(0, 100)).filter(Boolean))].slice(0, 200) : [];
    return { slug, name, views, view: String(r.view || '').slice(0, 100) };
  };

  return {
    // A screen's report from the live channel (null: no name any more).
    update(ws, report) {
      const r = clean(report);
      const before = clients.get(ws);
      if (r) clients.set(ws, r.slug); else clients.delete(ws);
      if (before && before !== r?.slug) availability(before);
      if (!r) return;
      const old = known[r.slug];
      known[r.slug] = { name: r.name, views: r.views.length ? r.views : old?.views || [], view: r.view, seen: Date.now() };
      if (!old || old.name !== r.name || JSON.stringify(old.views) !== JSON.stringify(known[r.slug].views) || Date.now() - (old.seen || 0) > 86400e3) saveKnown();
      publishScreen(r.slug);
    },
    gone(ws) {
      const slug = clients.get(ws);
      clients.delete(ws);
      if (slug) availability(slug);
    },
  };
}
