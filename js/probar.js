// Envía el formulario al servicio de alta (alta.kisora.cl).
const f = document.getElementById("alta"), estado = document.getElementById("estado");

// El tipo de cuenta determina qué datos se solicitan.
var datosEmpresa = document.getElementById("datos-empresa");
var nombres = document.getElementById("nombres"), apellidos = document.getElementById("apellidos");
var camposPersonales = document.getElementById("campos-personales");
var unirseEmpresa = document.getElementById("unirse-empresa");
var codigoEmpresa = document.getElementById("codigo_empresa");
var cajaClave = document.getElementById("caja-clave");
var clave = document.getElementById("clave");
function actualizarTipo() {
  var esEmpresa = f.tipo.value === "empresa";
  datosEmpresa.hidden = !esEmpresa;
  datosEmpresa.disabled = !esEmpresa;
  camposPersonales.hidden = esEmpresa;
  nombres.required = apellidos.required = !esEmpresa;
  document.getElementById("ast-nombres").hidden = document.getElementById("ast-apellidos").hidden = esEmpresa;
  unirseEmpresa.hidden = esEmpresa;
  if (esEmpresa) { codigoEmpresa.value = ""; actualizarCodigo(); }
}
function actualizarCodigo() {
  var tieneCodigo = codigoEmpresa.value.trim().length > 0;
  cajaClave.hidden = !tieneCodigo;
  clave.required = tieneCodigo;
}
actualizarTipo();
codigoEmpresa.addEventListener("input", actualizarCodigo);
var radios = f.querySelectorAll('input[name="tipo"]');
for (var i = 0; i < radios.length; i++) radios[i].addEventListener("change", function() {
  actualizarTipo();
  estado.textContent = "";
  estado.className = "";
  f.querySelectorAll('[aria-invalid="true"]').forEach(function(campo) { campo.removeAttribute("aria-invalid"); });
});

// Documento de la empresa: el servicio lo lee y propone datos; no se guarda. Solo se rellenan campos vacíos.
var doc = document.getElementById("doc"), docEstado = document.getElementById("doc-estado");
doc.addEventListener("change", async function() {
  var archivo = doc.files[0];
  docEstado.className = "";
  if (!archivo) { docEstado.textContent = ""; return; }
  function fallo(m) { docEstado.className = "err"; docEstado.textContent = m + " Puedes completar los datos a mano."; doc.value = ""; }
  var ext = archivo.name.split(".").pop().toLowerCase();
  if (["pdf", "docx", "xlsx"].indexOf(ext) < 0) return fallo("Solo se aceptan archivos PDF, DOCX o XLSX.");
  if (archivo.size > 2 * 1024 * 1024) return fallo("El archivo pesa más de 2 MB.");
  docEstado.textContent = "Leyendo el documento…";
  try {
    var r = await fetch("https://alta.kisora.cl/api/alta/documento?tipo=" + ext, { method: "POST",
      headers: { "Content-Type": "application/octet-stream" }, body: archivo });
    var d = await r.json().catch(function() { return {}; });
    if (!r.ok) return fallo(d.mensaje || "No pudimos leer el documento.");
    var campos = d.campos || {}, n = 0;
    ["empresa", "razon_social", "rut_empresa", "giro", "direccion_empresa"].forEach(function(k) {
      var el = document.getElementById(k);
      if (el && !el.value.trim() && campos[k]) { el.value = campos[k]; n++; }
    });
    docEstado.textContent = n ? "Listo. Completamos " + n + (n === 1 ? " campo" : " campos") + " con el documento. Revísalos y corrígelos si hace falta."
      : "Leímos el documento, pero no había datos nuevos para completar. Puedes completarlos a mano.";
  } catch (err) { fallo("No pudimos conectar."); }
  doc.value = "";
});

// RUT: validación por dígito verificador (módulo 11)
function validarRut(texto) {
  var t = texto.replace(/[\s.\-‐-―−]/g, "").toUpperCase();
  t = t.replace(/^0+/, "");
  if (!/^\d{6,8}[\dK]$/.test(t)) return false;
  var cuerpo = t.slice(0, -1), dvEsperado = t.slice(-1);
  var suma = 0, factor = 2;
  for (var i = cuerpo.length - 1; i >= 0; i--) {
    suma += parseInt(cuerpo[i], 10) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  var resto = 11 - (suma % 11);
  var dv = resto === 11 ? "0" : resto === 10 ? "K" : String(resto);
  return dv === dvEsperado;
}

f.addEventListener("submit", async (e) => {
  e.preventDefault(); estado.className = "";
  f.querySelectorAll('[aria-invalid="true"]').forEach(function(campo) { campo.removeAttribute("aria-invalid"); });
  estado.textContent = "";
  var rutInput = document.getElementById("rut_empresa");
  function error(campo, mensaje) {
    campo.setAttribute("aria-invalid", "true");
    estado.className = "err"; estado.textContent = mensaje;
    campo.focus();
  }
  if (!f.correo.checkValidity()) { error(f.correo, "Escribe un correo válido."); return; }
  var conCodigo = f.tipo.value === "individual" && codigoEmpresa.value.trim().length > 0;
  var requeridos = f.tipo.value === "individual"
    ? [[nombres, "Escribe tus nombres."], [apellidos, "Escribe tus apellidos."]]
    : [[f.empresa, "Escribe el nombre comercial de la empresa."],
       [f.razon_social, "Escribe la razón social de la empresa."],
       [rutInput, "Escribe el RUT de la empresa."],
       [f.giro, "Escribe el giro de la empresa."],
       [f.direccion_empresa, "Escribe la dirección de la empresa."]];
  if (conCodigo) requeridos.push([clave, "Escribe una contraseña de al menos 6 caracteres."]);
  for (var j = 0; j < requeridos.length; j++) {
    if (!requeridos[j][0].value.trim()) {
      error(requeridos[j][0], requeridos[j][1]); return;
    }
  }
  if (conCodigo && clave.value.length < 6) {
    error(clave, "La contraseña debe tener al menos 6 caracteres."); return;
  }
  if (f.tipo.value === "empresa" && !validarRut(rutInput.value.trim())) {
    error(rutInput, "El RUT de empresa no es válido."); return;
  }
  var b = f.querySelector("button[type=submit]"); b.disabled = true; estado.textContent = "Enviando…";
  try {
    var datos = Object.fromEntries(new FormData(f));
    // Mantener la clave histórica empresa vacía para las cuentas individuales.
    if (datos.tipo === "individual") {
      datos.empresa = "";
    }
    var r = await fetch("https://alta.kisora.cl/api/alta", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos) });
    var d = await r.json().catch(function() { return {}; });
    var msgOk = d.mensaje && d.mensaje !== "ok" ? d.mensaje : "Listo. Te enviamos un enlace por correo; si no lo ves, revisa la carpeta de spam. Ábrelo para crear tu prueba.";
    estado.textContent = r.ok ? msgOk : d.mensaje || "No pudimos crear tu prueba. Intenta de nuevo o escríbenos.";
    if (r.ok) { f.reset(); docEstado.textContent = ""; actualizarTipo(); } else estado.className = "err";
  } catch (err) { estado.className = "err"; estado.textContent = "No pudimos conectar. Intenta de nuevo en unos minutos."; }
  b.disabled = false;
});
