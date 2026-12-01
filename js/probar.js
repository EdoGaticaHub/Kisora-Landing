// Envía el formulario al servicio de alta (alta.kisora.cl). Solo el correo es obligatorio.
const f = document.getElementById("alta"), estado = document.getElementById("estado");

// Tipo de cuenta: mostrar/ocultar campos de empresa
var camposEmpresa = document.querySelectorAll(".campo-empresa");
var labelEmpresa = document.getElementById("label-empresa");
function actualizarTipo() {
  var esEmpresa = f.tipo.value === "empresa";
  for (var i = 0; i < camposEmpresa.length; i++) {
    if (esEmpresa) camposEmpresa[i].classList.add("visible");
    else camposEmpresa[i].classList.remove("visible");
  }
  labelEmpresa.innerHTML = esEmpresa
    ? 'Nombre de empresa u obra <span class="mu">(opcional)</span>'
    : 'Nombre de tu obra <span class="mu">(opcional)</span>';
}
actualizarTipo();
var radios = f.querySelectorAll('input[name="tipo"]');
for (var i = 0; i < radios.length; i++) radios[i].addEventListener("change", actualizarTipo);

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
  f.correo.removeAttribute("aria-invalid");
  var rutInput = document.getElementById("rut_empresa");
  rutInput.removeAttribute("aria-invalid");
  if (!f.correo.checkValidity()) { f.correo.setAttribute("aria-invalid", "true"); estado.className = "err"; estado.textContent = "Escribe un correo válido."; f.correo.focus(); return; }
  // Validar RUT solo si tiene valor y el tipo es empresa
  if (f.tipo.value === "empresa" && rutInput.value.trim()) {
    if (!validarRut(rutInput.value.trim())) {
      rutInput.setAttribute("aria-invalid", "true");
      estado.className = "err"; estado.textContent = "El RUT de empresa no es válido.";
      rutInput.focus(); return;
    }
  }
  var b = f.querySelector("button[type=submit]"); b.disabled = true; estado.textContent = "Enviando…";
  try {
    var datos = Object.fromEntries(new FormData(f));
    // No enviar campos de empresa si el tipo es individual
    if (datos.tipo === "individual") {
      delete datos.razon_social; delete datos.rut_empresa;
      delete datos.giro; delete datos.direccion_empresa;
    }
    var r = await fetch("https://alta.kisora.cl/api/alta", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos) });
    var d = await r.json().catch(function() { return {}; });
    estado.textContent = r.ok ? "Listo. Te enviamos un enlace por correo; si no lo ves, revisa la carpeta de spam. Ábrelo para crear tu prueba." : d.mensaje || "No pudimos crear tu prueba. Intenta de nuevo o escríbenos.";
    if (r.ok) f.reset(); else estado.className = "err";
  } catch (err) { estado.className = "err"; estado.textContent = "No pudimos conectar. Intenta de nuevo en unos minutos."; }
  b.disabled = false;
  if (f.tipo.value !== "empresa") actualizarTipo(); // reset pone empresa, pero si se envió con individual, restaurar estado visual
});
