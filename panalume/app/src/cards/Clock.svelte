<script module>
  export const meta = {
    type: 'clock', name: 'Clock & date', icon: 'mdi:clock-outline', category: 'Info',
    size: { w: 260, h: 120 }, tap: 'none',
    defaults: { seconds: false, date: true, hour12: false },
    fields: [
      { key: 'seconds', label: 'Show seconds', type: 'bool' },
      { key: 'hour12', label: '12-hour', type: 'bool' },
      { key: 'date', label: 'Show date', type: 'bool' },
      { key: 'subtitle', label: 'Subtitle (template)', type: 'text' },
      { key: 'alarms', label: 'Show the alarms that are on (Kiosk Satellite)', type: 'bool', hint: 'The alarms switched on in the Kiosk Satellite kiosk, soonest first. They ring on the kiosk with no network.' },
      { key: 'kiosk', label: 'Kiosk', type: 'text', placeholder: "this screen's name, e.g. show8", hint: 'Its device name or ESPHome name, or part of it. Blank = this screen\'s name.' },
      { key: 'alarm_count', label: 'Alarms shown at most', type: 'number', placeholder: '3' },
    ],
  };
</script>

<script>
  import { t } from '../lib/tpl.js';
  import Icon from '../components/Icon.svelte';
  import { kioskAlarms, kioskOf, follow, activeAlarms, daysText } from '../lib/kioskAlarms.svelte.js';
  let { props } = $props();
  const kiosk = $derived(props.alarms ? kioskOf(props) : '');
  $effect(() => follow(kiosk));
  const ringing = $derived(kiosk ? activeAlarms(kioskAlarms.get(kiosk)?.alarms).slice(0, Math.max(1, Number(props.alarm_count) || 3)) : []);
  let now = $state(new Date());
  $effect(() => {
    const ms = props.seconds ? 1000 : 60000;
    let timer;
    const tickTo = () => { now = new Date(); timer = setTimeout(tickTo, ms - (Date.now() % ms) + 5); };
    tickTo();
    return () => clearTimeout(timer);
  });
  const time = $derived(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: props.seconds ? '2-digit' : undefined, hour12: !!props.hour12 }));
  const date = $derived(now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }));
</script>

<div class="clock">
  <div class="time">{time}</div>
  {#if props.date}<div class="date">{date}</div>{/if}
  {#if props.subtitle}<div class="date">{t(props.subtitle)}</div>{/if}
  {#if ringing.length}
    <div class="alarms">
      <Icon icon="mdi:alarm" />
      {#each ringing as a}<span title={[a.label, daysText(a.days)].filter(Boolean).join(' · ')}>{a.time}{#if a.label}<small> {a.label}</small>{/if}</span>{/each}
    </div>
  {/if}
</div>

<style>
  .clock { height: 100%; display: flex; flex-direction: column; justify-content: center; }
  .time { font-size: 3.4em; font-weight: 300; letter-spacing: -.03em; line-height: 1; font-variant-numeric: tabular-nums; }
  .date { color: var(--muted); margin-top: 6px; font-size: 1em; }
  .alarms { display: flex; align-items: center; gap: 4px 12px; flex-wrap: wrap; margin-top: 6px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .alarms small { font-size: .8em; opacity: .8; margin-left: 4px; }
</style>
