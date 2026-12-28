"""Viaggio cosmico: dal confine dell'universo osservabile alla Terra.

Uso:  python app.py   poi apri http://127.0.0.1:8042
"""
import hashlib
import json
import os
import random
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from flask import Flask, jsonify, render_template, request

from dati.tappe import TAPPE

BASE = Path(__file__).resolve().parent
app = Flask(__name__)
app.json.sort_keys = False
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 3600

QUIZ = json.loads((BASE / "dati" / "quiz.json").read_text(encoding="utf-8"))
CREDITI = json.loads((BASE / "dati" / "crediti.json").read_text(encoding="utf-8"))
PER_ID = {t["id"]: t for t in TAPPE}
DOMANDE_PER_PARTITA = 10
VOCI = BASE / "_voci"          # copie delle voci di Wikipedia gia' aperte


def versione(nome):
    """Evita che il browser usi una copia vecchia di css, js e immagini."""
    f = BASE / "static" / nome
    return int(f.stat().st_mtime) if f.exists() else 0


@app.get("/")
def pagina():
    return render_template("index.html", v=max(versione("app.js"), versione("stile.css")))


@app.get("/api/tappe")
def api_tappe():
    return jsonify([{**t, "crediti": CREDITI.get(t["id"]), "v": versione(f"img/{t['id']}.jpg")} for t in TAPPE])


@app.get("/api/voce")
def api_voce():
    """Il testo di una voce di Wikipedia in italiano, per il pannello laterale. La pagina lo ripulisce prima di mostrarlo."""
    titolo = request.args.get("titolo", "").replace("_", " ").strip()
    if not titolo or len(titolo) > 250 or "|" in titolo:
        return jsonify(errore="Titolo non valido"), 400
    copia = VOCI / (hashlib.md5(titolo.encode()).hexdigest() + ".json")
    if copia.exists():
        return app.response_class(copia.read_text(encoding="utf-8"), mimetype="application/json")
    q = urllib.parse.urlencode({"action": "parse", "page": titolo, "redirects": 1, "mobileformat": 1, "prop": "text",
                                "disableeditsection": 1, "format": "json", "formatversion": 2})
    richiesta = urllib.request.Request("https://it.wikipedia.org/w/api.php?" + q,
                                       headers={"User-Agent": "ViaggioCosmico/1.0 (progetto didattico locale)"})
    try:
        with urllib.request.urlopen(richiesta, timeout=20) as r:
            dati = json.loads(r.read())
    except urllib.error.HTTPError as e:
        motivo = "Wikipedia chiede di aspettare qualche secondo." if e.code == 429 else f"Wikipedia ha risposto con un errore ({e.code})."
        return jsonify(errore=motivo), 502
    except (OSError, ValueError):
        return jsonify(errore="Non riesco a raggiungere Wikipedia. Controlla la connessione."), 502
    if "parse" not in dati:
        return jsonify(errore="Questa voce non esiste su Wikipedia in italiano."), 404
    voce = json.dumps({"titolo": dati["parse"]["title"], "html": dati["parse"]["text"]}, ensure_ascii=False)
    VOCI.mkdir(exist_ok=True)
    copia.write_text(voce, encoding="utf-8")
    return app.response_class(voce, mimetype="application/json")


@app.get("/api/quiz")
def api_quiz():
    """Dieci domande: prima quelle sulla tappa (e sulle sue vicine), poi quelle generali."""
    id_ = request.args.get("tappa", "")
    qui = {id_}
    if id_ in PER_ID:
        qui |= {t["id"] for t in TAPPE if t["genitore"] == id_ or t["id"] == PER_ID[id_]["genitore"]}
    indici = list(range(len(QUIZ)))
    random.shuffle(indici)
    precise = [i for i in indici if QUIZ[i]["t"] == id_]
    vicine = [i for i in indici if QUIZ[i]["t"] in qui and i not in precise]
    altre = [i for i in indici if i not in precise and i not in vicine]
    scelte = (precise + vicine)[:DOMANDE_PER_PARTITA // 2]
    scelte += altre[:DOMANDE_PER_PARTITA - len(scelte)]
    domande = []
    for i in scelte:
        q = QUIZ[i]
        ordine = random.sample(range(len(q["o"])), len(q["o"]))
        luogo = PER_ID[q["t"]]["nome"] if q["t"] else "Universo in generale"
        domande.append({"id": i, "domanda": q["d"], "argomento": luogo,
                        "opzioni": [{"id": k, "testo": q["o"][k]} for k in ordine]})
    return jsonify(domande)


@app.post("/api/quiz/<int:i>")
def api_risposta(i):
    """Controlla una risposta. Nel file la prima opzione e' sempre quella giusta."""
    scelta = (request.get_json(silent=True) or {}).get("opzione")
    if i >= len(QUIZ) or not isinstance(scelta, int):
        return jsonify(errore="Domanda o risposta non valida"), 400
    q = QUIZ[i]
    return jsonify(giusta=scelta == 0, corretta=0, spiegazione=q["s"],
                   fonte="https://it.wikipedia.org/wiki/" + q["w"])


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", 8042)), threaded=True)
