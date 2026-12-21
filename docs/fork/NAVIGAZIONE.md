# Panagerry: cambiare pagina da Home Assistant (per schermo)

Dalla versione 0.42.2. Un'automazione fa cambiare view a un Panagerry già aperto su uno schermo preciso,
**sul posto**: senza ricaricare la pagina e senza aprirne una seconda sopra (niente `open_url` di Kiosk Satellite).

## 1. Nome dello schermo: automatico sugli Echo

Dalla 0.42.3 **gli Echo si riconoscono da soli e non c'è niente da impostare**.
Uno schermo Android orizzontale con la forma di un Echo prende questo nome:

| Forma dello schermo | Nome |
|---|---|
| 1:1 | `spot` |
| 2:1 | `show5` |
| 16:10 | `show8` |

Computer, iPad e telefoni non hanno nome automatico.
Due Echo dello stesso modello avrebbero lo stesso nome e risponderebbero entrambi: solo in quel caso serve dare un nome a mano.

Per dare un nome diverso (vince su quello automatico) ci sono due modi:

- **Editor:** Modifica › Layout › **This screen's name (for messages and navigation)**, per esempio `show8`.
  Il nome è salvato solo in quel browser/WebView (localStorage `hd-screen-name`). È lo stesso nome usato da `panalume_notify`.
- **Indirizzo:** `…/25f6a25e_panagerry?screen=show8`. Vince sul nome salvato ed è comodo in Kiosk Satellite,
  dove l'editor è scomodo. Si può combinare con gli altri parametri, per esempio `?screen=show8&return=5`.

Uno schermo senza nome risponde solo ai comandi senza `screen` o con `screen: all`.
Il confronto tra nomi non distingue le maiuscole.

## 2. L'evento `panagerry_navigate`

| Campo | Valore |
|---|---|
| `screen` | Il nome di uno schermo, una lista di nomi (`[show5, show8]` oppure `"show5,show8"`), oppure assente o `all` per tutti gli schermi. |
| `view` | L'id della view (`2w227do`) o il suo nome (`TC CASA`). Le maiuscole non contano. `home` vuol dire la home di quello schermo. |
| `home: true` | In alternativa a `view: home`. |
| `return_mins` | Facoltativo. Minuti senza tocchi dopo cui lo schermo torna alla sua home. Se manca vale l'impostazione del Layout (tablet: 5). `0` vuol dire che resta lì. Accetta decimali, per esempio `0.5` = 30 s; il controllo avviene ogni 10 s. |

**Esempio di automazione.** La forma `event:` vale in automazioni e script di ogni versione di HA:

```yaml
actions:
  - event: panagerry_navigate
    event_data:
      screen: show8
      view: TC CASA
      return_mins: 2
```

Per tornare subito alla home:

```yaml
  - event: panagerry_navigate
    event_data:
      screen: show8
      view: home
```

### Comportamento

- La view cambia sul posto. Se aperti, si chiudono il pop-up e lo screensaver.
- **Il ritorno automatico** va sempre alla home dello schermo, mai alla view comandata. La home è, nell'ordine:
  `?view=` nell'indirizzo con cui la pagina è stata aperta; poi "Home view on this screen only"; poi la Home view del layout; poi la prima view.
  Se Kiosk Satellite apre Panagerry senza `?view=`, la home è quella salvata sullo schermo.
- Il `return_mins` dell'evento vale solo finché lo schermo resta sulla view comandata. Se qualcuno tocca e cambia view, si torna alle regole normali.
- Il conto dei minuti riparte da ogni tocco e dal comando stesso.
- Una view comandata vale anche se su quello schermo è esclusa ("Views left out on this screen").
- **Una view inesistente** viene ignorata e scritta nella console del browser (`panagerry_navigate (show8): no view "…", ignored`).
  Il comando viene ignorato anche durante la modifica (editor aperto).
- Funziona per qualsiasi utente HA, admin o no: la connessione del frontend passa dall'add-on, che usa il token del Supervisor.
  Questo è il motivo per cui funziona anche `panalume_notify`.

## 3. Entità `select.panagerry_<schermo>_view` (MQTT)

Se in HA è configurata l'integrazione **MQTT**, l'add-on crea per ogni schermo con nome un'entità select:

- **Nome:** `select.panagerry_show8_view`, sul dispositivo "Panagerry show8" (produttore Panagerry).
- **Opzioni:** i nomi delle view. Due view con lo stesso nome compaiono come `Nome (id)`.
- **Stato:** la view che lo schermo mostra in quel momento, riportata dal frontend.
- **Disponibilità:** online finché lo schermo è collegato; offline 20 s dopo che si è scollegato.
- **Stato (dalla 0.42.5):** nello stesso dispositivo ci sono anche
  - `sensor.panagerry_<schermo>_current_view`: la view mostrata, con storico, utile in condizioni e logbook;
  - `binary_sensor.panagerry_<schermo>_connected`: connettività, nella sezione diagnostica; va off 20 s dopo che lo schermo si scollega
    e, a differenza delle altre due entità, non diventa mai non disponibile.
- **Scegliere un'opzione** (a mano o con `select.select_option`) ha lo stesso effetto dell'evento.
  L'add-on scatena `panagerry_navigate` con `screen`, `view` e `exact: true`: con `exact`, una view chiamata "home" è quella view e non la parola chiave.
  Per un `return_mins` diverso da quello del layout, usa l'evento.

Come funziona: l'add-on non parla direttamente col broker (nessun indirizzo né password da configurare).
Pubblica i messaggi di discovery e stato con `mqtt.publish` di HA (retain) e riceve i comandi con `mqtt/subscribe`, tutto dal websocket di HA.
Topic usati: `homeassistant/select/panagerry_<slug>/view/config`, `panagerry/<slug>/view`, `panagerry/<slug>/view/set` e `panagerry/<slug>/available`.

- **Schermi noti:** sono salvati in `/data/screens.json` dell'add-on. Uno schermo non visto da 30 giorni (per esempio rinominato)
  viene tolto al successivo riavvio dell'add-on. Per toglierlo subito: elimina il dispositivo "Panagerry <nome>" in HA
  (Impostazioni › Dispositivi › MQTT) e il file `/data/screens.json`, poi riavvia l'add-on.
- **Senza MQTT:** il log dell'add-on lo dice una volta e l'evento funziona lo stesso. L'add-on ricontrolla ogni 10 minuti.
- **L'entità compare** la prima volta che lo schermo con nome si collega a un add-on aggiornato.

## 4. Cosa non cambia

`?view=`, la lettura del `#` di HA al primo caricamento, `?return=`, `panalume_notify` (ora usa anche `?screen=`),
la X al posto della matita per chi non è admin e le installazioni senza nome schermo restano come prima.

## 5. Prova sullo Show 8

1. Aggiorna l'add-on a 0.42.3. Lo Show 8 si ricarica da solo dopo l'aggiornamento.
   Non serve impostare nulla: il suo nome automatico è `show8`.
2. Se lo Show 8 non risponde, il riconoscimento non è riuscito. In quel caso imposta il nome a mano (sezione 1)
   e segnala cosa mostra "This screen: W×H" nel pannello Layout.
3. Facoltativo: controlla **Home view on this screen only** (o la Home view del layout) e il ritorno dopo N minuti.
4. In HA: Strumenti per sviluppatori › **Eventi** › Tipo di evento `panagerry_navigate`, dati:
   ```yaml
   screen: show8
   view: TC CASA
   return_mins: 1
   ```
   Premi Invia evento, poi aggiorna `camera.echo_show_8_kiosk_screenshot`: deve mostrare TC CASA, con la stessa pagina e senza la X di Kiosk Satellite.
5. Senza toccare lo schermo, dopo 1–1,5 minuti lo screenshot deve mostrare la home dello Show 8.
6. Altre prove:
   - `screen: show5` → lo Show 8 non deve cambiare;
   - `view: inesistente` → nessun cambio;
   - `view: CLIMA` con `return_mins: 0` → resta su CLIMA;
   - `view: home` → torna subito alla home;
   - senza `screen` → cambiano tutti gli schermi aperti.
7. **Prova MQTT:** in Impostazioni › Entità cerca `select.panagerry_show8_view`. Lo stato deve seguire la view dello Show 8;
   sceglierne un'altra deve cambiarla sullo schermo. Se l'entità non c'è, guarda il log dell'add-on (riga `Screens:`).
