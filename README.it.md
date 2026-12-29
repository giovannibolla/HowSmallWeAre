# HowSmallWeAre

[English](README.md)

Uno zoom continuo dal confine dell'universo osservabile alla Terra: 17 tappe e 64 deviazioni tra galassie, nebulose, pianeti, lune, sonde e satelliti.

![Il punto di partenza: l'universo osservabile, con gli indicatori delle prossime mete e la barra delle proporzioni](schermate/universo.jpg)

| | |
|---|---|
| ![Via Lattea](schermate/via-lattea.jpg)<br>La Via Lattea, 650.000 volte più piccola dell'intero universo | ![Sistema solare esterno](schermate/sistema-solare.jpg)<br>Il Sistema solare esterno, con le sue deviazioni |
| ![Saturno](schermate/saturno.jpg)<br>Saturno, fotografato dalla sonda Cassini | ![Terra](schermate/terra.jpg)<br>L'arrivo: la Terra, con i satelliti da visitare |
| ![Quiz](schermate/quiz.jpg)<br>Il quiz, sulla Nebulosa della Carena | ![Voce di Wikipedia](schermate/wikipedia.jpg)<br>La voce di Wikipedia accanto all'immagine |

## Avvio

Il sito è su **https://giovannibolla.github.io/HowSmallWeAre/**. È fatto solo di HTML, CSS e JavaScript: non c'è niente da installare.

Per provarlo sul tuo computer serve un server locale qualsiasi, perché aprendo `index.html` con un doppio clic il browser blocca il caricamento delle immagini. Dalla cartella del progetto, per esempio:

    npx serve

oppure `python -m http.server`, o l'estensione Live Server di VS Code.

## Comandi

| Azione | Mouse e tastiera | Touch |
|---|---|---|
| Avvicinarsi, allontanarsi | rotella, frecce su e giù, + e - | scorri in verticale o pizzica |
| Prendere una deviazione | punta l'indicatore azzurro e usa la rotella, oppure cliccalo | tocca l'indicatore |
| Mostrare la barra delle proporzioni | tasto P, oppure freccia accanto a "Indicatori" | freccia accanto a "Indicatori" |
| Aprire o chiudere la voce di Wikipedia | tasto W, oppure "Leggi la voce di Wikipedia" | "Leggi la voce di Wikipedia" |
| Cercare un oggetto | apri il selettore in basso a sinistra e scrivi il nome; Invio porta al primo risultato, le frecce scorrono gli altri | apri il selettore e tocca il campo di ricerca |
| Mostrare la barra dei comandi | avvicina il mouse al fondo; la puntina a destra, o il tasto B, la tiene fissa | è sempre visibile |
| Mostrare o nascondere gli indicatori | tasto I o interruttore in basso a destra | interruttore |

## Barra delle proporzioni

- I numeri indicano la grandezza dell'oggetto osservato, in anni luce e più in basso in chilometri e metri.
- L'asse va dall'intero universo a un metro: a ogni tacca lo spazio è 10 volte più piccolo. In giallo la strada fatta.
- Passa il mouse vicino all'asse: si dilata come sotto una lente e mostra i nomi di ciò che è lì. Un clic porta alla meta sottolineata.

## Voci di Wikipedia

Si leggono nel pannello di sinistra. Il browser le chiede direttamente a it.wikipedia.org, quindi serve internet.

## Modificare i contenuti

- `dati/tappe.js`: testi, larghezze reali, distanze dalla Terra, posizione dei bersagli
- `dati/quiz.json`: domande (la prima opzione è quella giusta: la pagina le mescola)
- `dati/immagini.json` e `dati/ritagli.json`: file di Wikimedia Commons e ritagli
- `dati/crediti.json`: autori e licenze, generato dallo scaricatore

Le immagini sono già in `static/img`. Per aggiungerne o riscaricarle c'è uno script Python, che al sito non serve:

    pip install -r requirements.txt
    python scarica_immagini.py

Per una sola immagine aggiungi il suo nome, per esempio `python scarica_immagini.py cerere`.

## Licenza

Codice, testi e domande del quiz sono di giovannibolla, con licenza [Creative Commons Attribuzione 4.0 Internazionale (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.it). Puoi usarli, modificarli e ridistribuirli liberamente, anche a scopo commerciale, se citi l'autore, metti il link alla licenza e segnali le modifiche. Per esempio:

> Basato su [HowSmallWeAre](https://github.com/giovannibolla/HowSmallWeAre) di giovannibolla, CC BY 4.0

Il testo completo è in [LICENSE](LICENSE).

**Fanno eccezione le immagini e le voci di Wikipedia**, che restano dei rispettivi autori:

- **Immagini** (`static/img`): vengono da Wikimedia Commons, ognuna con la sua licenza: pubblico dominio, CC0, CC BY o CC BY-SA. Autore, licenza e pagina di origine sono in `dati/crediti.json` e compaiono in ogni tappa. Molte sono state ritagliate o ritoccate. Se pubblichi l'app, mantieni questi crediti; le versioni modificate delle immagini CC BY-SA vanno condivise con la stessa licenza.
- **Voci di Wikipedia**: l'app le scarica da it.wikipedia.org, con licenza CC BY-SA 4.0.
- **Schermate** (`schermate`): le immagini e il testo della voce "Saturno (astronomia)" che vi compaiono mantengono le stesse licenze.
