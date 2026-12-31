# Sveglie (Kiosk Satellite)

Le sveglie stanno sul kiosk (app Kiosk Satellite sullo Show) e suonano lì anche senza rete né HA.
Panagerry le legge e le cambia tramite eventi di HA; la rete serve solo per impostarle.

## Requisiti

- Token HA del kiosk di un **amministratore** (utente `echo`): senza, il kiosk non ascolta gli eventi.
- Nome del kiosk: campo **Kiosk** della card, oppure vuoto = nome dello schermo Panagerry (`show8` trova "Echo Show 8",
  il confronto è "contiene", senza maiuscole, spazi e simboli, su device name ed ESPHome name del kiosk).

## Card

- **Alarm clock (Kiosk)**: elenco con interruttore, `+` per una nuova (ora, giorni, etichetta), tocco sull'ora per
  modificarla o eliminarla, ⚙ apre la schermata sveglie del kiosk (`ks://alarms`: suoneria, musica) e si vede solo
  nell'app Kiosk Satellite (riconosciuta da `window.kioskSatellite`, anche sulla pagina HA che contiene l'iframe).
  La freccia di ricarica compare solo se il kiosk non risponde.
- **Clock & date** → *Show the alarms that are on*: sotto l'ora le sveglie attive, prima la più vicina
  (*Alarms shown at most*, predefinito 3).

## Come funziona

- Richiesta: evento `kiosk_satellite_alarm` `{id, action: list|set|turn_on|turn_off|delete, time, days, label, kiosk}`.
- Risposta: evento `kiosk_satellite_alarm_result` con lo stesso `id` (timeout 8 s).
- Una sveglia si individua per ora + etichetta (il kiosk non espone id in questa interfaccia): due sveglie con stessa ora
  e stessa etichetta non si possono distinguere da qui (usare ⚙).
- Modifica = `delete` della vecchia + `set` della nuova (la suoneria torna quella predefinita del kiosk).
- Aggiornamento: a ogni `esphome.kiosk_satellite_alarm`, alla riconnessione, ogni 15 minuti. Ultimo elenco salvato nel browser.

## Prova (Show 8)

1. Board dello Show 8 → aggiungi **Alarm clock (Kiosk)**, campo Kiosk vuoto: compaiono le sveglie del kiosk
   (o "No alarms"). Se dice "didn't answer": nome kiosk sbagliato, o token non admin.
2. `+` → 07:15, lun e sab, "Prova" → Save: la sveglia compare anche nella schermata sveglie di Kiosk.
3. Nella card Clock attiva *Show the alarms that are on*: compare 🔔 07:15 Prova.
4. Disattivala dal kiosk stesso: in pochi secondi sparisce dalla Clock.
5. Strumenti per sviluppatori › Eventi, ascolta `kiosk_satellite_alarm_result` per vedere le risposte.
