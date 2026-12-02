// Envía el formulario al servicio de alta (alta.kisora.cl).
const f = document.getElementById("alta"), estado = document.getElementById("estado");

// El tipo de cuenta determina qué datos se solicitan.
var datosEmpresa = document.getElementById("datos-empresa");
var nombres = document.getElementById("nombres"), apellidos = document.getElementById("apellidos");
function actualizarTipo() {
  var esEmpresa = f.tipo.value === "empresa";
  datosEmpresa.hidden = !esEmpresa;
  datosEmpresa.disabled = !esEmpresa;
  nombres.required = apellidos.required = !esEmpresa;
  document.getElementById("requisito-nombres").textContent = esEmpresa ? "(opcional)" : "(obligatorio)";
  document.getElementById("requisito-apellidos").textContent = esEmpresa ? "(opcional)" : "(obligatorio)";
}
actualizarTipo();
var radios = f.querySelectorAll('input[name="tipo"]');
for (var i = 0; i < radios.length; i++) radios[i].addEventListener("change", function() {
  actualizarTipo();
  estado.textContent = "";
  estado.className = "";
  f.querySelectorAll('[aria-invalid="true"]').forEach(function(campo) { campo.removeAttribute("aria-invalid"); });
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
  var requeridos = f.tipo.value === "individual"
    ? [[nombres, "Escribe tus nombres."], [apellidos, "Escribe tus apellidos."]]
    : [[f.empresa, "Escribe el nombre comercial de la empresa."],
       [f.razon_social, "Escribe la razón social de la empresa."],
       [rutInput, "Escribe el RUT de la empresa."]];
  for (var j = 0; j < requeridos.length; j++) {
    if (!requeridos[j][0].value.trim()) {
      error(requeridos[j][0], requeridos[j][1]); return;
    }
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
    estado.textContent = r.ok ? "Listo. Te enviamos un enlace por correo; si no lo ves, revisa la carpeta de spam. Ábrelo para crear tu prueba." : d.mensaje || "No pudimos crear tu prueba. Intenta de nuevo o escríbenos.";
    if (r.ok) { f.reset(); actualizarTipo(); } else estado.className = "err";
  } catch (err) { estado.className = "err"; estado.textContent = "No pudimos conectar. Intenta de nuevo en unos minutos."; }
  b.disabled = false;
});
