// Graba un video corto por cada tarea de Kisora (video/tareas/<id>.mp4 con su
// poster) y escribe video/tareas.json con los textos de cada paso. De ese JSON
// sale la sección #tareas de index.html (python3 utilidades_tareas.py).
//
// Una tarea = un movimiento exacto: la persona va derecho a lo que necesita,
// sin ver el resto. Sin audio: el título y cada paso van quemados en la imagen
// y también escritos en la página (para quien no puede o no quiere cargar el video).
//
// Bases desechables del producto (Kisora-VSC), una por tipo de tarea:
//   demo   → con el proyecto de ejemplo
//   vacia  → administrador sin datos (la demo no deja subir archivos propios)
//   virgen → sin usuarios, para la bienvenida
// Cada una se arma como en la cabecera de grabar_video.js; el token sale en
// <dir>/token.txt. Variables: KISORA_DEMO=<puerto>:<dir>, KISORA_VACIA=…, KISORA_VIRGEN=…
//   node grabar_tareas.js              (todas)
//   node grabar_tareas.js crear-oc     (solo las que nombres)
// Las tareas se graban en orden y comparten base (la que sigue ve lo que dejó la anterior).

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const SALIDA = path.join(__dirname, "video", "tareas");
const EJEMPLOS = path.join(__dirname, "guias", "ejemplos");
const FUENTE = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf";
const FUENTE_FINA = "/usr/share/fonts/opentype/inter/Inter-Regular.otf";
const MUSICA = path.join(SALIDA, "ambiente.m4a");
const esperar = ms => new Promise(r => setTimeout(r, ms));

function base(nombre) {
  const v = process.env["KISORA_" + nombre.toUpperCase()];
  if (!v) throw new Error(`Falta KISORA_${nombre.toUpperCase()}=<puerto>:<dir>`);
  const [puerto, dir] = v.split(":");
  const token = fs.existsSync(dir + "/token.txt") ? fs.readFileSync(dir + "/token.txt", "utf8").trim().split("\n").pop() : "";
  return { url: "http://127.0.0.1:" + puerto, token };
}

// Puntero visible con ripple al hacer clic (el video de Playwright no dibuja el mouse).
const PUNTERO = `(() => {
  const css = document.createElement("style");
  css.textContent = \`
    @keyframes k-ripple { 0%{transform:scale(.4);opacity:.7} 100%{transform:scale(2.8);opacity:0} }
    #k-ptr{position:fixed;left:0;top:0;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;
      background:rgba(234,88,12,.4);border:3px solid #EA580C;z-index:2147483647;pointer-events:none;
      transition:transform .1s;box-shadow:0 0 12px 4px rgba(234,88,12,.25)}
    .k-ripple{position:fixed;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;
      border:3px solid #EA580C;z-index:2147483646;pointer-events:none;animation:k-ripple .5s ease-out forwards}
  \`;
  const p = document.createElement("div"); p.id = "k-ptr";
  const montar = () => { document.documentElement.appendChild(css); document.documentElement.appendChild(p); };
  document.documentElement ? montar() : addEventListener("DOMContentLoaded", montar);
  addEventListener("mousemove", e => { p.style.left = e.clientX + "px"; p.style.top = e.clientY + "px"; }, true);
  addEventListener("mousedown", e => {
    p.style.transform = "scale(.55)";
    const r = document.createElement("div"); r.className = "k-ripple";
    r.style.left = e.clientX + "px"; r.style.top = e.clientY + "px";
    document.documentElement.appendChild(r);
    setTimeout(() => r.remove(), 550);
  }, true);
  addEventListener("mouseup", () => { p.style.transform = ""; }, true);
})();`;

class Tarea {
  constructor(page, pasos) { this.page = page; this.pasos = pasos; this.marcas = []; this.t0 = Date.now(); }
  seg() { return (Date.now() - this.t0) / 1000; }
  // Marca el inicio del paso n (1, 2…): el rótulo de ese paso se ve hasta el siguiente.
  paso(n) { this.marcas.push({ n, desde: this.seg() }); }
  async ir(ruta, ms = 1500) {
    await this.page.goto(this.url + ruta, { waitUntil: "networkidle" });
    await esperar(ms);
  }
  // Lleva el puntero al elemento, destaca con spotlight, hace clic y zoom post-clic.
  async tocar(loc, ms = 1300) {
    const l = loc.first();
    await l.waitFor({ state: "visible", timeout: 10000 });
    await l.scrollIntoViewIfNeeded();
    const c = await l.boundingBox();
    const cx = c.x + c.width / 2, cy = c.y + c.height / 2;
    await this.page.mouse.move(cx, cy, { steps: 30 });
    await esperar(500);
    // Spotlight: oscurece todo excepto el área del clic
    await this.page.evaluate(({x, y}) => {
      let s = document.getElementById("k-spot");
      if (!s) { s = document.createElement("div"); s.id = "k-spot"; document.documentElement.appendChild(s); }
      s.style.cssText = `position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483645;` +
        `pointer-events:none;transition:opacity 0.25s;opacity:1;` +
        `background:radial-gradient(circle 90px at ${x}px ${y}px, transparent 50%, rgba(11,42,74,0.45) 100%)`;
    }, { x: cx, y: cy });
    await esperar(300);
    await this.page.mouse.click(cx, cy);
    await esperar(200);
    // Zoom post-clic: escala 1.5x centrada en el punto del clic
    await this.page.evaluate(({x, y}) => {
      const b = document.body;
      b.style.transformOrigin = `${x}px ${y}px`;
      b.style.transition = "transform 0.35s ease-out";
      b.style.transform = "scale(1.5)";
    }, { x: cx, y: cy });
    await esperar(ms);
    // Deshacer zoom y spotlight
    await this.page.evaluate(() => {
      const b = document.body;
      b.style.transition = "transform 0.3s ease-in";
      b.style.transform = "";
      const s = document.getElementById("k-spot");
      if (s) { s.style.opacity = "0"; setTimeout(() => s.remove(), 300); }
    });
    await esperar(400);
    // Limpiar estilos residuales
    await this.page.evaluate(() => {
      document.body.style.transformOrigin = "";
      document.body.style.transition = "";
    });
    await esperar(100);
  }
  boton(nombre) {
    return this.page.getByRole("button", { name: nombre }).or(this.page.getByRole("tab", { name: nombre }))
      .or(this.page.getByRole("link", { name: nombre }));
  }
  async clic(nombre, ms) { await this.tocar(this.boton(nombre), ms); }
  async escribir(loc, texto, ms = 900) {
    await this.tocar(loc, 300);
    await this.page.keyboard.press("Control+A");     // pisa lo sugerido
    await this.page.keyboard.type(texto, { delay: 70 });
    await esperar(ms);
  }
  async esperar(ms) { await esperar(ms); }
  async bajar(pasos = 4, px = 140, ms = 500) {
    for (let i = 0; i < pasos; i++) { await this.page.mouse.wheel(0, px); await esperar(ms); }
  }
}

const tareas = require("./tareas_definicion.js");

const reloj = s => String(s.toFixed(2));
// drawtext toma los dos puntos y la coma como separadores.
const escapar = t => t.replace(/([:,'\\%])/g, "\\$1");
function ejecutar(args) {
  require("child_process").execFileSync("ffmpeg", ["-loglevel", "error", ...args], { stdio: "inherit" });
}

function armar(crudo, t, marcas, fin, id) {
  // Franja azul bajo la pantalla: el rótulo nunca tapa un botón de la app.
  const texto = (txt, y, fuente, tam, desde, hasta) =>
    `drawtext=fontfile=${fuente}:text='${escapar(txt)}':x=40:y=${y}:fontsize=${tam}:fontcolor=white` +
    `:enable='between(t,${reloj(desde)},${reloj(hasta)})'`;
  const filtros = ["pad=1280:820:0:0:color=0x0B2A4A", texto(t.titulo, 734, FUENTE, 28, 0, fin)];
  marcas.forEach((m, i) => {
    const hasta = i + 1 < marcas.length ? marcas[i + 1].desde : fin;
    filtros.push(texto(`${m.n}  ${t.pasos[m.n - 1]}`, 776, FUENTE_FINA, 22, m.desde, hasta));
  });
  const mp4 = path.join(SALIDA, id + ".mp4");
  const largo = Number(require("child_process").execFileSync("ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", crudo]).toString().trim());
  const sobra = Math.max(0, largo - fin).toFixed(2);
  const tieneMusica = fs.existsSync(MUSICA);
  if (tieneMusica) {
    const vf = "[0:v]" + filtros.join(",") + "[vout]";
    const af = "[1:a]atrim=0:" + fin.toFixed(2) + ",afade=t=in:st=0:d=2,afade=t=out:st=" + Math.max(0, fin - 2).toFixed(2) + ":d=2,volume=0.35[aout]";
    ejecutar(["-y", "-ss", sobra, "-i", crudo, "-stream_loop", "-1", "-i", MUSICA,
              "-filter_complex", vf + ";" + af,
              "-map", "[vout]", "-map", "[aout]",
              "-c:v", "libx264", "-crf", "32", "-preset", "slow", "-pix_fmt", "yuv420p",
              "-c:a", "aac", "-b:a", "64k", "-shortest", "-movflags", "+faststart", mp4]);
  } else {
    ejecutar(["-y", "-ss", sobra, "-i", crudo, "-vf", filtros.join(","), "-an", "-c:v", "libx264", "-crf", "32",
              "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
  }
  ejecutar(["-y", "-ss", String(Math.min(fin - 0.2, marcas[Math.min(1, marcas.length - 1)].desde + 1.5)), "-i", mp4,
            "-frames:v", "1", "-c:v", "libwebp", "-quality", "80", path.join(SALIDA, id + ".webp")]);
  return fs.statSync(mp4).size;
}

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const pedidas = process.argv.slice(2);
  const lista = tareas.filter(t => !pedidas.length || pedidas.includes(t.id));
  const navegador = await chromium.launch();
  const jsonRuta = path.join(__dirname, "video", "tareas.json");
  const previo = fs.existsSync(jsonRuta) ? JSON.parse(fs.readFileSync(jsonRuta, "utf8")) : {};
  const salida = {};
  for (const t of tareas) salida[t.id] = previo[t.id] || null;

  // Pre-llenar campos requeridos de instalación (la demo no los trae).
  for (const tipo of ["DEMO", "VACIA"]) {
    try {
      const { url, token } = base(tipo.toLowerCase());
      if (token) {
        const http = require("http");
        await new Promise((ok, ko) => {
          const r = http.request(url + "/api/instalacion", {
            method: "POST", headers: { "Content-Type": "application/json", Cookie: "kisora_token=" + token },
          }, res => { res.resume(); res.on("end", ok); });
          r.on("error", ko);
          r.end(JSON.stringify({
            direccion_oficina: "Av. Los Aromos 500", comuna_por_defecto: "Maipú",
            agente_http: "Kisora/1 (sistema interno)"
          }));
        });
      }
    } catch (_) { /* base no disponible */ }
  }

  for (const t of lista) {
    const b = base(t.base);
    const ctx = await navegador.newContext({
      viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, colorScheme: "light",
      locale: "es-CL", timezoneId: "America/Santiago",
      recordVideo: { dir: SALIDA, size: { width: 1280, height: 720 } },
    });
    await ctx.addInitScript(PUNTERO);
    if (b.token) await ctx.addCookies([{ name: "kisora_token", value: b.token, url: b.url }]);
    const page = await ctx.newPage();
    const tarea = new Tarea(page, t.pasos);
    tarea.url = b.url; tarea.ejemplos = EJEMPLOS;
    try {
      await page.goto(b.url + (t.inicio || "/jornada.html"), { waitUntil: "networkidle" });   // fuera de cámara
      await esperar(600);
      tarea.t0 = Date.now();
      await t.hacer(tarea);
      await esperar(1800);
    } catch (e) {
      await page.screenshot({ path: path.join(SALIDA, t.id + "-error.png") }).catch(() => {});
      const v = page.video();
      await ctx.close();
      if (v) fs.rmSync(await v.path(), { force: true });
      console.error(`✗ ${t.id}: ${e.message.split("\n")[0]}`);
      process.exitCode = 1;
      continue;
    }
    const fin = tarea.seg();
    const video = page.video();
    await ctx.close();
    const crudo = path.join(SALIDA, t.id + ".webm");
    fs.renameSync(await video.path(), crudo);
    const peso = armar(crudo, t, tarea.marcas, fin, t.id);
    fs.rmSync(crudo, { force: true });
    salida[t.id] = { titulo: t.titulo, grupo: t.grupo, resumen: t.resumen, pasos: t.pasos, duracion: Math.round(fin) };
    console.log(`✓ ${t.id}  ${fin.toFixed(0)} s  ${(peso / 1024).toFixed(0)} KB`);
  }
  await navegador.close();
  fs.writeFileSync(jsonRuta, JSON.stringify(salida, null, 2) + "\n");
})();
