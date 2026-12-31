# Panagerry: informazioni di costruzione

Fork personale di [Panalume](https://github.com/leacho73/panalume) (licenza MIT, il file `LICENSE` con il copyright originale va mantenuto).
Dashboard drag-and-drop per Home Assistant, installata come add-on locale accanto all'originale.

- Repo del fork: `gerrypc72/panagerry`, branch `main`. Remote `origin`.
- Repo originale: `leacho73/panalume`, remote `upstream` (da aggiungere in un clone nuovo, vedi AGGIORNAMENTI.md).
- Base di partenza: Panalume **0.38.0** (commit upstream `7417084`); ultimo allineamento: **0.42.0** (commit upstream `80d91de`, v0.42.0).
- Stack: Svelte 5 + Vite 8, server Node (`app/server/index.js`), add-on HA con `Dockerfile` (node:22-alpine, `npm ci` + `npm run build` dentro il container).

## Struttura utile

```
panalume/                 cartella dell'add-on (config.yaml, Dockerfile, DOCS.md, CHANGELOG.md)
  config.yaml             nome, slug, versione: la versione va aumentata a ogni rilascio
  app/
    src/cards/            una carta = un file .svelte (registrate in automatico da lib/registry.js)
    src/lib/config.svelte.js   modello della dashboard (viste, layout, schermi di destinazione)
    src/components/Stage.svelte  canvas e scala; Editor.svelte  pannelli di modifica
    src/lib/navigate.svelte.js  evento panagerry_navigate e report dello schermo all'add-on
    server/index.js       server (config in DATA_DIR/dashboard.json, proxy verso HA)
    src/lib/kioskAlarms.svelte.js  sveglie del kiosk Kiosk Satellite via eventi HA (card Sveglia e Clock)
    server/screens.js     entità select per schermo via MQTT di HA (DATA_DIR/screens.json)
repository.yaml           intestazione del repo di add-on
docs/fork/                questi documenti
```

## Cosa differisce dall'originale (versioni del fork)

| Versione | Modifica | File principali |
|---|---|---|
| 0.38.1 | **Supporto Octopus rimosso.** Eliminate le carte Octopus rates, Octoplus sessions, Intelligent Octopus, Energy cost today, Heat pump. Tolto l'auto-rilevamento Octopus da Energy usage, EV, Climate group, vista Energy automatica. Zappi/Eddi: tolto il tracker delle ore economiche. `lib/octopus.js` rinominato `lib/util.js`, ridotto a `find`, `hm`, `day`, `until` e helper myenergi. | `cards/` (5 file eliminati), `Myenergi.svelte`, `lib/util.js`, `lib/fusion.js` |
| 0.38.2 | **Layout unico.** `detectDevice()` restituisce sempre `'tablet'`; `otherLayouts()` restituisce `[]`; tolti il selettore dispositivo (App.svelte) e le sezioni Devices / New cards / Copy to layout (Editor.svelte). I layout phone e desktop restano nei dati ma non vengono mostrati. | `lib/config.svelte.js`, `App.svelte`, `components/Editor.svelte` |
| 0.38.2 | **Carta Linear gauge** (`gauge-linear`) e **carta Wind rose** (`windrose`, pensata per Ecowitt). | `cards/LinearGauge.svelte`, `cards/WindRose.svelte` |
| 0.38.3 | **Schermo di destinazione per board.** Ogni vista può avere `width` e `height` propri (preset iPad, Echo Spot / Show 5 / Show 8, custom). `layout()` restituisce un layout con quella larghezza/altezza e senza sidebar (`baseLayout()` è l'originale). Stage: display `screen` forzato, niente "fill", cornice tratteggiata in modifica. Pulsante **Duplicate** per copiare una board con carte indipendenti. | `lib/config.svelte.js` (`SCREENS`, `screenKey`, `setViewScreen`, `duplicateView`), `Stage.svelte`, `Editor.svelte` |
| 0.38.4 | **Add-on rinominato Panagerry** (slug `panagerry`, titolo, icona `mdi:compass-rose`, URL e maintainer in `repository.yaml`), per convivere con Panalume. | `config.yaml`, `repository.yaml` |
| 0.38.5 | **Nuova icona e logo** (rosa dei venti, sfumatura turchese-ambra) per distinguere Panagerry da Panalume. Immagini generate con uno script Pillow (non nel repo): `panalume/icon.png` 128×128, `panalume/logo.png` 250×100. | `panalume/icon.png`, `panalume/logo.png`, `README.md` |
| 0.40.0 | **Merge di Panalume 0.40.0** (nuove carte: Timers, Guest WiFi, Music hub, Chalkboard, Weather radar, Circuit energy, Network status, Trash day, Meal plan; zoom sulle telecamere, inclinazione tapparelle, screensaver e altro, vedi CHANGELOG). Adattamenti del fork: **nessuna riga `image:`** in `config.yaml` (altrimenti HA scarica l'immagine di upstream e ignora il codice del fork), `panalume/Dockerfile` senza `--platform=$BUILDPLATFORM` e con etichette Panagerry, job `image` e `release` di `.github/workflows/release.yml` limitati al repo `leacho73/panalume`. | `config.yaml`, `Dockerfile`, `.github/workflows/release.yml`, `lib/config.svelte.js` (conflitto risolto tenendo entrambe le parti) |
| 0.40.1 | **Rendering sugli Echo Show corretto.** Fan, Climate e i pulsanti del menu apparivano bianchi e vuoti, e la traccia dello slider invisibile: i colori traslucidi `rgba()` del CSS compilato non venivano applicati. Corretto con `cssTarget: ['chrome61', 'safari14']` in `vite.config.js` (il minificatore non riscrive più i colori in forme che quel WebView scarta). Verificato sul Show 8. Aggiunta la pagina diagnostica `?diag` (report a video su sintassi di colore e regole lette dal motore, tocca per chiudere). | `app/vite.config.js`, `app/src/lib/diag.js`, `app/src/main.js` |
| 0.40.2 | **Fix:** una carta aggiunta su una board con schermo proprio compariva due volte (`editLayouts()` in `config.svelte.js` usa ogni insieme di posizionamenti una volta). | `lib/config.svelte.js` |
| 0.40.3 | **Carta Slider con Min e Max** (campi `min`/`max`); Slider: riempimento limitato a 0–100 %, scatti contati dal minimo. | `cards/Number.svelte`, `components/Slider.svelte` |
| 0.42.1 | **Merge di Panalume 0.42.0** (banner `panalume_notify`, Activity, Time picker, Chips, Weather alerts, Air quality, Daylight milestones, Tibber, nomi come HA 2026.11, viste per utente/schermo, ecc.). **Linear gauge con bande di colore** (`0 red, 20 orange, 40 green`, anche disegnate sulla barra). **Dimensioni testo separate:** nello stile di ogni carta, "Main text size" e "Secondary text size" (`fontSecondary` → `--sec-size`, regola globale in `app.css` su `small`, `.state`, `.sub`, `.dim`, `.hint`…). Conflitti risolti: README, CHANGELOG, config.yaml, config.svelte.js (`detectDevice` resta `'tablet'`), Editor.svelte; `EnergyToday` resta eliminata. | `cards/LinearGauge.svelte`, `components/CardFrame.svelte`, `components/Editor.svelte`, `app.css` |
| 0.42.2 | **Cambio view da HA, per schermo, sul posto:** evento `panagerry_navigate` (`screen`, `view`/`home`, `return_mins`), ritorno sempre alla home dello schermo; nome schermo anche da `?screen=`; entità `select.panagerry_<schermo>_view` via MQTT di HA (discovery con `mqtt.publish`, comandi con `mqtt/subscribe`, nessuna credenziale broker). Uso e prove in [NAVIGAZIONE.md](NAVIGAZIONE.md). | `lib/navigate.svelte.js` (nuovo), `lib/notify.svelte.js`, `lib/live.js`, `App.svelte`, `components/Editor.svelte`, `server/screens.js` (nuovo), `server/index.js` |
| 0.42.3 | **Nome schermo automatico sugli Echo:** senza nome, uno schermo Android orizzontale 1:1 / 2:1 / 16:10 è `spot` / `show5` / `show8` (`autoScreenName` in `lib/notify.svelte.js`); il nome a mano o `?screen=` vince. | `lib/notify.svelte.js`, `components/Editor.svelte` |
| 0.42.4 | `?diag` mostra anche dimensioni schermo del device e nome schermo (impostato o automatico). | `lib/diag.js` |
| 0.42.5 | **Stato schermo in HA:** sullo stesso dispositivo MQTT, `sensor.panagerry_<schermo>_current_view` e `binary_sensor.panagerry_<schermo>_connected` (connectivity, diagnostica). | `server/screens.js` |
| 0.42.6 | **Carta Media cover** (`media-cover`): copertina a tutta carta (nitida o sfocata), titolo (1–4 righe) e artista in basso o in alto, solo play/pausa in basso a destra con dimensione in px (`button_size`, 0 = nessun pulsante), niente nome del player. Titolo e artista seguono Main/Secondary text size. | `cards/MediaCover.svelte` (nuovo) |
| 0.42.7 | **Zoom in modifica:** le board con schermo proprio si aprono intere (cornice e carte fuori cornice), non più ingrandite a tutta larghezza; nella barra di modifica zoom −/+ e percentuale (tocca = vedi tutta la view). `app.editZoom`/`editScale`/`editFitScale`; solo in modifica. | `components/Stage.svelte`, `App.svelte`, `lib/config.svelte.js` |
| 0.42.8 | **Sveglie Kiosk Satellite:** card `kiosk-alarms` (elenco, on/off, nuova, modifica = delete + set, elimina, pulsante `ks://alarms`) e opzione `alarms` nella Clock (sveglie attive, prima la più vicina). Eventi `kiosk_satellite_alarm` → `kiosk_satellite_alarm_result` (formato di `AlarmRequests` di Kiosk Satellite), refresh su `esphome.kiosk_satellite_alarm`, ogni 15 min e alla riconnessione; ultimo elenco in localStorage `hd-kiosk-alarms`. Kiosk = campo della card o nome schermo (confronto "contiene" su device name / ESPHome name). | `lib/kioskAlarms.svelte.js` (nuovo), `cards/KioskAlarms.svelte` (nuovo), `cards/Clock.svelte` |
| 0.42.9 | **Correzione blocco pagina con le sveglie:** `follow()` leggeva e riscriveva `kioskAlarms` dentro l'`$effect` delle card; senza connessione a HA la richiesta falliva subito e l'effect ripartiva all'infinito. Ora la lettura è in `untrack()`. | `lib/kioskAlarms.svelte.js` |
| 0.42.10 | **Clock:** `alarm_size` (px, sveglie slegate dal Main text size), ora e sveglie centrate insieme. **Alarm clock (Kiosk):** misure in em. **Menu viste** (in alto a sinistra) nascosto solo da sidebar o carta Navigation, non più da un pulsante che apre una vista. | `cards/Clock.svelte`, `cards/KioskAlarms.svelte`, `App.svelte` |
| 0.42.11 | **Sveglia spenta che restava nella Clock:** elenco condiviso tra i nomi dello stesso kiosk (nome vero preso dalla risposta), riletto a ogni comparsa della card e dopo ogni modifica fatta da qualunque schermo (ascolto di `kiosk_satellite_alarm`). | `lib/kioskAlarms.svelte.js` |
| 0.42.12 | **Alarm clock (Kiosk):** ⚙ solo nell'app Kiosk Satellite (`inKioskApp`) o in modifica, freccia solo in caso di errore, "domani" al posto di "+1". | `lib/kioskAlarms.svelte.js`, `cards/KioskAlarms.svelte` |

## Build in locale (Mac)

Requisiti: **Node 22.12 o superiore** (Vite 8). Il Mac Intel (i7) ha richiesto una correzione per `rolldown`.

```bash
cd panalume/app
npm ci
npm run build
```

Se `npm run build` fallisce con `Cannot find native binding` (bug npm sulle dipendenze opzionali): aggiorna Node (≥22.12),
poi `rm -rf node_modules && npm ci`; se serve, `npm install --no-save @rolldown/binding-darwin-x64@<versione di rolldown>`
(`--no-save`: non modifica `package.json` né il lockfile). Non committare un lockfile rigenerato senza motivo: il `Dockerfile`
usa `npm ci` e il lockfile attuale contiene i moduli nativi per Linux (anche `linux-arm64-musl`, quello dell'RPi5).
L'avviso "Some chunks are larger than 500 kB" è normale, si ignora.

## Prova in locale con HA vero

```bash
echo "TOKEN_UTENTE_HA" > /tmp/ha_token.txt          # fuori dal repo, mai committato
cd panalume/app
HA_URL=http://<IP-DI-HA>:8123 HA_TOKEN_FILE=/tmp/ha_token.txt npm run server   # :8099
npm run dev                                                                      # Vite su :5173
```
- La dashboard di prova resta in `panalume/app/data/dashboard.json` (ignorato da git): non tocca quella dell'add-on in HA.
- Il token comanda HA: i pulsanti sulle carte eseguono azioni vere. Cancella `/tmp/ha_token.txt` a fine prova.

## Installazione in HA come add-on locale

Se il repo è **privato**, HA non può leggerlo dall'elenco dei repository di add-on (servirebbe un token nell'URL): si copia la cartella come add-on locale (sotto). Se il repo è **pubblico**, si può aggiungere come repository (Impostazioni → App → Store → ⋮ → Repository → `https://github.com/gerrypc72/panagerry`): l'add-on risulta allora un'istanza diversa da quella locale (`<hash>_panagerry` invece di `local_panagerry`) con una cartella dati propria, quindi esporta/copia la dashboard prima di passare dall'una all'altra e non tenere installate entrambe.

1. In HA: componente **Samba share** (o SSH) con le cartelle condivise.
2. Mac: Finder → Connetti al server → `smb://<IP-DI-HA>/addons` (monta `/Volumes/addons`).
3. Copia, escludendo i file di build del Mac (`config.yaml` e `Dockerfile` devono stare direttamente in `addons/panagerry/`):
   ```bash
   cd panalume
   rsync -av --exclude node_modules --exclude dist --exclude data ./ /Volumes/addons/panagerry/
   ```
4. HA → **Impostazioni → App** (ex Componenti aggiuntivi) → store → **Controlla aggiornamenti**; oppure da terminale SSH `ha store reload`.
   In fondo compare la sezione di app locali con **Panagerry**: Installa (la costruzione sull'RPi5 richiede qualche minuto), Avvia,
   attiva "Mostra nella barra laterale".
- Se la voce non compare, copia anche in `local_apps/panagerry` (nelle versioni recenti esistono sia `addons` sia `local_apps`).
- Dati separati da Panalume: ogni add-on ha la propria `/data`. Le dashboard dell'uno non appaiono nell'altro.
- Tutto questo è stato provato e funziona (build Mac, prova in locale, installazione in HA). Il comportamento delle singole carte nuove
  su dati reali Ecowitt non è stato verificato.

## Accesso da browser

1. **Tramite Home Assistant** (con il login di HA): voce **Panagerry** nella barra laterale, oppure
   `http://<IP-DI-HA>:8123/local_panagerry` per l'add-on locale (per l'add-on installato da repository il prefisso `local_` è
   un codice, visibile nell'indirizzo quando si apre dalla barra laterale). I parametri funzionano:
   `…/local_panagerry?kiosk&fit=screen#NOME_BOARD`.
2. **Porta diretta** (senza login HA, per i device a muro): disattivata di default. Pagina dell'add-on → Configurazione → Rete →
   assegna una porta a `8099/tcp` (es. **8100**, diversa da quella di Panalume se ce l'ha), salva e riavvia l'add-on.
   Indirizzo: `http://<IP-DI-HA>:8100/?fit=screen#NOME_BOARD`.
   **Sicurezza:** chiunque sia sulla rete raggiunge la dashboard senza password e, tramite il permesso dell'add-on verso HA,
   può comandare entità e servizi. Solo su rete di casa fidata, mai esposta a internet (niente port forwarding).

## Stato e limiti noti

- **Wind rose:** l'auto-rilevamento cerca sensori `*_wind_direction`, `*_wind_speed`, `*_wind_gust`, `*_max_daily_gust`.
  I nomi esatti del tuo Ecowitt non erano noti: correggi a mano le entità se non vengono trovate.
- **Preset schermo:** le dimensioni degli Echo sono i pixel fisici; il browser può vedere pixel CSS diversi (densità). Misura sul device
  (il pannello Layout mostra "This screen: W×H") e usa "Custom size". I preset iPad sono approssimati.
- **Cambio dimensione di una board:** le carte non vengono ridimensionate, restano dove sono.
- **Dashboard esistenti** con carte Octopus rimosse mostrano carte sconosciute: vanno cancellate dall'editor.
- **Tag git:** i 36 tag dell'originale non sono stati copiati (il push dei tag è fallito) e il branch `docker` dell'originale non c'è.
- **GitHub Actions:** `.github/workflows/release.yml` parte a ogni push su `main` e può creare release/tag nel fork. Valuta di disattivarlo.
