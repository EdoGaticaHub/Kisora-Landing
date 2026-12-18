// Pestañas de «Plataforma»: sin JS se ven todas las pantallas una bajo otra.
(function () {
  var d = document.documentElement; d.classList.add("js");
  var tabs = [].slice.call(document.querySelectorAll('.k-tabs [role=tab]'));
  if (!tabs.length) return;
  function ir(t, foco) {
    tabs.forEach(function (x) {
      var on = x === t;
      x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
    });
    if (foco) t.focus();
    if (foco !== null) t.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { ir(t); });
    t.addEventListener("keydown", function (e) {
      var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
      if (j < 0) return; e.preventDefault(); ir(tabs[(j + tabs.length) % tabs.length], true);
    });
  });
  ir(tabs[0], null); // null: al cargar no mueve la página
})();

// Capítulos del video: el botón salta al minuto y lo deja andando. Con
// preload="none" el salto tiene que esperar a los metadatos del archivo.
(function () {
  var v = document.getElementById("vid"); if (!v) return;
  function saltar(seg) {
    if (v.readyState >= 1) v.currentTime = seg;
    else v.addEventListener("loadedmetadata", function () { v.currentTime = seg; }, { once: true });
    v.scrollIntoView({ block: "center" });
    var p = v.play(); if (p) p.catch(function () {});
  }
  [].forEach.call(document.querySelectorAll(".k-cap"), function (b) {
    b.addEventListener("click", function () { saltar(parseFloat(b.getAttribute("data-seg")) || 0); });
  });
})();
