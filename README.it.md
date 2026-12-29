# HowSmallWeAre

<p>
  <a href="README.md"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/english-scuro.svg"><img align="right" src="docs/english-chiaro.svg" height="38" alt="English"></picture></a>
  <a href="https://giovannibolla.github.io/HowSmallWeAre/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/apri-scuro.svg"><img src="docs/apri-chiaro.svg" height="38" alt="Apri HowSmallWeAre"></picture></a>
</p>

Uno zoom continuo dal confine dell'universo osservabile alla Terra: 17 tappe e 64 deviazioni tra galassie, nebulose, pianeti, lune, sonde e satelliti.
Le immagini vengono da [Wikimedia Commons](https://commons.wikimedia.org); ogni tappa dice se è una foto, un'illustrazione o una mappa.

![Il punto di partenza: l'universo osservabile, con gli indicatori delle prossime mete e la barra delle proporzioni](schermate/universo.jpg)

## Schermate

**Via Lattea**: 650.000 volte più piccola dell'intero universo. A destra, la barra delle proporzioni.

![La Via Lattea con gli indicatori di Sagittarius A* e del Braccio di Orione](schermate/via-lattea.jpg)

**Sistema solare esterno**: in giallo la prossima tappa, in azzurro le deviazioni.

![Le orbite dei pianeti esterni, con gli indicatori di Giove, Saturno, Urano, Nettuno, Plutone e della fascia di Kuiper](schermate/sistema-solare.jpg)

**Saturno**: una deviazione, fotografata dalla sonda Cassini.

![Saturno con i suoi anelli e le misure in basso a sinistra](schermate/saturno.jpg)

**Terra**: l'arrivo, con l'aurora boreale e i satelliti da visitare.

![La Terra fotografata da Apollo 17, con gli indicatori di Stazione spaziale, Hubble e Sputnik 1](schermate/terra.jpg)

**Quiz**: dieci domande per partita, a partire dal luogo in cui ti trovi.

![Una domanda del quiz sopra la Nebulosa della Carena](schermate/quiz.jpg)

**Voce di Wikipedia**: si legge accanto all'immagine.

![La voce di Saturno aperta nel pannello di sinistra](schermate/wikipedia.jpg)

## Avvio

Il sito è fatto solo di file statici: HTML, CSS e JavaScript. Basta GitHub Pages o un altro spazio web.

Sul proprio computer i file vanno serviti in locale (aprendo `index.html` con un doppio clic il browser blocca le immagini), per esempio con Python:

    python -m http.server 5000

Poi apri <http://localhost:5000>. Le immagini sono incluse; internet serve solo per le voci di Wikipedia.

### Aggiornare le immagini

Serve Python, solo per questo:

    pip install -r requirements.txt
    python scarica_immagini.py          # scarica da Wikimedia Commons quelle che mancano
    python scarica_immagini.py cerere   # elabora una sola immagine

## Uso

| Azione | Mouse e tastiera | Touch |
|---|---|---|
| Avvicinarsi, allontanarsi | rotella, frecce su e giù, + e - | scorri in verticale o pizzica |
| Prendere una deviazione | punta l'indicatore azzurro e usa la rotella, oppure cliccalo | tocca l'indicatore |
| Mostrare la barra delle proporzioni | tasto P, oppure freccia accanto a "Indicatori" | freccia accanto a "Indicatori" |
| Aprire o chiudere la voce di Wikipedia | tasto W, oppure "Leggi la voce di Wikipedia" | "Leggi la voce di Wikipedia" |
| Cercare un oggetto | apri il selettore in basso a sinistra e scrivi il nome; Invio porta al primo risultato, le frecce scorrono gli altri | apri il selettore e tocca il campo di ricerca |
| Mostrare la barra dei comandi | avvicina il mouse al fondo; la puntina a destra, o il tasto B, la tiene fissa | è sempre visibile |
| Mostrare o nascondere gli indicatori | tasto I o interruttore in basso a destra | interruttore |

**Barra delle proporzioni**

- I numeri indicano la grandezza dell'oggetto osservato, in anni luce e più in basso in chilometri e metri.
- L'asse va dall'intero universo a un metro: a ogni tacca lo spazio è 10 volte più piccolo. In giallo la strada fatta.
- Passa il mouse vicino all'asse: si dilata come sotto una lente e mostra i nomi di ciò che è lì. Un clic porta alla meta sottolineata.

**Quiz**: 71 domande a scelta multipla, con punteggio, spiegazione e link alla fonte.

## File

| File | Contenuto |
|---|---|
| `index.html`, `static/stile.css` | pagina e stile |
| `static/app.js` | zoom, interfaccia, quiz e voci di Wikipedia |
| `static/img/` | immagini delle tappe e miniature |
| `dati/tappe.js` | testi, larghezze reali, distanze dalla Terra, posizione dei bersagli |
| `dati/quiz.json` | domande: la prima opzione è quella giusta, la pagina le mescola |
| `dati/immagini.json`, `dati/ritagli.json` | file di Wikimedia Commons e ritagli |
| `dati/crediti.json` | autori e licenze, generato da `scarica_immagini.py` |
| `scarica_immagini.py` | programma Python per aggiornare le immagini; il sito non lo usa |

## Licenza

Codice, testi e domande del quiz sono di giovannibolla, con licenza [Creative Commons Attribuzione 4.0 Internazionale (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.it). Puoi usarli, modificarli e ridistribuirli liberamente, anche a scopo commerciale, se citi l'autore, metti il link alla licenza e segnali le modifiche. Per esempio:

> Basato su [HowSmallWeAre](https://github.com/giovannibolla/HowSmallWeAre) di giovannibolla, CC BY 4.0

Il testo completo è in [LICENSE](LICENSE).

**Fanno eccezione le immagini e le voci di Wikipedia**, che restano dei rispettivi autori:

- **Immagini** (`static/img`): vengono da Wikimedia Commons, ognuna con la sua licenza: pubblico dominio, CC0, CC BY o CC BY-SA. Autore, licenza e pagina di origine sono in `dati/crediti.json` e compaiono in ogni tappa. Molte sono state ritagliate o ritoccate. Se pubblichi l'app, mantieni questi crediti; le versioni modificate delle immagini CC BY-SA vanno condivise con la stessa licenza.
- **Voci di Wikipedia**: l'app le scarica da it.wikipedia.org, con licenza CC BY-SA 4.0.
- **Schermate** (`schermate`): le immagini e il testo della voce "Saturno (astronomia)" che vi compaiono mantengono le stesse licenze.
