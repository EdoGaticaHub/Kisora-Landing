// Genera la sección #tareas en index.html a partir de video/tareas.json.
// Se corre con: node generar_tareas.js
const fs = require("fs");
const path = require("path");

const HTML = path.join(__dirname, "index.html");
const JSON_RUTA = path.join(__dirname, "video", "tareas.json");
const datos = JSON.parse(fs.readFileSync(JSON_RUTA, "utf8"));

const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const mins = s => { const m = Math.floor(s / 60), r = s % 60; return m ? `${m} min ${r} s` : `${r} s`; };

// Agrupar por grupo
const grupos = {};
const orden = [];
for (const [id, t] of Object.entries(datos)) {
  if (!t) continue;
  if (!grupos[t.grupo]) { grupos[t.grupo] = []; orden.push(t.grupo); }
  grupos[t.grupo].push({ id, ...t });
}

let html = `<section id="tareas" class="k-sec">
  <div class="c">
    <span class="tag">Tutoriales</span>
    <h2>Aprende cada movimiento en segundos</h2>
    <p class="k-p">Cada video muestra un solo paso, grabado en la plataforma real con datos de ejemplo.
    Ve directo a lo que necesitas.</p>\n`;

for (const grupo of orden) {
  const tareas = grupos[grupo];
  html += `    <h3 class="k-tg">${esc(grupo)}</h3>\n`;
  html += `    <div class="k-tarjetas">\n`;
  for (const t of tareas) {
    html += `      <article class="k-tarea" id="t-${t.id}">
        <video class="k-tv" controls playsinline preload="none" poster="/video/tareas/${t.id}.webp" width="1280" height="820">
          <source src="/video/tareas/${t.id}.mp4" type="video/mp4">
        </video>
        <h4>${esc(t.titulo)}</h4>
        <p>${esc(t.resumen)}</p>
        <ol class="k-tp">${t.pasos.map(p => `<li>${esc(p)}</li>`).join("")}</ol>
        <span class="k-td">${mins(t.duracion)}</span>
      </article>\n`;
  }
  html += `    </div>\n`;
}

html += `    <p class="k-p"><a class="btn" href="/guias/">Guía paso a paso, con capturas</a></p>
  </div>
</section>`;

// Reemplazar la sección #video en index.html
let doc = fs.readFileSync(HTML, "utf8");

// Reemplazar sección #video con #tareas
const ini = doc.indexOf('<section id="video"');
const fin = doc.indexOf("</section>", ini) + "</section>".length;
if (ini < 0) { console.error("No se encontró <section id=\"video\">"); process.exit(1); }
doc = doc.slice(0, ini) + html + doc.slice(fin);

// Actualizar nav: "Video" → "Tutoriales"
doc = doc.replace('href="#video">Video</a>', 'href="#tareas">Tutoriales</a>');

fs.writeFileSync(HTML, doc);
console.log("Sección #tareas escrita en index.html con", Object.keys(datos).filter(k => datos[k]).length, "videos.");
