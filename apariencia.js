// Apariencia: tema, color de acento, tamaño de texto, densidad, movimiento y tipografía.
// Es el mismo sistema que ProDo (lib/apariencia.ts), para que las apps se vean como una sola familia:
// mismos temas, mismos acentos y mismos atributos sobre <html>:
//   data-tema, clase .dark, data-acento, data-texto, data-densidad, data-movimiento, data-fuente.
// Los valores de cada tema están en styles.css ([data-tema="…"]). Todo se guarda en el equipo (prefijo quincy-).
// El script en línea de index.html aplica lo guardado antes de pintar (sin parpadeo); este archivo
// arma el diálogo de Ajustes → Apariencia y avisa a las gráficas con el evento "themechange".
(function () {
  "use strict";

  const TEMAS = [
    { id: "claro", nombre: "Claro", descripcion: "Papel suave con tinta", oscuro: false },
    { id: "papel", nombre: "Papel", descripcion: "Crema cálido", oscuro: false },
    { id: "sepia", nombre: "Sepia", descripcion: "Pergamino", oscuro: false },
    { id: "contraste-claro", nombre: "Alto contraste", descripcion: "Blanco y negro", oscuro: false },
    { id: "oscuro", nombre: "Oscuro", descripcion: "Tinta casi negra", oscuro: true },
    { id: "grafito", nombre: "Grafito", descripcion: "Azulado y frío", oscuro: true },
    { id: "bosque", nombre: "Bosque", descripcion: "Verde botella", oscuro: true },
    { id: "amoled", nombre: "Negro puro", descripcion: "Para AMOLED", oscuro: true },
    { id: "contraste-oscuro", nombre: "Alto contraste", descripcion: "Negro y blanco", oscuro: true },
  ];
  // Quincy usa "botella" como acento propio; el resto son los de ProDo.
  const ACENTOS = [
    { id: "botella", nombre: "Verde botella", muestra: "#136f52" },
    { id: "lima", nombre: "Lima", muestra: "#d4f25a" },
    { id: "menta", nombre: "Menta", muestra: "#4fd1a5" },
    { id: "cielo", nombre: "Cielo", muestra: "#5ab8ff" },
    { id: "lavanda", nombre: "Lavanda", muestra: "#b4a2ff" },
    { id: "rosa", nombre: "Rosa", muestra: "#f472b6" },
    { id: "coral", nombre: "Coral", muestra: "#ff7a59" },
    { id: "ambar", nombre: "Ámbar", muestra: "#f5b841" },
    { id: "neutro", nombre: "Neutro", muestra: "#8a8a80" },
  ];
  const TEXTOS = [
    { id: "pequeno", nombre: "Pequeño" }, { id: "normal", nombre: "Normal" },
    { id: "grande", nombre: "Grande" }, { id: "muy-grande", nombre: "Muy grande" },
  ];
  const DENSIDADES = [{ id: "comoda", nombre: "Cómoda" }, { id: "compacta", nombre: "Compacta" }];
  const FUENTES = [
    { id: "inter", nombre: "Inter", descripcion: "Neutra y precisa" },
    { id: "legible", nombre: "Atkinson", descripcion: "Para baja visión" },
    { id: "editorial", nombre: "Literata", descripcion: "Serif cálida" },
  ];
  const CLAVES = {
    tema: "quincy-tema", temaClaro: "quincy-tema-claro", temaOscuro: "quincy-tema-oscuro", acento: "quincy-acento",
    texto: "quincy-texto", densidad: "quincy-densidad", movimiento: "quincy-movimiento", fuente: "quincy-fuente",
  };
  const POR_DEFECTO = {
    tema: "sistema", temaClaro: "claro", temaOscuro: "oscuro", acento: "botella",
    texto: "normal", densidad: "comoda", reducirMovimiento: false, fuente: "inter",
  };

  const esOscuro = (id) => TEMAS.some((t) => t.id === id && t.oscuro);
  const esTema = (v) => TEMAS.some((t) => t.id === v);
  const de = (lista, v, def) => (lista.some((x) => x.id === v) ? v : def);
  const ls = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } },
    del: (k) => { try { localStorage.removeItem(k); } catch { /* modo privado */ } },
  };

  function leer() {
    const t = ls.get(CLAVES.tema), c = ls.get(CLAVES.temaClaro), o = ls.get(CLAVES.temaOscuro);
    return {
      tema: t === "sistema" || esTema(t) ? t : POR_DEFECTO.tema,
      temaClaro: esTema(c) && !esOscuro(c) ? c : POR_DEFECTO.temaClaro,
      temaOscuro: esTema(o) && esOscuro(o) ? o : POR_DEFECTO.temaOscuro,
      acento: de(ACENTOS, ls.get(CLAVES.acento), POR_DEFECTO.acento),
      texto: de(TEXTOS, ls.get(CLAVES.texto), POR_DEFECTO.texto),
      densidad: de(DENSIDADES, ls.get(CLAVES.densidad), POR_DEFECTO.densidad),
      reducirMovimiento: ls.get(CLAVES.movimiento) === "reducir",
      fuente: de(FUENTES, ls.get(CLAVES.fuente), POR_DEFECTO.fuente),
    };
  }
  function guardar(a) {
    ls.set(CLAVES.tema, a.tema); ls.set(CLAVES.temaClaro, a.temaClaro); ls.set(CLAVES.temaOscuro, a.temaOscuro);
    ls.set(CLAVES.acento, a.acento); ls.set(CLAVES.texto, a.texto); ls.set(CLAVES.densidad, a.densidad);
    if (a.reducirMovimiento) ls.set(CLAVES.movimiento, "reducir"); else ls.del(CLAVES.movimiento);
    ls.set(CLAVES.fuente, a.fuente);
  }
  const efectivo = (a) => (a.tema !== "sistema" ? a.tema
    : matchMedia("(prefers-color-scheme: dark)").matches ? a.temaOscuro : a.temaClaro);

  function atributo(n, v) {
    const h = document.documentElement;
    if (v == null) h.removeAttribute(n); else h.setAttribute(n, v);
  }
  function aplicar(a) {
    const id = efectivo(a), h = document.documentElement;
    h.setAttribute("data-tema", id);
    h.classList.toggle("dark", esOscuro(id));
    atributo("data-acento", a.acento === "botella" ? null : a.acento);
    atributo("data-texto", a.texto === "normal" ? null : a.texto);
    atributo("data-densidad", a.densidad === "comoda" ? null : a.densidad);
    atributo("data-movimiento", a.reducirMovimiento ? "reducido" : null);
    atributo("data-fuente", a.fuente === "inter" ? null : a.fuente);
    colorBarras();
    window.dispatchEvent(new Event("themechange"));   // las gráficas leen los colores al dibujarse
  }

  // meta theme-color y, en el APK, las barras del sistema = fondo del tema
  function colorBarras() {
    const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    if (!bg) return;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = bg; m.removeAttribute("media"); });
    const nativo = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.QuincySistema;
    if (nativo) {
      const claro = !document.documentElement.classList.contains("dark");
      window.Capacitor.Plugins.QuincySistema.colores({ fondo: bg, claro }).catch(() => {});
    }
  }

  // ---------- Diálogo ----------
  const dlg = document.getElementById("aparienciaDialog");
  let actual = leer();

  function cambiar(parcial) {
    actual = { ...actual, ...parcial };
    guardar(actual); aplicar(actual); pintar();
  }

  const opcion = (grupo, id, sel, html, extra = "") =>
    `<button type="button" class="opt ${extra}" data-grupo="${grupo}" data-id="${id}" aria-pressed="${sel}">${html}</button>`;

  function pintar() {
    if (!dlg) return;
    const ef = efectivo(actual);
    const sistemaSel = actual.tema === "sistema";
    const temaHTML = (t) => opcion("tema", t.id, !sistemaSel && actual.tema === t.id,
      `<span class="mini${t.oscuro ? " dark" : ""}" data-tema="${t.id}"><i></i><b></b></span>
       <span class="opt-txt"><b>${t.nombre}</b><span class="muted small">${t.descripcion}</span></span>`, "opt-tema");
    dlg.querySelector("#apTemasClaros").innerHTML = TEMAS.filter((t) => !t.oscuro).map(temaHTML).join("");
    dlg.querySelector("#apTemasOscuros").innerHTML = TEMAS.filter((t) => t.oscuro).map(temaHTML).join("");
    dlg.querySelector("#apSistema").setAttribute("aria-pressed", String(sistemaSel));
    dlg.querySelector("#apSistemaTxt").textContent = sistemaSel
      ? `Ahora: ${TEMAS.find((t) => t.id === ef).nombre}${esOscuro(ef) ? " (oscuro)" : ""}`
      : "Claro de día, oscuro de noche, según tu equipo";
    dlg.querySelector("#apAcentos").innerHTML = ACENTOS.map((a) =>
      `<button type="button" class="swatch" data-grupo="acento" data-id="${a.id}" aria-pressed="${actual.acento === a.id}"
        aria-label="${a.nombre}" title="${a.nombre}" style="--sw:${a.muestra}">${window.ic ? ic("check", 16) : ""}</button>`).join("");
    const seg = (sel, lista, grupo, val) => {
      dlg.querySelector(sel).innerHTML = lista.map((x) =>
        `<button type="button" data-grupo="${grupo}" data-id="${x.id}" aria-pressed="${val === x.id}">${x.nombre}</button>`).join("");
    };
    seg("#apTexto", TEXTOS, "texto", actual.texto);
    seg("#apDensidad", DENSIDADES, "densidad", actual.densidad);
    dlg.querySelector("#apFuentes").innerHTML = FUENTES.map((f) => opcion("fuente", f.id, actual.fuente === f.id,
      `<span class="opt-aa" data-fuente-muestra="${f.id}">Aa 123</span><span class="opt-txt"><b>${f.nombre}</b><span class="muted small">${f.descripcion}</span></span>`)).join("");
    dlg.querySelector("#apMovimiento").checked = actual.reducirMovimiento;
  }

  if (dlg) {
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) { dlg.close(); return; }
      const b = e.target.closest("[data-grupo]");
      if (b) {
        const g = b.dataset.grupo, id = b.dataset.id;
        if (g === "tema") cambiar(esOscuro(id) ? { tema: id, temaOscuro: id } : { tema: id, temaClaro: id });
        else cambiar({ [g]: id });
        return;
      }
      if (e.target.closest("#apSistema")) cambiar({ tema: "sistema" });
      if (e.target.closest("#apRestablecer")) { cambiar({ ...POR_DEFECTO }); }
    });
    dlg.querySelector("#apMovimiento").addEventListener("change", (e) => cambiar({ reducirMovimiento: e.target.checked }));
  }

  window.abrirApariencia = function () {
    if (!dlg) return;
    actual = leer(); pintar(); dlg.showModal();
  };

  // Tema "Sistema": sigue los cambios del equipo
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (leer().tema === "sistema") aplicar(leer());
  });

  // Primera vez con esta versión: pasa el tema viejo (claro/oscuro) al nuevo sistema
  if (!ls.get(CLAVES.tema)) {
    const viejo = ls.get("theme");
    if (viejo === "dark" || viejo === "light") { const t = viejo === "dark" ? "oscuro" : "claro"; ls.set(CLAVES.tema, t); }
  }
  aplicar(leer());
})();
