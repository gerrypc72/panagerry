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
      { key: 'alarm_size', label: 'Alarms text size (px)', type: 'number', placeholder: '20', hint: 'On its own: it doesn\'t follow the Main text size. Blank = 20.' },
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

<div class="clock" class:al={ringing.length}>
  <div class="time">{time}</div>
  {#if props.date}<div class="date">{date}</div>{/if}
  {#if props.subtitle}<div class="date">{t(props.subtitle)}</div>{/if}
  {#if ringing.length}
    <div class="alarms" style="font-size:{Number(props.alarm_size) > 0 ? Number(props.alarm_size) : 20}px"><div class="arow">
      <Icon icon="mdi:alarm" size="1.15em" />
      {#each ringing as a}<span title={[a.label, daysText(a.days)].filter(Boolean).join(' · ')}>{a.time}{#if a.label}<small> {a.label}</small>{/if}</span>{/each}
    </div></div>
  {/if}
</div>

<style>
  .clock { height: 100%; display: flex; flex-direction: column; justify-content: center; }
  .time { font-size: 3.4em; font-weight: 300; letter-spacing: -.03em; line-height: 1; font-variant-numeric: tabular-nums; }
  .date { color: var(--muted); margin-top: 6px; font-size: 1em; }
  /* With alarms, time and alarms are centred together as one block. The digits are only
     about .74em tall, in the middle of their line: a line that tight leaves no empty
     space above and below them to push the block off centre. */
  .al .time { line-height: .74; flex: none; }
  .al .date { margin-top: .7em; }
  .alarms { flex: none; margin-top: .5em; line-height: 1.1; color: var(--muted); font-variant-numeric: tabular-nums; }
  .arow { display: inline-flex; vertical-align: top; align-items: center; justify-content: inherit; gap: .15em .5em; flex-wrap: wrap; max-width: 100%; } /* inline: follows the card's Text align */
  .alarms small { font-size: .8em !important; opacity: .8; margin-left: .2em; }
</style>
