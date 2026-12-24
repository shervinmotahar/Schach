// Cthulhu-Thema für die Handy-Versionen der Klassiker – Gegenstück zu Mythos.cs (gleiche Formen, Farben und Maße).
// Alles selbst gezeichnet; Vorlage sind nur Lovecrafts eigene Erzählungen (gemeinfrei), nichts aus späteren Werken oder Spielen.
// ACHTUNG: Diese Datei liegt in Klassik-Kern\ und wird von verteilen.ps1 in jeden Android-Ordner kopiert. Dort nicht ändern.
//
// Wird im Kopf der Seite geladen: <script src="mythos.js" data-spiel="dame"></script> – so stimmen die Farben schon beim
// ersten Bild. Teure Zeichnungen (Figuren, Steine, Kartenrücken, Tisch) liegen je Größe als fertiges Bild im Speicher.
'use strict';
const Mythos = (() => {
  const NAMEN = ['Klassisch', 'Cthulhu'];
  const F = {
    hell: '#DAD6B9', dunkel: '#10231C', feldHell: '#7F9484', feldDunkel: '#2B473D', brettFarbe: '#4C6A5C', linie: '#0B1814', brettTief: '#1E4034',
    tischFarbe: '#12362B', ruecken: '#0E2A21', papier: '#E6DFC3', rand: '#0C1A15', schein: '#B4E07A', tinte: '#15241E', blut: '#8C2A1E'
  };
  const PI = Math.PI, sin = Math.sin, cos = Math.cos;

  // ---------------------------------------------------------------- Farben der Seite
  const SEITE = {
    '--bg': '#0A1310', '--header': '#060D0A', '--card': '#10201A', '--card-alt': '#13261F', '--border': '#27453A', '--line': '#1A3129', '--hover': '#183027',
    '--pressed': '#214036', '--sel': '#1B362C', '--text': '#E4EBDD', '--muted': '#93A99B', '--faint': '#5F7A6C', '--primary': '#2A5A49', '--primary-hover': '#347060',
    '--primary-pressed': '#1F4437', '--primary-disabled': '#142720', '--marker': '#C4E07A', '--focus': '#6FA08A', '--loss': '#3A4F45'
  };
  const seite = typeof document !== 'undefined' ? document.documentElement : null;
  let an = false;
  if (seite) {
    const st = document.createElement('style');
    st.textContent = ':root.mythos{' + Object.keys(SEITE).map(k => k + ':' + SEITE[k]).join(';') + '}' +
      ':root.mythos .toggle{background:#28463B}:root.mythos .toggle::after{background:#7A9486}' +
      ':root.mythos .toggle.on{background:#C4E07A}:root.mythos .toggle.on::after{background:#0B1411}:root.mythos .pill.loss{background:#1B362C}';
    // Die Seite setzt ihre Farben im eigenen <style>; :root.mythos ist genauer als :root und gewinnt unabhängig von der Reihenfolge
    document.head.appendChild(st);
  }
  function anwenden(ja) {
    an = !!ja;
    if (!seite) return;
    seite.classList.toggle('mythos', an);
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = an ? '#060D0A' : '#0E0E0E';
  }

  // ---------------------------------------------------------------- Rechnen mit Farben
  const rgb = h => { const v = parseInt(h.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
  const A = (a, h) => 'rgba(' + rgb(h).join(',') + ',' + Math.max(0, Math.min(1, a / 255)).toFixed(3) + ')';
  function misch(a, b, k) { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.floor(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); }

  // ---------------------------------------------------------------- Bildspeicher
  // Je Schlüssel und Größe einmal malen, danach nur noch kopieren. Obergrenze in Bildpunkten, das am längsten Unbenutzte fliegt raus.
  const speicher = new Map();
  let punkte = 0;
  const HOECHST = 9e6;
  const stufe = ctx => { const t = ctx.getTransform(); return Math.hypot(t.c, t.d) || 1; };     // Bildpunkte je Maßeinheit (beim Umdrehen wird nur x gestaucht)
  function bild(ctx, key, x, y, w, h, malen) {
    const s = stufe(ctx), pw = Math.max(1, Math.round(w * s)), ph = Math.max(1, Math.round(h * s)), k = key + '|' + pw + 'x' + ph;
    let c = speicher.get(k);
    if (c) { speicher.delete(k); speicher.set(k, c); }
    else {
      c = document.createElement('canvas'); c.width = pw; c.height = ph;
      const q = c.getContext('2d'); q.scale(pw / w, ph / h);
      malen(q);
      speicher.set(k, c); punkte += pw * ph;
      for (const [alt, b] of speicher) { if (punkte <= HOECHST || alt === k) break; speicher.delete(alt); punkte -= b.width * b.height; b.width = b.height = 0; }
    }
    ctx.drawImage(c, x, y, w, h);
  }

  // Das Handy darf den Grafikspeicher jederzeit leeren, etwa nach einem App-Wechsel. Dann sind alle Leinwände leer, auch die fertigen Bilder
  // hier; ohne Neuzeichnen bliebe das Brett leer und die Figuren fehlten. alles() zeichnet, was im Spiel zu sehen ist.
  let verlustT = 0;
  function nachVerlust(alles) {
    document.addEventListener('contextrestored', () => {
      clearTimeout(verlustT);
      verlustT = setTimeout(() => { speicher.clear(); punkte = 0; korn[0] = korn[1] = null; alles(); }, 60);
    }, true);
  }

  // ---------------------------------------------------------------- Steinstruktur (durchscheinend, liegt über jeder Farbe)
  const K = 512, korn = [null, null];
  function kachel(zart) {
    if (!korn[0]) {
      const h = new Float32Array((K + 1) * (K + 1));
      // Rauschen, das sich nach p Zellen wiederholt – so passt die Kachel ohne Spiegelung aneinander
      const netz = new Map();
      const gitter = p => {
        let g = netz.get(p);
        if (!g) {
          g = new Float32Array((p + 1) * (p + 1));
          for (let y = 0; y <= p; y++) for (let x = 0; x <= p; x++) {
            let v = (Math.imul(x % p, 374761393) + Math.imul(y % p, 668265263) + p * 97) >>> 0;
            v = Math.imul(v ^ (v >>> 13), 1274126177) >>> 0;
            g[y * (p + 1) + x] = ((v ^ (v >>> 16)) & 0xFFFF) / 65535;
          }
          netz.set(p, g);
        }
        return g;
      };
      const wert = (g, p, x, y) => {
        x = ((x % p) + p) % p; y = ((y % p) + p) % p;
        const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const i = b * (p + 1) + a;
        return (g[i] * (1 - u) + g[i + 1] * u) * (1 - v) + (g[i + p + 1] * (1 - u) + g[i + p + 2] * u) * v;
      };
      const g7 = gitter(7);
      for (let y = 0; y <= K; y++) for (let x = 0; x <= K; x++) {
        let s = 0, k = 0.5, p = 9;
        for (let i = 0; i < 5; i++) { s += wert(gitter(p), p, x * p / K, y * p / K) * k; p *= 2; k *= 0.52; }
        const ader = 1 - Math.min(1, Math.abs(wert(g7, 7, x * 7 / K + s * 2.4, y * 7 / K) - 0.5) * 26);      // feine Risse
        h[y * (K + 1) + x] = s - Math.max(0, ader) * 0.09;
      }
      for (let n = 0; n < 2; n++) {
        const c = document.createElement('canvas'); c.width = c.height = K;
        const q = c.getContext('2d'), d = q.createImageData(K, K), st = n === 0 ? 1 : 0.5;
        for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) {
          const i = y * (K + 1) + x, o = (y * K + x) * 4;
          const l = (h[i] - h[i + 1] + h[i] - h[i + K + 1]) * -7 + (h[i] - 0.47) * 0.85, a = Math.min(100, Math.abs(l) * 200) * st;
          if (l > 0) { d.data[o] = 0xE8; d.data[o + 1] = 0xF4; d.data[o + 2] = 0xD8; d.data[o + 3] = a * 0.75; }
          else { d.data[o] = 2; d.data[o + 1] = 8; d.data[o + 2] = 6; d.data[o + 3] = a; }
        }
        q.putImageData(d, 0, 0);
        korn[n] = c;
      }
    }
    return korn[zart ? 1 : 0];
  }
  // Die großen Wolken sind schwächer als am PC (0,85 statt 1,3), sonst verschwimmen auf dem kleinen Brett helle und dunkle Felder.
  // Füllt den aktuellen Pfad bzw. das Rechteck mit Körnung; ein Kachelpunkt = 1,5 Bildpunkte, damit sie am Handy nicht zu fein wird
  function muster(ctx, zart, ox, oy) {
    const p = ctx.createPattern(kachel(zart), 'repeat'), f = Math.max(1, stufe(ctx)) / 1.5;
    p.setTransform(new DOMMatrix([1 / f, 0, 0, 1 / f, ox || 0, oy || 0]));
    return p;
  }
  function koernung(ctx, zart) { ctx.fillStyle = muster(ctx, zart); ctx.fill(); }

  // Schach- und Damefeld (Grundfarbe füllt das Spiel)
  function feldplatte(ctx, x, y, s, hell, nr) {
    ctx.fillStyle = muster(ctx, false, x + (nr * 7 + 3) * 97 % K, y + (nr * 7 + 3) * 61 % K); ctx.fillRect(x, y, s, s);
    const w = Math.max(0.5, s / 60);
    ctx.fillStyle = 'rgba(255,255,255,' + (hell ? 0.235 : 0.133) + ')'; ctx.fillRect(x, y, w, s); ctx.fillRect(x, y, s, w);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x + s - w, y, w, s); ctx.fillRect(x, y + s - w, s, w);
  }
  // Alle 64 Felder als ein Bild
  function felder(ctx, x, y, s, hell, dunkel, istDunkel) {
    bild(ctx, 'felder' + hell + dunkel, x, y, 8 * s, 8 * s, q => {
      for (let i = 0; i < 64; i++) {
        const d = istDunkel(i), fx = (i & 7) * s, fy = (i >> 3) * s;
        q.fillStyle = d ? dunkel : hell; q.fillRect(fx, fy, s, s);
        feldplatte(q, fx, fy, s, !d, i);
      }
    });
  }

  // ---------------------------------------------------------------- Zeichen
  function augePfad(ctx, cx, cy, r) {
    ctx.beginPath(); ctx.moveTo(cx - r, cy);
    ctx.bezierCurveTo(cx - r * 0.45, cy - r * 0.8, cx + r * 0.45, cy - r * 0.8, cx + r, cy);
    ctx.bezierCurveTo(cx + r * 0.45, cy + r * 0.8, cx - r * 0.45, cy + r * 0.8, cx - r, cy);
    ctx.closePath();
  }
  function auge(ctx, cx, cy, r, iris, grund) {
    augePfad(ctx, cx, cy, r); ctx.fillStyle = grund; ctx.fill();
    ctx.save(); ctx.clip();
    const q = r * 0.56, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, q);
    g.addColorStop(0, misch(iris, '#FFFFFF', 0.35)); g.addColorStop(1, misch(iris, '#000000', 0.55));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, q, 0, 2 * PI); ctx.fill();
    ctx.fillStyle = '#050B08'; ctx.beginPath(); ctx.ellipse(cx, cy, q * 0.2, q * 0.95, 0, 0, 2 * PI); ctx.fill();
    ctx.restore();
    augePfad(ctx, cx, cy, r); ctx.strokeStyle = iris; ctx.lineWidth = Math.max(0.7, r * 0.1); ctx.stroke();
  }
  // glatte Linie durch viele nahe Punkte
  function kurve(ctx, p, weiter) {
    if (weiter) ctx.lineTo(p[0][0], p[0][1]); else ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
  }
  function spirale(ctx, cx, cy, r, farbe, w, dreh) {
    const p = [];
    for (let i = 0; i < 48; i++) { const t = i / 47, a = dreh + t * PI * 4.6, q = r * (0.06 + 0.94 * t); p.push([cx + cos(a) * q, cy + sin(a) * q]); }
    ctx.beginPath(); kurve(ctx, p); ctx.strokeStyle = farbe; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke();
  }
  const bogen = (ctx, x, y, w, h, von, weit) => { const g = PI / 180; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, von * g, (von + weit) * g); ctx.stroke(); };
  const punkt = (ctx, x, y, w, h) => { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 2 * PI); ctx.fill(); };
  const bez = (ctx, a, b, c, d, e, f, g, h) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.bezierCurveTo(c, d, e, f, g, h); ctx.stroke(); };
  const strich = (ctx, a, b, c, d) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };

  // Kleine Runen aus Spirale, Sichel, Punkten und Wellen
  function rune(ctx, cx, cy, r, nr, farbe) {
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = farbe; ctx.lineWidth = Math.max(0.6, r * 0.17); ctx.lineCap = 'round';
    switch (((nr % 5) + 5) % 5) {
      case 0: spirale(ctx, cx, cy, r, farbe, ctx.lineWidth, nr); break;
      case 1: bogen(ctx, cx - r * 0.8, cy - r * 0.8, r * 1.6, r * 1.6, 60, 240); punkt(ctx, cx + r * 0.1, cy - r * 0.2, r * 0.4, r * 0.4); break;
      case 2: bogen(ctx, cx - r, cy - r * 0.5, r * 2, r * 1.4, 200, 140); for (let i = -1; i < 2; i++) punkt(ctx, cx + i * r * 0.6 - r * 0.17, cy + r * 0.3, r * 0.34, r * 0.34); break;
      case 3: augePfad(ctx, cx, cy, r); ctx.stroke(); punkt(ctx, cx - r * 0.22, cy - r * 0.22, r * 0.44, r * 0.44); break;
      default: bez(ctx, cx - r, cy - r * 0.4, cx - r * 0.3, cy - r * 1.1, cx + r * 0.3, cy + r * 0.3, cx + r, cy - r * 0.4);
        bez(ctx, cx - r, cy + r * 0.4, cx - r * 0.3, cy - r * 0.3, cx + r * 0.3, cy + r * 1.1, cx + r, cy + r * 0.4);
    }
    ctx.restore();
  }

  // Fangarm, der sich am Ende einrollt; spitz zulaufend, mit Saugnäpfen
  function fangarm(ctx, x, y, richtung, laenge, dicke, rollen, farbe, naepfe) {
    const n = 40, l = [], r = [], m = [], st = laenge / n;
    let a = richtung, px = x, py = y;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), h = dicke * 0.5 * (1 - t * 0.92);
      l.push([px - sin(a) * h, py + cos(a) * h]); r.push([px + sin(a) * h, py - cos(a) * h]);
      m.push([(px * 2 + l[i][0]) / 3, (py * 2 + l[i][1]) / 3]);
      a += rollen * (0.015 + t * t * 0.24); px += cos(a) * st; py += sin(a) * st;
    }
    ctx.beginPath(); kurve(ctx, l); kurve(ctx, r.reverse(), true); ctx.closePath(); ctx.fillStyle = farbe; ctx.fill();
    if (naepfe) { ctx.fillStyle = naepfe; ctx.beginPath(); for (let i = 2; i < n - 6; i += 2) { const d = dicke * 0.1 * (1 - i / n); ctx.moveTo(m[i][0] + d, m[i][1]); ctx.arc(m[i][0], m[i][1], d, 0, 2 * PI); } ctx.fill(); }
  }

  function rund(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  // Verlauf quer durch ein Rechteck in der Richtung grad (wie LinearGradientBrush)
  function verlauf(ctx, x, y, w, h, c1, c2, grad) {
    const a = grad * PI / 180, ux = cos(a), uy = sin(a), l = (Math.abs(w * ux) + Math.abs(h * uy)) / 2, cx = x + w / 2, cy = y + h / 2;
    const g = ctx.createLinearGradient(cx - ux * l, cy - uy * l, cx + ux * l, cy + uy * l);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    return g;
  }

  // ---------------------------------------------------------------- Tisch und Brettrand
  // Spieltisch: abgerundete Fläche (Radius r) mit Stein, Fangarmen in den Ecken und Runenkreis
  function tisch(ctx, x, y, w, h, r, dunkler) {
    bild(ctx, 'tisch' + r.toFixed(1), x, y, w, h, q => {
      rund(q, 0, 0, w, h, r); q.save(); q.clip();
      const g = q.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.68);
      g.addColorStop(0, misch(F.tischFarbe, '#FFFFFF', 0.09)); g.addColorStop(1, misch(F.tischFarbe, '#000000', dunkler == null ? 0.25 : dunkler));
      q.fillStyle = g; q.fillRect(0, 0, w, h);
      rund(q, 0, 0, w, h, r); koernung(q, true);
      const m = Math.min(w, h), c = A(30, F.schein), n = 'rgba(0,0,0,.1)';
      for (let i = 0; i < 4; i++) {
        const li = i % 2 === 0, ob = i < 2, fx = li ? -m * 0.02 : w + m * 0.02, fy = ob ? h * 0.16 : h - h * 0.16, dr = li === ob ? -1 : 1;
        fangarm(q, fx, fy, li ? (ob ? 0.75 : -0.75) : (ob ? PI - 0.75 : PI + 0.75), m * 0.62, m * 0.085, dr, c, n);
        fangarm(q, fx, fy + (ob ? 1 : -1) * m * 0.12, li ? (ob ? 0.25 : -0.25) : (ob ? PI - 0.25 : PI + 0.25), m * 0.42, m * 0.06, dr, A(22, F.schein), n);
      }
      const cx = w / 2, cy = h / 2, k = m * 0.3;
      q.strokeStyle = A(30, F.schein); q.lineWidth = Math.max(0.7, m / 220);
      for (const f of [1, 1.14]) { q.beginPath(); q.arc(cx, cy, k * f, 0, 2 * PI); q.stroke(); }
      for (let i = 0; i < 12; i++) rune(q, cx + cos(i * PI / 6) * k * 1.07, cy + sin(i * PI / 6) * k * 1.07, k * 0.05, i, A(48, F.schein));
      q.restore();
    });
  }
  // Brettfläche mit Runen in den vier Ecken (Mühle, Go); mitte = Halbmesser des Auges in der Mitte oder 0
  function brett(ctx, x, y, s, farbe, rand, r, mitte) {
    bild(ctx, 'brett' + farbe + rand.toFixed(1) + (mitte ? 'a' : ''), x, y, s, s, q => {
      rund(q, 0, 0, s, s, r); q.fillStyle = farbe; q.fill(); koernung(q, true);
      let nr = 0;
      for (const fy of [rand / 2, s - rand / 2]) for (const fx of [rand / 2, s - rand / 2]) rune(q, fx, fy, rand * 0.24, nr++, A(170, F.schein));
      if (mitte) auge(q, s / 2, s / 2, mitte, F.schein, F.linie);
    });
  }

  // ---------------------------------------------------------------- Runde Steine: helle mit Auge, dunkle mit Spirale; (x, y) = linke obere Ecke
  function scheibe(ctx, x, y, d, hell, dame, alpha) {
    const v = d * 0.06;
    ctx.save();
    if (alpha != null) ctx.globalAlpha *= alpha;
    bild(ctx, 'stein' + (hell ? 1 : 0) + (dame ? 1 : 0), x - v, y - v, d * 1.24, d * 1.24, q => {
      const c = hell ? F.hell : F.dunkel, k = hell ? '#4B4F3C' : '#7FB98E', th = d * 0.07, cx = d / 2, cy = d / 2;
      q.translate(v, v);
      const kreis = (ex, ey, ew) => { q.beginPath(); q.arc(ex + ew / 2, ey + ew / 2, ew / 2, 0, 2 * PI); };
      q.fillStyle = 'rgba(0,0,0,.35)'; kreis(d * 0.03, th + d * 0.05, d); q.fill();
      q.fillStyle = misch(c, '#000000', hell ? 0.5 : 0.6); kreis(0, th, d); q.fill();
      const g = q.createRadialGradient(d * 0.36, d * 0.3, 0, cx, cy, d / 2);
      g.addColorStop(0, misch(c, '#FFFFFF', hell ? 0.45 : 0.2)); g.addColorStop(1, misch(c, '#000000', hell ? 0.3 : 0.25));
      q.fillStyle = g; kreis(0, 0, d); q.fill();
      if (d > 20) koernung(q, false);
      const w = Math.max(0.8, d / 34);
      q.strokeStyle = A(hell ? 150 : 210, k); q.lineWidth = w; kreis(0, 0, d); q.stroke();
      if (d > 20) { kreis(d * 0.11, d * 0.11, d * 0.78); q.stroke(); }
      if (d <= 11) return;
      if (dame) {
        for (let i = 0; i < 7; i++) { const a = i * PI * 2 / 7 - PI / 2; fangarm(q, cx + cos(a) * d * 0.16, cy + sin(a) * d * 0.16, a, d * 0.3, d * 0.075, 1.1, k, null); }
        auge(q, cx, cy, d * 0.2, hell ? '#A8482C' : F.schein, hell ? '#F4F0DA' : '#07100C');
      } else if (hell) {
        augePfad(q, cx, cy, d * 0.25); q.strokeStyle = k; q.lineWidth = w * 1.5; q.stroke();
        q.fillStyle = k; punkt(q, cx - d * 0.055, cy - d * 0.13, d * 0.11, d * 0.26);
      } else spirale(q, cx, cy, d * 0.24, k, w * 1.6, 0.6);
    });
    ctx.restore();
  }

  // ---------------------------------------------------------------- Schachfiguren (Feld 100 × 100, 1 Bauer … 6 König)
  // Bauer = formloses Augenwesen, Springer = Tiefes Wesen, Läufer = Kultist, Turm = Monolith, Dame = Mutter Hydra, König = Cthulhu
  const UMRISS = [null,
    'M22 89 C10 88 12 70 24 69 C20 56 34 48 42 54 C44 42 62 42 64 53 C76 49 84 60 78 69 C90 71 90 88 78 89 Z',
    'M30 89 C30 78 40 72 40 63 C30 64 20 61 14 54 C20 53 27 53 32 51 C25 50 19 47 16 43 C20 31 33 21 48 19 C52 11 62 7 72 8 C69 13 70 18 74 23 C83 24 88 31 90 39 C84 38 81 41 80 45 C87 49 88 56 87 63 C81 60 78 63 76 68 C79 76 80 83 80 89 Z',
    'M50 7 C66 14 72 30 70 45 C78 58 82 74 82 89 L18 89 C18 74 22 58 30 45 C28 30 34 14 50 7 Z',
    'M20 89 L23 79 L31 77 L36 24 L49 9 L63 21 L69 77 L77 79 L80 89 Z',
    'M24 89 C26 77 36 70 38 62 C30 56 28 46 32 38 C36 29 43 26 50 26 C57 26 64 29 68 38 C72 46 70 56 62 62 C64 70 74 77 76 89 Z',
    'M22 89 C22 80 27 73 33 68 C28 62 24 60 18 64 C18 55 14 52 8 53 C10 45 7 37 2 30 C15 25 27 29 35 40 C31 24 37 7 50 7 C63 7 69 24 65 40 C73 29 85 25 98 30 C93 37 90 45 92 53 C86 52 82 55 82 64 C76 60 72 62 67 68 C73 73 78 80 78 89 Z'];
  function figur(ctx, typ, hell, x, y, w, h) {
    typ = Math.abs(typ);
    if (typ < 1 || typ > 6) return;
    const m = Math.min(w, h);
    bild(ctx, 'figur' + typ + (hell ? 'h' : 'd'), x + (w - m) / 2, y + (h - m) / 2, m, m, q => { q.scale(m / 100, m / 100); figurMalen(q, typ, hell); });
  }
  function figurMalen(g, typ, hell) {
    const glut = (x, y, r) => { g.fillStyle = A(70, aug); punkt(g, x - r * 2, y - r * 2, r * 4, r * 4); g.fillStyle = aug; punkt(g, x - r, y - r * 0.8, 2 * r, 1.6 * r); };
    const loch = (x, y, w, h) => { g.fillStyle = tief; punkt(g, x, y, w, h); };
    const o = hell ? '#F3EFD6' : '#3C5F50', u = hell ? '#8F916F' : '#060D0A', rand = hell ? '#14211B' : '#93CFA0', aug = hell ? '#B2401F' : F.schein, tief = hell ? '#2A3428' : '#030705';
    g.lineCap = 'round';
    g.fillStyle = 'rgba(0,0,0,.33)'; punkt(g, 16, 83, 72, 12);
    if (typ === 5)                                               // Haupt voller Fangarme
      for (let d = 0; d < 2; d++) for (let i = -3; i < 4; i++)
        fangarm(g, 50 + i * 5.4, 36 + Math.abs(i) * 1.6, -PI / 2 + i * 0.42, 30 + (i % 2 === 0 ? 4 : -3), d === 0 ? 12.5 : 8.5, i < 0 ? -0.95 : i > 0 ? 0.95 : 0.7,
          d === 0 ? rand : misch(o, u, 0.25 + Math.abs(i) * 0.1), null);
    const pfad = new Path2D(UMRISS[typ]);
    g.fillStyle = verlauf(g, 0, 0, 100, 96, o, u, 65); g.fill(pfad);
    g.strokeStyle = hell ? A(150, '#4D5440') : A(130, '#7DB58C'); g.lineWidth = 1.7;
    switch (typ) {
      case 1:
        bogen(g, 24, 66, 22, 18, 150, 150); bogen(g, 54, 62, 24, 20, 230, 130); bogen(g, 40, 76, 20, 10, 10, 160);
        glut(41, 64, 4.2); glut(60, 66, 3.4); glut(50, 77, 3); glut(72, 78, 2.4); break;
      case 2:
        for (let i = 0; i < 3; i++) bez(g, 58 + i * 7, 45, 53 + i * 7, 52, 54 + i * 7, 58, 59 + i * 7, 64);
        bez(g, 74, 23, 71, 30, 74, 38, 80, 45); bez(g, 32, 51, 38, 51, 43, 49, 47, 46); bez(g, 44, 88, 50, 78, 52, 72, 50, 66);
        loch(36, 27, 16, 13); glut(44, 33.5, 4.6); loch(43, 30, 2.2, 7); break;
      case 3:
        g.fillStyle = tief; g.fill(new Path2D('M50 20 C61 25 63 38 59 48 C55 55 45 55 41 48 C37 38 39 25 50 20 Z'));
        glut(45.5, 38, 2.4); glut(54.5, 38, 2.4);
        bez(g, 36, 52, 34, 66, 32, 78, 33, 88); bez(g, 64, 52, 66, 66, 68, 78, 67, 88); rune(g, 50, 70, 8, 1, A(230, aug)); break;
      case 4:
        strich(g, 49, 9, 53, 77); strich(g, 31, 77, 69, 77); strich(g, 38, 58, 45, 63); strich(g, 60, 30, 57, 40);
        rune(g, 44, 34, 5.5, 0, aug); rune(g, 44, 51, 5, 3, aug); rune(g, 43, 68, 4.6, 2, aug); break;
      case 5:
        for (const k of [-1, 1]) { loch(50 + k * 8 - 5, 40, 10, 8); glut(50 + k * 8, 44, 2.8); bez(g, 50 + k * 4, 54, 50 + k * 8, 62, 50 + k * 4, 72, 50 + k * 12, 82); }
        bez(g, 50, 55, 47, 64, 53, 74, 50, 84); bogen(g, 41, 60, 18, 12, 20, 140); break;
      default:
        for (const k of [-1, 1]) {
          strich(g, 50 + k * 18, 58, 50 + k * 46, 32); strich(g, 50 + k * 18, 60, 50 + k * 41, 52);
          loch(50 + k * 8 - 5.5, 27, 11, 8); glut(50 + k * 8, 31, 3);
        }
        for (let i = -2; i < 3; i++) fangarm(g, 50 + i * 4.6, 41, PI / 2 - i * 0.13, 42 - Math.abs(i) * 5, 6.4, i < 0 ? 1.1 : i > 0 ? -1.1 : 0.5, hell ? '#9FA27E' : '#1B352B', A(150, rand));
    }
    g.strokeStyle = rand; g.lineWidth = hell ? 2.2 : 1.9; g.lineJoin = 'round'; g.stroke(pfad);
  }

  // ---------------------------------------------------------------- Karten (aktueller Pfad = Umriss der Karte)
  // Vorderseite: altes Papier mit dünner Linie
  function kartengrund(ctx, x, y, w, h) {
    ctx.fillStyle = verlauf(ctx, x, y, w, h, '#EEE8CF', '#CFC6A2', 70); ctx.fill();
    if (w < 30) return;
    rund(ctx, x + w * 0.025, y + w * 0.025, w * 0.95, h - w * 0.05, w * 0.06); ctx.strokeStyle = A(70, '#5A4A28'); ctx.lineWidth = Math.max(0.7, w / 110); ctx.stroke();
  }
  function kartenruecken(ctx, x, y, w, h) {
    bild(ctx, 'ruecken', x, y, w, h, q => {
      const ins = w * 0.05;
      rund(q, ins, ins, w - 2 * ins, h - 2 * ins, w * 0.05); q.fillStyle = verlauf(q, 0, 0, w, h, '#1B4B3B', '#071510', 60); q.fill();
      q.save(); q.clip();
      if (w > 28) koernung(q, false);
      for (let i = 0; i < 8; i++) {
        const a = i * PI / 4 + 0.39, s = Math.abs(sin(a));
        fangarm(q, w / 2 + cos(a) * w * 0.12, h / 2 + sin(a) * w * 0.1, a, w * (0.36 + s * 0.42), w * 0.085, i % 2 === 0 ? 1.15 : -1.15, '#3F7F66', w > 40 ? A(150, '#0A1F18') : null);
      }
      q.restore();
      rund(q, ins, ins, w - 2 * ins, h - 2 * ins, w * 0.05); q.strokeStyle = '#6FA88A'; q.lineWidth = Math.max(0.7, w / 55); q.stroke();
      auge(q, w / 2, h / 2, w * 0.23, F.schein, '#06100C');
    });
  }
  // Bildkarte: 1 Bube = Kultist, 2 Dame = Mutter Hydra, 3 König = Cthulhu; das Farbzeichen setzt das Spiel darunter
  function kartenbild(ctx, nr, x, y, w, h, farbe) {
    bild(ctx, 'bild' + nr + farbe, x, y, w, h, q => {
      rund(q, 0.5, 0.5, w - 1, h - 1, w * 0.08); q.fillStyle = verlauf(q, 0, 0, w, h, '#2C5546', '#0A1914', 90); q.fill();
      q.save(); q.clip();
      const k = w * 0.4, cx = w / 2, cy = w * 0.5, g = q.createRadialGradient(cx, cy, 0, cx, cy, k * 1.5);
      g.addColorStop(0, A(150, F.schein)); g.addColorStop(1, A(0, F.schein));
      q.fillStyle = g; q.fillRect(0, 0, w, h);
      q.strokeStyle = A(120, F.schein); q.lineWidth = Math.max(0.6, w / 50); q.beginPath(); q.arc(cx, cy, k, 0, 2 * PI); q.stroke();
      q.save(); q.translate(-w * 0.02, w * 0.1); q.scale(w * 1.04 / 100, w * 1.04 / 100); figurMalen(q, nr === 1 ? 3 : nr === 2 ? 5 : 6, nr === 1); q.restore();
      q.restore();
      rund(q, 0.5, 0.5, w - 1, h - 1, w * 0.08); q.strokeStyle = farbe; q.lineWidth = Math.max(0.8, w / 34); q.stroke();
    });
  }
  // Ass: Kranz aus Fangarmen um das Farbzeichen, Mitte (cx, cy), w = Kartenbreite
  function asskranz(ctx, cx, cy, w, farbe) {
    if (w < 30) return;
    bild(ctx, 'ass' + farbe, cx - w / 2, cy - w / 2, w, w, q => {
      q.translate(w / 2, w / 2);
      for (let i = 0; i < 10; i++) { const a = i * PI / 5; fangarm(q, cos(a) * w * 0.27, sin(a) * w * 0.27, a + 0.9, w * 0.2, w * 0.032, 1.3, A(120, farbe), null); }
    });
  }
  const jeton = n => ['#2C6B58', '#7E2C20', '#14211B', '#6E5B28'][n];
  // Farben des Kartenblatts, damit es zum alten Papier passt
  function kartenfarbe(hex) {
    const [r, g] = rgb(hex);
    return r > 150 && g < 80 ? F.blut : r > 200 && g > 100 ? '#A3650F' : g > 100 && r < 80 ? '#23603A' : F.tinte;
  }

  // ---------------------------------------------------------------- Auswahl in den Einstellungen
  // knopfreihe = choiceRow des Spiels; aendern() zeichnet Vorschau und Kacheln neu. Rückgabe: [Überschrift, Reihe]
  function auswahl(work, knopfreihe, aendern) {
    const h = document.createElement('h3'), row = knopfreihe(NAMEN, work.theme === 1 ? 1 : 0, i => { work.theme = i; aendern(); });
    h.textContent = 'Thema';
    h.sync = () => row.pick(work.theme === 1 ? 1 : 0);
    return [h, row];
  }

  // Farben schon vor dem ersten Bild setzen
  const eigen = typeof document !== 'undefined' && document.currentScript;
  if (eigen && eigen.dataset.spiel) { let e = null; try { e = JSON.parse(localStorage.getItem(eigen.dataset.spiel + '.einstellungen')); } catch (x) { /* privates Fenster */ } anwenden(e && e.theme === 1); }

  return Object.assign({ NAMEN, get an() { return an; }, get speicher() { return { bilder: speicher.size, punkte }; }, anwenden, nachVerlust, A, misch, bild, koernung, feldplatte, felder, auge, spirale, rune, fangarm,
                         tisch, brett, scheibe, figur, kartengrund, kartenruecken, kartenbild, asskranz, jeton, kartenfarbe, auswahl }, F);
})();
