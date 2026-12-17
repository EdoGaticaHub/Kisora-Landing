// Las tareas que se graban (grabar_tareas.js) y se publican en #tareas (generar_tareas.js).
// id: nombre del archivo · grupo: a qué parte del trabajo pertenece · pasos: lo que dice el rótulo
// y la lista escrita bajo el video · hacer(t): el movimiento exacto, con el puntero a la vista.
const g = {
  oc: "Compras y bodega",
  bodega: "Bodega",
  logistica: "Logística",
  pagos: "Pagos",
  obras: "Proyectos y obras",
  personal: "Personal",
  jornada: "Mi jornada",
  ajustes: "Ajustes",
  flujo: "Flujo completo",
};

module.exports = [
  // ── Compras y bodega: acciones ──────────────────────────────────
  {
    id: "fijar-aprobacion", grupo: g.oc, base: "demo", inicio: "/jornada.html",
    titulo: "Pedir aprobación a las órdenes grandes",
    resumen: "Fija un monto: desde ahí, cada orden de compra espera a que alguien con permiso la apruebe.",
    pasos: [
      "Entra a Ajustes › Empresa › Instalación y bodegas.",
      "En «Aprobar órdenes desde» escribe el monto total en pesos.",
      "Toca Guardar. Con el campo vacío, las órdenes no se aprueban nunca.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.clic(/^Ajustes/, 1500);
      await t.clic("Instalación y bodegas", 1800);
      t.paso(2);
      await t.escribir(t.page.getByPlaceholder("Sin aprobación"), "100000", 1200);
      t.paso(3);
      await t.clic("Guardar", 2500);
    },
  },
  {
    id: "crear-oc", grupo: g.oc, base: "demo", inicio: "/jornada.html",
    titulo: "Crear una orden de compra",
    resumen: "Proveedor, destino y líneas. Kisora calcula el IVA y los totales.",
    pasos: [
      "Entra a Compras y bodega › Órdenes de compra.",
      "Toca Crear OC.",
      "Busca y elige el proveedor.",
      "Busca el material, pon cantidad y precio unitario.",
      "Toca Guardar orden.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.clic(/^Compras y bodega/, 1500);
      await t.clic("Órdenes de compra", 1500);
      t.paso(2);
      await t.clic("Crear OC", 1500);
      t.paso(3);
      await t.escribir(t.page.getByPlaceholder(/Buscar por nombre, alias/), "Ferre");
      await t.tocar(t.page.locator(".prov-op").first(), 1200);
      t.paso(4);
      await t.escribir(t.page.getByPlaceholder("Buscar material del catálogo").first(), "ce");
      await t.tocar(t.boton(/^Cemento Portland 25 kg$/), 800);
      await t.escribir(t.page.getByPlaceholder("Cantidad").first(), "20");
      await t.escribir(t.page.getByPlaceholder("Precio unitario").first(), "6500", 1500);
      t.paso(5);
      await t.clic("Guardar orden", 2500);
    },
  },
  {
    id: "aprobar-oc", grupo: g.oc, base: "demo", inicio: "/jornada.html",
    titulo: "Aprobar una orden de compra",
    resumen: "La orden «Por aprobar» no se envía ni se recibe hasta que alguien con permiso la aprueba.",
    pasos: [
      "Entra a Compras y bodega › Órdenes de compra.",
      "Toca la orden que dice «Por aprobar».",
      "Toca Aprobar orden.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.clic(/^Compras y bodega/, 1500);
      await t.clic("Órdenes de compra", 1500);
      t.paso(2);
      await t.tocar(t.page.locator("tr").filter({ hasText: /Por aprobar/ }).first(), 1200);
      await t.clic("Abrir ficha completa", 1500);
      await t.bajar(2, 100, 500);
      t.paso(3);
      await t.clic("Aprobar orden", 2500);
    },
  },
  {
    id: "recibir-oc", grupo: g.oc, base: "demo", inicio: "/jornada.html",
    titulo: "Recibir el material de una orden",
    resumen: "Cuando llega el material, la recibes completa o parcial y la bodega se actualiza sola.",
    pasos: [
      "Entra a Compras y bodega › Órdenes de compra.",
      "Toca la orden que llegó.",
      "Toca Recibir material.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.clic(/^Compras y bodega/, 1500);
      await t.clic("Órdenes de compra", 1500);
      t.paso(2);
      await t.tocar(t.page.locator("tr").filter({ hasText: /0102\/2026/ }).first(), 1200);
      await t.clic("Abrir ficha completa", 1500);
      await t.bajar(2, 100, 500);
      t.paso(3);
      await t.clic("Recibir material", 2500);
    },
  },
  {
    id: "imprimir-oc", grupo: g.oc, base: "demo", inicio: "/materiales.html",
    titulo: "Imprimir una orden de compra en PDF",
    resumen: "Abre la ficha completa de la orden y la imprime como PDF listo para enviar.",
    pasos: [
      "Entra a Compras y bodega › Órdenes de compra.",
      "Toca la orden y abre su ficha completa.",
      "Toca Imprimir orden: se abre el PDF.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.clic("Órdenes de compra", 1500);
      t.paso(2);
      await t.tocar(t.page.locator("[data-id]").first(), 1200);
      await t.clic("Abrir ficha completa", 1500);
      await t.bajar(2, 100, 600);
      t.paso(3);
      await t.clic("Imprimir orden", 2000);
      const pages = t.page.context().pages();
      if (pages.length > 1) {
        await pages[1].waitForLoadState("networkidle");
        await t.page.bringToFront();
      }
      await t.esperar(2000);
    },
  },

  // ── Bodega: acciones ────────────────────────────────────────────
  {
    id: "mov-bodega", grupo: g.bodega, base: "demo", inicio: "/materiales.html",
    titulo: "Anotar un movimiento de bodega",
    resumen: "Registra una salida, entrada o conteo. La bodega se actualiza al instante.",
    pasos: [
      "Entra a Compras y bodega › Bodega › Existencias.",
      "Toca el material que moviste.",
      "Elige el tipo de movimiento (sacó, volvió, llegó, conteo).",
      "Escribe la cantidad y toca Guardar.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.tocar(t.page.locator("[role=tab]").filter({ hasText: /^Bodega$/ }).first(), 1200);
      await t.clic("Existencias", 1200);
      t.paso(2);
      await t.tocar(t.page.locator(".fila[data-id]").first(), 1200);
      await t.clic("Anotar movimiento", 1500);
      await t.bajar(2, 150, 500);
      t.paso(3);
      await t.tocar(t.page.locator("#mv-tipo"), 800);
      await t.page.locator("#mv-tipo").selectOption("retiro");
      await t.esperar(600);
      t.paso(4);
      await t.escribir(t.page.locator("#mv-cant"), "2", 800);
      await t.clic("Guardar", 2500);
    },
  },
  {
    id: "deshacer-mov", grupo: g.bodega, base: "demo", inicio: "/materiales.html",
    titulo: "Deshacer un movimiento reciente",
    resumen: "Si anotaste un movimiento por error, lo deshaces y la bodega vuelve al estado anterior.",
    pasos: [
      "Entra a Compras y bodega › Bodega › Existencias.",
      "Abre «Deshacer un movimiento reciente».",
      "Toca Deshacer en el movimiento que quieres revertir.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.tocar(t.page.locator("[role=tab]").filter({ hasText: /^Bodega$/ }).first(), 1200);
      await t.clic("Existencias", 1200);
      t.paso(2);
      await t.tocar(t.page.getByText("Deshacer un movimiento reciente").first(), 1500);
      t.paso(3);
      await t.clic("Deshacer", 2500);
    },
  },

  // ── Tours por módulo (solo lectura) ──────────────────────────────
  {
    id: "tour-compras", grupo: g.oc, base: "demo", inicio: "/materiales.html",
    titulo: "Paseo por Compras y bodega",
    resumen: "Recorre las pestañas de Compras: órdenes, proveedores, destinos y gráficos de gasto.",
    pasos: [
      "Órdenes de compra: lista, filtros y detalle rápido.",
      "Por destinar: material pendiente de asignar.",
      "Proveedores: tu directorio de proveedores.",
      "Gráficos: gastos mensuales y entradas de bodega.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.clic("Órdenes de compra", 1500);
      await t.tocar(t.page.locator("[data-id]").first(), 2000);
      await t.tocar(t.page.locator("[aria-label=Cerrar],.cerrar,button:has-text('×')").first().or(t.page.locator("body")), 800);
      t.paso(2);
      await t.clic("Por destinar", 2000);
      t.paso(3);
      await t.clic("Proveedores", 2000);
      t.paso(4);
      await t.clic("Gráficos", 1500);
      await t.bajar(3, 200, 800);
    },
  },
  {
    id: "tour-bodega", grupo: g.bodega, base: "demo", inicio: "/materiales.html",
    titulo: "Paseo por la Bodega",
    resumen: "Existencias, entradas y salidas, material en obra, herramientas y el catálogo.",
    pasos: [
      "Existencias: qué hay en bodega, alertas de mínimo.",
      "Entradas y salidas: historial de movimientos.",
      "En obra: material asignado a cada unidad.",
      "Herramientas prestadas: quién tiene qué.",
      "Catálogo: todos los materiales del sistema.",
    ],
    async hacer(t) {
      await t.tocar(t.page.locator("[role=tab]").filter({ hasText: /^Bodega$/ }).first(), 1200);
      t.paso(1);
      await t.clic("Existencias", 1500);
      await t.bajar(2, 150, 800);
      t.paso(2);
      await t.clic("Entradas y salidas", 2000);
      t.paso(3);
      await t.clic("En obra", 2000);
      t.paso(4);
      await t.clic("Herramientas prestadas", 2000);
      t.paso(5);
      await t.clic("Catálogo", 2000);
    },
  },
  {
    id: "tour-logistica", grupo: g.logistica, base: "demo", inicio: "/logistica.html",
    titulo: "Paseo por Logística",
    resumen: "Resumen del día, viajes programados, retiros del proveedor, vehículos y gráficos.",
    pasos: [
      "Hoy: vehículos disponibles, viajes y paradas del día.",
      "Viajes: todos los viajes, con filtros de fecha y chofer.",
      "Por retirar del proveedor: material listo para buscar.",
      "Vehículos: flota, inspecciones y estado.",
      "Gráficos: paradas por tipo y viajes por semana.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.esperar(2000);
      t.paso(2);
      await t.clic("Viajes", 1200);
      await t.tocar(t.page.getByText("Ver todas las fechas"), 800);
      await t.clic("Filtrar", 2000);
      t.paso(3);
      await t.clic("Por retirar del proveedor", 2000);
      t.paso(4);
      await t.clic("Vehículos", 2000);
      t.paso(5);
      await t.clic("Gráficos", 1500);
      await t.bajar(2, 200, 800);
    },
  },
  {
    id: "tour-pagos", grupo: g.pagos, base: "demo", inicio: "/pagos.html",
    titulo: "Paseo por Pagos",
    resumen: "Facturas por pagar, pagadas, gráficos de deuda y pagos realizados.",
    pasos: [
      "Por pagar: facturas pendientes, vencimientos y montos.",
      "Pagadas: historial de pagos realizados.",
      "Gráficos: deuda por antigüedad y pagos por mes.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.esperar(2000);
      await t.bajar(2, 150, 800);
      t.paso(2);
      await t.clic("Pagadas", 2000);
      t.paso(3);
      await t.clic("Gráficos", 1500);
      await t.bajar(3, 200, 800);
    },
  },
  {
    id: "tour-proyectos", grupo: g.obras, base: "demo", inicio: "/proyectos.html",
    titulo: "Paseo por Proyectos",
    resumen: "Obras en ejecución, Carta Gantt, mapa y ficha de proyecto.",
    pasos: [
      "Obras: lista de proyectos y unidades, filtros por estado.",
      "Carta Gantt: planificación con línea base y ruta crítica.",
      "Mapa: ubicación de cada obra.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.esperar(1500);
      await t.bajar(2, 200, 800);
      t.paso(2);
      await t.clic("Carta Gantt", 2000);
      await t.bajar(2, 150, 800);
      t.paso(3);
      await t.clic("Mapa", 2500);
    },
  },
  {
    id: "tour-personal", grupo: g.personal, base: "demo", inicio: "/personal.html",
    titulo: "Paseo por Personal",
    resumen: "Nómina de trabajadores, cuadrillas y asignaciones a obra.",
    pasos: [
      "Trabajadores: nómina activa, roles y búsqueda.",
      "Cuadrillas: equipos armados para cada obra.",
      "Asignaciones: quién trabaja en qué unidad.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.esperar(2000);
      await t.bajar(2, 150, 800);
      t.paso(2);
      await t.clic("Cuadrillas", 2000);
      t.paso(3);
      await t.clic("Asignaciones", 2500);
    },
  },
  {
    id: "tour-jornada", grupo: g.jornada, base: "demo", inicio: "/jornada.html",
    titulo: "Paseo por Mi jornada",
    resumen: "Tu resumen diario: lo pendiente, agenda, actividad reciente y reportes.",
    pasos: [
      "Para empezar: lo que necesita tu atención hoy.",
      "Lo tuyo: tus tareas y pendientes asignados.",
      "Agenda: calendario de entregas y plazos.",
      "Actividad: lo que pasó en la empresa.",
      "Reportes: resúmenes semanales y mensuales.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.esperar(2000);
      t.paso(2);
      await t.clic("Lo tuyo", 2000);
      t.paso(3);
      await t.clic("Agenda", 2000);
      t.paso(4);
      await t.clic("Actividad", 2000);
      t.paso(5);
      await t.clic("Reportes", 2500);
    },
  },
  {
    id: "tour-ajustes", grupo: g.ajustes, base: "demo", inicio: "/configuracion.html",
    titulo: "Paseo por Ajustes",
    resumen: "Datos de la empresa, instalación, módulos, usuarios, respaldo y cuenta.",
    pasos: [
      "Datos de la empresa: nombre, logo y datos legales.",
      "Instalación y bodegas: bodegas y reglas de aprobación.",
      "Módulos: tipos de obra activos.",
      "Usuarios y permisos: quién puede qué.",
      "Mi respaldo: copias de seguridad.",
      "Datos: plantillas de carga masiva.",
    ],
    async hacer(t) {
      t.paso(1);
      await t.esperar(2000);
      t.paso(2);
      await t.clic("Instalación y bodegas", 2000);
      t.paso(3);
      await t.clic("Módulos", 2000);
      t.paso(4);
      await t.clic("Usuarios y permisos", 2000);
      t.paso(5);
      await t.clic("Mi respaldo", 2000);
      t.paso(6);
      await t.clic("Datos", 2500);
    },
  },

  // ── Flujo completo ──────────────────────────────────────────────
  {
    id: "flujo-completo", grupo: g.flujo, base: "demo", inicio: "/jornada.html",
    titulo: "Flujo completo: de la orden al cierre de obra",
    resumen: "Todo el recorrido: crear la orden, aprobarla, recibir material, revisar bodega, ver gráficos, imprimir el PDF, revisar la obra y los documentos asociados.",
    pasos: [
      "Fija la aprobación en Ajustes.",
      "Crea una orden de compra nueva.",
      "Aprueba la orden.",
      "Recibe el material.",
      "Revisa la bodega: existencias actualizadas.",
      "Revisa los gráficos de compras.",
      "Abre la ficha de la orden e imprímela.",
      "Revisa la obra en Proyectos.",
      "Revisa la Carta Gantt.",
      "Revisa los gráficos de pagos.",
      "Revisa los viajes en Logística.",
      "Cambia el estado del proyecto a terminado.",
    ],
    async hacer(t) {
      // 1. Fijar aprobación
      t.paso(1);
      await t.clic(/^Ajustes/, 1500);
      await t.clic("Instalación y bodegas", 1500);
      await t.escribir(t.page.getByPlaceholder("Sin aprobación"), "100000", 800);
      await t.clic("Guardar", 2000);

      // 2. Crear OC
      t.paso(2);
      await t.clic(/^Compras y bodega/, 1500);
      await t.clic("Órdenes de compra", 1200);
      await t.clic("Crear OC", 1200);
      await t.escribir(t.page.getByPlaceholder(/Buscar por nombre, alias/), "Ferre");
      await t.tocar(t.page.locator(".prov-op").first(), 1000);
      await t.escribir(t.page.getByPlaceholder("Buscar material del catálogo").first(), "ce");
      await t.tocar(t.boton(/^Cemento Portland 25 kg$/), 600);
      await t.escribir(t.page.getByPlaceholder("Cantidad").first(), "20");
      await t.escribir(t.page.getByPlaceholder("Precio unitario").first(), "6500", 1000);
      await t.clic("Guardar orden", 2000);

      // 3. Aprobar OC (desde la lista, abre ficha)
      t.paso(3);
      await t.clic("Órdenes de compra", 1200);
      await t.tocar(t.page.locator("tr").filter({ hasText: /Por aprobar/ }).first(), 1200);
      await t.clic("Abrir ficha completa", 1500);
      await t.bajar(2, 100, 400);
      await t.clic("Aprobar orden", 2000);

      // 4. Recibir material (ya en la ficha)
      t.paso(4);
      await t.bajar(2, 100, 400);
      await t.clic("Recibir todo", 2500);

      // 5. Revisar bodega (navega directo para salir de la ficha)
      t.paso(5);
      await t.ir("/materiales.html");
      await t.tocar(t.page.locator("[role=tab]").filter({ hasText: /^Bodega$/ }).first(), 1200);
      await t.esperar(1500);
      await t.bajar(2, 150, 600);

      // 6. Gráficos de compras
      t.paso(6);
      await t.tocar(t.page.locator("[role=tab]").filter({ hasText: /^Gráficos$/ }).first(), 2000);
      await t.bajar(2, 200, 800);

      // 7. Imprimir OC
      t.paso(7);
      await t.ir("/materiales.html");
      await t.clic("Órdenes de compra", 1200);
      await t.tocar(t.page.locator("[data-id]").first(), 1200);
      await t.clic("Abrir ficha completa", 1200);
      await t.bajar(2, 100, 400);
      await t.clic("Imprimir orden", 1500);
      const pages = t.page.context().pages();
      if (pages.length > 1) {
        await pages[1].waitForLoadState("networkidle").catch(() => {});
        await t.esperar(2000);
        await pages[1].close();
      }
      await t.page.bringToFront();
      await t.esperar(800);

      // 8. Revisar obra
      t.paso(8);
      await t.clic(/^Proyectos/, 1500);
      await t.esperar(1500);
      await t.bajar(2, 200, 600);

      // 9. Carta Gantt
      t.paso(9);
      await t.clic("Carta Gantt", 2000);
      await t.bajar(2, 150, 600);

      // 10. Gráficos de pagos
      t.paso(10);
      await t.clic(/^Pagos/, 1500);
      await t.clic("Gráficos", 2000);
      await t.bajar(2, 200, 600);

      // 11. Viajes en logística
      t.paso(11);
      await t.clic(/^Logística/, 1500);
      await t.clic("Viajes", 1000);
      await t.tocar(t.page.getByText("Ver todas las fechas"), 600);
      await t.clic("Filtrar", 2000);

      // 12. Cambiar estado del proyecto
      t.paso(12);
      await t.clic(/^Proyectos/, 1500);
      await t.tocar(t.page.locator("[data-id]").first(), 1200);
      const sel = t.page.locator("select").last();
      await t.tocar(sel, 500);
      await sel.selectOption({ label: "terminado" });
      await t.esperar(800);
      await t.clic("Guardar cambios", 2500);
    },
  },
];
