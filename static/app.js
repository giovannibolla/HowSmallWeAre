"use strict";
/* Viaggio cosmico.
   Le tappe formano un albero. La camera sta sempre su un tratto genitore -> figlio, a una
   frazione t (0 = il genitore riempie lo schermo, 1 = lo riempie il figlio). Il figlio e'
   disegnato nel punto giusto dell'immagine del genitore, 1/R volte piu' piccolo, e sfuma
   dentro l'inquadratura: per questo il passaggio da una foto all'altra non si vede. */

const $ = (s) => document.querySelector(s);
const tela = $("#cielo");
const calma = matchMedia("(prefers-reduced-motion: reduce)");
const AL = 9.4607e15, C = 299792458, TERRA = 12742e3;

let W = 0, H = 0, dpr = 1;
let tappe = [], per = new Map(), radice, meta;      // meta = la Terra
let base, ramo, t = 0, tVoluto = 0;                 // stato della camera
let volo = null;                                    // salto automatico in corso
let topo = { x: -1e4, y: -1e4, dentro: false }, par = { x: 0, y: 0 };
let velocita = 0, ultimoInput = 0, ultimaTappa = null;
let spost = 0;                                      // il centro si sposta quando un pannello laterale copre l'immagine

const limita = (v, a, b) => Math.min(b, Math.max(a, v));
const liscio = (a, b, x) => { x = limita((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

/* ---------- immagini: texture nella memoria grafica ---------- */
const TEXTURE_MAX = 9;                              // oltre, si liberano le meno recenti
const inUso = [];
function usa(n) {                                   // segna come recente
  const i = inUso.indexOf(n); if (i >= 0) inUso.splice(i, 1);
  inUso.push(n);
  while (inUso.length > TEXTURE_MAX) {
    const k = inUso.findIndex((v) => v !== base && v !== ramo);
    const v = inUso.splice(k, 1)[0]; gl.deleteTexture(v.tex); v.tex = null; v.attesa = null;
  }
}
function carica(n) {
  if (n.tex) { usa(n); return Promise.resolve(n); }
  if (!n.attesa) {
    const g = generazione;
    n.attesa = fetch(`static/img/${n.id}.jpg`)
      .then((r) => { if (!r.ok) throw new Error(); return r.blob(); })
      .then((b) => createImageBitmap(b))
      .then((im) => {
        if (g !== generazione) return n;            // contesto grafico perso nel frattempo
        n.tex = creaTexture(im); im.close(); usa(n); return n;
      })
      .catch(() => { n.attesa = null; throw new Error("Immagine non disponibile: " + n.nome); });
  }
  return n.attesa;
}

/* ---------- WebGL ---------- */
let gl, pFoto, pPolvere, generazione = 0;
const VS_FOTO = `#version 300 es
in vec2 p; uniform vec4 r; uniform vec2 schermo; out vec2 uv;
void main(){ uv = p; vec2 q = (r.xy + p * r.zw) / schermo * 2. - 1.; gl_Position = vec4(q.x, -q.y, 0, 1); }`;
const FS_FOTO = `#version 300 es
precision highp float;
in vec2 uv; uniform sampler2D foto; uniform vec3 alfa; uniform float luce; uniform vec4 vista; uniform float rapp; out vec4 o;
// alfa: x = sfumatura tonda, y = sfumatura larga, z = immagine intera. vista: centro e meta' della parte visibile
void main(){
  vec2 d = abs(uv - vista.xy) / vista.zw;
  float tondo = 1. - smoothstep(.12, 1., length((uv - vista.xy) / vista.zw * vec2(max(rapp, 1.), max(1. / rapp, 1.))));
  vec2 b = 1. - smoothstep(.5, 1., d);
  float a = max(max(tondo * alfa.x, b.x * b.y * alfa.y), alfa.z);
  o = vec4(texture(foto, uv).rgb * a, a * (1. - luce));
}`;
const VS_POLVERE = `#version 300 es
in vec3 p; uniform vec2 schermo; out float a;
void main(){ a = p.z; vec2 q = p.xy / schermo * 2. - 1.; gl_Position = vec4(q.x, -q.y, 0, 1); }`;
const FS_POLVERE = `#version 300 es
precision mediump float; in float a; out vec4 o; void main(){ o = vec4(vec3(.91, .925, 1.) * a, 0.); }`;

function programma(vs, fs) {
  const p = gl.createProgram();
  for (const [tipo, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error("shader: " + gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p);
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  const buf = gl.createBuffer(), vao = gl.createVertexArray();
  return { p, u, buf, vao };
}
function preparaGL() {
  gl = gl || tela.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("la grafica 3D del browser non è disponibile. Se prima funzionava, chiudi e riapri il browser.");
  generazione++;
  for (const n of tappe) { n.tex = null; n.attesa = null; }
  inUso.length = 0;
  pFoto = programma(VS_FOTO, FS_FOTO); pPolvere = programma(VS_POLVERE, FS_POLVERE);
  gl.bindVertexArray(pFoto.vao); gl.bindBuffer(gl.ARRAY_BUFFER, pFoto.buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(pPolvere.vao); gl.bindBuffer(gl.ARRAY_BUFFER, pPolvere.buf);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 1);
}
function creaTexture(im) {
  const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return x;
}
function posa(n, x, y, w, h, alfa, luce) {
  const r = riposo(n), u = pFoto.u;
  const vw = Math.min(1, W * 1.13 / r.w) / 2, vh = Math.min(1, H * 1.13 / r.h) / 2;
  gl.bindTexture(gl.TEXTURE_2D, n.tex);
  gl.uniform4f(u.r, x, y, w, h); gl.uniform2f(u.schermo, W, H); gl.uniform3f(u.alfa, ...alfa); gl.uniform1f(u.luce, luce ? 1 : 0);
  gl.uniform4f(u.vista, r.cx, r.cy, vw, vh); gl.uniform1f(u.rapp, (vw * r.w) / (vh * r.h));
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

/* Dimensioni e centro dell'immagine quando la tappa e' ferma a tutto schermo. */
function riposo(n) {
  if (n.rip && n.rip.W === W && n.rip.H === H) return n.rip;
  const iw = n.crediti.w, ih = n.crediti.h;
  let k = n.adatta === "intera" ? Math.min(W / iw, H / ih) * .96 : Math.max(W / iw, H / ih) * 1.13;
  const w = iw * k, h = ih * k;
  // su schermi stretti sposta il centro per tenere in vista il prossimo bersaglio
  const centro = (b, lato, schermo) => {
    if (lato <= schermo) return .5;
    const gioco = .5 - schermo / 2 / lato - .05, serve = .3 * schermo / lato;
    return limita(limita(.5, b - serve, b + serve), .5 - Math.max(0, gioco), .5 + Math.max(0, gioco));
  };
  const b = n.fuoco || (n.seguente ? n.seguente.bersaglio : [.5, .5]);
  return (n.rip = { W, H, w, h, cx: centro(b[0], w, W), cy: centro(b[1], h, H) });
}

/* ---------- geometria di un tratto ---------- */
const decadi = (n) => Math.max(.5, Math.log10(n.genitore.larghezza / n.larghezza));
const rapporto = (n) => n.ingrandimento || limita(5 + decadi(n) * 3, 7, 20);
const passi = (n) => limita(4 + decadi(n) * 2.6, 6, 15);     // scatti di rotella per percorrerlo

function camera() {
  const r = riposo(base);
  if (!ramo) return { r, z: 1, x: 0, y: 0, R: 1 };
  const R = rapporto(ramo), z = R ** t;
  let px = (ramo.bersaglio[0] - r.cx) * r.w, py = (ramo.bersaglio[1] - r.cy) * r.h;
  if (ramo.ingrandimento) {                          // sugli schermi stretti il figlio puo' essere decentrato: le due immagini devono comunque combaciare
    const q = riposo(ramo); px += (q.cx - .5) * q.w / R; py += (q.cy - .5) * q.h / R;
  }
  const f = (1 - 1 / z) / (1 - 1 / R);
  return { r, z, x: px * f, y: py * f, R, px, py };
}

/* ---------- disegno ---------- */
const stelle = Array.from({ length: 260 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * .95 + .05 }));

function disegna(dt) {
  gl.viewport(0, 0, tela.width, tela.height); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(pFoto.p); gl.bindVertexArray(pFoto.vao);
  const cam = camera(), cx = W / 2 + spost, ox = cx + par.x, oy = H / 2 + par.y;
  const { r, z } = cam, c = ramo && ramo.tex && t > .02, luce = c && ramo.crediti.scura;
  if (base.tex) posa(base, ox + (-r.cx * r.w - cam.x) * z, oy + (-r.cy * r.h - cam.y) * z, r.w * z, r.h * z, [0, 0, luce ? 1 - liscio(.4, .93, t) : 1]);
  if (c) {
    const q = riposo(ramo), k = z / cam.R;
    const x = cx + par.x * 1.6 * (1 - t) + par.x * t + (cam.px - cam.x) * z - q.cx * q.w * k;
    const y = H / 2 + par.y * 1.6 * (1 - t) + par.y * t + (cam.py - cam.y) * z - q.cy * q.h * k;
    const alfa = !luce ? [liscio(.28, .6, t), liscio(.55, .85, t), liscio(.945, .985, t)]    // alla fine i bordi sono gia' fuori dallo schermo
      : ramo.adatta === "intera" ? [0, 0, liscio(.28, .75, t)]
      : [0, liscio(.28, .75, t), liscio(.92, .98, t)];
    posa(ramo, x, y, q.w * k, q.h * k, alfa, luce);
  }
  polvere(dt);
}

/* Pulviscolo visibile solo in movimento: da' profondita' senza aggiungere stelle finte alle foto ferme. */
const punti = new Float32Array(stelle.length * 18);
function polvere(dt) {
  const forza = calma.matches ? 0 : limita(Math.abs(velocita) * 1.5, 0, .75);
  if (forza < .02) return;
  const d = Math.max(W, H) * .25; let i = 0;
  for (const s of stelle) {
    const z0 = s.z;
    s.z -= velocita * dt * .55;
    if (s.z < .04 || s.z > 1) { s.z = s.z < .04 ? 1 : .05; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; continue; }
    const x0 = W / 2 + s.x * d / z0, y0 = H / 2 + s.y * d / z0, x1 = W / 2 + s.x * d / s.z, y1 = H / 2 + s.y * d / s.z;
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, g = (.5 + (1 - s.z) * 1.4) / 2, nx = -(y1 - y0) / l * g, ny = (x1 - x0) / l * g;
    const a = forza * (1 - s.z), e = Math.max(1, g * 2 / l), xe = x0 + (x1 - x0) * e, ye = y0 + (y1 - y0) * e;
    for (const [px, py] of [[x0 + nx, y0 + ny], [x0 - nx, y0 - ny], [xe + nx, ye + ny], [xe + nx, ye + ny], [x0 - nx, y0 - ny], [xe - nx, ye - ny]]) { punti[i++] = px; punti[i++] = py; punti[i++] = a; }
  }
  gl.useProgram(pPolvere.p); gl.bindVertexArray(pPolvere.vao); gl.bindBuffer(gl.ARRAY_BUFFER, pPolvere.buf);
  gl.bufferData(gl.ARRAY_BUFFER, punti.subarray(0, i), gl.DYNAMIC_DRAW);
  gl.uniform2f(pPolvere.u.schermo, W, H); gl.drawArrays(gl.TRIANGLES, 0, i / 3);
}

/* ---------- indicatori ---------- */
function creaSegni() {
  const box = $("#indicatori"); box.textContent = "";
  base.segni = base.figli.map((n) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "segno" + (n.principale ? " principale" : "") + (n.etichetta === "sotto" ? " sotto" : "");
    const s = document.createElement("span");
    if (n.principale) { const m = document.createElement("small"); m.textContent = "Prossima tappa"; s.append(m); }
    s.append(n.nome); b.append(s);
    b.onclick = () => viaggia(n);
    box.append(b);
    return { n, b, largo: s.offsetWidth };
  });
}
function posizioni() {
  const cam = camera();
  return base.segni.map((s) => ({
    ...s,
    x: W / 2 + spost + par.x + ((s.n.bersaglio[0] - cam.r.cx) * cam.r.w - cam.x) * cam.z,
    y: H / 2 + par.y + ((s.n.bersaglio[1] - cam.r.cy) * cam.r.h - cam.y) * cam.z,
  }));
}
function aggiornaSegni() {
  const mirato = t < .02 ? puntato() : ramo;
  if (mirato && !mirato.tex && topo.dentro && !volo) carica(mirato).catch(() => {});
  const sx = enc.aperta ? larghezzaVoce() : 0, pan = opz.proporzioni ? $("#proporzioni") : null, basso = pan && pan.offsetTop > 0;
  const dx = W - (pan && !basso ? pan.offsetWidth : 0), fondo = basso ? pan.offsetTop - 16 : H - 70;   // sul telefono il pannello occupa la parte bassa
  const messe = [];                                 // etichette gia' disposte, per non sovrapporle
  for (const p of posizioni().sort((a, b) => !!b.n.principale - !!a.n.principale)) {
    const mostra = p.n.principale ? opz.prossima : opz.deviazioni;
    const dentro = p.x > sx + 12 && p.x < dx - 12 && p.y > 12 && p.y < fondo - (basso && p.n.etichetta === "sotto" ? 54 : 0);
    const a = (mostra && dentro) ? 1 - liscio(.12, .4, t) : 0;
    p.b.style.opacity = a;
    p.b.style.visibility = a < .05 ? "hidden" : "visible";
    p.b.style.transform = `translate(${p.x}px,${p.y}px)`;
    const vuole = p.x + p.largo + 64 > dx || (p.n.etichetta === "sinistra" && p.x - p.largo - 64 > sx);
    let scelta = { sin: vuole, dx: 0, dy: 0 };
    if (a > .05) {
      const alto = p.n.principale ? 24 : 14, via = p.n.principale ? 52 : 38, sotto = p.n.etichetta === "sotto";
      const libero = (r) => messe.every((m) => r[1] < m[0] || r[0] > m[1] || r[3] < m[2] || r[2] > m[3]);
      // prova un lato e un'altezza; se il testo esce dal bordo lo riporta dentro, ma solo se non copre il cerchio
      const prova = (sin, dy) => {
        let x = sotto ? p.x - p.largo / 2 : sin ? p.x - via - p.largo : p.x + via;
        const y = p.y + (sotto ? 56 : dy), sposta = limita(x, sx + 6, Math.max(sx + 6, dx - 6 - p.largo)) - x;
        x += sposta;
        return { sin, dy, dx: sposta, riq: [x, x + p.largo, y - alto, y + alto], ok: sotto || !sposta || Math.abs(dy) >= alto + 16 };
      };
      const prove = sotto ? [prova(false, 0)] : [0, 18, -18, 32, -32, 44, -44, 60, -60, 76].flatMap((d) => [prova(vuole, d), prova(!vuole, d)]);
      scelta = prove.find((q) => q.ok && libero(q.riq)) || prove.find((q) => q.ok) || prove[0];
      messe.push(scelta.riq, [p.x - 12, p.x + 12, p.y - 12, p.y + 12]);
    }
    const sin = scelta.sin;
    p.b.style.setProperty("--dx", scelta.dx + "px"); p.b.style.setProperty("--dy", scelta.dy + "px");
    p.b.classList.toggle("sinistra", sin);
    p.b.classList.toggle("mirato", p.n === mirato && topo.dentro);
  }
}
/* La rotella porta verso la deviazione sotto il puntatore, altrimenti verso la prossima tappa. */
function puntato() {
  if (!base.figli.length) return null;
  if (topo.dentro && opz.deviazioni) {
    let m = null, dm = 90;
    for (const p of posizioni()) { const d = Math.hypot(p.x - topo.x, p.y - topo.y); if (!p.n.principale && d < dm) { dm = d; m = p.n; } }
    if (m) return m;
  }
  return unica(base);
}

/* ---------- movimento ---------- */
/* Dove porta la rotella senza puntare niente: la prossima tappa, o l'unica meta che c'e'. */
const unica = (n) => n.seguente || (n.figli.length === 1 ? n.figli[0] : null);
function scendiA(n) { base = n; ramo = unica(n); arrivo(); }
function arrivo() {
  creaSegni();
  if (!volo) precarica();
}
/* Tiene pronte le immagini raggiungibili dal punto in cui ci si trova, la prossima tappa per prima. */
async function precarica() {
  const qui = base;
  for (const n of [base, base.seguente, base.genitore, base.seguente?.seguente, ...base.figli].filter(Boolean).slice(0, TEXTURE_MAX - 1)) {
    if (base !== qui || volo) return;
    if (n.tex) { usa(n); continue; }
    await carica(n).catch(() => {});
    await new Promise((r) => setTimeout(r, 120));   // una alla volta, per non bloccare le schede grafiche piu' deboli
  }
}
function spingi(q) {                       // q > 0 avvicina
  if (volo) { volo = null; tVoluto = t; }
  ultimoInput = performance.now();
  if (t < .02 && q > 0) ramo = puntato();
  if (q > 0 && !ramo) return;
  tVoluto += q / (ramo ? passi(ramo) : 8);
  if (q < 0 && !base.genitore) tVoluto = Math.max(0, tVoluto);
  tVoluto = limita(tVoluto, -1, 1.6);
}
/* Passa al tratto successivo o precedente quando t esce da [0, 1]. */
function normalizza() {
  while (t >= 1 && ramo) {
    if (!ramo.tex) { carica(ramo).catch(() => {}); t = tVoluto = .999; return; }
    scendiA(ramo); t -= 1; tVoluto -= 1;
    if (!ramo) { t = tVoluto = 0; }
  }
  while (t < 0) {
    if (!base.genitore) { t = tVoluto = 0; return; }
    if (!base.genitore.tex) { carica(base.genitore).catch(() => {}); t = 0; tVoluto = 0; return; }
    const f = base; base = f.genitore; arrivo(); ramo = f; t += 1; tVoluto += 1;
  }
}
function antenati(n) { const l = []; for (; n; n = n.genitore) l.push(n); return l; }

/* Salto: ripercorre tutte le tappe intermedie, cosi' le distanze restano percepibili. */
async function viaggia(dest) {
  const su = antenati(dest), giu = [];
  if (dest === base && t < .005) return;
  let nodo = base;
  const tratti = [];
  const versoRamo = ramo && su.includes(ramo);
  if (t > 0 && !versoRamo) tratti.push({ f: ramo, da: t, a: 0 });
  while (!su.includes(nodo)) { tratti.push({ f: nodo, da: 1, a: 0 }); nodo = nodo.genitore; }
  for (const n of su) { if (n === nodo) break; giu.unshift(n); }
  giu.forEach((n, i) => tratti.push({ f: n, da: i === 0 && versoRamo ? t : 0, a: 1 }));
  if (!tratti.length) return;
  const gettone = (volo = { tratti: [], s: 0 });
  try { await Promise.all(tratti.slice(0, 2).flatMap((x) => [carica(x.f), carica(x.f.genitore)])); }
  catch (e) { volo = null; avvisa(e.message); return; }
  if (volo !== gettone) return;
  const n = tratti.length;
  Object.assign(gettone, { tratti, dest, inizio: performance.now(), ora: performance.now(), durata: calma.matches ? 250 : limita(1500 + n * 620, 2100, 8500) });
}
function avanzaVolo(ora) {
  if (!volo.tratti.length) return;
  const p = limita((ora - volo.inizio) / volo.durata, 0, 1);
  const e = p < .5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
  const s = e * volo.tratti.length, i = Math.min(volo.tratti.length - 1, Math.floor(s));
  const x = volo.tratti[i];
  for (const y of volo.tratti.slice(i, i + 4)) for (const n of [y.f, y.f.genitore]) if (!n.tex) carica(n).catch(() => {});
  if (!x.f.tex || !x.f.genitore.tex) { volo.inizio += ora - volo.ora; volo.ora = ora; return; }   // aspetta la foto
  volo.ora = ora;
  if (base !== x.f.genitore) { base = x.f.genitore; arrivo(); }
  ramo = x.f; t = tVoluto = x.da + (x.a - x.da) * (s - i);
  if (p >= 1) {
    const d = volo.dest; volo = null; t = tVoluto = 0;
    scendiA(d);
  }
}

/* ---------- testi e scala ---------- */
const nf = (v, c) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: c, useGrouping: "always" }).format(v);
function numero(v) {                       // 93e9 -> "93 miliardi"
  if (v >= 1e15) return numero(v / 1e9) + " di miliardi";
  if (v >= 1e9) return nf(+(v / 1e9).toPrecision(2), 1) + (v / 1e9 >= .95 && v / 1e9 < 1.05 ? " miliardo" : " miliardi");
  if (v >= 1e6) return nf(+(v / 1e6).toPrecision(2), 1) + (v / 1e6 < 1.05 ? " milione" : " milioni");
  return nf(+v.toPrecision(2), v < 1 ? 9 : 1);
}
const SOGLIA_AL = 4.5e-6 * AL;                      // sotto, i chilometri si leggono meglio
const di = (v) => (v >= .95e6 ? " di " : " ");
function distanza(m) {
  if (m >= SOGLIA_AL) return numero(m / AL) + di(m / AL) + "anni luce";
  if (m < 1e3) return numero(m) + " metri";
  return numero(m / 1e3) + di(m / 1e3) + "km";
}
function durata(s) {
  if (s < 1) return s < .1 ? "meno di un decimo di secondo" : nf(s, 1) + " secondi";
  for (const [q, uno, tanti] of [[31557600, "anno", "anni"], [86400, "giorno", "giorni"], [3600, "ora", "ore"], [60, "minuto", "minuti"], [1, "secondo", "secondi"]])
    if (s >= q) { const v = numero(s / q); return v + di(s / q) + (v === "1" ? uno : tanti); }
}
/* Quanto e' lontana dalla Terra la meta. Le tappe principali contengono la Terra: vale la distanza del bordo. */
function luce(m) {                         // in anni luce o, da vicino, in ore, minuti e secondi luce
  if (m >= .1 * AL) return distanza(m);
  return m >= .1 * C ? durata(m / C) + " luce" : distanza(m);
}
function lontananza(m) {
  const n = tappaOra(), d = n.lontano;
  if (typeof d === "string") return d;
  if (d) return Array.isArray(d) ? `${d[1]} ${luce(d[0])}` : luce(d);
  if (n === meta && m <= meta.larghezza * 1.01) return "nessuna: sei arrivato";
  return "fino a " + (n === radice && t < .02 ? "46,5 miliardi di anni luce" : luce(m / 2));
}
function grandezzaTerra(m) {
  const px = TERRA / m * Math.min(W, riposo(base).w);
  if (px > 2 * W) return numero(px / W) + di(px / W) + "volte più larga dello schermo";
  if (px >= 1) return px >= 10 ? `larga ${nf(px, 0)} pixel` : `larga ${nf(px, 1)} pixel`;
  let v = 1 / px; const parti = [];
  while (v >= 1e9) { v /= 1e9; parti.push("miliardi"); }
  if (v >= 1e6) { v /= 1e6; parti.unshift("milioni"); }
  const cima = v >= 1000 ? nf(+v.toPrecision(2), 0) : nf(+v.toPrecision(2), 1);
  if (cima === "1" && parti.length) parti[0] = parti[0].replace("miliardi", "miliardo").replace("milioni", "milione");
  return cima + (parti.length ? " " + parti.join(" di ") + " di volte" : " volte") + " più piccola di un pixel";
}
const larghezzaOra = () => {
  const visibile = (n) => n.larghezza * Math.min(1, W / riposo(n).w);
  const a = Math.log(visibile(base));
  return Math.exp(ramo ? a + (Math.log(visibile(ramo)) - a) * t : a);
};
let testiPrima = "";
function aggiornaScala() {
  const m = larghezzaOra();
  const z = radice.larghezza / m, tutto = z < 1.05;
  const v = [distanza(m), lontananza(m), grandezzaTerra(m), tutto ? "l'intero universo osservabile" : `${numero(z)}${di(z)}volte più piccolo`];
  if (v.join() !== testiPrima) {
    testiPrima = v.join();
    $("#s-largo").textContent = v[0]; $("#s-lontano").textContent = v[1]; $("#s-terra").textContent = v[2];
    const b = document.createElement("b"); b.textContent = v[3];
    $("#s-quale").textContent = tutto ? "Questo è" : "Questo è uno spazio"; $("#s-volte").replaceChildren(b, tutto ? "" : " dell'intero\u00a0universo");
  }
  if (opz.proporzioni) proporzioni(m);
}

/* ---------- barra delle proporzioni ----------
   L'asse di tutto il viaggio: a ogni tacca, con la sua misura, lo spazio e' dieci volte piu' piccolo. In giallo la
   strada percorsa. I nomi sono pochi; vicino al puntatore l'asse si dilata come sotto una lente e mostra gli altri. */
const prop = { chiave: "", voci: [], vicino: null };
const lente = { y: 0, forza: 0, voluta: 0 };
const pTela = $("#pr-tela"), ptx = pTela.getContext("2d"), pCorpo = $("#pr-corpo");
const LENTE = { raggio: 170, potenza: 3, nomi: 9 };
const K_AL = 11;                                    // da qui in su le tacche sono in anni luce, come le misure a sinistra; sotto in km
function misuraTacca(k) {
  const parti = (e) => { const [q, u] = e >= 9 ? [e - 9, " mld"] : e >= 6 ? [e - 6, " mln"] : [e, ""]; return nf(10 ** q, 0) + u; };
  if (k >= K_AL) return (k < 16 ? nf(10 ** (k - 16), 9) : parti(k - 16)) + (k === 16 ? " anno luce" : " anni luce");
  return k >= 3 ? parti(k - 3) + " km" : nf(10 ** k, 0) + (k ? " metri" : " metro");
}
const taccaY = (k) => Math.log10(k >= K_AL ? AL * 10 ** (k - 16) : 10 ** k);
function preparaProporzioni(alto) {
  const cima = Math.log10(radice.larghezza), fondo = Math.min(...tappe.map((n) => Math.log10(n.larghezza)));
  prop.y = (lg) => 8 + (cima - lg) / (cima - fondo) * (alto - 16);
  prop.voci = tappe.filter((n) => n.principale || n.genitore === base || n === base || n === base.genitore).map((n) => ({ n, y: prop.y(Math.log10(n.larghezza)) })).sort((a, b) => a.y - b.y);
  $("#pr-nomi").replaceChildren(...prop.voci.map((v) => {
    const b = v.b = document.createElement("button"); b.type = "button"; b.textContent = v.n.nome; b.title = distanza(v.n.larghezza);
    b.className = (v.n.principale ? "" : "dev") + (v.n === base ? " qui" : "");
    b.onclick = (e) => { e.stopPropagation(); viaggia(v.n); };
    b.onfocus = () => { if (b.matches(":focus-visible")) { lente.y = v.y; lente.voluta = 1; } };
    b.onblur = () => { if (!pCorpo.matches(":hover")) lente.voluta = 0; };
    return b;
  }));
  for (const v of prop.voci) v.largo = v.b.offsetWidth;
}
/* Dilata le distanze attorno al puntatore e le stringe ai margini della lente. */
function sottoLente(y, h) {
  const d = y - lente.y, R = Math.min(LENTE.raggio, d < 0 ? lente.y - 8 : h - 8 - lente.y);
  if (!lente.forza || R <= 0 || Math.abs(d) >= R) return y;
  const u = Math.abs(d) / R, m = LENTE.potenza * lente.forza;
  return lente.y + Math.sign(d) * R * (m + 1) * u / (m * u + 1);
}
function disponiNomi(h, stretta) {
  const prossima = unica(base), max = LENTE.nomi;
  const vicini = lente.forza > .02 ? [...prop.voci].sort((a, b) => Math.abs(a.y - lente.y) - Math.abs(b.y - lente.y)).slice(0, max) : [];
  prop.vicino = vicini[0] || null;
  let vis = [];
  for (const v of prop.voci) {
    v.p = sottoLente(v.y, h);
    const fisso = v.n === radice || v.n === meta || v.n === base || v.n === prossima;
    const l = vicini.includes(v) ? lente.forza * limita(1.15 - Math.abs(v.p - lente.y) / LENTE.raggio, 0, 1) : 0;
    v.peso = Math.max(l, fisso ? 1 - .55 * lente.forza : 0);
    v.scala = 1 + Math.min(.3, Math.max(0, stretta / v.largo - 1)) * l * l;
    if (v.peso > .04) vis.push(v); else v.e = undefined;
  }
  if (vis.length) {                                  // distanzia i nomi a partire da quello che conta di piu'
    const passo = (a, b) => 9 * (a.scala + b.scala);
    const c = Math.max(0, vis.indexOf(prop.vicino || vis.find((v) => v.n === base)));
    vis.forEach((v) => { v.v = v.p; });
    for (let i = c + 1; i < vis.length; i++) vis[i].v = Math.max(vis[i].p, vis[i - 1].v + passo(vis[i], vis[i - 1]));
    for (let i = c - 1; i >= 0; i--) vis[i].v = Math.min(vis[i].p, vis[i + 1].v - passo(vis[i], vis[i + 1]));
    for (let i = vis.length - 1, lim = h - 8; i >= 0; i--) { vis[i].v = Math.min(vis[i].v, lim); if (i) lim = vis[i].v - passo(vis[i], vis[i - 1]); }
    for (let i = 0, lim = 8; i < vis.length; i++) { vis[i].v = Math.max(vis[i].v, lim); if (i < vis.length - 1) lim = vis[i].v + passo(vis[i], vis[i + 1]); }
  }
  let fermo = true;
  for (const v of prop.voci) {
    const s = v.b.style;
    if (v.peso <= .04) { s.opacity = 0; s.pointerEvents = "none"; v.b.classList.remove("vicino"); continue; }
    if (v.e === undefined || calma.matches) v.e = v.v;
    v.e += (v.v - v.e) * .3; if (Math.abs(v.v - v.e) < .2) v.e = v.v; else fermo = false;
    s.opacity = v.peso; s.pointerEvents = "auto"; s.transform = `translateY(${v.e - 9}px) scale(${v.scala})`;
    v.b.classList.toggle("vicino", v === prop.vicino && lente.voluta > 0);
  }
  return fermo;
}
function proporzioni(m) {
  const w = pTela.clientWidth, h = pTela.clientHeight;
  if (!w || !h) return;
  lente.forza += (lente.voluta - lente.forza) * (calma.matches ? 1 : .2); if (Math.abs(lente.voluta - lente.forza) < .01) lente.forza = lente.voluta;
  const lg = Math.log10(m), statica = [base.id, w, h, dpr].join(), chiave = [statica, lg.toFixed(5), ramo?.id, lente.forza.toFixed(3), lente.forza ? lente.y.toFixed(1) : ""].join();
  if (chiave === prop.chiave) return;
  if (statica !== prop.statica || !prop.chiave) { preparaProporzioni(h); prop.statica = statica; }
  if (pTela.width !== Math.round(w * dpr) || pTela.height !== Math.round(h * dpr)) { pTela.width = Math.round(w * dpr); pTela.height = Math.round(h * dpr); }
  const c = ptx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  const piccolo = w < 260, ax = w - (piccolo ? 78 : 106), y = (l) => sottoLente(prop.y(l), h), yq = y(lg);
  prop.chiave = disponiNomi(h, ax - 14) ? chiave : "in moto";
  // asse e strada percorsa
  c.fillStyle = "rgba(245,242,234,.28)"; c.fillRect(ax, 8, 1.5, h - 16);
  c.fillStyle = "#ffd873"; c.fillRect(ax - 1, 8, 3.5, Math.max(0, yq - 8));
  // tacche con le misure: poche a riposo, tutte sotto la lente
  const tacche = [];
  for (let k = 26; k >= 0; k--) { const l = taccaY(k); if (prop.y(l) >= 7 && prop.y(l) <= h - 7) tacche.push({ k, y: y(l) }); }
  const scritte = [];
  c.font = `350 ${piccolo ? 10 : 11}px ${getComputedStyle(document.body).fontFamily}`; c.textBaseline = "middle";
  const tondo = (k) => ((k >= K_AL ? k - 16 : k) % 3 === 0 ? 0 : 1);
  for (const x of [...tacche].sort((a, b) => (lente.forza > .5 ? Math.abs(a.y - lente.y) - Math.abs(b.y - lente.y) : tondo(a.k) - tondo(b.k) || a.y - b.y)))
    if (scritte.every((s) => Math.abs(s.y - x.y) >= (lente.forza > .5 && Math.abs(x.y - lente.y) < LENTE.raggio ? 15 : 34))) scritte.push(x);
  for (const x of tacche) {
    const passata = x.y <= yq + .5, scritta = scritte.includes(x);
    c.fillStyle = passata ? "rgba(255,216,115,.9)" : "rgba(245,242,234,.74)";
    c.fillRect(ax, x.y - .5, scritta ? 9 : 5, 1);
    if (scritta) {
      const testo = piccolo ? misuraTacca(x.k).replace(/ann[oi] luce/, "a.l.") : misuraTacca(x.k);
      c.strokeStyle = "rgba(8,10,16,.8)"; c.lineWidth = 3; c.lineJoin = "round"; c.strokeText(testo, ax + 18, x.y + .5);   // leggibile anche su immagini chiare
      c.fillText(testo, ax + 18, x.y + .5);
    }
  }
  // nomi: un filo e un pallino sull'asse
  for (const n of prop.voci) {
    const mostra = n.peso > .04;
    if (!n.n.principale && !mostra) continue;
    const colore = n.n.principale ? (n.p <= yq + .5 ? "#ffd873" : "#f5f2ea") : "#9bd6ff";
    if (mostra) { c.globalAlpha = n.peso * .6; c.strokeStyle = colore; c.lineWidth = 1; c.beginPath(); c.moveTo(ax - 18, n.e); c.lineTo(ax - 4, n.p); c.stroke(); }
    c.globalAlpha = mostra ? Math.max(.5, n.peso) : .5; c.fillStyle = colore; c.beginPath(); c.arc(ax + .75, n.p, n === prop.vicino ? 4 : 2.5, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  c.fillStyle = "#ffd873"; c.beginPath(); c.moveTo(ax + 4, yq); c.lineTo(ax + 14, yq - 6); c.lineTo(ax + 14, yq + 6); c.fill();
}
function puntaLente(e) { lente.y = limita(e.clientY - pCorpo.getBoundingClientRect().top, 8, pCorpo.clientHeight - 8); lente.voluta = 1; }
pCorpo.addEventListener("pointermove", puntaLente);
pCorpo.addEventListener("pointerdown", puntaLente);
pCorpo.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") lente.voluta = 0; });   // col dito i nomi restano, per poterli toccare
pCorpo.addEventListener("click", () => { if (prop.vicino) viaggia(prop.vicino.n); });

/* ---------- Wikipedia nel pannello laterale ---------- */
const enc = { aperta: false, storia: [], ora: "" };
const larghezzaVoce = () => $("#enciclopedia").offsetWidth;
const titoloDi = (url) => decodeURIComponent(new URL(url, "https://it.wikipedia.org").pathname.replace("/wiki/", "")).replaceAll("_", " ");
const urlVoce = (titolo) => "https://it.wikipedia.org/wiki/" + encodeURIComponent(titolo.replaceAll(" ", "_"));
async function apriVoce(titolo, daCapo = false) {
  if (enc.aperta && titolo === enc.ora && daCapo) return;
  if (daCapo) enc.storia = [];
  else if (enc.ora) enc.storia.push([enc.ora, $("#e-voce").scrollTop]);
  if (!enc.aperta) { enc.aperta = true; $("#enciclopedia").hidden = false; document.body.classList.add("voce"); if (innerWidth < 820) chiudiPannelli(); }
  await caricaVoce(titolo);
}
const lette = new Map();                            // voci già aperte: tornare indietro è immediato
/* Il testo di una voce di Wikipedia in italiano. componiVoce lo ripulisce prima di mostrarlo. */
async function prendiVoce(titolo) {
  if (lette.has(titolo)) return lette.get(titolo);
  const q = new URLSearchParams({ action: "parse", page: titolo, redirects: 1, mobileformat: 1, prop: "text", disableeditsection: 1,
    format: "json", formatversion: 2, origin: "*", maxage: 86400, smaxage: 86400 });
  let r, d;
  try { r = await fetch("https://it.wikipedia.org/w/api.php?" + q, { referrerPolicy: "no-referrer", signal: AbortSignal.timeout?.(20000) }); }
  catch { throw new Error("Non riesco a raggiungere Wikipedia. Controlla la connessione."); }
  if (r.status === 429) throw new Error("Wikipedia chiede di aspettare qualche secondo.");
  if (!r.ok) throw new Error(`Wikipedia ha risposto con un errore (${r.status}).`);
  try { d = await r.json(); } catch { throw new Error("La risposta di Wikipedia si è interrotta."); }
  if (!d.parse) throw new Error("Questa voce non esiste su Wikipedia in italiano.");
  const voce = { titolo: d.parse.title, html: d.parse.text };
  lette.set(titolo, voce);
  return voce;
}
async function caricaVoce(titolo, scorri = 0) {
  enc.ora = titolo;
  const v = $("#e-voce"), stato = (...x) => { const p = document.createElement("p"); p.className = "stato"; p.append(...x); v.replaceChildren(p); };
  $("#e-indietro").hidden = !enc.storia.length; $("#e-apri").href = urlVoce(titolo);
  const lento = setTimeout(() => stato("Apro la voce…"), 150);
  try {
    const d = await prendiVoce(titolo);
    if (titolo !== enc.ora) return;
    componiVoce(v, d); v.scrollTop = scorri;
  } catch (e) {
    if (titolo !== enc.ora) return;
    clearTimeout(lento);
    const b = document.createElement("button"); b.type = "button"; b.textContent = "Riprova"; b.onclick = () => caricaVoce(titolo);
    stato(e.message, b);
  } finally { clearTimeout(lento); }
}
function chiudiVoce() {
  if (!enc.aperta) return;
  clearTimeout(enc.attesa);
  enc.aperta = false; enc.ora = ""; enc.storia = []; $("#enciclopedia").hidden = true; document.body.classList.remove("voce");
}
/* Ricostruisce la voce copiando solo elementi e attributi conosciuti: niente script, stili o moduli. */
const TAG_OK = new Set("P H2 H3 H4 UL OL LI DL DT DD A B I EM STRONG SUB SUP BR SMALL TABLE THEAD TBODY TR TH TD CAPTION FIGURE FIGCAPTION IMG BLOCKQUOTE".split(" "));
const DA_TOGLIERE = "style, script, link, meta, input, label, math, .reference, .toc, .noprint, .navbox, .mw-references-wrap, .mw-empty-elt, .metadata, .ambox, .avviso, audio, video, .noviewer";
const ULTIME_SEZIONI = /^(note|bibliografia|voci correlate|altri progetti|collegamenti esterni|annotazioni|esplicative|fonti)$/i;
function copiaPulita(da, a) {
  for (const x of da.childNodes) {
    if (x.nodeType === 3) { a.append(x.data); continue; }
    if (x.nodeType !== 1 || x.style?.display === "none" && !x.classList.contains("mwe-math-mathml-a11y")) continue;
    if (!TAG_OK.has(x.tagName)) { copiaPulita(x, a); continue; }
    const y = document.createElement(x.tagName);
    for (const k of ["colspan", "rowspan"]) if (x.hasAttribute(k)) y.setAttribute(k, x.getAttribute(k));
    if (x.tagName === "IMG") {
      const u = new URL(x.getAttribute("src") || "", "https://it.wikipedia.org");
      if (u.protocol !== "https:" || !/\.wiki(m|p)edia\.org$/.test(u.hostname)) continue;
      y.src = u.href; y.alt = x.alt; y.loading = "lazy"; y.referrerPolicy = "no-referrer";
      if (x.width) y.width = x.width; if (x.height) y.height = x.height;
      if (/math/.test(x.className)) { y.className = "formula"; y.removeAttribute("width"); y.style.height = x.style.height; y.style.verticalAlign = x.style.verticalAlign; }
      else if (x.width <= 40 && /\.svg/.test(u.pathname)) y.className = "simbolo";
    }
    if (x.tagName === "A") {
      const u = new URL(x.getAttribute("href") || "#", "https://it.wikipedia.org/wiki/");
      if (x.classList.contains("new") || !/^https?:$/.test(u.protocol) || !x.getAttribute("href") || x.getAttribute("href")[0] === "#") { copiaPulita(x, a); continue; }
      y.href = u.href; y.target = "_blank"; y.rel = "noopener";
      if (u.hostname === "it.wikipedia.org" && u.pathname.startsWith("/wiki/") && !/:[^_]/.test(decodeURIComponent(u.pathname))) {
        y.onclick = (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); apriVoce(titoloDi(u.href)); };
      }
    }
    copiaPulita(x, y);
    if (x.tagName === "TABLE") { const d = document.createElement("div"); d.className = "tabella"; d.append(y); a.append(d); } else a.append(y);
  }
}
function componiVoce(v, d) {
  const doc = new DOMParser().parseFromString(d.html, "text/html"), corpo = doc.querySelector(".mw-parser-output") || doc.body;
  for (const x of corpo.querySelectorAll(DA_TOGLIERE)) x.remove();
  for (const h of corpo.querySelectorAll("h2")) if (ULTIME_SEZIONI.test(h.textContent.trim())) { let x = h.closest(".mw-heading") || h; while (x) { const s = x.nextSibling; x.remove(); x = s; } break; }
  const titolo = document.createElement("h1"); titolo.textContent = d.titolo;
  const parti = [titolo], dati = corpo.querySelector(".sinottico, .infobox");
  if (dati) {
    dati.remove();
    const foto = [...dati.querySelectorAll("img")].find((i) => i.width > 120);
    if (foto) { const f = document.createElement("figure"); const x = document.createElement("div"); x.append(foto.closest("a") || foto); copiaPulita(x, f); parti.push(f); }
  }
  const testo = document.createElement("div"); copiaPulita(corpo, testo);
  for (const x of testo.querySelectorAll("p, li, figure")) if (!x.textContent.trim() && !x.querySelector("img")) x.remove();
  const taglio = testo.querySelector("h2");
  const prima = document.createElement("div"); while (testo.firstChild && testo.firstChild !== taglio) prima.append(testo.firstChild);
  parti.push(prima);
  if (dati) {
    const det = document.createElement("details"), s = document.createElement("summary"); s.textContent = "Tutti i dati";
    det.append(s); copiaPulita({ childNodes: [dati] }, det); parti.push(det);
  }
  const lic = document.createElement("p"); lic.className = "licenza";
  const l = document.createElement("a"); l.href = "https://creativecommons.org/licenses/by-sa/4.0/deed.it"; l.target = "_blank"; l.rel = "noopener"; l.textContent = "CC BY-SA 4.0";
  lic.append("Testo degli autori di Wikipedia, licenza ", l, ". Note e bibliografia sono nella pagina originale.");
  v.replaceChildren(...parti, testo, lic);
}
$("#wiki").onclick = (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); apriVoce(titoloDi(e.currentTarget.href), true).then(() => $("#e-voce").focus({ preventScroll: true })); };
$("#e-chiudi").onclick = chiudiVoce;
$("#e-indietro").onclick = () => { const [titolo, scorri] = enc.storia.pop(); caricaVoce(titolo, scorri); };

function mostraScheda(n) {
  if (n === ultimaTappa) return;
  ultimaTappa = n;
  const s = $("#scheda"); s.classList.add("cambia");
  clearTimeout(mostraScheda.x);
  mostraScheda.x = setTimeout(() => {
    $("#nome").textContent = n.nome; $("#testo").textContent = n.testo; $("#nota").textContent = n.nota;
    $("#tipo").textContent = n.tipo; $("#wiki").href = n.wiki;
    const c = n.crediti;
    $("#crediti").replaceChildren(...[c, ...(c.altri || [])].flatMap((c, i) => {
      const a = document.createElement("a"), au = c.autore.length > 46 ? c.autore.slice(0, 44).trim() + "…" : c.autore;
      a.textContent = `${i ? "" : "Immagine: "}${au}, ${c.licenza === "Public domain" ? "pubblico dominio" : c.licenza}${c.modificata ? ", modificata" : ""}`;
      a.href = c.pagina; a.title = c.autore; a.target = "_blank"; a.rel = "noopener";
      return i ? [" e ", a] : [a];
    }));
    const r = $("#ritorno"); r.hidden = n.principale && n !== meta; r.classList.toggle("basso", n.figli.length > 0);
    if (n === meta) { r.textContent = "Torna al confine dell'universo"; r.onclick = () => viaggia(radice); }
    else if (n.genitore) { r.textContent = "Torna a " + n.genitore.nome; r.onclick = () => viaggia(n.genitore); }
    s.classList.remove("cambia");
  }, 180);
  if (enc.aperta) { clearTimeout(enc.attesa); enc.attesa = setTimeout(() => apriVoce(titoloDi(n.wiki), true), volo ? 1200 : 500); }
  $("#qui").textContent = n.nome;
  tela.style.cursor = n.figli.length ? "" : "zoom-out";
  for (const b of $("#elenco").querySelectorAll("button")) b.setAttribute("aria-current", b.dataset.id === n.id);
}
const tappaOra = () => (ramo && t > .62 ? ramo : base);

/* ---------- ciclo ---------- */
let prima = 0;
function ciclo(ora) {
  const dt = Math.min(.05, (ora - prima) / 1000 || .016); prima = ora;
  const t0 = t, b0 = base;
  if (volo) avanzaVolo(ora);
  else {
    // da fermi, si assesta sulla tappa se e' molto vicina
    if (ora - ultimoInput > 260 && !dita.size) { if (tVoluto > 0 && tVoluto < .1) tVoluto = 0; else if (tVoluto > .84 && tVoluto < 1) tVoluto = 1; }
    t += (tVoluto - t) * (1 - Math.exp(-dt * 7.5));
    if (Math.abs(tVoluto - t) < .0006) t = tVoluto;
    normalizza();
  }
  let d = t - t0; if (base !== b0) d += base.genitore === b0 ? 1 : b0.genitore === base ? -1 : 0;
  velocita += (limita(d / dt, -3, 3) - velocita) * .25;
  const mx = topo.dentro && !calma.matches ? 1 : 0;
  par.x += ((.5 - topo.x / W) * 22 * mx - par.x) * .06;
  par.y += ((.5 - topo.y / H) * 16 * mx - par.y) * .06;
  const lati = W > 1000 && enc.aperta ? (larghezzaVoce() - (opz.proporzioni ? $("#proporzioni").offsetWidth : 0)) / 2 : 0;
  spost += (lati - spost) * (calma.matches ? 1 : .14); if (Math.abs(lati - spost) < .3) spost = lati;
  // da fermi non si ridisegna: la scheda grafica resta libera
  const scena = [base.id, !!base.tex, ramo?.id, !!ramo?.tex, t.toFixed(5), spost.toFixed(1), par.x.toFixed(1), par.y.toFixed(1), generazione].join();
  if (scena !== disegnata || Math.abs(velocita) > .01) { disegnata = scena; disegna(dt); }
  muoviBarra(ora); aggiornaSegni(); aggiornaScala(); mostraScheda(tappaOra());
  requestAnimationFrame(ciclo);
}
let disegnata = "";                                 // l'ultima scena sullo schermo
function misura() {
  disegnata = "";
  W = Math.max(1, innerWidth); H = Math.max(1, innerHeight); dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (W * H)));
  tela.width = Math.round(W * dpr); tela.height = Math.round(H * dpr);
}
tela.addEventListener("webglcontextlost", (e) => e.preventDefault());
tela.addEventListener("webglcontextrestored", () => { preparaGL(); precarica(); });

/* ---------- comandi ---------- */
addEventListener("resize", misura);
const suComandi = (e) => e.target.closest(".pannello, dialog, #enciclopedia");
addEventListener("wheel", (e) => {
  if (suComandi(e)) return;
  e.preventDefault();
  const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? H : 1) * (e.ctrlKey ? 4 : 1);
  spingi(limita(-px, -240, 240) / 100);
}, { passive: false });

const dita = new Map(); let distPrima = 0;
tela.addEventListener("pointerdown", (e) => { chiudiPannelli(); lente.voluta = 0; if (e.pointerType !== "mouse") { dita.set(e.pointerId, [e.clientX, e.clientY]); tela.setPointerCapture(e.pointerId); topo = { x: e.clientX, y: e.clientY, dentro: false }; distPrima = 0; } });
addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") { topo = { x: e.clientX, y: e.clientY, dentro: true }; return; }
  const p = dita.get(e.pointerId); if (!p) return;
  if (dita.size === 1) spingi((p[1] - e.clientY) / 55);
  dita.set(e.pointerId, [e.clientX, e.clientY]);
  if (dita.size === 2) {
    const [a, b] = [...dita.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (distPrima) spingi(Math.log(d / distPrima) * 6);
    distPrima = d;
  }
});
for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, (e) => { dita.delete(e.pointerId); distPrima = 0; });
document.documentElement.addEventListener("mouseleave", () => { topo.dentro = false; });
tela.addEventListener("dblclick", () => { const n = puntato(); if (n) viaggia(n); });

addEventListener("keydown", (e) => {
  if ($("#quiz").open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Escape" && e.target === $("#cerca") && $("#cerca").value) { e.preventDefault(); $("#cerca").value = ""; return filtra(); }
  if (e.key === "Escape") return PANNELLI.some(([, p]) => !$(p).hidden) ? chiudiPannelli(true) : chiudiVoce();
  if (e.target.closest(".pannello, #enciclopedia")) return;
  if (["ArrowUp", "+", "=", "PageUp"].includes(e.key)) { e.preventDefault(); spingi(1); }
  else if (["ArrowDown", "-", "PageDown"].includes(e.key)) { e.preventDefault(); spingi(-1); }
  else if (e.key.toLowerCase() === "i") { $("#tutti").click(); }
  else if (e.key.toLowerCase() === "p") { opz.proporzioni = !opz.proporzioni; applicaOpzioni(); }
  else if (e.key.toLowerCase() === "b") { $("#b-fissa").click(); }
  else if (e.key.toLowerCase() === "w") { if (enc.aperta) chiudiVoce(); else $("#wiki").click(); }
});

/* ---------- pannelli ---------- */
const PANNELLI = [["#b-quadranti", "#p-quadranti"], ["#b-indicatori", "#p-indicatori"]];
function chiudiPannelli(fuoco) {
  for (const [b, p] of PANNELLI) if (!$(p).hidden) { $(p).hidden = true; $(b).setAttribute("aria-expanded", "false"); document.body.classList.toggle("elenco", !$("#p-quadranti").hidden); if (fuoco === true) $(b).focus(); }
}
for (const [b, p] of PANNELLI) $(b).onclick = () => {
  const apri = $(p).hidden;
  if (innerWidth < 820) chiudiPannelli();
  $(p).hidden = !apri; $(b).setAttribute("aria-expanded", String(apri));
  document.body.classList.toggle("elenco", !$("#p-quadranti").hidden);
  if (apri && p === "#p-quadranti") {
    $("#cerca").value = ""; filtra();
    if (!senzaMouse.matches) $("#cerca").focus({ preventScroll: true });   // col dito aprirebbe la tastiera sopra l'elenco
    $("#elenco [aria-current=true]")?.scrollIntoView({ block: "center" });
  }
};
/* La barra resta nascosta e sale quando il puntatore si avvicina al fondo. Senza mouse resta sempre su. */
const senzaMouse = matchMedia("(hover: none)");
const barra = { fissa: false, su: true, fino: 0 };
function muoviBarra(ora) {
  const vicino = topo.dentro && topo.y > H - (barra.su ? 120 : 84);
  if (barra.fissa || W <= 820 || senzaMouse.matches || vicino || PANNELLI.some(([, p]) => !$(p).hidden) || $("#barra :focus-visible")) barra.fino = Math.max(barra.fino, ora + 450);
  const su = ora < barra.fino;
  if (su !== barra.su) { barra.su = su; document.body.classList.toggle("giu", !su); }
}
function fissaBarra(si) {
  barra.fissa = si;
  const b = $("#b-fissa"); b.setAttribute("aria-pressed", String(si)); b.title = si ? "Lascia che la barra si nasconda" : "Tieni fissa la barra";
  try { localStorage.setItem("barraFissa", si ? "1" : ""); } catch { /* memoria non disponibile */ }
}
$("#b-fissa").onclick = () => fissaBarra(!barra.fissa);
/* Ricerca tra i nomi dell'elenco, senza badare a maiuscole e accenti: prima chi comincia con il testo scritto. */
const elenco = [];
const semplice = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9*]+/g, " ").trim();
const trovati = () => elenco.filter((v) => !v.li.hidden).sort((a, b) => a.voto - b.voto);
function filtra() {
  const q = semplice($("#cerca").value), ol = $("#elenco");
  for (const v of elenco) {
    v.voto = !q ? 0 : v.nome === q ? 1 : v.nome.startsWith(q) ? 2 : (" " + v.nome).includes(" " + q) ? 3 : v.nome.includes(q) ? 4 : 5;
    v.li.hidden = v.voto === 5;
  }
  const t = trovati();
  ol.append(...t.map((v) => v.li)); ol.classList.toggle("cercato", !!q); ol.scrollTop = 0;
  for (const v of elenco) v.b.classList.toggle("primo", !!q && v === t[0]);
  $("#cerca-esito").textContent = q && !t.length ? "Nessun oggetto dell'elenco ha questo nome." : "";
}
$("#cerca").addEventListener("input", filtra);
$("#p-quadranti").addEventListener("keydown", (e) => {
  const t = trovati();
  if (e.key === "Enter" && e.target === $("#cerca")) { e.preventDefault(); if ($("#cerca").value.trim() && t[0]) t[0].b.click(); return; }
  const passo = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (!passo) return;
  e.preventDefault();
  const i = t.findIndex((v) => v.b === document.activeElement) + passo;
  if (i < 0) $("#cerca").focus(); else t[Math.min(i, t.length - 1)]?.b.focus();
});
function creaElenco() {
  const ol = $("#elenco");
  const voce = (n, liv) => {
    const li = document.createElement("li"), b = document.createElement("button"), im = document.createElement("img"), s = document.createElement("span"), d = document.createElement("small");
    if (liv) li.className = "deviazione" + (liv > 1 ? " due" : "");
    b.type = "button"; b.dataset.id = n.id;
    im.src = `static/img/mini/${n.id}.jpg`; im.alt = ""; im.loading = "lazy";
    d.textContent = distanza(n.larghezza);
    s.append(n.nome, d); b.append(im, s); li.append(b); ol.append(li); elenco.push({ li, b, n, nome: semplice(n.nome) });
    b.onclick = () => { if (innerWidth < 820) chiudiPannelli(); viaggia(n); };
  };
  const rami = (n, liv) => { for (const f of n.figli) if (!f.principale) { voce(f, liv); rami(f, liv + 1); } };
  for (const n of tappe) if (n.principale) { voce(n, 0); rami(n, 1); }
}

const BASE_OPZ = { prossima: true, deviazioni: true, scheda: true, scala: true, proporzioni: false };
const opz = { ...BASE_OPZ };
let ultime = null;                                  // scelte da ripristinare con l'interruttore generale
function applicaOpzioni() {
  $("#scheda").classList.toggle("spento", !opz.scheda);
  $("#curiosita").classList.toggle("spento", !opz.scala);
  $("#proporzioni").classList.toggle("spento", !opz.proporzioni);
  document.body.classList.toggle("barra-prop", opz.proporzioni); prop.chiave = "";
  document.body.classList.toggle("pulito", !opz.scheda);
  const v = Object.values(opz);
  $("#tutti").checked = v.some(Boolean);
  for (const i of document.querySelectorAll("[data-mostra]")) i.checked = opz[i.dataset.mostra];
  try { localStorage.setItem("indicatori", JSON.stringify(opz)); } catch { /* memoria non disponibile */ }
}
for (const i of document.querySelectorAll("[data-mostra]")) i.onchange = () => { opz[i.dataset.mostra] = i.checked; applicaOpzioni(); };
$("#tutti").onchange = (e) => {
  if (e.target.checked) Object.assign(opz, ultime || BASE_OPZ);
  else { ultime = { ...opz }; for (const k in opz) opz[k] = false; }
  applicaOpzioni();
};

/* ---------- quiz ---------- */
const quiz = { domande: [], i: 0, punti: 0 };
const esito = (...x) => $("#q-esito").replaceChildren(...x);
const PER_PARTITA = 10;
const leggiDati = async (nome) => {
  let r;
  try { r = await fetch(`dati/${nome}.json`); } catch { /* gestito sotto */ }
  if (!r?.ok) throw new Error("Non riesco a leggere i dati. Controlla la connessione.");
  return r.json();
};
function mescola(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/* Dieci domande: prima quelle sulla tappa (e sulle sue vicine), poi quelle generali. Nel file la prima opzione è quella giusta. */
function scegliDomande(tutte, tappa) {
  const qui = new Set([tappa, tappa.genitore, ...tappa.figli]);
  const mazzo = mescola(tutte).map((d) => ({ ...d, tappa: per.get(d.t) }));
  const precise = mazzo.filter((d) => d.tappa === tappa);
  const vicine = mazzo.filter((d) => d.tappa && d.tappa !== tappa && qui.has(d.tappa));
  const altre = mazzo.filter((d) => !d.tappa || !qui.has(d.tappa));
  const scelte = [...precise, ...vicine].slice(0, PER_PARTITA / 2);
  scelte.push(...altre.slice(0, PER_PARTITA - scelte.length));
  return scelte.map((d) => ({ domanda: d.d, argomento: d.tappa ? d.tappa.nome : "Universo in generale", spiegazione: d.s,
    fonte: "https://it.wikipedia.org/wiki/" + d.w, opzioni: mescola(d.o.map((testo, i) => ({ testo, giusta: !i }))) }));
}
async function iniziaQuiz() {
  chiudiPannelli();
  if (!$("#quiz").open) $("#quiz").showModal();
  try {
    quiz.tutte ||= await leggiDati("quiz");
    Object.assign(quiz, { domande: scegliDomande(quiz.tutte, tappaOra()), i: 0, punti: 0 });
    mostraDomanda();
  } catch (e) {
    $("#q-stato").textContent = ""; $("#q-domanda").textContent = "Non riesco a caricare il quiz"; $("#q-opzioni").textContent = "";
    esito(e.message);
    bottoneAvanti("Riprova", iniziaQuiz);
  }
}
function bottoneAvanti(testo, fn) { const b = $("#q-avanti"); b.hidden = false; b.textContent = testo; b.onclick = fn; return b; }
function mostraDomanda() {
  const q = quiz.domande[quiz.i];
  $("#q-stato").textContent = `Domanda ${quiz.i + 1} di ${quiz.domande.length}: ${q.argomento}. Punti: ${quiz.punti}`;
  $("#q-domanda").textContent = q.domanda; esito(); $("#q-avanti").hidden = true;
  $("#q-opzioni").replaceChildren(...q.opzioni.map((o) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = o.testo;
    b.onclick = () => rispondi(q, o); return b;
  }));
  $("#quiz").scrollTop = 0; $("#q-domanda").focus();
}
function rispondi(q, scelta) {
  if (scelta.giusta) quiz.punti++;
  [...$("#q-opzioni").children].forEach((b, i) => {
    b.disabled = true;
    if (q.opzioni[i].giusta) b.classList.add("giusta"); else if (q.opzioni[i] === scelta) b.classList.add("sbagliata");
  });
  const s = document.createElement("strong"); s.textContent = scelta.giusta ? "Giusto. " : "Sbagliato. ";
  const a = document.createElement("a"); a.href = q.fonte; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Fonte: Wikipedia";
  esito(s, q.spiegazione + " ", a);
  const ultima = quiz.i === quiz.domande.length - 1;
  bottoneAvanti(ultima ? "Vedi il risultato" : "Prossima domanda", () => { if (ultima) fineQuiz(); else { quiz.i++; mostraDomanda(); } }).focus();
}
function fineQuiz() {
  const n = quiz.domande.length, p = quiz.punti;
  $("#q-stato").textContent = "Quiz finito";
  $("#q-domanda").textContent = `${p} ${p === 1 ? "risposta giusta" : "risposte giuste"} su ${n}`;
  $("#q-opzioni").textContent = "";
  esito(p >= 8 ? "Conosci bene l'universo. Prova a rigiocare da un'altra tappa: le domande cambiano." : "Le risposte sono quasi tutte nelle descrizioni delle tappe: riprendi il viaggio e poi riprova.");
  bottoneAvanti("Gioca ancora", iniziaQuiz);
}
$("#b-quiz").onclick = iniziaQuiz;
$("#q-chiudi").onclick = () => $("#quiz").close();
$("#quiz").addEventListener("click", (e) => { if (e.target === $("#quiz")) $("#quiz").close(); });

/* ---------- avvio ---------- */
function avvisa(m) { const s = $("#avviso"); s.textContent = m; s.hidden = false; clearTimeout(avvisa.x); avvisa.x = setTimeout(() => { s.hidden = true; }, 5000); }
(async function avvia() {
  try {
    const crediti = await leggiDati("crediti");
    tappe = TAPPE;                                    // da dati/tappe.js
    for (const n of tappe) { per.set(n.id, n); n.figli = []; n.crediti = crediti[n.id]; }
    for (const n of tappe) { n.genitore = per.get(n.genitore) || null; if (n.genitore) n.genitore.figli.push(n); else radice = n; }
    for (const n of tappe) n.seguente = n.figli.find((f) => f.principale) || null;
    meta = per.get("terra");
    try { Object.assign(opz, JSON.parse(localStorage.getItem("indicatori") || "{}")); } catch { /* ignora */ }
    try { fissaBarra(!!localStorage.getItem("barraFissa")); } catch { /* ignora */ }
    applicaOpzioni(); creaElenco(); misura(); preparaGL();
    const inizio = per.get(location.hash.slice(1)) || radice;
    await carica(inizio);
    scendiA(inizio);
    barra.fino = performance.now() + 4000;            // all'inizio si fa vedere, poi scende
    requestAnimationFrame(ciclo);
    $("#caricamento").classList.add("via");
  } catch (e) {
    $("#caricamento").textContent = "Non riesco a partire: " + e.message + (gl ? " Ricarica la pagina per riprovare." : "");
  }
})();
