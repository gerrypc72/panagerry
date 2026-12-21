// Panagerry: Home Assistant changes the view of a screen that's already open, in
// place (no reload, no second page on top). An automation fires `panagerry_navigate`:
//
//   action: event.fire
//   data:
//     event_type: panagerry_navigate
//     event_data:
//       screen: show8          # a screen's name (Layout tab, or ?screen=), a list of names,
//                              #   or left out / all = every screen
//       view: TC CASA          # a view's id or name; home = this screen's own home view
//       return_mins: 2         # optional: back to the home view after this many minutes
//                              #   without a touch (default: the Layout setting; 0 = stay)
//
// Going back always goes to the screen's own home view (?view=, then "Home view on this
// screen only", then the layout's Home view), never to the view that was sent.
// A screen without a name only answers events without screen (or screen: all).
import { subscribe } from './ha.svelte.js';
import { attention, screenName } from './notify.svelte.js';
import { app, setView, startView, viewName } from './config.svelte.js';
import { reportScreen } from './live.js';

// The view last sent from Home Assistant, the return time that came with it, and when.
export const nav = $state({ view: null, mins: null, at: 0 });

const low = (v) => String(v ?? '').trim().toLowerCase();

function forMe(screen) {
  if (screen == null || screen === '') return true;
  const names = (Array.isArray(screen) ? screen : String(screen).split(',')).map(low).filter(Boolean);
  if (!names.length || names.includes('all')) return true;
  const me = low(screenName());
  return !!me && names.includes(me);
}

// A view's name as offered to Home Assistant: its name, with its id added when two views
// share a name, so every option is different and finds its own view.
export function optionName(v) {
  const n = viewName(v);
  return app.config.views.filter((x) => low(viewName(x)) === low(n)).length > 1 ? `${n} (${v.id})` : n;
}

export function findView(want) {
  const w = low(want);
  if (!w || !app.config) return null;
  const vs = app.config.views;
  return vs.find((v) => low(v.id) === w) || vs.find((v) => low(v.name) === w) || vs.find((v) => low(viewName(v)) === w) || vs.find((v) => low(optionName(v)) === w) || null;
}

function receive(d = {}) {
  if (!forMe(d.screen)) return;
  const tag = `panagerry_navigate${screenName() ? ` (${screenName()})` : ''}:`;
  if (!app.config) return console.warn(tag, 'layout not loaded yet, ignored');
  if (app.editing) return console.warn(tag, 'ignored while editing');
  // exact: the view's own name, never the keyword (the select entity sends it, so a view called Home is that view).
  const home = d.home === true || (!d.exact && low(d.view) === 'home');
  if (!home && (d.view == null || d.view === '')) return console.warn(tag, 'no view given, ignored');
  const id = home ? startView() : findView(d.view)?.id;
  if (!id) return console.warn(tag, `no view "${d.view}", ignored`);
  const m = d.return_mins ?? d.return;
  const mins = m == null || m === '' || !Number.isFinite(Number(m)) ? null : Math.max(0, Number(m));
  nav.view = home ? null : id;
  nav.mins = home ? null : mins;
  nav.at = Date.now();
  app.popup = null;
  attention.at = Date.now(); // wake the screensaver
  if (app.view !== id) setView(id);
  console.info(tag, `view ${id}${mins != null && !home ? `, back home after ${mins} min` : ''}`);
}

subscribe({ type: 'subscribe_events', event_type: 'panagerry_navigate' }, (ev) => receive(ev?.data));

// Tell the add-on this screen's name, its view and the views there are, so it can keep a
// select.panagerry_<screen>_view entity in Home Assistant (MQTT; see the add-on's DOCS).
$effect.root(() => {
  // Once the screen has left the view that was sent (back home, or a touch), its return_mins no longer applies.
  $effect(() => { if (nav.view && app.view !== nav.view) { nav.view = null; nav.mins = null; } });
  $effect(() => {
    const name = screenName();
    if (!name || !app.config) { reportScreen(null); return; }
    const cur = app.config.views.find((v) => v.id === app.view);
    reportScreen({ name, view: cur ? optionName(cur) : '', views: app.config.views.map((v) => optionName(v)) });
  });
});
