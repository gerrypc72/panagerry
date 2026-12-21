<script module>
  // Panagerry: a media player that is mostly artwork. Title and artist as large as the card
  // allows, the cover behind them, one play / pause button in the bottom-right corner whose
  // size is set in pixels (it doesn't follow the text size). No player name, no other controls.
  export const meta = {
    type: 'media-cover', name: 'Media cover', icon: 'mdi:album', category: 'Media',
    size: { w: 420, h: 220 }, tap: 'none', hold: 'more-info',
    defaults: { entity: '', artwork: 'fill', text_at: 'bottom', button_size: 56, show_album: false, lines: 2 },
    fields: [
      { key: 'entity', label: 'Media player', type: 'entity', domain: 'media_player' },
      { key: 'artwork', label: 'Artwork', type: 'select', options: [{ value: 'fill', label: 'Fill the card (sharp)' }, { value: 'blur', label: 'Fill the card, blurred' }, { value: 'none', label: 'None' }] },
      { key: 'text_at', label: 'Title and artist', type: 'select', options: [{ value: 'bottom', label: 'At the bottom' }, { value: 'top', label: 'At the top' }] },
      { key: 'lines', label: 'Lines for the title (1–4)', type: 'number', placeholder: '2' },
      { key: 'show_album', label: 'Album after the artist', type: 'bool' },
      { key: 'button_size', label: 'Play / pause button size (px, 0 = no button)', type: 'number', placeholder: '56', hint: 'Independent of the text size. The title and artist sizes are the card\'s Main and Secondary text size (Style).' },
    ],
  };
</script>

<script>
  import Icon from '../components/Icon.svelte';
  import { ent } from '../lib/tpl.js';
  import { callService, haImage } from '../lib/ha.svelte.js';
  let { props } = $props();
  const e = $derived(ent(props.entity));
  const a = $derived(e?.attributes || {});
  const sf = $derived(a.supported_features || 0);
  const playing = $derived(e?.state === 'playing');
  const off = $derived(!e || ['off', 'unavailable', 'unknown'].includes(e.state));
  const art = $derived(props.artwork === 'none' ? '' : haImage(a.entity_picture_local || a.entity_picture));
  const title = $derived(a.media_title || (off ? 'Off' : e?.state === 'idle' ? 'Idle' : ''));
  const sub = $derived([a.media_artist, props.show_album ? a.media_album_name : ''].filter(Boolean).join(' — ') || a.app_name || '');
  const lines = $derived(Math.max(1, Math.min(4, Math.round(Number(props.lines) || 2))));
  const btn = $derived(Math.max(0, Number(props.button_size ?? 56) || 0));
  function play() {
    const id = e?.entity_id;
    if (!id) return;
    if (off && sf & 128) callService('media_player', 'turn_on', {}, { entity_id: id });
    else callService('media_player', 'media_play_pause', {}, { entity_id: id });
  }
</script>

<div class="mc" class:top={props.text_at === 'top'}>
  {#if art}<div class="bg" class:blur={props.artwork === 'blur'} style="background-image:url('{art}')"></div>{/if}
  <div class="shade" class:none={!art}></div>
  <div class="row">
    <div class="info" style={btn && props.text_at !== 'top' ? `padding-right:${btn + 12}px` : ''}>
      <div class="title" style="-webkit-line-clamp:{lines}">{title}</div>
      {#if sub}<div class="sub">{sub}</div>{/if}
    </div>
    {#if btn}
      <button class="play" data-stop style="width:{btn}px;height:{btn}px" onclick={play} aria-label={playing ? 'Pause' : 'Play'}>
        <Icon icon={off ? 'mdi:power' : playing ? 'mdi:pause' : 'mdi:play'} size="{Math.round(btn * 0.5)}px" />
      </button>
    {/if}
  </div>
</div>

<style>
  .mc { position: relative; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; isolation: isolate; }
  .mc.top { justify-content: flex-start; }
  .bg { position: absolute; inset: calc(var(--pad) * -1); background-size: cover; background-position: center; z-index: -2; border-radius: inherit; transition: background-image .5s; }
  .bg.blur { filter: blur(3px) saturate(1.2); transform: scale(1.06); }
  .shade { position: absolute; inset: calc(var(--pad) * -1); z-index: -1; border-radius: inherit; background: linear-gradient(0deg, rgba(0,0,0,.78) 0%, rgba(0,0,0,.35) 45%, rgba(0,0,0,0) 75%); }
  .top .shade { background: linear-gradient(180deg, rgba(0,0,0,.78) 0%, rgba(0,0,0,.35) 45%, rgba(0,0,0,0) 75%); }
  .shade.none { display: none; }
  .row { min-height: 0; }
  .info { flex: 1 1 auto; min-width: 0; text-shadow: 0 1px 6px rgba(0,0,0,.6); }
  .title { font-size: 1.6em; font-weight: 700; line-height: 1.15; display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
  .sub { margin-top: 4px; font-size: 1em; color: rgba(255,255,255,.82); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .play { position: absolute; right: 0; bottom: 0; display: grid; place-items: center; border: 0; padding: 0; border-radius: 50%; background: rgba(255,255,255,.92); color: #111; box-shadow: 0 4px 14px rgba(0,0,0,.35); }
  .play:active { transform: scale(.94); }
</style>
