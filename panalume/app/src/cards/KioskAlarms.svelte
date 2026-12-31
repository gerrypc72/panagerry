<script module>
  export const meta = {
    type: 'kiosk-alarms', name: 'Alarm clock (Kiosk)', icon: 'mdi:alarm', category: 'Info',
    size: { w: 320, h: 300 }, tap: 'none',
    defaults: { kiosk: '', native: true },
    fields: [
      { key: 'kiosk', label: 'Kiosk', type: 'text', placeholder: "this screen's name, e.g. show8",
        hint: "The Kiosk Satellite kiosk whose alarms these are: its device name or ESPHome name, or part of it (\"show8\" finds \"Echo Show 8\"). Blank = this screen's name. The alarms ring on the kiosk itself, with no network or Home Assistant. The kiosk's Home Assistant token must be an administrator's." },
      { key: 'name', label: 'Title', type: 'text', placeholder: 'Alarms' },
      { key: 'native', label: "Button for the kiosk's own alarm screen", type: 'bool', hint: 'Opens ks://alarms: tone, music and the other settings. Shown only on screens running the Kiosk Satellite app, where the link works.' },
    ],
  };
</script>

<script>
  // Alarms that live on a Kiosk Satellite kiosk: listed, switched, added, changed and deleted
  // from here, through Home Assistant events (see lib/kioskAlarms.svelte.js).
  import Icon from '../components/Icon.svelte';
  import Toggle from '../components/Toggle.svelte';
  import { t } from '../lib/tpl.js';
  import { toast } from '../lib/ha.svelte.js';
  import { app } from '../lib/config.svelte.js';
  import { kioskAlarms, kioskOf, follow, refresh, change, daysText, DAYS, nextRing, inKioskApp } from '../lib/kioskAlarms.svelte.js';
  let { props } = $props();

  const kiosk = $derived(kioskOf(props));
  $effect(() => follow(kiosk));
  const st = $derived(kioskAlarms.get(kiosk) || { alarms: [], error: '', loading: true });
  const list = $derived([...(st.alarms || [])].sort((a, b) => String(a.time).localeCompare(String(b.time))));
  const title = $derived(t(props.name) || 'Alarms');

  let busy = $state(false);
  async function run(action, data, done) {
    if (busy) return;
    busy = true;
    try { await change(kiosk, action, data); done?.(); }
    catch (e) { toast(e.message || String(e)); }
    finally { busy = false; }
  }
  // A delete, a switch or an edit picks the alarm by its time and label, as the kiosk does.
  const pick = (a) => ({ time: a.time, label: a.label || '' });
  const flip = (a) => run(a.on ? 'turn_off' : 'turn_on', pick(a));

  // The form: a new alarm (old = null) or a change to one (the kiosk has no edit: delete, then set).
  let form = $state(null);
  const open = (a) => {
    if (app.editing) return;
    form = a
      ? { old: a, time: a.time, days: Array.isArray(a.days) ? [...a.days] : [], label: a.label || '' }
      : { old: null, time: '07:00', days: [], label: '' };
  };
  const dayOn = (d) => form.days.includes(d);
  const dayFlip = (d) => (form.days = dayOn(d) ? form.days.filter((x) => x !== d) : [...form.days, d]);
  const short = (d) => new Date(2024, 0, 1 + DAYS.indexOf(d)).toLocaleDateString([], { weekday: 'narrow' });
  async function saveForm() {
    const f = form;
    if (!/^\d{1,2}:\d{2}$/.test(f.time)) return toast('Pick a time');
    const data = { time: f.time, days: DAYS.filter((d) => f.days.includes(d)), label: f.label.trim() };
    if (f.old) {
      busy = true;
      try {
        await change(kiosk, 'delete', pick(f.old));
        await change(kiosk, 'set', data);
        form = null;
      } catch (e) { toast(e.message || String(e)); }
      finally { busy = false; }
    } else run('set', data, () => (form = null));
  }
  const remove = () => run('delete', pick(form.old), () => (form = null));

  // "tomorrow" in the page's language ("domani").
  const tomorrow = (() => { try { return new Intl.RelativeTimeFormat([], { numeric: 'auto' }).format(1, 'day'); } catch { return '+1'; } })();
  const when = (a) => {
    const d = nextRing(a);
    if (!d || !a.on) return '';
    const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
    return days === 0 ? '' : days === 1 ? tomorrow : d.toLocaleDateString([], { weekday: 'short' });
  };
</script>

<div class="ka">
  <div class="title">
    <Icon icon="mdi:alarm" />
    <span class="nm">{title}</span>
    {#if props.native && (inKioskApp || app.editing)}<a class="b" data-stop href="ks://alarms" title="Kiosk alarms" aria-label="Kiosk alarms"><Icon icon="mdi:cog-outline" /></a>{/if}
    {#if st.error}<button class="b" data-stop onclick={() => refresh(kiosk)} title="Try again" aria-label="Try again" class:spin={st.loading}><Icon icon="mdi:refresh" /></button>{/if}
    <button class="b add" data-stop onclick={() => open(null)} title="New alarm" aria-label="New alarm"><Icon icon="mdi:plus" /></button>
  </div>

  {#if form}
    <div class="form" data-stop>
      <input class="time" type="time" bind:value={form.time} />
      <div class="days">
        {#each DAYS as d}<button class:on={dayOn(d)} onclick={() => dayFlip(d)}>{short(d)}</button>{/each}
      </div>
      <div class="hint">{form.days.length ? daysText(DAYS.filter(dayOn)) : daysText([])}</div>
      <input class="lbl" type="text" maxlength="40" placeholder="Label" bind:value={form.label} />
      <div class="acts">
        {#if form.old}<button class="del" disabled={busy} onclick={remove}><Icon icon="mdi:delete-outline" /></button>{/if}
        <span class="sp"></span>
        <button disabled={busy} onclick={() => (form = null)}>Cancel</button>
        <button class="ok" disabled={busy} onclick={saveForm}>Save</button>
      </div>
    </div>
  {:else if !kiosk}
    <div class="none">Set the kiosk's name in this card, or this screen's name.</div>
  {:else if !list.length}
    <div class="none">{st.error || (st.loading ? '…' : 'No alarms')}</div>
  {:else}
    <div class="list">
      {#each list as a (a.time + '|' + (a.label || '') + '|' + JSON.stringify(a.days))}
        <div class="row" class:off={!a.on}>
          <button class="txt" data-stop onclick={() => open(a)}>
            <span class="tm">{a.time}<small>{when(a)}</small></span>
            <span class="sub">{[a.label, daysText(a.days)].filter(Boolean).join(' · ')}</span>
          </button>
          <Toggle on={a.on} onclick={() => flip(a)} />
        </div>
      {/each}
    </div>
    {#if st.error}<div class="err">{st.error}</div>{/if}
  {/if}
</div>

<style>
  /* Sizes in em, so buttons and form grow with the card's text size. */
  .ka { height: 100%; display: flex; flex-direction: column; gap: .6em; min-height: 0; }
  .title { flex: none; display: flex; align-items: center; gap: .4em; font-weight: 600; }
  .nm { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .b { width: 1.9em; height: 1.9em; padding: 0; border-radius: 50%; border: 0; background: rgba(255,255,255,.08); color: inherit; display: grid; place-items: center; text-decoration: none; flex: none; }
  .add { background: var(--accent); color: #fff; }
  .spin :global(svg) { animation: r 1s linear infinite; }
  @keyframes r { to { transform: rotate(360deg); } }
  .none { flex: 1; display: grid; place-items: center; text-align: center; color: var(--muted); font-size: .9em; }
  .err { color: var(--muted); font-size: .75em; }
  .list { display: flex; flex-direction: column; gap: .5em; overflow: auto; min-height: 0; }
  .row { flex: none; display: flex; align-items: center; gap: .6em; }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; background: none; border: 0; color: inherit; padding: 0; text-align: left; font: inherit; }
  .tm { font-size: 1.9em; font-weight: 300; line-height: 1.05; font-variant-numeric: tabular-nums; }
  .tm small { font-size: .4em; margin-left: .4em; color: var(--muted); vertical-align: super; }
  .sub { color: var(--muted); font-size: .8em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
  .off .tm { color: var(--muted); }
  .form { display: flex; flex-direction: column; gap: .5em; min-height: 0; overflow: auto; }
  .form input { font: inherit; color: inherit; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.12); border-radius: .6em; padding: .35em .6em; flex: none; }
  .form .time { font-size: 2em; font-weight: 300; line-height: 1.1; padding: .1em .3em; border-radius: .3em; text-align: center; color-scheme: dark; }
  .days { flex: none; display: flex; gap: .25em; justify-content: space-between; }
  .days button { flex: 1; aspect-ratio: 1; max-width: 2.65em; border-radius: 50%; border: 0; background: rgba(255,255,255,.08); color: inherit; font: inherit; font-size: .85em; padding: 0; }
  .days button.on { background: var(--accent); color: #fff; }
  .hint { color: var(--muted); font-size: .75em; text-align: center; }
  .acts { flex: none; display: flex; gap: .4em; align-items: center; }
  .sp { flex: 1; }
  .acts button { border: 0; border-radius: 99em; padding: .35em .9em; background: rgba(255,255,255,.1); color: inherit; font: inherit; display: grid; place-items: center; }
  .acts .ok { background: var(--accent); color: #fff; }
  .acts .del { padding: .35em .6em; }
  .acts button:disabled { opacity: .5; }
</style>
