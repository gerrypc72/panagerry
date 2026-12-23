# Panalume

Open **Panalume** in the HA sidebar. Press the faint pencil (top-right) or **E** to edit.

- **Add** cards from the panel; drag to move (between sidebar and main area too), drag any edge/corner to resize. Shift = 1px precision, arrows nudge, Delete, Ctrl+D duplicate, Ctrl+Z undo.
- **Card → Content / Style / Actions / Size**: any text field can be an HA template (`{{ states('sensor.x') }}`), including colours and styling.
- **Actions**: tap/hold → toggle, more-info pop-up, pop-up of other cards, navigate, service call, URL.
- **Layout**: one main layout shows on every device — desktop scales it, phone gets an automatic single-column version. Give phone or desktop its own custom layout if you want (Layout tab, or just start dragging on that device). New cards are added to every layout. Pin a screen with `?device=phone` / `desktop`.
- **Groups**: rooms move as one. Double-tap a card to move it alone; Shift/Ctrl-click or drag a box to select several, then Group (Ctrl+G), align or size them together.
- **Show / hide parts** of bigger cards (EV, …) with the chips at the top of Content or the eye next to each field.
- **Theme**: colours, fonts (Google Fonts URL), card glass/blur (set blur 0 on slow tablets), global CSS.

Config is stored in the app's `/data/dashboard.json` (Layout → Export for a backup).

## Change a screen's view from Home Assistant (Panagerry)

Name each screen (Layout → This screen's name, or `?screen=show8` in the address), then fire an event from an automation:

```yaml
actions:
  - event: panagerry_navigate
    event_data:
      screen: show8        # a name, a list, or leave out / all for every screen
      view: TC CASA        # id or name; home = this screen's own home view
      return_mins: 2       # optional; 0 = stay
```

With Home Assistant's MQTT integration set up, each named screen also gets `select.panagerry_<screen>_view`.

## Alarms on a Kiosk Satellite kiosk (Panagerry)

The **Alarm clock (Kiosk)** card shows and changes the alarms of a [Kiosk Satellite](https://github.com/jxlarrea/kiosk-satellite) kiosk. They ring on the kiosk itself, so a network or Home Assistant outage at night doesn't stop them; only setting or changing one needs the network. Requirements: the kiosk's Home Assistant token belongs to an administrator. Put the kiosk's device name or ESPHome name (or part of it) in the card's **Kiosk** field, or leave it blank to use this screen's name. **Clock & date → Show the alarms that are on** lists them under the time.

## Energy cards

Added from **Add → Energy**; entities are auto-detected for the myenergi integration (editable after).

- **Zappi / Eddi** — status, mode buttons, boosts.
- **Electric vehicle** — battery ring vs target, range, charging, plug/lock, climate.
- **Power flow** — solar / grid / battery / home / EV.

## Import from ha-fusion

Edit → **Layout → Import from ha-fusion** rebuilds the dashboard from your ha-fusion app: views, rooms, buttons (their state / name / icon / colour / service templates keep working, including `entity_id`), cameras and sidebar items, with tablet, phone and desktop layouts. An **Energy** view is added from auto-detected myenergi / solar / EV entities. Icons from other sets (`tabler:`, `mingcute:`, `solar:` …) load from Iconify.
