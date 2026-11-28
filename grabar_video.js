// Graba el video de la portada: recorre las siete pantallas de Kisora con la
// base de ejemplo y deja video/kisora.webm más los tiempos reales de cada
// capítulo en video/capitulos.json (de ahí sale capitulos.vtt).
//
// Antes de correrlo, en el repo Kisora-VSC, con una base desechable:
//   KISORA_DATOS=/tmp/kisora-video python3 -c "from app import base as bd, usuarios, demo; \
//     cx=bd.crear(bd.RUTA_BASE); bd.sembrar_instalacion(cx); \
//     a=usuarios.crear_administrador(cx,'Ana María','Soto Rojas','ana@ejemplo.cl'); \
//     cx.execute('UPDATE usuario SET debe_cambiar = 0'); demo.cargar(cx); \
//     print(usuarios.crear_sesion(cx,a['id_usuario'])); cx.commit()"
//   KISORA_DATOS=/tmp/kisora-video KISORA_PUERTO=8765 python3 servidor.py
// Después, acá:
//   KISORA_TOKEN=<el token que imprimió> node grabar_video.js
//
// La clave provisoria nunca sale en cámara: la sesión entra por cookie.

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const BASE = process.env.KISORA_URL || "http://127.0.0.1:8765";
const TOKEN = process.env.KISORA_TOKEN;
const SALIDA = path.join(__dirname, "video");

if (!TOKEN) {
  console.error("Falta KISORA_TOKEN (el token de sesión de la base de ejemplo).");
  process.exit(1);
}

// Lo que dice el rótulo de cada capítulo mientras empieza. Sin audio: el texto
// va quemado en la imagen, y los mismos nombres arman capitulos.vtt.
const ROTULOS = {
  "Mi jornada": "Lo pendiente del día, apenas entras",
  "Compras y bodega": "La orden que llega al monto queda «Por aprobar»",
  "Proyectos": "Cada unidad con su ficha, sus planos y sus documentos",
  "Logística": "Viajes, paradas y confirmación con foto",
  "Pagos": "Facturas por pagar y pagadas, con su antigüedad",
  "Personal": "Nómina, cuadrillas y tablero semanal",
  "Carta Gantt": "Día, semana y mes, con línea base",
};
const FUENTE = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf";
const FUENTE_FINA = "/usr/share/fonts/opentype/inter/Inter-Regular.otf";
const ROTULO_SEG = 5;          // cuánto dura en pantalla el rótulo

const capitulos = [];
let t0 = 0;
const seg = () => (Date.now() - t0) / 1000;
const esperar = ms => new Promise(r => setTimeout(r, ms));

// Baja la página de a poco, como la leería una persona.
async function bajar(page, pasos = 6, px = 120, ms = 420) {
  for (let i = 0; i < pasos; i++) {
    await page.mouse.wheel(0, px);
    await esperar(ms);
  }
}

// El panel lateral resume; lo que muestra el video está en la ficha completa.
async function abrirFila(page, selector) {
  const fila = page.locator(selector).first();
  if (!(await fila.count())) throw new Error("sin filas en " + selector);
  await fila.click();
  await esperar(2200);
  await clic(page, /Abrir ficha completa/i, 2500);
}

// Hace clic en un botón o pestaña por su texto. Falla fuerte: un paso que no
// ocurre deja el video mostrando otra cosa que la que dice el capítulo.
async function clic(page, nombre, ms) {
  const b = page.getByRole("button", { name: nombre }).or(page.getByRole("tab", { name: nombre })).first();
  await b.waitFor({ state: "visible", timeout: 8000 });
  await b.click();
  await esperar(ms);
}

async function capitulo(nombre, fn) {
  capitulos.push({ nombre, inicio: seg() });
  await fn();
}

// Va a una pantalla y espera a que termine de pintarse.
async function ir(page, ruta, ms = 1500) {
  await page.goto(BASE + ruta, { waitUntil: "networkidle" });
  await esperar(ms);
}

(async () => {
  fs.mkdirSync(SALIDA, { recursive: true });
  const navegador = await chromium.launch();
  const ctx = await navegador.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    colorScheme: "light",
    locale: "es-CL",            // los campos de fecha del navegador salen dd-mm-aaaa
    timezoneId: "America/Santiago",
    recordVideo: { dir: SALIDA, size: { width: 1280, height: 720 } },
  });
  await ctx.addCookies([{ name: "kisora_token", value: TOKEN, url: BASE }]);
  const page = await ctx.newPage();

  // Primera carga fuera de cámara: deja la fuente y el CSS en caché.
  await ir(page, "/jornada.html", 500);
  t0 = Date.now();

  await capitulo("Mi jornada", async () => {
    await ir(page, "/jornada.html#lo-tuyo", 2500);
    await bajar(page, 6, 140, 600);
    await esperar(2500);
    await page.mouse.wheel(0, -900);
    await esperar(2000);
  });

  await capitulo("Compras y bodega", async () => {
    await ir(page, "/materiales.html#compras/ordenes", 2500);
    await esperar(2500);
    await abrirFila(page, "#lista tbody tr");       // la OC que llegó al monto: nace «Por aprobar»
    await esperar(3000);
    await clic(page, /Aprobar orden/i, 3500);
    await esperar(1500);
    await ir(page, "/materiales.html#bodega/existencias", 2000);
    await bajar(page, 5, 140, 600);
    await esperar(2500);
  });

  await capitulo("Proyectos", async () => {
    await ir(page, "/proyectos.html#obras/activas", 2500);
    await esperar(2500);
    await abrirFila(page, "#lista .fila");
    await esperar(3000);
    await clic(page, /^Documentos$/i, 3500);        // seguimiento documental del módulo encendido
    await bajar(page, 3, 140, 600);
    await esperar(2500);
  });

  await capitulo("Logística", async () => {
    await ir(page, "/logistica.html", 2500);
    await esperar(3000);
    await bajar(page, 5, 140, 600);
    await esperar(2500);
  });

  await capitulo("Pagos", async () => {
    await ir(page, "/pagos.html", 2500);
    await esperar(3500);
    await bajar(page, 4, 140, 600);
    await esperar(3000);
  });

  await capitulo("Personal", async () => {
    await ir(page, "/personal.html", 2500);
    await esperar(3000);
    await bajar(page, 4, 140, 600);
    await esperar(3000);
  });

  await capitulo("Carta Gantt", async () => {
    await ir(page, "/proyectos.html#plan", 3000);
    await esperar(2500);
    await bajar(page, 5, 130, 450);     // hasta las barras, bajo los filtros
    await esperar(4000);
    await page.mouse.wheel(0, 260);
    await esperar(4000);
  });

  const fin = seg();
  const video = page.video();
  await ctx.close();
  await navegador.close();

  const crudo = path.join(SALIDA, "kisora.webm");
  fs.rmSync(crudo, { force: true });
  fs.renameSync(await video.path(), crudo);
  fs.writeFileSync(path.join(SALIDA, "capitulos.json"),
    JSON.stringify({ duracion: fin, capitulos }, null, 2) + "\n");

  armar(crudo, fin);
  console.log(`${fin.toFixed(1)} s`);
  for (const c of capitulos) console.log(`  ${reloj(c.inicio).padStart(7)}  ${c.nombre}`);
})();

const reloj = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const vtt = s => `00:${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(3).padStart(6, "0")}`;
// drawtext toma los dos puntos y la coma como separadores.
const escapar = t => t.replace(/([:,'\\])/g, "\\$1");

function armar(crudo, fin) {
  const texto = (t, y, fuente, tam) =>
    `drawtext=fontfile=${fuente}:text='${escapar(t.t)}':x=48:y=h-${y}:fontsize=${tam}` +
    `:fontcolor=white:box=1:boxcolor=0x0B2A4Add@0.82:boxborderw=18` +
    `:enable='between(t,${t.desde.toFixed(2)},${t.hasta.toFixed(2)})'`;
  const filtros = [];
  for (const c of capitulos) {
    const marco = { desde: c.inicio + 0.4, hasta: c.inicio + 0.4 + ROTULO_SEG };
    filtros.push(texto({ ...marco, t: c.nombre }, 150, FUENTE, 34));
    if (ROTULOS[c.nombre]) filtros.push(texto({ ...marco, t: ROTULOS[c.nombre] }, 92, FUENTE_FINA, 24));
  }
  // La grabación empieza con el contexto, antes del primer capítulo: ese trozo
  // se corta para que los tiempos de los capítulos sean los del archivo final.
  const largo = Number(require("child_process").execFileSync("ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", crudo]).toString().trim());
  const sobra = Math.max(0, largo - fin).toFixed(2);
  const mp4 = path.join(SALIDA, "kisora.mp4");
  ejecutar(["-y", "-ss", sobra, "-i", crudo, "-vf", filtros.join(","), "-an", "-c:v", "libx264", "-crf", "30",
            "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
  ejecutar(["-y", "-ss", "4", "-i", mp4, "-frames:v", "1", "-c:v", "libwebp", "-quality", "82",
            path.join(SALIDA, "poster.webp")]);

  let v = "WEBVTT\n\n";
  capitulos.forEach((c, i) => {
    const hasta = i + 1 < capitulos.length ? capitulos[i + 1].inicio : fin;
    v += `${i + 1}\n${vtt(c.inicio)} --> ${vtt(hasta)}\n${c.nombre}\n\n`;
  });
  fs.writeFileSync(path.join(SALIDA, "capitulos.vtt"), v);
  console.log(`${mp4} · ${(fs.statSync(mp4).size / 1048576).toFixed(1)} MB`);
}

function ejecutar(args) {
  require("child_process").execFileSync("ffmpeg", ["-loglevel", "error", ...args], { stdio: "inherit" });
}
