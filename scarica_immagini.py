"""Scarica da Wikimedia Commons (l'archivio di Wikipedia) le immagini del viaggio.

Uso:  python scarica_immagini.py            scarica quello che manca
      python scarica_immagini.py --ritaglia  rielabora solo le immagini gia' scaricate
      python scarica_immagini.py --senza-originali  non chiede i file originali (piu' limitati)
      python scarica_immagini.py cerere     elabora solo le immagini indicate
Riprende da dove si era fermato e rispetta le attese chieste da Wikimedia.
Produce static/img/<id>.jpg, le miniature in static/img/mini e dati/crediti.json (autore, licenza, pagina del file).
"""
import hashlib
import html
import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

BASE = Path(__file__).resolve().parent
IMG = BASE / "static" / "img"
GREZZE = BASE / "_originali"
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "ViaggioCosmico/1.0 (progetto didattico locale)"}
PAUSA = 2.0          # secondi tra due richieste
ATTESA_MAX = 45      # oltre questa attesa ci si ferma e si riprova piu' tardi
LATO_MAX = 3840
PIXEL_MAX = 8_300_000  # quanto un 4K: oltre, lo zoom nel browser perde fluidita'
Image.MAX_IMAGE_PIXELS = 300_000_000


class Limite(Exception):
    pass


def scarica(url):
    for tentativo in range(3):
        time.sleep(PAUSA)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503):
                raise
            attesa = int(e.headers.get("Retry-After") or 10)
            if attesa > ATTESA_MAX:
                raise Limite(f"Wikimedia chiede di aspettare {attesa} secondi: rilancia lo script dopo.")
            print(f"  attendo {attesa}s", flush=True)
            time.sleep(attesa)
    raise Limite("Troppi tentativi: rilancia lo script tra qualche minuto.")


def pulito(s):
    """Il nome dell'autore senza le etichette che a volte lo precedono."""
    s = s.split(" , uploader")[0]
    return re.sub(r"^((credit|image|illustration)\b:?\s*)+", "", s, flags=re.I).replace(" ,", ",").strip()


def testo(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def metadati(nomi, larghezza):
    q = urllib.parse.urlencode({
        "action": "query", "format": "json", "formatversion": 2, "prop": "imageinfo",
        "titles": "|".join("File:" + n for n in nomi), "iiprop": "url|size|mime|extmetadata",
        "iiurlwidth": larghezza, "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl|Credit",
    })
    r = json.loads(scarica(f"{API}?{q}"))["query"]
    nomi_orig = {n["to"]: n["from"] for n in r.get("normalized", [])}
    return {nomi_orig.get(p["title"], p["title"])[5:]: p["imageinfo"][0]
            for p in r["pages"] if p.get("imageinfo")}


def main():
    voci = json.loads((BASE / "dati" / "immagini.json").read_text(encoding="utf-8"))
    ritagli = json.loads((BASE / "dati" / "ritagli.json").read_text(encoding="utf-8")) \
        if (BASE / "dati" / "ritagli.json").exists() else {}
    IMG.mkdir(parents=True, exist_ok=True)
    GREZZE.mkdir(exist_ok=True)
    nomi = sorted({v[k] for v in voci.values() for k in ("file", "sfera") if k in v})
    grandi, medie = {}, {}
    for k in range(0, len(nomi), 50):       # l'archivio accetta 50 titoli alla volta
        grandi |= metadati(nomi[k:k + 50], 3840)
        medie |= metadati(nomi[k:k + 50], 1920)
    crediti, problemi, lavori = {}, [], []

    def credito(nome):
        m = grandi[nome].get("extmetadata") or {}
        campo = lambda k: testo(m.get(k, {}).get("value", "")) if isinstance(m, dict) else ""
        return {"titolo": nome, "autore": pulito(campo("Artist")) or pulito(campo("Credit")) or "autore indicato nella pagina del file",
                "licenza": campo("LicenseShortName"), "licenza_url": campo("LicenseUrl"), "pagina": grandi[nome]["descriptionurl"]}

    def indirizzo(nome, originale=False):
        # Le versioni standard da 3840 e 1920 pixel sono quelle che Wikimedia chiede di usare;
        # l'originale serve solo per le immagini piccole o dove si ritaglia un dettaglio.
        i = grandi[nome]
        if originale or i["width"] < 1920:
            return True, i["url"]
        return False, (i if i["width"] > 3840 else medie[nome])["thumburl"]

    for id_, v in voci.items():
        if v["file"] not in grandi or v.get("sfera", v["file"]) not in grandi:
            problemi.append(f"{id_}: file non trovato su Commons")
            continue
        crediti[id_] = {**credito(v["file"]), "modificata": id_ in ritagli or "sfera" in v}
        if "autore" in v:           # quando su Commons il campo e' vuoto o sbagliato
            crediti[id_]["autore"] = v["autore"]
        if "sfera" in v:
            crediti[id_]["altri"] = [credito(v["sfera"])]
            lavori.append((*indirizzo(v["sfera"]), id_, "sfera"))
        lavori.append((*indirizzo(v["file"], v.get("originale")), id_, "file"))
    lavori.sort(key=lambda x: x[0])
    fermi, pronte, superfici = {}, 0, {}
    solo_ritagli = "--ritaglia" in sys.argv
    scelte = {a for a in sys.argv[1:] if not a.startswith("--")}
    for originale, url, id_, ruolo in lavori:
        if scelte and id_ not in scelte and (IMG / f"{id_}.jpg").exists():
            pronte += ruolo == "file"
            continue
        url = url.split("?")[0]
        host = urllib.parse.urlparse(url).netloc
        grezza = GREZZE / (hashlib.md5(url.encode()).hexdigest()[:12] + ".img")
        if not grezza.exists():
            if solo_ritagli or host in fermi or (originale and "--senza-originali" in sys.argv):
                problemi.append(f"{id_}: rimandata")
                continue
            try:
                grezza.write_bytes(scarica(url))
                print(f"scaricata {id_} ({grezza.stat().st_size // 1024} kB)", flush=True)
            except Limite as e:
                fermi[host] = str(e)
                problemi.append(f"{id_}: rimandata")
                continue
            except urllib.error.HTTPError as e:
                problemi.append(f"{id_}: errore HTTP {e.code}")
                continue
        if ruolo == "sfera":        # la superficie: serve all'immagine che arriva subito dopo
            superfici[id_] = grezza
            continue
        if "sfera" in voci[id_]:
            if id_ not in superfici:
                problemi.append(f"{id_}: manca la superficie della sfera")
                continue
            grezza = sfera(grezza, superfici[id_], GREZZE / f"{id_}_sfera.png")
        elabora(grezza, IMG / f"{id_}.jpg", ritagli.get(id_))
        pronte += 1
    for id_, c in crediti.items():
        f = IMG / f"{id_}.jpg"
        if f.exists():
            im = Image.open(f).convert("RGB")
            c["w"], c["h"] = im.size
            p = np.asarray(im.resize((24, 24), Image.BOX))
            # a fondo nero: il browser la somma al genitore come luce, senza bordi da nascondere
            c["scura"] = bool(np.concatenate([p[0], p[-1], p[:, 0], p[:, -1]]).mean() < 16)
    (BASE / "dati" / "crediti.json").write_text(json.dumps(crediti, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n{pronte} immagini pronte su {len(voci)}")
    for p in problemi:
        print(" -", p)
    for host, motivo in fermi.items():
        print(f"{host}: {motivo}")
    return 1 if problemi else 0


def elabora(grezza, uscita, r):
    """Applica il ritaglio (x, y, larghezza, altezza in frazioni) e salva un JPEG adatto allo schermo."""
    im = Image.open(io.BytesIO(grezza.read_bytes()))
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        im = Image.alpha_composite(Image.new("RGBA", im.size, "black"), im)
    im = im.convert("RGB")
    if r and r.get("togli_blu"):
        im = togli_blu(im, r.get("salva", []))
    if r and r.get("scalda"):
        im = scalda(im)
    if r and r.get("specchia"):     # prima del ritaglio
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if r and r.get("polvere"):
        im = polvere(im)
    if r and "nero" in r:           # porta a zero il fondo quasi nero, per non far vedere il bordo
        p = np.asarray(im).astype(np.float32)
        im = Image.fromarray((np.clip(p - r["nero"], 0, None) * 255 / (255 - r["nero"])).astype(np.uint8))
    if r and "taglio" in r:
        w, h = im.size
        x, y, l, a = r["taglio"]
        if "nero_da" in r:          # cancella tutto a destra di questa ascissa
            im.paste((0, 0, 0), (round(r["nero_da"] * w), 0, w, h))
        im = im.crop((round(x * w), round(y * h), round((x + l) * w), round((y + a) * h)))
    if r and r.get("togli_segni"):
        im = togli_segni(im)
    k = min(1, (PIXEL_MAX / (im.width * im.height)) ** 0.5)
    if k < 1:
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    im.save(uscita, quality=88, optimize=True, progressive=True)
    mini = uscita.parent / "mini"
    mini.mkdir(exist_ok=True)
    lato = min(im.size)
    x, y = (im.width - lato) // 2, (im.height - lato) // 2
    im.crop((x, y, x + lato, y + lato)).resize((96, 96), Image.LANCZOS).save(mini / uscita.name, quality=85)


def sfera(dentro, superficie, uscita, lato=2600):
    """L'universo osservabile visto da fuori: galassie all'interno, radiazione cosmica di fondo sulla superficie.

    dentro:     immagine piatta della rete di galassie, curvata come attraverso una sfera di vetro
    superficie: mappa di tutto il cielo in proiezione di Mollweide (ellisse larga il doppio dell'altezza)
    """
    c = (np.arange(lato) + 0.5) / lato * 2 - 1
    x, y = np.meshgrid(c / 0.9, -c / 0.9)
    r = np.sqrt(x * x + y * y)
    z = np.sqrt(np.clip(1 - r * r, 0, 1))

    def campiona(im, u, v):          # interpolazione bilineare, u e v in frazioni
        p = np.asarray(im).astype(np.float32)
        h, w = p.shape[:2]
        a, b = np.clip(u * w - 0.5, 0, w - 1.001), np.clip(v * h - 0.5, 0, h - 1.001)
        i, j = a.astype(int), b.astype(int)
        fa, fb = (a - i)[..., None], (b - j)[..., None]
        return (p[j, i] * (1 - fa) + p[j, i + 1] * fa) * (1 - fb) + (p[j + 1, i] * (1 - fa) + p[j + 1, i + 1] * fa) * fb

    # dal punto della sfera (emisfero rivolto a noi) alla mappa di Mollweide
    lat, lon = np.arcsin(np.clip(y, -1, 1)), np.arctan2(x, z)
    th = lat.copy()
    for _ in range(12):
        th -= (2 * th + np.sin(2 * th) - np.pi * np.sin(lat)) / np.maximum(2 + 2 * np.cos(2 * th), 1e-3)
    th = np.clip(th, -np.pi / 2, np.pi / 2)
    fondo = campiona(Image.open(superficie).convert("RGB"), 0.5 + 0.499 * lon / np.pi * np.cos(th), 0.5 - 0.499 * np.sin(th))

    # dai colori della mappa (blu, verde, rosso) si risale alla temperatura, poi si ricolora dal blu all'arancio
    alto, basso = fondo.max(-1), fondo.min(-1)
    d = np.maximum(alto - basso, 1)
    rosso, verde, blu = fondo[..., 0], fondo[..., 1], fondo[..., 2]
    tinta = np.where(alto == rosso, ((verde - blu) / d) % 6, np.where(alto == verde, (blu - rosso) / d + 2, (rosso - verde) / d + 4))
    caldo = 1 - np.clip(tinta, 0, 4) / 4
    dentro_sfera = r < 1
    livelli = np.quantile(caldo[dentro_sfera], np.linspace(0, 1, 33)) + np.arange(33) * 1e-6
    caldo = np.interp(caldo, livelli, np.linspace(0, 1, 33))       # freddo e caldo occupano aree uguali
    scala = np.array([[20, 44, 110], [70, 120, 190], [205, 205, 200], [232, 146, 70], [168, 52, 24]], np.float32)
    fondo = np.stack([np.interp(caldo, [0, 0.28, 0.5, 0.74, 1], scala[:, k]) for k in range(3)], -1)

    # tre piani di galassie, i piu' lontani piu' fitti e fiochi, per dare profondita'
    im = Image.open(dentro).convert("RGB")
    curva = np.where(r > 0, np.arcsin(np.clip(r, 0, 1)) / (np.pi / 2) / np.maximum(r, 1e-6), 1)
    galassie = np.zeros_like(fondo)
    for zoom, forza, cu, cv, giro in ((1.0, 0.95, 0.5, 0.5, 0), (0.66, 0.6, 0.62, 0.36, 2.1), (0.45, 0.4, 0.3, 0.7, 4.0)):
        xx, yy = (x * np.cos(giro) - y * np.sin(giro)) * curva, (x * np.sin(giro) + y * np.cos(giro)) * curva
        foto = im if zoom == 1 else im.resize((round(im.width * zoom), round(im.height * zoom)), Image.LANCZOS)
        specchia = lambda u: 1 - np.abs(u % 2 - 1)                 # oltre il bordo la foto continua riflessa
        g = campiona(foto, specchia(cu + xx * 0.5 / zoom * im.height / im.width), specchia(cv - yy * 0.5 / zoom))
        galassie += np.clip((g - 42) * 1.25, 0, 255) * forza

    # un guscio sottile si vede di piu' di taglio: trasparente al centro, pieno sul bordo
    guscio = np.clip(0.06 + 0.94 * (1 - z) ** 1.6, 0, 1)[..., None]
    p = galassie * (1 - guscio * 0.9) + fondo * guscio
    p *= np.clip((1 - r) * lato * 0.45, 0, 1)[..., None]
    alone = np.exp(-np.clip(r - 1, 0, None) * 38)[..., None] * (r > 1)[..., None] * np.array([110, 100, 110], np.float32)
    Image.fromarray(np.clip(p + alone, 0, 255).astype(np.uint8)).save(uscita)
    return uscita


def scalda(im):
    """L'illustrazione della NASA mostra la cintura di Vega, una stella azzurra: qui la luce prende il colore del Sole."""
    p = np.asarray(im).astype(np.float32)
    rosso, blu = p[..., 0], p[..., 2]
    caldo = np.stack([np.maximum(rosso, blu), p[..., 1], np.minimum(rosso, blu)], -1)
    return Image.fromarray((p * 0.3 + caldo * 0.7).astype(np.uint8))


# Dove stanno le scritte sull'immagine della Nube Interstellare Locale gia' ritagliata: x0, y0, x1, y1 in millesimi.
SCRITTE = [(600, 30, 638, 51), (214, 204, 289, 228), (138, 393, 179, 414), (143, 557, 191, 578), (356, 439, 467, 461),
           (437, 491, 473, 510), (541, 504, 600, 544), (727, 327, 770, 350), (664, 370, 698, 391), (720, 506, 757, 527),
           (592, 566, 716, 586), (332, 653, 384, 672), (479, 826, 526, 847), (422, 964, 652, 987)]


def togli_segni(im):
    """Cancella frecce e scritte dalla Nube Interstellare Locale e ricuce lo sfondo con i colori che le circondano."""
    p = np.asarray(im).astype(np.float32)
    h, w = p.shape[:2]
    rosso, verde, blu = p[..., 0], p[..., 1], p[..., 2]
    segni = (verde - rosso > 75) & (blu - rosso > 75) & (np.abs(verde - blu) < 45)                # frecce azzurre
    yy, xx = np.mgrid[:h, :w]
    giallo = (rosso > 70) & (rosso > blu - 25) & (verde > 0.4 * rosso)                           # moto del Sole
    zona = (xx > 0.515 * w) & (xx < 0.71 * w) & (yy > 0.23 * h) & (yy < 0.48 * h)
    segni |= np.asarray(Image.fromarray((giallo & zona).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(5))) > 0
    for x0, y0, x1, y1 in SCRITTE:
        q = (slice(int(y0 * h / 1000), int(y1 * h / 1000)), slice(int(x0 * w / 1000), int(x1 * w / 1000)))
        segni[q] |= p[q].min(-1) > 88
    m = Image.fromarray(segni.astype(np.uint8) * 255)
    for _ in range(2):
        m = m.filter(ImageFilter.MaxFilter(9))
    buchi = np.asarray(m) > 0

    def riempi(a, peso):                # media dei vicini noti, a scale sempre piu' larghe
        if min(peso.shape) < 4 or peso.min() > 0:
            return a / np.maximum(peso, 1e-6)[..., None]
        hh, ww = (peso.shape[0] + 1) // 2 * 2, (peso.shape[1] + 1) // 2 * 2
        bordo = ((0, hh - peso.shape[0]), (0, ww - peso.shape[1]))
        aa, pp = np.pad(a, (*bordo, (0, 0)), "edge"), np.pad(peso, bordo, "edge")
        giu = riempi(aa.reshape(hh // 2, 2, ww // 2, 2, 3).mean((1, 3)), pp.reshape(hh // 2, 2, ww // 2, 2).mean((1, 3)))
        su = np.stack([np.asarray(Image.fromarray(giu[..., k].astype(np.float32)).resize((ww, hh), Image.BILINEAR)) for k in range(3)], -1)
        su = su[:peso.shape[0], :peso.shape[1]]
        return a + su * (1 - np.clip(peso, 0, 1))[..., None]

    noto = (~buchi).astype(np.float32)
    pieno = riempi(p * noto[..., None], noto)
    unita = Image.fromarray(np.clip(np.where(buchi[..., None], pieno, p), 0, 255).astype(np.uint8))
    bordo = np.asarray(m.filter(ImageFilter.GaussianBlur(5))).astype(np.float32)[..., None] / 255
    liscia = np.asarray(unita.filter(ImageFilter.GaussianBlur(14))).astype(np.float32)
    # nei punti ricuciti torna la trama della nube, presa da una zona vicina
    trama = np.roll(np.clip(np.asarray(unita) - np.asarray(unita.filter(ImageFilter.GaussianBlur(30))).astype(np.float32), -5, 5), (90, -260), (0, 1))
    intero = np.asarray(unita).astype(np.float32)
    return Image.fromarray(np.clip(intero * (1 - bordo) + (liscia + trama) * bordo, 0, 255).astype(np.uint8))


def polvere(im):
    """Fotografia polarimetrica delle nubi di Kordylewski: toglie riquadro e segno aggiunti a mano,
    attenua il rumore e inverte i toni, cosi' il chiaro indica piu' polvere."""
    c = np.asarray(im).astype(np.float32)
    v = np.asarray(im.convert("L").filter(ImageFilter.MedianFilter(9))).astype(np.float32)   # via le scie dei satelliti
    segni = (c.mean(-1) < 70) | (np.abs(c.max(-1) - c.min(-1)) > 25)
    fuori = np.asarray(Image.fromarray(segni.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(13))) > 0

    def sfoca(a, q):                    # sfocatura gaussiana, prima in orizzontale e poi in verticale
        n = int(3 * q)
        g = np.exp(-0.5 * (np.arange(-n, n + 1) / q) ** 2)
        for _ in range(2):
            a = np.stack([np.convolve(riga, g / g.sum(), 'valid') for riga in np.pad(a, ((0, 0), (n, n)), 'reflect')]).T
        return a

    peso = (~fuori).astype(np.float32)
    k = im.width / 1920
    fine, largo = (sfoca(v * peso, q * k) / np.maximum(sfoca(peso, q * k), 1e-3) for q in (11, 30))
    d = 0.35 * fine + 0.65 * largo
    a, b = np.quantile(d, 0.004), np.quantile(d, 0.99)
    d = np.clip((b - d) / (b - a), 0, 1) ** 1.25
    tinta = np.array([[6, 7, 12], [58, 52, 60], [150, 122, 98], [222, 196, 160]], np.float32)
    p = np.stack([np.interp(d, [0, 0.35, 0.7, 1], tinta[:, j]) for j in range(3)], -1)
    grana = np.random.default_rng(4).normal(0, 2.2, d.shape)[..., None]
    return Image.fromarray(np.clip(p + grana, 0, 255).astype(np.uint8))


def togli_blu(im, salva):
    """Cancella il cilindro blu disegnato attorno alle tavole "Location of Earth".

    salva: cerchi (x, y, raggio in frazioni della larghezza) da non toccare, come gli oceani.
    """
    p = np.asarray(im).astype(np.float32)
    rosso, blu = p[..., 0], p[..., 2]
    blu_puro = np.clip((0.5 - rosso / np.maximum(blu, 1)) / 0.2, 0, 1)[..., None]
    h, w = rosso.shape
    for x, y, r in salva:
        yy, xx = np.ogrid[:h, :w]
        blu_puro[(xx - x * w) ** 2 + (yy - y * h) ** 2 < (r * w) ** 2] = 0
    return Image.fromarray((p * (1 - blu_puro)).astype(np.uint8))


if __name__ == "__main__":
    sys.exit(main())
