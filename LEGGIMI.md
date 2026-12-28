# Viaggio cosmico

Uno zoom continuo dal confine dell'universo osservabile alla Terra: 17 tappe e 64 deviazioni tra galassie, nebulose, pianeti, lune, sonde e satelliti.

## Avvio

    pip install -r requirements.txt
    python app.py

Poi apri http://127.0.0.1:8042 (per un'altra porta: variabile d'ambiente `PORT`).

Le immagini sono già in `static/img`. Per riscaricarle: `python scarica_immagini.py`. Per una sola immagine aggiungi il suo nome, per esempio `python scarica_immagini.py cerere`.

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

Si leggono nel pannello di sinistra. Il server le scarica da it.wikipedia.org la prima volta e le conserva in `_voci/`: senza internet si aprono solo quelle già lette, e le loro immagini potrebbero mancare. Per aggiornarle, cancella la cartella `_voci/`.

## Modificare i contenuti

- `dati/tappe.py`: testi, larghezze reali, distanze dalla Terra, posizione dei bersagli
- `dati/quiz.json`: domande (la prima opzione è quella giusta: il server le mescola)
- `dati/immagini.json` e `dati/ritagli.json`: file di Wikimedia Commons e ritagli
- `dati/crediti.json`: autori e licenze, generato dallo scaricatore

Molte immagini sono CC BY o CC BY-SA: se pubblichi l'app mantieni i crediti, che compaiono in ogni tappa.
