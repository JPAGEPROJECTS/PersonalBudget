(() => {
  "use strict";

  // ---------- Utilidades ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const money = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmt = (n) => (n < 0 ? "-$" : "$") + money.format(Math.abs(n || 0));
  const fmt0 = (n) => (n < 0 ? "-$" : "$") + Math.round(Math.abs(n || 0)).toLocaleString("en-US");
  const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + (+f(x) || 0), 0);
  // Iconos Lucide en línea (iconos.js). ok/alerta: marca de "bien" o "ojo" dentro de un texto
  const ic = (n, t = 16, c) => (window.ic ? window.ic(n, t, c) : "");
  const icOk = () => ic("circle-check", 14, "pos");
  const icOjo = () => ic("triangle-alert", 14, "warn");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* sin almacenamiento */ } },
  };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));

  // Acepta "1,234.50", "$50", o expresiones simples como "505+270" (igual que en Excel)
  function parseNum(input) {
    const s = String(input ?? "").replace(/[$\s,]/g, "").replace(/^=/, "");
    if (s === "") return null;
    if (!/^[\d+\-*/.()]+$/.test(s)) return NaN;
    try {
      const v = Function(`"use strict";return (${s})`)();
      return Number.isFinite(v) ? round2(v) : NaN;
    } catch { return NaN; }
  }
  const parseDay = (v) => { const n = parseInt(v, 10); return n >= 1 && n <= 31 ? n : null; };

  // ---------- Fechas ----------
  const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  const MES3 = MESES.map((m) => m.slice(0, 3).toLowerCase());
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parseISO = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const today = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
  const daysBetween = (a, b) => Math.round((b - a) / 86400000);
  const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
  const shortDate = (s) => { const d = parseISO(s); return `${d.getDate()} ${MES3[d.getMonth()]}`; };
  const longDate = (s) => shortDate(s) + (parseISO(s).getFullYear() !== today().getFullYear() ? " " + parseISO(s).getFullYear() : "");
  const monthYear = (d) => `${MES3[d.getMonth()]} ${d.getFullYear()}`;
  // Próxima fecha (desde hoy) en que cae un día del mes; ajusta en meses cortos
  function nextDayOfMonth(day) {
    const t = today();
    const at = (y, m) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));
    let d = at(t.getFullYear(), t.getMonth());
    if (d < t) d = at(t.getFullYear(), t.getMonth() + 1);
    return d;
  }
  const enDias = (n) => (n === 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} días`);
  // Siguiente fecha de cobro, que es donde termina la quincena: antes del 20 -> el 30 (o el último día del mes);
  // si no, el 15 del mes siguiente
  function finQuincena(fecha) {
    const [y, m, day] = fecha.split("-").map(Number);
    let d = day < 20 ? new Date(y, m - 1, 30) : new Date(y, m, 15);
    if (d.getDate() !== 15 && d.getDate() !== 30) d = new Date(d.getFullYear(), d.getMonth(), 0);   // febrero
    return iso(d);
  }
  const quincenaDel = (fecha) => { const d = parseISO(fecha); return `Quincena del ${d.getDate()} de ${MESES[d.getMonth()].toLowerCase()}`; };

  // ---------- UI básica ----------
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  let pending = 0;
  async function busy(promise) {
    pending++; $("#loader").classList.remove("hidden");
    try { return await promise; }
    finally { if (--pending === 0) $("#loader").classList.add("hidden"); }
  }

  // Apariencia (apariencia.js): temas, acento, texto… iguales a los de ProDo
  $("#aparienciaBtn").addEventListener("click", () => window.abrirApariencia?.());

  // ---------- PWA ----------
  // En el APK (Capacitor) los archivos ya están en el equipo: no hace falta el service worker
  const esApk = !!window.Capacitor?.isNativePlatform?.();
  if (esApk) document.documentElement.classList.add("apk");
  if (!esApk && "serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn("SW", e));
  }
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); installEvt = e;
    $("#installBtn").classList.remove("hidden");
  });
  $("#installBtn").addEventListener("click", async () => {
    if (!installEvt) return;
    installEvt.prompt();
    await installEvt.userChoice;
    installEvt = null; $("#installBtn").classList.add("hidden");
  });
  window.addEventListener("appinstalled", () => $("#installBtn").classList.add("hidden"));

  // ---------- Supabase ----------
  const cfg = window.APP_CONFIG || {};
  function showSetup(title, html) {
    $("#appView").classList.add("hidden");
    $("#bottomNav").classList.add("hidden");
    $("#loginView").classList.add("hidden");
    $("#setupView").classList.remove("hidden");
    $("#userBtn").classList.toggle("hidden", !session?.token);
    $("#setupTitle").textContent = title;
    $("#setupMsg").innerHTML = html;
  }
  function showApp() {
    $("#setupView").classList.add("hidden");
    $("#loginView").classList.add("hidden");
    $("#appView").classList.remove("hidden");
    $("#bottomNav").classList.remove("hidden");
    $("#userBtn").classList.remove("hidden");
  }
  function showLogin(msg = "", usuario = "") {
    $("#appView").classList.add("hidden");
    $("#bottomNav").classList.add("hidden");
    $("#setupView").classList.add("hidden");
    $("#userBtn").classList.add("hidden");
    $("#loginView").classList.remove("hidden");
    if (usuario) $("#loginForm").usuario.value = usuario;
    loginError(msg);
  }
  function loginError(msg) {
    $("#loginMsg").textContent = msg;
    $("#loginMsg").classList.toggle("hidden", !msg);
  }

  // ---------- Sesión ----------
  // Usuarios propios (tabla public.usuarios), no Supabase Auth: login() devuelve un token que
  // viaja en el header x-session-token y las políticas de la base lo convierten en usuario_id.
  const SESSION_KEY = "pb_session";
  let session = null;
  try { session = JSON.parse(store.get(SESSION_KEY) || "null"); } catch { session = null; }

  if (!window.supabase || !cfg.SUPABASE_URL || cfg.SUPABASE_URL.includes("TU-PROYECTO")) {
    showSetup("Configura Supabase", "Edita <b>config.js</b> con la URL y la clave pública de tu proyecto, y ejecuta <b>schema.sql</b> en el SQL Editor. Revisa el README.");
    return;
  }
  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: session?.token ? { headers: { "x-session-token": session.token } } : {},
  });

  // Revisa con el servidor que la sesión siga vigente (y la renueva).
  // true = válida, false = vencida (muestra el login), null = sin red.
  let sesionOk = false;
  async function verificarSesion() {
    let res;
    try { res = await sb.rpc("yo"); } catch { return null; }
    if (res.error) {
      if (!res.status) return null;
      if (isSchemaErr(res.error)) { needsMigration(); return false; }
      console.error(res.error);
      return null;
    }
    if (!res.data) {
      session = { ...session, token: null };        // deja de sincronizar hasta volver a entrar
      store.set(SESSION_KEY, JSON.stringify(session));
      showLogin("Tu sesión venció. Vuelve a entrar; los cambios sin guardar se envían al entrar.", session.usuario);
      return false;
    }
    sesionOk = true;
    session = { ...session, ...res.data };
    store.set(SESSION_KEY, JSON.stringify(session));
    renderUser();
    return true;
  }
  function renderUser() {
    $("#userName").textContent = session.nombre ? `${session.nombre} · ${session.usuario}` : session.usuario;
  }

  // ---------- Estado ----------
  // Nombre de tabla -> clave en S
  const TABLES = { periodos: "periodos", gastos: "gastos", deudas: "deudas", deuda_cargos: "cargos", ingresos: "ingresos", metas: "metas", meta_movs: "metaMovs", meta_items: "metaItems", prestamos: "prestamos", prestamo_movs: "prestamoMovs" };
  const S = {
    periodos: [], gastos: [], deudas: [], cargos: [], ingresos: [], metas: [], metaMovs: [], metaItems: [], prestamos: [], prestamoMovs: [],
    currentId: store.get("periodo"),
    tab: "periodo",
    hidePaid: store.get("hidePaid") === "1",
    range: +(store.get("range") ?? 6),
    offline: false,
  };
  const current = () => S.periodos.find((p) => p.id === S.currentId);
  const gastosDe = (pid) => S.gastos.filter((g) => g.periodo_id === pid).sort((a, b) => a.orden - b.orden || a.created_at.localeCompare(b.created_at));
  const ingresosDe = (pid) => S.ingresos.filter((i) => i.periodo_id === pid).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const byId = (key, id) => S[key].find((x) => x.id === id);
  // La quincena en la que estamos hoy (no la más reciente: puede haber quincenas futuras ya creadas)
  const quincenaEnCurso = () => { const h = iso(today()); return S.periodos.find((p) => p.fecha <= h && h < finQuincena(p.fecha)) ?? null; };

  function resumen(p) {
    const gs = gastosDe(p.id);
    const extra = round2(sum(ingresosDe(p.id), (i) => i.monto));
    const ingresos = round2(+p.salario + extra);
    const total = sum(gs, (g) => g.monto);
    const pagado = sum(gs.filter((g) => g.pagado), (g) => g.monto);
    const topes = topesDe(p, gs);
    const reservaTopes = round2(sum(topes, (t) => Math.max(0, t.queda)));   // lo que aún puedes gastar en los topes
    return {
      gs, extra, ingresos, total: round2(total), pagado: round2(pagado), pendiente: round2(total - pagado),
      balance: round2(ingresos - pagado), sinTopes: round2(ingresos - total), finalBalance: round2(ingresos - total - reservaTopes),
      ahorro: round2(sum(gs.filter((g) => g.pagado && g.meta_id), (g) => g.monto)),
      nPagados: gs.filter((g) => g.pagado).length,
      topes, reservaTopes,
    };
  }

  // Topes de la quincena: gastado (pagado), comprometido (pendiente) y usado (los dos) en cada categoría
  function topesDe(p, gs = gastosDe(p.id)) {
    return Object.entries(p.topes ?? {})
      .filter(([cat, v]) => catInfo(cat) && +v > 0)
      .sort(([a], [b]) => CATS.findIndex((c) => c[0] === a) - CATS.findIndex((c) => c[0] === b))
      .map(([cat, v]) => {
        const tope = round2(+v), de = gs.filter((g) => g.categoria === cat);
        const gastado = round2(sum(de.filter((g) => g.pagado), (g) => g.monto)), usado = round2(sum(de, (g) => g.monto));
        return { cat, tope, gastado, comprometido: round2(usado - gastado), usado, queda: round2(tope - usado), pct: (usado / tope) * 100 };
      });
  }
  // Color del tope: rojo al pasarse, amarillo desde el 80 % (llegar justo al tope es amarillo)
  const nivelTope = (t) => (t.usado > t.tope + 0.005 ? "neg" : t.usado >= t.tope * 0.8 - 0.005 ? "warn" : "pos");
  // Cuánto gastar por día sin pasarse: redondeado hacia abajo (a dólares, o a centavos si es menos de $1)
  const ritmoTope = (queda, dias) => {
    const x = queda / dias;
    return x >= 1 ? fmt0(Math.floor(x)) : fmt(Math.floor(x * 100) / 100);
  };

  function saldoDeuda(d) {
    const cargos = sum(S.cargos.filter((c) => c.deuda_id === d.id), (c) => c.monto);
    const abonos = sum(S.gastos.filter((g) => g.deuda_id === d.id && g.pagado), (g) => g.monto);
    return round2(+d.saldo_inicial + cargos - abonos);
  }
  // Lo que te debe una persona: inicial + movimientos + gastos pagados vinculados − devoluciones (ingresos)
  function saldoPrestamo(pr) {
    const movs = sum(S.prestamoMovs.filter((x) => x.prestamo_id === pr.id), (x) => x.monto);
    const prestado = sum(S.gastos.filter((g) => g.prestamo_id === pr.id && g.pagado), (g) => g.monto);
    const devuelto = sum(S.ingresos.filter((i) => i.prestamo_id === pr.id), (i) => i.monto);
    return round2(+pr.saldo_inicial + movs + prestado - devuelto);
  }
  // Fechas de un préstamo: días sin abonar (desde la última devolución o desde
  // que prestaste) y días que faltan para la fecha acordada (negativo = atrasado)
  function prestamoInfo(pr) {
    const saldo = saldoPrestamo(pr);
    const fechaDe = (pid, alt) => byId("periodos", pid)?.fecha ?? alt.slice(0, 10);
    const abonos = [
      ...S.prestamoMovs.filter((x) => x.prestamo_id === pr.id && +x.monto < 0).map((x) => x.created_at.slice(0, 10)),
      ...S.ingresos.filter((i) => i.prestamo_id === pr.id).map((i) => fechaDe(i.periodo_id, i.created_at)),
    ].sort();
    const ultimo = abonos.at(-1) ?? null;
    const desde = ultimo ?? pr.fecha ?? pr.created_at.slice(0, 10);
    return {
      saldo, ultimo,
      sinAbonar: Math.max(0, daysBetween(parseISO(desde), today())),
      vence: pr.fecha_pago && saldo > 0 ? daysBetween(today(), parseISO(pr.fecha_pago)) : null,
    };
  }
  function saldoMeta(m) {
    const movs = sum(S.metaMovs.filter((x) => x.meta_id === m.id), (x) => x.monto);
    const aportes = sum(S.gastos.filter((g) => g.meta_id === m.id && g.pagado), (g) => g.monto);
    return round2(+m.saldo_inicial + movs + aportes);
  }

  // ---------- Categorías ----------
  // [clave, icono Lucide (iconos.js), nombre]
  const CATS = [
    ["vivienda", "house", "Vivienda"], ["servicios", "lightbulb", "Servicios"], ["comida", "shopping-cart", "Comida"],
    ["transporte", "car", "Transporte"], ["deudas", "credit-card", "Deudas"], ["salud", "stethoscope", "Salud"],
    ["educacion", "graduation-cap", "Educación"], ["personal", "shirt", "Personal"], ["ocio", "gamepad-2", "Ocio"],
    ["familia", "users", "Familia"], ["ahorro", "piggy-bank", "Ahorro"], ["otros", "package", "Otros"],
  ];
  const catInfo = (k) => CATS.find((c) => c[0] === k);
  const CAT_GUESS = [
    [/alquiler|renta|casa|hipoteca|condominio/i, "vivienda"],
    [/luz|electric|agua|internet|tel[eé]fono|cable|gas\b|celular plan|netflix|spotify|suscrip/i, "servicios"],
    [/super|comida|mercado|almuerzo|restaurante|caf[eé]/i, "comida"],
    [/transporte|gasolina|taxi|uber|bus|metro|peaje|carro|auto/i, "transporte"],
    [/tarjeta|pr[eé]stamo|prest|cr[eé]dito|deuda|cuota/i, "deudas"],
    [/m[eé]dic|farmacia|doctor|seguro|gym|gimnasio|dentista/i, "salud"],
    [/matr[ií]cula|curso|universidad|colegio|libro|escuela/i, "educacion"],
    [/ropa|zapato|pantal[oó]n|camisa|corte|barber/i, "personal"],
    [/ocio|juego|cine|salida|fiesta|viaje|bar\b/i, "ocio"],
    [/mam[aá]|pap[aá]|hermano|hijo|familia|abuel/i, "familia"],
    [/ahorro|fondo/i, "ahorro"],
  ];
  function guessCat(desc, g = {}) {
    if (g.meta_id) return "ahorro";
    if (g.deuda_id) return "deudas";
    return CAT_GUESS.find(([re]) => re.test(desc))?.[1] ?? null;
  }

  // ---------- Datos sin conexión ----------
  // Cada cambio se aplica al estado local, se guarda en el dispositivo y se envía
  // a Supabase en orden. Si no hay red, queda en cola hasta que vuelva.
  // Cada usuario tiene su propia copia y su propia cola en el dispositivo
  const CACHE_KEY = "pb_cache:" + (session?.id ?? ""), QUEUE_KEY = "pb_queue:" + (session?.id ?? "");
  if (session?.token) {
    // Cambios pendientes de la versión sin login: pasan a la primera cuenta que entra en este dispositivo
    const viejos = store.get("pb_queue");
    if (viejos && viejos !== "[]" && !store.get(QUEUE_KEY)) store.set(QUEUE_KEY, viejos);
    store.del("pb_queue"); store.del("pb_cache");
  }
  let queue = [];
  try { queue = JSON.parse(store.get(QUEUE_KEY) || "[]"); } catch { queue = []; }
  let flushing = false;

  function persist() {
    const snap = {};
    Object.values(TABLES).forEach((k) => (snap[k] = S[k]));
    store.set(CACHE_KEY, JSON.stringify(snap));
    store.set(QUEUE_KEY, JSON.stringify(queue));
    renderSync();
  }
  function enqueue(op) { queue.push(op); persist(); flush(); }

  const db = {
    insert(table, rows) {
      const list = (Array.isArray(rows) ? rows : [rows]).map((r) => ({ id: uuid(), created_at: new Date().toISOString(), ...r }));
      S[TABLES[table]].push(...list);
      enqueue({ t: table, op: "insert", rows: list });
      return Array.isArray(rows) ? list : list[0];
    },
    update(table, ids, patch) {
      ids = [].concat(ids);
      S[TABLES[table]].forEach((r) => { if (ids.includes(r.id)) Object.assign(r, patch); });
      enqueue({ t: table, op: "update", ids, patch });
    },
    remove(table, ids) {
      ids = [].concat(ids);
      S[TABLES[table]] = S[TABLES[table]].filter((r) => !ids.includes(r.id));
      enqueue({ t: table, op: "delete", ids });
    },
  };

  const isSchemaErr = (e) => ["42703", "42P01", "42883", "PGRST202", "PGRST204", "PGRST205"].includes(e?.code);
  // Sin sesión válida la base rechaza la fila (usuario_id vacío o de otro usuario)
  const isAuthErr = (e) => ["42501", "23502"].includes(e?.code);

  async function runOp(op) {
    const t = sb.from(op.t);
    if (op.op === "insert") return t.upsert(op.rows);          // upsert: reintentar es seguro
    if (op.op === "update") return t.update(op.patch).in("id", op.ids);
    return t.delete().in("id", op.ids);
  }

  async function flush() {
    if (flushing || !queue.length || !session?.token) return;
    flushing = true; renderSync();
    let dropped = false;
    try {
      // Con un token vencido los cambios se perderían sin error: primero se confirma la sesión
      if (!sesionOk) {
        const ok = await verificarSesion();
        if (!ok) { if (ok === null) S.offline = true; return; }
      }
      while (queue.length) {
        let res;
        try { res = await busy(runOp(queue[0])); } catch (err) { res = { error: err, status: 0 }; }
        if (res.error) {
          if (!res.status) { S.offline = true; break; }          // sin red: se reintenta luego
          if (isSchemaErr(res.error)) { needsMigration(); break; }
          if (isAuthErr(res.error) && !(await verificarSesion())) break;  // se envía al volver a entrar
          console.error(res.error, queue[0]);
          toast("No se pudo guardar un cambio: " + res.error.message);
          queue.shift(); dropped = true;
        } else {
          S.offline = false;
          queue.shift();
        }
        persist();
      }
    } finally { flushing = false; renderSync(); }
    if (dropped) loadRemote();                                  // vuelve a lo que tiene el servidor
  }

  function renderSync() {
    const el = $("#syncState");
    const n = queue.length;
    const off = S.offline || !navigator.onLine;
    let txt = "";
    if (off) txt = n ? `Sin conexión · ${n} sin guardar` : "Sin conexión";
    else if (n) txt = flushing ? "Guardando…" : `${n} sin guardar`;
    el.innerHTML = txt ? ic(off ? "wifi-off" : flushing ? "refresh-cw" : "cloud-upload", 14) + esc(txt) : "";
    el.classList.toggle("hidden", !txt);
    el.classList.toggle("off", off);
  }

  window.addEventListener("online", () => { S.offline = false; renderSync(); flush().then(loadRemote); });
  window.addEventListener("offline", renderSync);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) flush(); });
  setInterval(() => { if (queue.length) flush(); }, 30000);

  function needsMigration() {
    showSetup("Actualiza la base de datos",
      "Esta versión agrega funciones nuevas (cuentas con login, metas, préstamos, listas de compras…) que necesitan columnas y tablas nuevas. " +
      "En Supabase abre <b>SQL Editor</b>, pega el contenido de <b>schema.sql</b> y ejecútalo; luego recarga esta página. " +
      "Tus datos se conservan.");
  }

  // ---------- Carga ----------
  async function fetchAll() {
    const get = (t, order) => {
      let req = sb.from(t).select("*");
      if (order) req = req.order(order);
      return req;
    };
    // Verifica que el esquema esté actualizado
    const probe = await sb.from("gastos").select("id,vence,categoria,fijo,meta_id,frecuencia,prestamo_id,usuario_id").limit(1);
    if (probe.error) return { error: probe.error, status: probe.status };
    const results = await Promise.all([
      get("periodos"), get("gastos"), get("deudas", "created_at"), get("deuda_cargos", "created_at"),
      get("ingresos"), get("metas", "created_at"), get("meta_movs", "created_at"),
      get("prestamos", "created_at"), get("prestamo_movs", "created_at"), get("meta_items", "orden"),
      sb.from("deudas").select("id,dia_pago,interes_frec,pago_plan,fecha_meta,cargo_mensual,cargo_nota").limit(1),
      sb.from("metas").select("id,rendimiento_pct,aporte_quincenal").limit(1),
      sb.from("ingresos").select("id,prestamo_id").limit(1),
      sb.from("prestamos").select("id,fecha,fecha_pago").limit(1),
      sb.from("periodos").select("id,topes").limit(1),
    ]);
    const bad = results.find((r) => r.error);
    if (bad) return { error: bad.error, status: bad.status };
    const [periodos, gastos, deudas, cargos, ingresos, metas, metaMovs, prestamos, prestamoMovs, metaItems] = results.map((r) => r.data);
    return { data: { periodos, gastos, deudas, cargos, ingresos, metas, metaMovs, prestamos, prestamoMovs, metaItems } };
  }

  let hasData = false;
  async function loadRemote() {
    if (queue.length || !session?.token) return;  // primero hay que enviar lo pendiente
    if (!sesionOk && (await verificarSesion()) === false) return;  // sin sesión llegaría vacío
    let res;
    try { res = await busy(fetchAll()); } catch (err) { res = { error: err, status: 0 }; }
    if (res.error) {
      if (isSchemaErr(res.error)) return needsMigration();
      console.error(res.error);
      if (!res.status) { S.offline = true; renderSync(); }
      if (!hasData) showSetup("No se pudo conectar", `Revisa <b>config.js</b>, tu conexión y que hayas ejecutado <b>schema.sql</b> en Supabase.<br><br><code>${esc(res.error.message)}</code>`);
      return;
    }
    if (queue.length) return;                     // hubo cambios mientras cargaba
    S.offline = false;
    Object.assign(S, res.data);
    hasData = true;
    persist(); showApp(); render();
  }

  async function loadAll() {
    try {
      const cached = JSON.parse(store.get(CACHE_KEY) || "null");
      if (cached?.periodos) { Object.assign(S, cached); hasData = true; showApp(); render(); }
    } catch { /* caché dañado */ }
    renderSync();
    await flush();
    await loadRemote();
  }

  // ---------- Render ----------
  function render() {
    S.periodos.sort((a, b) => b.fecha.localeCompare(a.fecha));
    if (!current()) S.currentId = S.periodos[0]?.id ?? null;
    renderPeriodSelect();
    renderPeriodo();
    renderDeudas();
    renderMetas();
    if (S.tab === "reportes") renderReportes();
  }

  function renderPeriodSelect() {
    $("#periodSelect").innerHTML = S.periodos
      .map((p) => `<option value="${p.id}" ${p.id === S.currentId ? "selected" : ""}>${esc(p.nombre)}</option>`)
      .join("");
  }

  // Texto y nivel del vencimiento de un gasto
  function venceInfo(g) {
    if (!g.vence) return null;
    if (g.pagado) return { txt: "vence " + shortDate(g.vence), cls: "" };
    const n = daysBetween(today(), parseISO(g.vence));
    if (n < 0) return { txt: `vencido hace ${-n} día${n === -1 ? "" : "s"}`, cls: "neg", alert: true };
    if (n <= 3) return { txt: "vence " + enDias(n), cls: "warn", alert: true };
    return { txt: "vence " + shortDate(g.vence), cls: "" };
  }

  function deudaPagoInfo(d) {
    if (!d.dia_pago || saldoDeuda(d) <= 0) return null;
    const n = daysBetween(today(), nextDayOfMonth(d.dia_pago));
    return { n, txt: `pago ${enDias(n)}`, alert: n <= 5 };
  }

  function renderAlerts(p, gs) {
    const items = [];
    gs.forEach((g) => {
      const v = venceInfo(g);
      if (v?.alert) items.push({ cls: v.cls, html: `<b>${esc(g.descripcion)}</b> ${v.txt} · ${fmt(+g.monto)}` });
    });
    S.deudas.forEach((d) => {
      const pi = deudaPagoInfo(d);
      if (pi?.alert) items.push({ cls: pi.n <= 1 ? "neg" : "warn", icon: "credit-card", html: `<b>${esc(d.nombre)}</b>: ${pi.txt} (día ${d.dia_pago})${d.pago_minimo ? ` · mínimo ${fmt(+d.pago_minimo)}` : ""}` });
    });
    // Préstamos (solo en la quincena más reciente): fecha acordada cerca o vencida, o 30+ días sin abonar
    if (p.id === S.periodos[0]?.id) S.prestamos.forEach((pr) => {
      const i = prestamoInfo(pr);
      if (i.saldo <= 0) return;
      const quien = `<b>${esc(pr.nombre)}</b> te debe ${fmt(i.saldo)}`;
      if (i.vence != null && i.vence <= 3) {
        items.push({ cls: i.vence < 0 ? "neg" : "warn", icon: "alarm-clock", html: `${quien}: ${i.vence < 0 ? `debía pagarte hace ${-i.vence} día${i.vence === -1 ? "" : "s"} (${longDate(pr.fecha_pago)})` : `debe pagarte ${enDias(i.vence)}`}` });
      } else if (i.sinAbonar >= 30) {
        items.push({ cls: "info", icon: "hourglass", html: `${quien} · ${i.sinAbonar} días sin abonar` });
      }
    });
    // Metas: solo en la quincena más reciente, si lo planeado no alcanza el ritmo necesario
    if (p.id === S.periodos[0]?.id) S.metas.forEach((m) => {
      const falta = round2(+m.objetivo - saldoMeta(m));
      const pat = patronMeta(m);
      if (falta <= 0 || !tocaAbono(pat, p.fecha)) return;
      // Lo que hace falta en cada aporte, contando esta quincena como si aún no tuviera aporte
      const cal = calendarioMeta(m);
      cal.reg = cal.reg.map((f) => (f.fecha === p.fecha ? { ...f, pago: null } : f));
      const pf = m.fecha_meta ? aporteParaFecha(m, cal) : null;
      const nec = pf && !pf.error ? pf.pago : null;
      const meta = nec ?? (+m.aporte_quincenal || 0);
      const planeado = round2(sum(gs.filter((g) => g.meta_id === m.id), (g) => g.monto));
      if (meta <= 0 || planeado >= meta - 0.5) return;
      const add = round2(Math.min(meta - planeado, falta));
      items.push({
        cls: "info", icon: "piggy-bank",
        html: `<b>${esc(m.nombre)}</b>: ${nec != null ? `para llegar al ${longDate(m.fecha_meta)} necesitas ${fmt(meta)} ${cadaTxt(pat)}` : `tu aporte es de ${fmt(meta)}`}; ${planeado ? `tienes ${fmt(planeado)} planeado` : "no hay aporte en esta quincena"}.`,
        btn: `<button class="btn sm" type="button" data-action="add-aporte" data-meta="${m.id}" data-monto="${add}">${ic("plus", 16)}${fmt(add)}</button>`,
      });
    });
    // Topes: solo de la quincena en curso, aunque se esté viendo otra (al tocarlos se pasa a ella); el rojo primero
    const q = quincenaEnCurso();
    if (q) {
      const otra = q.id !== p.id;
      topesDe(q).map((t) => ({ t, n: nivelTope(t) })).filter((x) => x.n !== "pos")
        .sort((a, b) => (b.n === "neg") - (a.n === "neg"))
        .forEach(({ t, n }) => {
          const c = catInfo(t.cat);
          items.push({
            cls: n, icon: c[1], act: otra ? "ir-en-curso" : null,
            html: `${otra ? `${quincenaDel(q.fecha)}: ` : ""}<b>${c[2]}</b> ${n === "neg"
              ? `pasado del tope por ${fmt(-t.queda)} (${fmt(t.usado)} de ${fmt(t.tope)})`
              : `al ${Math.floor(t.pct)} % del tope · te quedan ${fmt(t.queda)}`}`,
          });
        });
    }
    const box = $("#alerts");
    box.classList.toggle("hidden", !items.length);
    box.innerHTML = items.map((a) => `<div class="alert ${a.cls}${a.act ? " clickable" : ""}"${a.act ? ` data-action="${a.act}" role="button" tabindex="0"` : ""}>${ic(a.icon ?? "triangle-alert", 18)}<span class="alert-txt">${a.html}</span>${a.btn ?? ""}</div>`).join("");
  }

  function renderPeriodo() {
    const p = current();
    $("#emptyPeriods").classList.toggle("hidden", !!p);
    $("#periodContent").classList.toggle("hidden", !p);
    $(".period-bar").classList.toggle("hidden", !p);
    if (!p) return;
    store.set("periodo", p.id);

    const r = resumen(p);
    renderAlerts(p, r.gs);
    const bal = $("#balance");
    bal.textContent = fmt(r.balance);
    bal.className = "hero-amount " + (r.balance < 0 ? "neg" : "");
    $("#progressBar").style.width = (r.total > 0 ? Math.min(100, (r.pagado / r.total) * 100) : 0) + "%";
    $("#paidCount").textContent = `${r.nPagados} de ${r.gs.length} pagados`;
    // Con topes, "si pagas todo" aparta lo que aún puedes gastar en ellos, y el desglose lo explica
    $("#afterAll").textContent = r.reservaTopes > 0 ? `Si pagas todo y gastas tus topes: ${fmt(r.finalBalance)}`
      : r.pendiente > 0 ? `Si pagas todo: ${fmt(r.finalBalance)}` : "Todo pagado";
    $("#afterAllDetalle").classList.toggle("hidden", !(r.reservaTopes > 0));
    $("#afterAllDetalle").textContent = `${fmt(r.sinTopes)} − ${fmt(r.reservaTopes)} apartados para topes`;
    renderTopes(p, r.topes);
    if (document.activeElement !== $("#salaryInput")) $("#salaryInput").value = fmt(+p.salario);
    $("#totalExtra").textContent = fmt(r.extra);
    $("#totalGastos").textContent = fmt(r.total);
    $("#totalPagado").textContent = fmt(r.pagado);
    $("#totalPendiente").textContent = fmt(r.pendiente);
    $("#totalAhorro").textContent = fmt(r.ahorro);

    $("#hidePaidBtn").setAttribute("aria-pressed", S.hidePaid);
    const lista = S.hidePaid ? r.gs.filter((g) => !g.pagado) : r.gs;
    $("#gastoList").innerHTML = lista.map((g) => {
      const cat = catInfo(g.categoria);
      const v = venceInfo(g);
      const deuda = g.deuda_id && byId("deudas", g.deuda_id);
      const meta = g.meta_id && byId("metas", g.meta_id);
      const prest = g.prestamo_id && byId("prestamos", g.prestamo_id);
      const bits = [
        g.pagado ? "Pagado" : "Pendiente",
        v && `<span class="${v.cls}">${v.txt}</span>`,
        g.fijo && (g.frecuencia === "mensual" ? `<span title="Se repite cada mes">${ic("calendar", 12)} mensual</span>` : `<span title="Se repite cada quincena">${ic("pin", 12)} fijo</span>`),
        deuda && `<span class="badge">Abono ${esc(deuda.nombre)}</span>`,
        meta && `<span class="badge">Ahorro ${esc(meta.nombre)}</span>`,
        prest && `<span class="badge">Préstamo a ${esc(prest.nombre)}</span>`,
      ].filter(Boolean);
      return `
      <li class="item ${g.pagado ? "paid" : ""}" data-id="${g.id}">
        <button class="toggle" type="button" data-act="toggle" aria-label="${g.pagado ? "Marcar como no pagado" : "Marcar como pagado"}">${ic("check", 16)}</button>
        <div class="body" data-act="edit">
          <div class="desc">${cat ? `<span class="cat" title="${cat[2]}">${ic(cat[1], 15)}</span>` : ""}${esc(g.descripcion)}</div>
          <div class="meta">${bits.join(" · ")}</div>
        </div>
        <span class="amt" data-act="edit">${fmt(+g.monto)}</span>
      </li>`;
    }).join("");
    $("#noGastos").classList.toggle("hidden", lista.length > 0);
    if (!lista.length && r.gs.length) $("#noGastos").innerHTML = `${ic("circle-check", 18, "pos")} Todo pagado. Buen trabajo.`;
    else $("#noGastos").innerHTML = "Sin gastos. Toca <b>Agregar</b> para anotar el primero.";

    const ings = ingresosDe(p.id);
    $("#ingresoList").innerHTML = ings.map((i) => `
      <li class="item slim" data-id="${i.id}">
        <div class="body"><div class="desc">${esc(i.descripcion)}</div>${i.prestamo_id && byId("prestamos", i.prestamo_id) ? `<div class="meta"><span class="badge">Devolución de ${esc(byId("prestamos", i.prestamo_id).nombre)}</span></div>` : ""}</div>
        <span class="amt pos">+${fmt(+i.monto)}</span>
      </li>`).join("");
    $("#noIngresos").classList.toggle("hidden", ings.length > 0);
  }

  // Categorías que pueden tener tope (deudas y ahorro son pagos planeados)
  const CATS_TOPE = () => CATS.filter(([k]) => !["deudas", "ahorro"].includes(k));

  function renderTopes(p, topes) {
    const enCurso = quincenaEnCurso()?.id === p.id;
    const fin = finQuincena(p.fecha), dias = daysBetween(today(), parseISO(fin));
    $("#topeList").innerHTML = topes.map((t) => {
      const c = catInfo(t.cat), n = nivelTope(t);
      const wG = Math.min(100, (t.gastado / t.tope) * 100), wC = Math.min(100 - wG, (t.comprometido / t.tope) * 100);
      const ritmo = !enCurso ? "" : t.queda <= 0 ? ` · Sin margen hasta el ${longDate(fin)}`
        : ` · ${plural(dias, "día")} → ~${ritmoTope(t.queda, dias)}/día`;
      return `
      <li class="item tope" data-cat="${t.cat}">
        <div class="body" data-act="edit">
          <div class="hero-row"><span class="desc"><span class="cat">${ic(c[1], 15)}</span>${c[2]}</span><span class="small"><b>${fmt(t.gastado)}</b> de ${fmt(t.tope)}</span></div>
          <div class="progress tope-bar ${n}" aria-hidden="true"><div style="width:${wG}%"></div><div class="tenue" style="width:${wC}%"></div></div>
          <div class="meta"><span class="${n === "pos" ? "" : n}">${t.queda < 0 ? `Te pasaste ${fmt(-t.queda)}` : `Te quedan ${fmt(t.queda)}`}</span>${ritmo}</div>
        </div>
        <button class="chip" type="button" data-act="add" aria-label="Anotar gasto de ${c[2]}">${ic("plus", 16)}</button>
      </li>`;
    }).join("");
    $("#noTopes").classList.toggle("hidden", topes.length > 0);
    $("#addTopeBtn").classList.toggle("hidden", topes.length >= CATS_TOPE().length);
  }

  function renderDeudas() {
    const ds = S.deudas;
    $("#noDeudas").classList.toggle("hidden", ds.length > 0);
    const total = sum(ds, saldoDeuda);
    $("#deudaTotal").textContent = ds.length ? "Total: " + fmt(total) : "";

    const conLimite = ds.filter((d) => +d.limite > 0);
    const usoTotal = conLimite.length ? sum(conLimite, saldoDeuda) / sum(conLimite, (d) => d.limite) * 100 : null;
    $("#deudaSummary").classList.toggle("hidden", !ds.length);
    $("#deudaSummary").innerHTML = ds.length ? `
      <div class="stat"><span class="label">Deuda total</span><strong>${fmt(total)}</strong></div>
      <div class="stat"><span class="label">Uso del crédito</span><strong class="${usoCls(usoTotal)}">${usoTotal == null ? "—" : usoTotal.toFixed(0) + "%"}</strong>
        ${usoTotal != null ? `<span class="muted small">${usoTotal > 30 ? `${icOjo()} ideal: menos de 30%` : `${icOk()} por debajo de 30%`}</span>` : ""}</div>` : "";

    const pName = (id) => byId("periodos", id)?.nombre ?? "";
    $("#deudaList").innerHTML = ds.map((d) => {
      const saldo = saldoDeuda(d);
      const movs = [
        ...S.cargos.filter((c) => c.deuda_id === d.id).map((c) => ({ t: c.created_at, label: c.nota || "Cargo", m: +c.monto, cargoId: c.id })),
        ...S.gastos.filter((g) => g.deuda_id === d.id && g.pagado).map((g) => ({ t: byId("periodos", g.periodo_id)?.fecha ?? g.created_at, label: "Abono · " + pName(g.periodo_id), m: -g.monto })),
      ].sort((a, b) => String(b.t).localeCompare(String(a.t)));
      const meta = d.meta != null ? +d.meta : null;
      // progreso hacia la meta, medido desde el saldo inicial
      const pct = meta != null && +d.saldo_inicial > meta
        ? Math.max(0, Math.min(100, ((+d.saldo_inicial - saldo) / (+d.saldo_inicial - meta)) * 100)) : null;
      const uso = +d.limite > 0 ? Math.max(0, (saldo / +d.limite) * 100) : null;
      const pi = deudaPagoInfo(d);
      const plan = saldo > 0 ? planDeudaLineas(d) : [];
      const fechas = [
        d.dia_corte && `Corte: día ${d.dia_corte}`,
        d.dia_pago && `Pago: día ${d.dia_pago}${pi ? ` <b class="${pi.alert ? "warn" : ""}">(${pi.txt})</b>` : ""}`,
        d.pago_minimo && `Mínimo ${fmt(+d.pago_minimo)}`,
        +d.cargo_mensual && `Cargos fijos ${fmt(+d.cargo_mensual)}/mes${d.cargo_nota ? ` (${esc(d.cargo_nota)})` : ""}`,
      ].filter(Boolean);
      return `
      <div class="card deuda" data-id="${d.id}">
        <div class="deuda-top">
          <h2>${esc(d.nombre)}</h2>
          <span class="deuda-saldo ${saldo <= 0 ? "pos" : ""}">${fmt(saldo)}</span>
        </div>
        ${uso != null ? `
        <div class="uso">
          <div class="hero-row small"><span>Uso del crédito <b class="${usoCls(uso)}">${uso.toFixed(0)}%</b>${uso > 30 ? " " + icOjo() : ""}</span><span class="muted">Disponible ${fmt(+d.limite - saldo)} de ${fmt(+d.limite)}</span></div>
          <div class="progress uso-bar"><div class="${usoCls(uso)}" style="width:${Math.min(100, uso)}%"></div><span class="mark30" title="30%"></span></div>
        </div>` : ""}
        <div class="deuda-meta">
          ${fechas.map((f) => `<span>${f}</span>`).join("")}
          ${meta != null ? `<span>Meta: ${fmt(meta)} ${saldo <= meta ? icOk() : `(faltan ${fmt(saldo - meta)})`}</span>` : ""}
          ${+d.interes_pct ? `<span>Interés ${+d.interes_pct}% ${d.interes_frec === "quincenal" ? "quincenal" : "mensual"}</span>` : ""}
        </div>
        ${pct != null ? `<div class="progress meta"><div style="width:${pct}%"></div></div>` : ""}
        ${plan.length ? `<div class="meta-plan">${plan.map((l) => `<span>${l}</span>`).join("")}</div>` : ""}
        <div class="deuda-actions">
          ${+d.interes_pct ? `<button class="btn sm" type="button" data-act="interes">+ Interés ${+d.interes_pct}%</button>` : ""}
          ${+d.cargo_mensual ? `<button class="btn sm" type="button" data-act="cargo-fijo">+ Cargos fijos ${fmt(+d.cargo_mensual)}</button>` : ""}
          <button class="btn sm" type="button" data-act="cargo">± Cargo</button>
          <button class="btn sm ghost" type="button" data-act="edit">Editar</button>
        </div>
        ${saldo > 0 ? `<details class="plan" data-deuda="${d.id}" ${deudasAbiertas.has(d.id) ? "open" : ""}><summary>${ic("calendar-days", 16)}Plan de pagos y escenarios</summary><div class="plan-body">${planDeudaHTML(d, escenariosDeuda(d))}</div></details>` : ""}
        ${movs.length ? `<details><summary>Movimientos (${movs.length})</summary><div class="movs">
          ${movs.map((m) => `<div><span>${esc(m.label)}</span><span class="mov-amt"><span class="${m.m < 0 ? "pos" : "neg"}">${m.m < 0 ? "−" : "+"}${fmt(Math.abs(m.m))}</span>${m.cargoId ? `<button class="mov-del" type="button" data-act="del-cargo" data-cargo="${m.cargoId}" title="Eliminar cargo" aria-label="Eliminar cargo">${ic("x", 14)}</button>` : ""}</span></div>`).join("")}
        </div></details>` : ""}
      </div>`;
    }).join("");
    renderPrestamos();
    renderSim();
  }

  // ---------- Te deben (préstamos) ----------
  function renderPrestamos() {
    const ps = S.prestamos;
    const total = sum(ps, saldoPrestamo);
    $("#prestamoTotal").textContent = ps.length ? "Total: " + fmt(total) : "";
    $("#noPrestamos").classList.toggle("hidden", ps.length > 0);
    const pName = (id) => byId("periodos", id)?.nombre ?? "";
    const pFecha = (id, alt) => byId("periodos", id)?.fecha ?? alt;
    $("#prestamoList").innerHTML = ps.map((pr) => {
      const info = prestamoInfo(pr);
      const saldo = info.saldo;
      const movs = [
        ...S.prestamoMovs.filter((x) => x.prestamo_id === pr.id).map((x) => ({ t: x.created_at, label: x.nota || (x.monto < 0 ? "Me devolvió" : "Le presté"), m: +x.monto, movId: x.id })),
        ...S.gastos.filter((g) => g.prestamo_id === pr.id && g.pagado).map((g) => ({ t: pFecha(g.periodo_id, g.created_at), label: "Le presté · " + pName(g.periodo_id), m: +g.monto })),
        ...S.ingresos.filter((i) => i.prestamo_id === pr.id).map((i) => ({ t: pFecha(i.periodo_id, i.created_at), label: "Me devolvió · " + pName(i.periodo_id), m: -i.monto })),
      ].sort((a, b) => String(b.t).localeCompare(String(a.t)));
      return `
      <div class="card deuda prestamo" data-id="${pr.id}">
        <div class="deuda-top">
          <h2>${esc(pr.nombre)}</h2>
          <span class="deuda-saldo ${saldo <= 0 ? "pos" : ""}">${saldo <= 0 ? "Al día" : fmt(saldo)}</span>
        </div>
        <div class="deuda-meta">
          ${pr.nota ? `<span>${esc(pr.nota)}</span>` : ""}
          ${pr.fecha ? `<span>Prestado el ${longDate(pr.fecha)}</span>` : ""}
          ${pr.fecha_pago ? `<span>Debe pagarte el ${longDate(pr.fecha_pago)}${info.vence != null ? ` <b class="${info.vence < 0 ? "neg" : info.vence <= 3 ? "warn" : ""}">(${info.vence < 0 ? `atrasado ${-info.vence} día${info.vence === -1 ? "" : "s"}` : enDias(info.vence)})</b>` : ""}</span>` : ""}
          ${saldo > 0 ? `<span class="${info.sinAbonar >= 30 ? "warn" : ""}">${info.sinAbonar} día${info.sinAbonar === 1 ? "" : "s"} sin abonar${info.ultimo ? ` (último: ${longDate(info.ultimo)})` : ""}</span>` : ""}
        </div>
        <div class="deuda-actions">
          <button class="btn sm" type="button" data-act="presto">+ Le presté</button>
          <button class="btn sm" type="button" data-act="devolvio">${ic("check", 16)}Me devolvió</button>
          <button class="btn sm ghost" type="button" data-act="edit">Editar</button>
          <button class="btn sm danger" type="button" data-act="delete">Eliminar</button>
        </div>
        ${movs.length ? `<details><summary>Movimientos (${movs.length})</summary><div class="movs">
          ${movs.map((x) => `<div><span>${esc(x.label)}</span><span class="mov-amt"><span class="${x.m < 0 ? "pos" : ""}">${x.m < 0 ? "−" : "+"}${fmt(Math.abs(x.m))}</span>${x.movId ? `<button class="mov-del" type="button" data-act="del-mov" data-mov="${x.movId}" title="Eliminar movimiento" aria-label="Eliminar movimiento">${ic("x", 14)}</button>` : ""}</span></div>`).join("")}
        </div></details>` : ""}
      </div>`;
    }).join("");
  }

  const usoCls = (u) => (u == null ? "" : u > 50 ? "neg" : u > 30 ? "warn" : "pos");

  // ---------- Simulador de deudas ----------
  // Tasa por quincena a partir del % y la frecuencia
  const tasaQ = (d) => {
    const r = (+d.interes_pct || 0) / 100;
    return d.interes_frec === "quincenal" ? r : Math.pow(1 + r, 0.5) - 1;
  };

  function simular(deudas, pago, estrategia) {
    const ds = deudas.map((d) => ({ id: d.id, nombre: d.nombre, saldo: saldoDeuda(d), rate: tasaQ(d), min: (+d.pago_minimo || 0) / 2, fijo: (+d.cargo_mensual || 0) / 2 }))   // mínimo y cargos mensuales → por quincena
      .filter((d) => d.saldo > 0.005);
    const serie = [sum(ds, (d) => d.saldo)];
    const fin = {};
    let interes = 0, cargos = 0, k = 0;
    while (ds.some((d) => d.saldo > 0.005) && k < 600) {
      k++;
      ds.forEach((d) => { if (d.saldo > 0) { const i = d.saldo * d.rate; d.saldo += i + d.fijo; interes += i; cargos += d.fijo; } });
      let disp = pago;
      ds.forEach((d) => { if (d.saldo > 0) { const p = Math.min(d.min, d.saldo, disp); d.saldo -= p; disp -= p; } });
      const orden = ds.filter((d) => d.saldo > 0.005).sort(estrategia === "avalancha"
        ? (a, b) => b.rate - a.rate || a.saldo - b.saldo
        : (a, b) => a.saldo - b.saldo || b.rate - a.rate);
      for (const d of orden) { if (disp <= 0) break; const p = Math.min(d.saldo, disp); d.saldo -= p; disp -= p; }
      ds.forEach((d) => { if (d.saldo <= 0.005 && !fin[d.id]) { d.saldo = 0; fin[d.id] = k; } });
      const tot = sum(ds, (d) => d.saldo);
      serie.push(tot);
      if (k > 2 && tot >= serie[k - 1] - 0.005) return { ok: false, serie };   // el pago no cubre el interés
    }
    const ok = !ds.some((d) => d.saldo > 0.005);
    return { ok, quincenas: k, interes: round2(interes), cargos: round2(cargos), fin, serie };
  }
  const fechaEn = (q) => { const d = today(); d.setDate(d.getDate() + Math.round(q * 15.22)); return d; };

  function sugerirPago() {
    const p = current();
    const abonos = p ? sum(gastosDe(p.id).filter((g) => g.deuda_id), (g) => g.monto) : 0;
    return round2(abonos || sum(S.deudas, (d) => d.pago_plan) || sum(S.deudas, (d) => d.pago_minimo) / 2);
  }

  let simStrategy = "avalancha";
  function renderSim() {
    const activas = S.deudas.filter((d) => saldoDeuda(d) > 0);
    $("#simCard").classList.toggle("hidden", !activas.length);
    if (!activas.length) return;
    const input = $("#simPago");
    if (document.activeElement !== input && !input.dataset.touched) input.value = sugerirPago() || "";
    const pago = parseNum(input.value);
    const minTotal = round2(sum(activas, (d) => d.pago_minimo) / 2);   // los mínimos son mensuales
    $("#simHint").textContent = "Por defecto, la suma de los abonos a deudas de esta quincena." +
      (minTotal ? ` Pagos mínimos: ${fmt(minTotal * 2)} al mes (${fmt(minTotal)} por quincena).` : "") +
      (activas.some((d) => !+d.interes_pct) ? " Las deudas sin interés % se simulan sin interés." : "");
    const out = $("#simResults");
    if (!pago || Number.isNaN(pago) || pago <= 0) { out.innerHTML = `<p class="muted">Escribe cuánto puedes pagar por quincena.</p>`; return; }
    if (pago < minTotal) { out.innerHTML = `<p class="warn">El pago no alcanza para cubrir los mínimos (${fmt(minTotal)} por quincena).</p>`; return; }

    const av = simular(activas, pago, "avalancha");
    const bn = simular(activas, pago, "bola");
    if (!av.ok && !bn.ok) { out.innerHTML = `<p class="neg">${ic("triangle-alert", 16)} Con ${fmt(pago)} por quincena la deuda no baja: el interés es mayor o igual al pago.</p>`; return; }

    const card = (key, title, sub, r, other) => {
      const better = r.ok && other.ok && r.interes < other.interes - 0.5;
      return `
      <button type="button" class="sim-opt ${simStrategy === key ? "sel" : ""}" data-strat="${key}" aria-pressed="${simStrategy === key}">
        <span class="sim-title"><i class="sw" style="background:var(${key === "avalancha" ? "--series-1" : "--series-2"})"></i>${title}</span>
        <span class="muted small">${sub}</span>
        ${r.ok ? `
        <strong>${r.quincenas} quincenas</strong>
        <span class="small">Libre ≈ ${monthYear(fechaEn(r.quincenas))}</span>
        <span class="small">Interés total: ${fmt(r.interes)}</span>
        ${better ? `<span class="small pos">${ic("check", 14)} Ahorras ${fmt(other.interes - r.interes)}</span>` : ""}` : `<span class="neg small">No termina de pagarse</span>`}
      </button>`;
    };
    const sel = simStrategy === "avalancha" ? av : bn;
    const orden = sel.ok ? activas.map((d) => ({ d, q: sel.fin[d.id] })).sort((a, b) => a.q - b.q) : [];
    out.innerHTML = `
      <div class="sim-grid">
        ${card("avalancha", "Avalancha", "Primero la de mayor interés", av, bn)}
        ${card("bola", "Bola de nieve", "Primero la de menor saldo", bn, av)}
      </div>
      ${orden.length ? `<h3 class="sub">Orden de pago (${simStrategy === "avalancha" ? "avalancha" : "bola de nieve"})</h3>
      <ol class="sim-order">${orden.map(({ d, q }) => `<li><span>${esc(d.nombre)}</span><span class="muted">${q} quinc. · ${monthYear(fechaEn(q))}</span></li>`).join("")}</ol>` : ""}
      <h3 class="sub">Saldo total proyectado</h3>
      <div class="legend"><span><i style="background:var(--series-1)"></i>Avalancha</span><span><i style="background:var(--series-2)"></i>Bola de nieve</span></div>
      <div id="chartSim" class="chart"></div>`;
    const n = Math.max(av.serie.length, bn.serie.length);
    const pad = (s) => Array.from({ length: n }, (_, i) => s[i] ?? (i < s.length ? s[i] : (av.ok && bn.ok ? 0 : null)));
    lineChart($("#chartSim"), {
      labels: Array.from({ length: n }, (_, i) => (i === 0 ? "Hoy" : `Q${i} · ${monthYear(fechaEn(i))}`)),
      xTicks: (i) => (i === 0 ? "Hoy" : monthYear(fechaEn(i))),
      series: [
        { name: "Avalancha", color: "--series-1", values: pad(av.serie) },
        { name: "Bola de nieve", color: "--series-2", values: pad(bn.serie) },
      ],
    });
  }
  $("#simPago").addEventListener("input", (e) => { e.target.dataset.touched = "1"; clearTimeout(renderSim.t); renderSim.t = setTimeout(renderSim, 250); });
  $("#simResults").addEventListener("click", (e) => {
    const b = e.target.closest("[data-strat]");
    if (b) { simStrategy = b.dataset.strat; renderSim(); }
  });

  // ---------- Plan de pago por deuda ----------
  // Fecha de la quincena siguiente (15 → 30, 30 → 15 del mes siguiente; febrero cierra el 28/29)
  const quincenaDespues = (fecha) => {
    const [y, m, day] = fecha.split("-").map(Number);
    let d = day < 20 ? new Date(y, m - 1, 30) : new Date(y, m, 15);
    if (d.getDate() !== 15 && d.getDate() !== 30) d = new Date(d.getFullYear(), d.getMonth(), 0);
    return iso(d);
  };
  // Gastos de una quincena vinculados a una deuda (deuda_id) o a una meta (meta_id)
  const vinculados = (campo, id, p) => S.gastos.filter((g) => g.periodo_id === p.id && g[campo] === id);
  const periodosAsc = () => [...S.periodos].sort((a, b) => a.fecha.localeCompare(b.fecha));

  // Abonos/aportes que ya están en tus quincenas y aún no se pagan: se usan tal cual en el plan.
  // El calendario arranca después de la última quincena con pago hecho (o en la última quincena si nunca se ha pagado).
  function calendarioDe(campo, id) {
    const ps = periodosAsc();
    if (!ps.length) return { reg: [], next: nextQuincena().fecha };
    const filas = ps.map((p) => {
      const gs = vinculados(campo, id, p);
      return { p, pagado: sum(gs.filter((g) => g.pagado), (g) => g.monto), pendiente: round2(sum(gs.filter((g) => !g.pagado), (g) => g.monto)) };
    });
    const lastPaid = filas.filter((f) => f.pagado > 0).at(-1)?.p.fecha ?? null;
    const latest = ps.at(-1).fecha;
    const firstPend = filas.find((f) => f.pendiente > 0)?.p.fecha;
    const desde = lastPaid ?? (firstPend && firstPend < latest ? firstPend : latest);
    const reg = filas
      .filter((f) => (lastPaid ? f.p.fecha > lastPaid || (f.p.fecha === lastPaid && f.pendiente > 0) : f.p.fecha >= desde))
      .map((f) => ({ fecha: f.p.fecha, pago: f.pendiente > 0 ? f.pendiente : null }));   // null: sin monto puesto, usa el del escenario
    return { reg, next: quincenaDespues(reg.at(-1)?.fecha ?? latest) };
  }

  // Cada cuánto se paga: cada quincena (mitad null) o una vez al mes, en la quincena del 15 (1) o del 30 (2).
  // Manda el gasto fijo marcado en tus quincenas ("cada quincena" / "cada mes"); si no hay, se deduce de las últimas quincenas.
  function patronDe(campo, id) {
    const ps = periodosAsc();
    const conFijo = ps.filter((p) => vinculados(campo, id, p).some((g) => g.fijo)).at(-1);
    if (conFijo) {
      const g = vinculados(campo, id, conFijo).find((g) => g.fijo);
      return { mitad: g.frecuencia === "mensual" ? mitad(conFijo.fecha) : null, fuente: "fijo" };
    }
    const conPago = ps.slice(-6).filter((p) => vinculados(campo, id, p).length);
    const mitades = new Set(conPago.map((p) => mitad(p.fecha)));
    return { mitad: conPago.length >= 2 && mitades.size === 1 ? [...mitades][0] : null, fuente: conPago.length ? "historial" : null };
  }
  const tocaAbono = (pat, fecha) => !pat.mitad || mitad(fecha) === pat.mitad;
  const cadaTxt = (pat) => (pat.mitad ? `al mes (quincena del ${pat.mitad === 1 ? "15" : "30"})` : "por quincena");
  const cadaCorto = (pat) => (pat.mitad ? "/mes" : "/quinc.");

  // Monto de cada pago para las quincenas que aún no lo tienen: el planeado o, si no hay,
  // el promedio de las últimas 6 quincenas que tienen pago (hecho o por hacer)
  function ritmoDe(campo, id, plan) {
    if (+plan > 0) return { monto: +plan, fuente: "plan" };
    const vals = periodosAsc().map((p) => sum(vinculados(campo, id, p), (g) => g.monto)).filter((v) => v > 0).slice(-6);
    if (!vals.length) return { monto: 0, fuente: "promedio" };
    return { monto: round2(sum(vals) / vals.length), fuente: "promedio" };
  }

  const calendarioDeuda = (d) => calendarioDe("deuda_id", d.id);
  const patronDeuda = (d) => patronDe("deuda_id", d.id);
  const ritmoDeuda = (d) => ritmoDe("deuda_id", d.id, d.pago_plan);

  // Tabla de abonos: cada quincena se suma el interés y, si le toca abono según el patrón, se abona.
  // Las quincenas con abono puesto usan ese monto; las demás que tocan, el pago del escenario.
  // Cada fila es un abono; su interés es el acumulado desde el abono anterior (más los cargos fijos).
  // Como el banco (y el botón + Interés): el interés mensual se cobra completo una vez al mes sobre el saldo,
  // igual que los cargos fijos, en la quincena del día de corte (o en la del 15 si no hay corte).
  // El interés quincenal se cobra cada quincena.
  // Si ya aplicaste con los botones el interés o los cargos fijos de ese corte (o de esa quincena, si el
  // interés es quincenal), ya están en el saldo y no se vuelven a sumar. Lo aplicado antes del día de corte
  // es del corte del mes anterior.
  function proyectarDeuda(d, pago, cal = calendarioDeuda(d), pat = patronDeuda(d)) {
    const r = (+d.interes_pct || 0) / 100, quincenal = d.interes_frec === "quincenal";
    const fijo = round2(+d.cargo_mensual || 0), mitadCorte = d.dia_corte > 15 ? 2 : 1;
    const notaFijo = d.cargo_nota || "Cargos fijos del mes";
    // Mes del corte al que pertenece una fecha (o la quincena, si porQuincena)
    const ciclo = (f) => {
      const [y, m, day] = f.split("-").map(Number);
      const dc = Math.min(d.dia_corte || 1, new Date(y, m, 0).getDate());
      return iso(new Date(y, m - 1 - (day < dc ? 1 : 0), 1)).slice(0, 7);
    };
    const clave = (f, porQuincena) => (porQuincena ? f.slice(0, 7) + "-" + mitad(f) : ciclo(f));
    const hechos = S.cargos.filter((x) => x.deuda_id === d.id).map((x) => ({ nota: x.nota ?? "", f: iso(new Date(x.created_at)) }));
    const aplicados = (pred, porQuincena) => new Map(hechos.filter(pred).map((x) => [clave(x.f, porQuincena), x.f]));
    const intHecho = aplicados((x) => x.nota.startsWith("Interés"), quincenal);
    const fijoHecho = aplicados((x) => x.nota === notaFijo);
    const omitidos = [];   // lo que no se suma porque ya lo aplicaste: { que, fecha, el }
    let saldo = saldoDeuda(d), interes = 0, cargos = 0, pagado = 0, k = 0, fecha = null, acum = 0, n = 0;
    const filas = [];
    while (saldo > 0.005 && n++ < 1200) {
      const f = cal.reg[k++];
      fecha = f ? f.fecha : k === cal.reg.length + 1 ? cal.next : quincenaDespues(fecha);
      const reg = f?.pago != null;
      const corte = mitad(fecha) === mitadCorte;
      const kF = fecha.slice(0, 7), kI = quincenal ? clave(fecha, true) : kF;   // la quincena del corte cae en el mes de su corte
      const tocaI = r > 0 && (quincenal || corte), tocaF = fijo > 0 && corte;
      if (tocaI && intHecho.has(kI)) omitidos.push({ que: "el interés", fecha, el: intHecho.get(kI) });
      if (tocaF && fijoHecho.has(kF)) omitidos.push({ que: "los cargos fijos", fecha, el: fijoHecho.get(kF) });
      const i = tocaI && !intHecho.has(kI) ? round2(saldo * r) : 0;
      const c = tocaF && !fijoHecho.has(kF) ? fijo : 0;
      saldo = round2(saldo + i + c); interes += i; cargos += c; acum = round2(acum + i + c);
      if (!reg && !tocaAbono(pat, fecha)) continue;
      const p = round2(Math.min(reg ? f.pago : pago, saldo));
      if (!reg && p <= acum) return { ok: false, filas, interes: round2(interes), cargos: round2(cargos), omitidos };   // el pago no cubre el interés
      saldo = round2(saldo - p); pagado += p;
      filas.push({ fecha, pago: p, interes: acum, saldo: Math.max(0, saldo), reg });
      acum = 0;
    }
    return { ok: saldo <= 0.005, filas, abonos: filas.length, quincenas: n, interes: round2(interes), cargos: round2(cargos), pagado: round2(pagado), fin: filas.at(-1)?.fecha, omitidos };
  }

  // Cuánto pagar en las quincenas sin monto puesto para lograrlo a más tardar en la fecha.
  // Búsqueda binaria sobre la proyección; hi es un pago que de seguro alcanza.
  function buscarPago(fecha, cal, proyectar, hi) {
    if (fecha < (cal.reg[0]?.fecha ?? cal.next)) return { error: "pasada" };
    const llega = (x) => { const r = proyectar(x); return r.ok && r.fin <= fecha ? r : null; };
    const solo = llega(0);
    if (solo) return { pago: 0, abonos: solo.abonos };
    if (!llega(hi)) return { error: "registrado" };     // ni con un pago enorme se llega a tiempo
    let lo = 0;
    for (let n = 0; n < 40; n++) { const mid = (lo + hi) / 2; if (llega(mid)) hi = mid; else lo = mid; }
    const pago = Math.ceil(hi * 100) / 100;
    return { pago, abonos: llega(pago)?.abonos ?? 0 };
  }

  // Cuánto pagar en las quincenas sin abono puesto para terminar a más tardar en la fecha meta
  function pagoParaFecha(d, fecha = d.fecha_meta) {
    if (!fecha) return null;
    if (saldoDeuda(d) <= 0) return { pago: 0, abonos: 0 };
    const cal = calendarioDeuda(d), pat = patronDeuda(d);
    return buscarPago(fecha, cal, (x) => proyectarDeuda(d, x, cal, pat), saldoDeuda(d) * 2 + 1);
  }

  const redondeoArriba = (v) => { const step = v < 100 ? 5 : v < 500 ? 10 : 50; return Math.ceil(v / step) * step; };
  const plural = (n, s) => `${n} ${s}${n === 1 ? "" : "s"}`;
  const quincTxt = (n) => plural(n, "quincena");
  const abonoTxt = (n) => plural(n, "abono");

  // Escenarios para comparar: tu plan, el de la fecha meta, pagar más y solo el mínimo
  function escenariosDeuda(d) {
    const cal = calendarioDeuda(d);
    const pat = patronDeuda(d);
    const ritmo = ritmoDeuda(d);
    const out = [];
    if (ritmo.monto > 0) out.push({ key: "plan", title: ritmo.fuente === "plan" ? "Tu plan" : "Tu ritmo actual", sub: ritmo.fuente === "plan" ? "Pago planeado" : "Promedio de tus abonos", pago: ritmo.monto });
    const pf = pagoParaFecha(d);
    if (pf?.pago > 0 && (!ritmo.monto || Math.abs(pf.pago - ritmo.monto) >= 1)) out.push({ key: "fecha", title: `Terminar en ${monthYear(parseISO(d.fecha_meta))}`, sub: "Tu fecha meta", pago: pf.pago });
    // El mínimo es mensual: completo si abonas una vez al mes, la mitad si abonas cada quincena
    const minQ = round2((+d.pago_minimo || 0) / (pat.mitad ? 1 : 2));
    const base = ritmo.monto || pf?.pago || minQ;
    if (base > 0) out.push({ key: "mas", title: "Pagando más", sub: "50% más en cada abono", pago: redondeoArriba(base * 1.5) });
    if (minQ > 0 && Math.abs(minQ - base) >= 1) out.push({ key: "min", title: "Solo el mínimo", sub: `${fmt(+d.pago_minimo)} al mes`, pago: minQ });
    return out.map((e) => ({ ...e, r: proyectarDeuda(d, e.pago, cal, pat) }));
  }

  // Textos del plan: deudas (abonos, interés) y metas (aportes, rendimiento)
  const VOC = {
    deuda: {
      abono: "abono", Abono: "Abono", Verbo: "Abonas", pagar: "pagar", interes: "Interés", saldo: "Saldo", llegas: "Terminas", malo: true,
      noOk: "No se termina: el interés y los cargos son mayores que el pago",
      vacio: "Define un <b>pago planeado</b> o una <b>fecha para terminar</b> en Editar y aquí verás el calendario de pagos.",
      total: (r) => `Total a pagar <b>${fmt(r.pagado)}</b>, de los cuales <b class="${r.interes > 0 ? "warn" : ""}">${fmt(r.interes)}</b> son intereses${r.cargos > 0 ? ` y <b class="warn">${fmt(r.cargos)}</b> cargos fijos` : ""}.`,
    },
    meta: {
      abono: "aporte", Abono: "Aporte", Verbo: "Aportas", pagar: "aportar", interes: "Rendimiento", saldo: "Ahorrado", llegas: "Llegas", malo: false, chart: true,
      noOk: "No llegas a la meta con este aporte",
      vacio: "Define un <b>aporte planeado</b> o una <b>fecha</b> en Editar y aquí verás el calendario de aportes.",
      total: (r) => `Aportas <b>${fmt(r.pagado)}</b>${r.interes > 0 ? ` y ganas <b class="pos">${fmt(r.interes)}</b> de rendimiento` : ""}.`,
    },
  };
  const abonosTxt = (v, n) => plural(n, v.abono);

  const planEsc = new Map();           // escenario elegido por deuda o meta
  const deudasAbiertas = new Set();    // planes desplegados (sobreviven al re-render)
  const escElegido = (id, escs) => escs.find((e) => e.key === planEsc.get(id)) ?? escs[0];

  // Escenarios, nota del patrón, tabla y (en metas) gráfica del escenario elegido
  function planHTML(v, id, escs, pat, regs, conPlan) {
    if (!escs.length) return `<p class="muted small">${v.vacio}</p>`;
    const sel = escElegido(id, escs);
    const ref = escs[0];
    const cmp = (e) => {
      if (e === ref || !e.r.ok || !ref.r.ok) return "";
      const dq = ref.r.quincenas - e.r.quincenas;
      const costo = (r) => r.interes + (r.cargos ?? 0);   // en deudas, terminar antes también ahorra cargos fijos
      const di = round2(v.malo ? costo(ref.r) - costo(e.r) : e.r.interes - ref.r.interes);   // > 0: a tu favor
      const t = [dq > 0 ? `${quincTxt(dq)} antes` : dq < 0 ? `${quincTxt(-dq)} después` : "",
        di > 0.5 ? (v.malo ? `ahorras ${fmt(di)}` : `${fmt(di)} más de rendimiento`)
        : di < -0.5 ? (v.malo ? `${fmt(-di)} más de ${e.r.cargos ? "interés y cargos" : "interés"}` : `${fmt(-di)} menos de rendimiento`) : ""].filter(Boolean).join(" · ");
      const bien = di > 0.5 || dq > 0;
      return t ? `<span class="small ${bien ? "pos" : "warn"}">${bien ? icOk() : icOjo()} ${t}</span>` : "";
    };
    const card = (e) => `
      <button type="button" class="sim-opt ${e === sel ? "sel" : ""}" data-act="esc" data-esc="${e.key}" aria-pressed="${e === sel}">
        <span class="sim-title">${esc(e.title)}</span>
        <span class="muted small">${esc(e.sub)}</span>
        <strong>${regs.length ? `<span class="muted small">luego </span>` : ""}${fmt(e.pago)}<span class="muted small"> ${cadaCorto(pat)}</span></strong>
        ${e.r.ok ? `<span class="small">${v.llegas} ${monthYear(parseISO(e.r.fin))} · ${abonosTxt(v, e.r.abonos)}</span>
        ${v.malo || e.r.interes > 0 ? `<span class="small">${v.interes}: ${fmt(e.r.interes)}${e.r.cargos > 0 ? ` · cargos ${fmt(e.r.cargos)}` : ""}</span>` : ""}${cmp(e)}`
        : `<span class="neg small">${v.noOk}</span>`}
      </button>`;
    const patNota = pat.mitad
      ? `${ic("repeat", 14)} ${v.Verbo} <b>una vez al mes</b>, en la quincena del ${pat.mitad === 1 ? "15" : "30"}${pat.fuente === "fijo" ? ` (tu ${v.abono} fijo está marcado “cada mes”)` : " (como en tus últimas quincenas)"}.${v.malo ? " El interés de la otra quincena se suma al siguiente abono." : ""}`
      : pat.fuente === "fijo" ? `${ic("repeat", 14)} ${v.Verbo} <b>cada quincena</b> (tu ${v.abono} fijo está marcado “cada quincena”).`
      : pat.fuente === "historial" ? `${ic("repeat", 14)} ${v.Verbo} <b>cada quincena</b>, como en tus últimas quincenas.` : "";
    const r = sel.r;
    const MAXF = 120;
    const ult = r.filas.length - 1;
    return `
      ${patNota ? `<p class="small plan-nota">${patNota}</p>` : ""}
      ${regs.length ? `<p class="small plan-nota">${ic("notebook-pen", 14)} Se ${regs.length === 1 ? `usa el <b>${v.abono}</b>` : `usan los <b>${regs.length} ${v.abono}s</b>`} que ya pusiste en tus quincenas (${fmt(sum(regs, (f) => f.pago))}). Cada escenario dice cuánto ${v.pagar} <b>en los ${v.abono}s siguientes</b>.</p>` : ""}
      <div class="esc-grid">${escs.map(card).join("")}</div>
      ${sel.key !== "plan" || !conPlan ? `<button type="button" class="btn sm primary" data-act="usar-plan" data-pago="${sel.pago}">Usar ${fmt(sel.pago)} ${cadaTxt(pat)} como mi plan</button>` : ""}
      ${v.chart && r.serie?.length > 1 ? `<div class="chart"></div>` : ""}
      ${r.filas.length ? `
      <div class="plan-tabla">
        <table>
          <thead><tr><th>Quincena</th><th>${v.Abono}</th><th>${v.col ?? v.interes}</th><th>${v.saldo}</th></tr></thead>
          <tbody>${r.filas.slice(0, MAXF).map((f, i) => `
            <tr class="${r.ok && i === ult ? "fin" : ""}"><td>${longDate(f.fecha)}${f.reg ? ` <span title="Monto puesto en tu quincena" aria-label="Monto puesto en tu quincena">${ic("notebook-pen", 13)}</span>` : ""}</td><td>${!f.pago ? "—" : f.reg ? `<b>${fmt(f.pago)}</b>` : fmt(f.pago)}</td><td class="muted">${f.interes ? fmt(f.interes) : "—"}</td><td>${r.ok && i === ult ? `<b class='pos'>${v.malo ? "$0" : fmt(f.saldo)} ${icOk()}</b>` : fmt(f.saldo)}</td></tr>`).join("")}
          </tbody>
        </table>
        ${r.filas.length > MAXF ? `<p class="muted small">… y ${abonosTxt(v, r.filas.length - MAXF)} más.</p>` : ""}
      </div>
      ${regs.length ? `<p class="muted small">${ic("notebook-pen", 13)} = monto que pusiste en esa quincena. Las demás usan ${fmt(sel.pago)}.</p>` : ""}
      ${r.ok ? `<p class="small">${v.total(r)}</p>` : ""}` : ""}`;
  }

  // Avisa qué no se suma en el plan porque ya lo aplicaste con los botones
  const omitidosHTML = (r) => (r?.omitidos ?? []).map((o) =>
    `<p class="small plan-nota">${icOk()} ${o.que[0].toUpperCase() + o.que.slice(1)} de la quincena del ${longDate(o.fecha)} ya está en el saldo (lo aplicaste el ${longDate(o.el)}), así que no se suma otra vez.</p>`).join("");
  const planDeudaHTML = (d, escs) => omitidosHTML(escs[0]?.r) +
    planHTML(+d.cargo_mensual ? { ...VOC.deuda, col: "Interés y cargos" } : VOC.deuda, d.id, escs, patronDeuda(d), calendarioDeuda(d).reg.filter((f) => f.pago != null), ritmoDeuda(d).fuente === "plan");

  // Resumen corto del plan para la tarjeta de la deuda
  function planDeudaLineas(d) {
    const lines = [];
    const pat = patronDeuda(d);
    const ritmo = ritmoDeuda(d);
    const regs = calendarioDeuda(d).reg.filter((f) => f.pago != null);
    if (ritmo.monto > 0 || regs.length) {
      const r = proyectarDeuda(d, ritmo.monto, undefined, pat);
      const tarde = r.ok && d.fecha_meta && r.fin > d.fecha_meta;
      const como = r.ok && r.filas.every((f) => f.reg)
        ? "Con los abonos que ya pusiste"
        : (regs.length ? `${regs.length === 1 ? "Con tu abono ya puesto" : `Con tus ${regs.length} abonos ya puestos`} (${fmt(sum(regs, (f) => f.pago))}) y luego ` : "Pagando ") +
          `${fmt(ritmo.monto)}${cadaCorto(pat)}${ritmo.fuente === "promedio" ? " (promedio)" : ""}`;
      lines.push(r.ok
        ? `${como} terminas en <b>${monthYear(parseISO(r.fin))}</b> · ${abonoTxt(r.abonos)}${r.interes > 0 ? ` · interés ${fmt(r.interes)}` : ""}${r.cargos > 0 ? ` · cargos ${fmt(r.cargos)}` : ""}${tarde ? ` <b class='warn'>${icOjo()} después de tu fecha</b>` : ""}`
        : `<span class="neg">${ic("triangle-alert", 14)} ${ritmo.monto > 0 ? `Con ${fmt(ritmo.monto)}${cadaCorto(pat)} no se termina de pagar: el interés${+d.cargo_mensual ? " y los cargos son mayores o iguales" : " es mayor o igual"} al pago` : "Define un pago planeado para los abonos siguientes"}</span>`);
    }
    if (d.fecha_meta) {
      const pf = pagoParaFecha(d);
      lines.push(pf.error === "pasada"
        ? `<span class="warn">Tu fecha para terminar (${longDate(d.fecha_meta)}) ya pasó</span>`
        : pf.error === "registrado"
        ? `<span class="warn">Con los abonos que ya pusiste no alcanzas a terminar el ${longDate(d.fecha_meta)}: sube los montos de esas quincenas</span>`
        : pf.pago === 0
        ? `Con los abonos que ya pusiste terminas antes del ${longDate(d.fecha_meta)} ${icOk()}`
        : `Para terminar el ${longDate(d.fecha_meta)}: paga <b>${fmt(pf.pago)}</b> ${cadaTxt(pat)}${regs.length ? " después de lo ya puesto" : ""} (${abonoTxt(pf.abonos)} en total)`);
    }
    return lines;
  }

  $("#deudaList").addEventListener("toggle", (e) => {
    const det = e.target;
    if (!det.matches?.("details.plan")) return;
    if (det.open) deudasAbiertas.add(det.dataset.deuda); else deudasAbiertas.delete(det.dataset.deuda);
  }, true);

  // ---------- Metas de ahorro ----------
  const tasaMetaQ = (m) => Math.pow(1 + (+m.rendimiento_pct || 0) / 100, 0.5) - 1;   // % mensual -> por quincena
  const calendarioMeta = (m) => calendarioDe("meta_id", m.id);
  const patronMeta = (m) => patronDe("meta_id", m.id);
  const ritmoMeta = (m) => ritmoDe("meta_id", m.id, m.aporte_quincenal);

  // Tabla de aportes: cada quincena se suma el rendimiento y, si le toca aporte según el patrón, se aporta.
  // Las quincenas con aporte puesto usan ese monto; las demás que tocan, el del escenario.
  // Cada fila es un aporte; su rendimiento es el acumulado desde el aporte anterior.
  function proyectarMeta(m, aporte, cal = calendarioMeta(m), pat = patronMeta(m)) {
    const r = tasaMetaQ(m), obj = +m.objetivo;
    let saldo = saldoMeta(m), rend = 0, aportado = 0, acum = 0, k = 0, n = 0, fecha = null;
    const filas = [], serie = [round2(saldo)], fechas = [iso(today())];
    while (saldo < obj - 0.005 && n < 1200) {
      if (k >= cal.reg.length && !(aporte > 0) && !(r > 0 && saldo > 0)) break;   // ya no hay cómo crecer
      n++;
      const f = cal.reg[k++];
      fecha = f ? f.fecha : k === cal.reg.length + 1 ? cal.next : quincenaDespues(fecha);
      const reg = f?.pago != null;
      const i = round2(saldo * r);
      saldo = round2(saldo + i); rend += i; acum = round2(acum + i);
      const p = reg ? f.pago : tocaAbono(pat, fecha) && saldo < obj - 0.005 ? round2(Math.min(aporte, obj - saldo)) : 0;
      saldo = round2(saldo + p); aportado += p;
      serie.push(saldo); fechas.push(fecha);
      if (p > 0 || saldo >= obj - 0.005) { filas.push({ fecha, pago: p, interes: acum, saldo, reg }); acum = 0; }
    }
    return { ok: saldo >= obj - 0.005, filas, abonos: filas.filter((f) => f.pago > 0).length, quincenas: n,
      interes: round2(rend), pagado: round2(aportado), fin: filas.at(-1)?.fecha, serie, fechas };
  }

  // Cuánto aportar en las quincenas sin aporte puesto para llegar a la fecha (considera el rendimiento)
  function aporteParaFecha(m, cal = calendarioMeta(m)) {
    if (!m.fecha_meta) return null;
    const falta = +m.objetivo - saldoMeta(m);
    if (falta <= 0) return { pago: 0, abonos: 0 };
    const pat = patronMeta(m);
    return buscarPago(m.fecha_meta, cal, (x) => proyectarMeta(m, x, cal, pat), falta + 1);
  }

  // Escenarios para comparar: tu plan, el de la fecha meta, aportar más y aportar menos
  function escenariosMeta(m) {
    const cal = calendarioMeta(m), pat = patronMeta(m), ritmo = ritmoMeta(m);
    const out = [];
    if (ritmo.monto > 0) out.push({ key: "plan", title: ritmo.fuente === "plan" ? "Tu plan" : "Tu ritmo actual", sub: ritmo.fuente === "plan" ? "Aporte planeado" : "Promedio de tus aportes", pago: ritmo.monto });
    const pf = aporteParaFecha(m, cal);
    if (pf?.pago > 0 && (!ritmo.monto || Math.abs(pf.pago - ritmo.monto) >= 1)) out.push({ key: "fecha", title: `Lograrla en ${monthYear(parseISO(m.fecha_meta))}`, sub: "Tu fecha meta", pago: pf.pago });
    const base = ritmo.monto || pf?.pago || 0;
    if (base > 0) out.push({ key: "mas", title: "Aportando más", sub: "50% más en cada aporte", pago: redondeoArriba(base * 1.5) });
    if (base >= 2) out.push({ key: "menos", title: "Aportando menos", sub: "La mitad en cada aporte", pago: round2(base / 2) });
    return out.map((e) => ({ ...e, r: proyectarMeta(m, e.pago, cal, pat) }));
  }

  const planMetaHTML = (m, escs) =>
    planHTML(VOC.meta, m.id, escs, patronMeta(m), calendarioMeta(m).reg.filter((f) => f.pago != null), ritmoMeta(m).fuente === "plan");

  // Resumen corto del plan para la tarjeta de la meta
  function planMetaLineas(m) {
    const lines = [];
    const pat = patronMeta(m), ritmo = ritmoMeta(m);
    const regs = calendarioMeta(m).reg.filter((f) => f.pago != null);
    if (ritmo.monto > 0 || regs.length || +m.rendimiento_pct > 0) {
      const r = proyectarMeta(m, ritmo.monto, undefined, pat);
      const tarde = r.ok && m.fecha_meta && r.fin > m.fecha_meta;
      const como = r.ok && r.filas.every((f) => f.reg || !f.pago)
        ? (regs.length ? "Con los aportes que ya pusiste" : "Solo con el rendimiento")
        : (regs.length ? `${regs.length === 1 ? "Con tu aporte ya puesto" : `Con tus ${regs.length} aportes ya puestos`} (${fmt(sum(regs, (f) => f.pago))}) y luego ` : "Aportando ") +
          `${fmt(ritmo.monto)}${cadaCorto(pat)}${ritmo.fuente === "promedio" ? " (promedio)" : ""}`;
      lines.push(r.ok
        ? `${como} llegas en <b>${monthYear(parseISO(r.fin))}</b> · ${abonosTxt(VOC.meta, r.abonos)}${r.interes > 0 ? ` · rendimiento ${fmt(r.interes)}` : ""}${tarde ? ` <b class='warn'>${icOjo()} después de tu fecha</b>` : ""}`
        : `<span class="warn">${ritmo.monto > 0 ? `Con ${fmt(ritmo.monto)}${cadaCorto(pat)} no llegas a la meta` : "Define un aporte planeado para las quincenas siguientes"}</span>`);
    } else lines.push(`<span class="muted">Aún no hay aportes: define un aporte planeado o vincula un gasto.</span>`);
    if (m.fecha_meta) {
      const pf = aporteParaFecha(m);
      lines.push(pf.error === "pasada"
        ? `<span class="warn">La fecha (${longDate(m.fecha_meta)}) ya pasó</span>`
        : pf.error === "registrado"
        ? `<span class="warn">No hay quincenas para aportar antes del ${longDate(m.fecha_meta)}</span>`
        : pf.pago === 0
        ? `${regs.length ? "Con lo que ya pusiste" : "Solo con el rendimiento"} llegas antes del ${longDate(m.fecha_meta)} ${icOk()}`
        : `Para el ${longDate(m.fecha_meta)}: aparta <b>${fmt(pf.pago)}</b> ${cadaTxt(pat)}${regs.length ? " después de lo ya puesto" : ""} (${abonosTxt(VOC.meta, pf.abonos)})`);
    }
    return lines;
  }

  // ---------- Lista de compras de una meta ----------
  // Lo que falta comprar forma el objetivo de la meta; al marcar algo como comprado,
  // su costo sale del ahorro de la meta como un retiro (y el objetivo baja en lo estimado).
  // [clave, icono Lucide, nombre, etiqueta del dato extra, etiqueta de la fecha]
  const ITEM_CATS = [
    ["regalos", "gift", "Regalos", "Para quién", null],
    ["celebraciones", "party-popper", "Celebraciones", "Evento", "Fecha del evento"],
    ["viajes", "plane", "Viajes", "Destino", null],
    ["hogar", "house", "Hogar", "Tienda", null],
    ["tecnologia", "laptop", "Tecnología", "Tienda", null],
    ["escuela", "graduation-cap", "Escuela", "Para quién", null],
    ["salud", "stethoscope", "Salud", "Para quién", null],
    ["auto", "car", "Auto", null, null],
    ["anuales", "calendar-clock", "Pagos anuales", null, "Fecha de pago"],
    ["ropa", "shirt", "Ropa y personal", "Para quién", null],
    ["otros", "package", "Otros", null, null],
  ];
  const itemCat = (k) => ITEM_CATS.find((c) => c[0] === k) ?? ITEM_CATS.at(-1);
  const itemsDe = (m) => S.metaItems.filter((i) => i.meta_id === m.id).sort((a, b) => a.orden - b.orden);
  const costoItem = (i) => +(i.comprado ? i.costo_real ?? i.costo_est : i.costo_est) || 0;
  const objetivoLista = (m) => round2(sum(itemsDe(m).filter((i) => !i.comprado), (i) => i.costo_est));
  function syncObjetivo(m) {
    if (!m || !itemsDe(m).length) return;
    const o = objetivoLista(m);
    if (Math.abs(o - +m.objetivo) > 0.004) db.update("metas", m.id, { objetivo: o });
  }

  // Marca o desmarca un artículo como comprado, con su retiro del ahorro de la meta
  function marcarComprado(it, comprado, real = it.costo_real ?? it.costo_est) {
    real = round2(+real || 0);
    if (comprado && !it.comprado) {
      const mov = db.insert("meta_movs", { meta_id: it.meta_id, monto: -real, nota: "Compra: " + it.nombre });
      db.update("meta_items", it.id, { comprado: true, costo_real: real, mov_id: mov.id });
    } else if (comprado) {
      if (it.mov_id && byId("metaMovs", it.mov_id)) db.update("meta_movs", it.mov_id, { monto: -real, nota: "Compra: " + it.nombre });
      if (+it.costo_real !== real) db.update("meta_items", it.id, { costo_real: real });
    } else if (it.comprado) {
      if (it.mov_id && byId("metaMovs", it.mov_id)) db.remove("meta_movs", it.mov_id);
      db.update("meta_items", it.id, { comprado: false, mov_id: null });
    }
    syncObjetivo(byId("metas", it.meta_id));
  }

  const listasAbiertas = new Set();    // listas desplegadas (sobreviven al re-render)
  function listaHTML(m, items) {
    const comprados = items.filter((i) => i.comprado);
    const est = round2(sum(items, (i) => i.costo_est));
    const gastado = round2(sum(comprados, costoItem));
    const dif = round2(gastado - sum(comprados, (i) => i.costo_est));
    const row = (i) => {
      const c = itemCat(i.categoria);
      const sub = [c[3] && i.para ? (c[3] === "Para quién" ? "Para " : c[3] + ": ") + esc(i.para) : "",
        c[4] && i.fecha ? `${c[4] === "Fecha de pago" ? "Paga" : "El"} ${longDate(i.fecha)}` : "",
        i.nota && !/^https?:\/\//i.test(i.nota) ? esc(i.nota) : ""].filter(Boolean).join(" · ");
      const real = costoItem(i);
      return `
        <div class="item ${i.comprado ? "done" : ""}" data-item="${i.id}">
          <input type="checkbox" data-act="item-toggle" ${i.comprado ? "checked" : ""} aria-label="Comprado: ${esc(i.nombre)}">
          <button type="button" class="item-main" data-act="item-edit"><span class="item-nombre">${esc(i.nombre)}</span>${sub ? `<span class="muted small">${sub}</span>` : ""}</button>
          ${i.nota && /^https?:\/\//i.test(i.nota) ? `<a class="item-link" href="${esc(i.nota)}" target="_blank" rel="noopener" title="Abrir enlace" aria-label="Abrir enlace">${ic("external-link", 16)}</a>` : ""}
          <span class="item-costo">${fmt(real)}${i.comprado && Math.abs(real - +i.costo_est) >= 0.01 ? `<s class="muted">${fmt(+i.costo_est)}</s>` : ""}</span>
        </div>`;
    };
    const grupos = ITEM_CATS.map((c) => ({ c, its: items.filter((i) => itemCat(i.categoria) === c) })).filter((g) => g.its.length);
    const porPersona = (its) => {
      const m = new Map();
      its.filter((i) => i.para?.trim()).forEach((i) => { const k = i.para.trim(); m.set(k, (m.get(k) ?? 0) + costoItem(i)); });
      return m.size > 1 ? `<p class="muted small">Por persona: ${[...m].map(([k, v]) => `${esc(k)} ${fmt(v)}`).join(" · ")}</p>` : "";
    };
    return `
      ${items.length ? `<div class="lista-res">
        <span>Estimado <b>${fmt(est)}</b></span><span>Gastado <b>${fmt(gastado)}</b></span><span>Falta comprar <b>${fmt(objetivoLista(m))}</b></span>
        ${comprados.length && Math.abs(dif) >= 0.5 ? `<span class="${dif > 0 ? "warn" : "pos"}">${dif > 0 ? `${icOjo()} Te pasaste ${fmt(dif)} de lo estimado` : `${icOk()} ${fmt(-dif)} menos de lo estimado`}</span>` : ""}
      </div>
      ${grupos.map(({ c, its }) => `
        <div class="lista-grupo">
          <div class="lista-cat"><span>${ic(c[1], 16)}${c[2]}</span><span class="muted">${fmt(sum(its, costoItem))}</span></div>
          ${c[3] === "Para quién" ? porPersona(its) : ""}
          ${its.map(row).join("")}
        </div>`).join("")}
      <p class="muted small">El objetivo de la meta es lo que falta comprar. Al marcar algo como comprado, su costo sale del ahorro de la meta.</p>`
      : `<p class="muted small">Anota lo que planeas comprar (regalos, viaje, útiles, pagos anuales…) con su costo estimado. La suma será el objetivo de la meta y el plan de aportes te dirá cuánto apartar.</p>`}
      <button type="button" class="btn sm" data-act="item-add">+ Agregar a la lista</button>`;
  }

  // Gasto mensual base para el fondo de emergencia: los fijos de la última quincena
  // del 15 y la del 30 (un mes); si no hay fijos, el promedio de tus gastos.
  // No cuenta aportes a metas ni préstamos.
  function gastoMensualBase() {
    const ps = [...S.periodos].sort((a, b) => b.fecha.localeCompare(a.fecha));
    if (!ps.length) return null;
    const util = (g) => !g.meta_id && !g.prestamo_id && +g.monto > 0;
    const mes = [1, 2].map((h) => ps.find((p) => mitad(p.fecha) === h)).filter(Boolean);
    const fijos = mes.flatMap((p) => gastosDe(p.id).filter((g) => g.fijo && util(g)));
    if (fijos.length) {
      let t = sum(fijos, (g) => g.monto);
      if (mes.length === 1) t += sum(fijos.filter((g) => g.frecuencia !== "mensual"), (g) => g.monto);
      return { monto: round2(t), fuente: "fijos" };
    }
    const ult = ps.slice(0, 6);
    return { monto: round2((sum(ult, (p) => sum(gastosDe(p.id).filter(util), (g) => g.monto)) / ult.length) * 2), fuente: "promedio" };
  }
  const fondoMeta = () => S.metas.find((m) => /emergencia/i.test(m.nombre));

  function renderFondo() {
    const card = $("#fondoCard");
    const base = gastoMensualBase();
    card.classList.toggle("hidden", !base?.monto);
    if (!base?.monto) return;
    const fm = fondoMeta();
    const opc = [3, 6].map((n) => ({ n, monto: round2(base.monto * n) }));
    const cubre = fm ? saldoMeta(fm) / base.monto : null;
    card.innerHTML = `
      <div class="fondo-head">${ic("life-buoy", 20)}<h2>Fondo de emergencia sugerido</h2></div>
      <p class="small">Tus gastos ${base.fuente === "fijos" ? "fijos" : "promedio"} suman ≈ <b>${fmt(base.monto)}</b> al mes${base.fuente === "promedio" ? ` <span class="muted">(marca tus gastos como fijos para un cálculo más exacto)</span>` : ""}. Lo recomendado es tener de 3 a 6 meses guardados.</p>
      ${fm ? `<p class="small">Tu meta <b>${esc(fm.nombre)}</b> cubre <b class="${cubre >= 3 ? "pos" : "warn"}">${cubre.toFixed(1)} meses</b> de gastos.</p>` : ""}
      <div class="fondo-opts">${opc.map((o) => {
        const sel = fm && Math.abs(+fm.objetivo - o.monto) < 1;
        return `<button type="button" class="sim-opt ${sel ? "sel" : ""}" data-fondo="${o.monto}" aria-pressed="${!!sel}">
          <span class="muted small">${o.n} meses</span><strong>${fmt(o.monto)}</strong>
          <span class="small">${sel ? `${ic("check", 14)} Es tu objetivo` : fm ? "Usar como objetivo" : "Crear meta"}</span></button>`;
      }).join("")}</div>`;
  }
  $("#fondoCard").addEventListener("click", (e) => {
    const b = e.target.closest("[data-fondo]");
    if (!b) return;
    const monto = +b.dataset.fondo, fm = fondoMeta();
    if (fm) {
      if (Math.abs(+fm.objetivo - monto) < 1) return;
      if (!confirm(`¿Cambiar el objetivo de "${fm.nombre}" a ${fmt(monto)}?`)) return;
      db.update("metas", fm.id, { objetivo: monto });
      toast("Objetivo actualizado");
    } else {
      db.insert("metas", { nombre: "Fondo de emergencia", objetivo: monto, saldo_inicial: 0, fecha_meta: null, aporte_quincenal: null, rendimiento_pct: 0 });
      toast("Meta creada: define cuánto aportar por quincena en Editar");
    }
    render();
  });

  const metasAbiertas = new Set();     // planes desplegados (sobreviven al re-render)
  function renderMetas() {
    renderFondo();
    const ms = S.metas;
    $("#noMetas").classList.toggle("hidden", ms.length > 0);
    $("#metaTotal").textContent = ms.length ? "Ahorrado: " + fmt(sum(ms, saldoMeta)) : "";
    const pName = (id) => byId("periodos", id)?.nombre ?? "";
    $("#metaList").innerHTML = ms.map((m) => {
      const saldo = saldoMeta(m);
      const obj = +m.objetivo;
      const items = itemsDe(m);
      const vacia = obj <= 0 && !items.length;
      const falta = round2(obj - saldo);
      const lines = vacia ? [`<span class="muted">Define un objetivo en Editar o arma tu lista de compras.</span>`] : falta > 0 ? planMetaLineas(m) : [];
      // Con lista, lo comprado ya salió del ahorro: el avance cuenta lo ahorrado más lo gastado
      const gastado = round2(sum(items.filter((i) => i.comprado), costoItem));
      const total = round2(obj + gastado);
      const avance = items.length ? saldo + gastado : saldo;
      const pct = total > 0 ? Math.max(0, Math.min(100, (avance / total) * 100)) : 0;
      const movs = [
        ...S.metaMovs.filter((x) => x.meta_id === m.id).map((x) => ({ t: x.created_at, label: x.nota || (x.monto < 0 ? "Retiro" : "Aporte"), m: +x.monto, movId: x.id })),
        ...S.gastos.filter((g) => g.meta_id === m.id && g.pagado).map((g) => ({ t: byId("periodos", g.periodo_id)?.fecha ?? g.created_at, label: "Aporte · " + pName(g.periodo_id), m: +g.monto })),
      ].sort((a, b) => String(b.t).localeCompare(String(a.t)));
      const rend = +m.rendimiento_pct;
      return `
      <div class="card deuda" data-id="${m.id}">
        <div class="deuda-top">
          <h2>${esc(m.nombre)}</h2>
          <span class="deuda-saldo">${fmt(saldo)}</span>
        </div>
        <div class="progress meta"><div style="width:${pct}%"></div></div>
        <div class="deuda-meta">
          <span>${pct.toFixed(0)}% de ${fmt(total)}</span>
          ${vacia ? "" : `<span>${falta > 0 ? `Faltan ${fmt(falta)}` : `<b class='pos'>${ic("party-popper", 14)} ${items.length ? "¡Lista cubierta!" : "¡Meta lograda!"}</b>`}</span>`}
          ${+m.aporte_quincenal > 0 ? `<span>Aporte ${fmt(+m.aporte_quincenal)}${cadaCorto(patronMeta(m))}</span>` : ""}
          ${rend ? `<span>Rendimiento ${rend}% mensual</span>` : ""}
        </div>
        ${lines.length ? `<div class="meta-plan">${lines.map((l) => `<span>${l}</span>`).join("")}</div>` : ""}
        <div class="deuda-actions">
          ${rend ? `<button class="btn sm" type="button" data-act="rend">+ Rendimiento ${rend}%</button>` : ""}
          <button class="btn sm" type="button" data-act="mov">± Aporte / retiro</button>
          <button class="btn sm ghost" type="button" data-act="edit">Editar</button>
        </div>
        <details class="lista" data-lista="${m.id}" ${listasAbiertas.has(m.id) || vacia ? "open" : ""}><summary>${ic("shopping-bag", 16)}Lista de compras${items.length ? ` (${items.filter((i) => !i.comprado).length} por comprar)` : ""}</summary><div class="lista-body">${listaHTML(m, items)}</div></details>
        ${falta > 0 ? `<details class="plan" data-meta="${m.id}" ${metasAbiertas.has(m.id) ? "open" : ""}><summary>${ic("calendar-days", 16)}Plan de aportes y escenarios</summary><div class="plan-body">${planMetaHTML(m, escenariosMeta(m))}</div></details>` : ""}
        ${movs.length ? `<details><summary>Movimientos (${movs.length})</summary><div class="movs">
          ${movs.map((x) => `<div><span>${esc(x.label)}</span><span class="mov-amt"><span class="${x.m < 0 ? "neg" : "pos"}">${x.m < 0 ? "−" : "+"}${fmt(Math.abs(x.m))}</span>${x.movId ? `<button class="mov-del" type="button" data-act="del-mov" data-mov="${x.movId}" title="Eliminar movimiento" aria-label="Eliminar movimiento">${ic("x", 14)}</button>` : ""}</span></div>`).join("")}
        </div></details>` : ""}
      </div>`;
    }).join("");
    $$("#metaList details.plan[open]").forEach(drawProyeccion);
  }

  // Gráfica del ahorro proyectado con el escenario elegido
  function drawProyeccion(det) {
    const m = byId("metas", det.dataset.meta);
    const el = $(".chart", det);
    if (!m || !el) return;
    const escs = escenariosMeta(m);
    if (!escs.length) return;
    const pr = escElegido(m.id, escs).r;
    lineChart(el, {
      labels: pr.fechas.map((f, i) => (i === 0 ? "Hoy" : longDate(f))),
      xTicks: (i) => (i === 0 ? "Hoy" : monthYear(parseISO(pr.fechas[i]))),
      series: [{ name: "Ahorro proyectado", color: "--series-1", values: pr.serie }],
      target: { value: +m.objetivo, label: "Meta " + fmt0(+m.objetivo) },
    });
  }
  // "toggle" no burbujea: se escucha en captura
  $("#metaList").addEventListener("toggle", (e) => {
    const det = e.target;
    if (det.matches?.("details.lista")) { if (det.open) listasAbiertas.add(det.dataset.lista); else listasAbiertas.delete(det.dataset.lista); return; }
    if (!det.matches?.("details.plan")) return;
    if (det.open) { metasAbiertas.add(det.dataset.meta); drawProyeccion(det); }
    else metasAbiertas.delete(det.dataset.meta);
  }, true);

  // ---------- Gráficas (SVG propio, sin librerías) ----------
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const tip = $("#tooltip");
  function showTip(html, x, y) {
    tip.innerHTML = html; tip.classList.remove("hidden");
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + "px";
    tip.style.top = Math.max(8, y - h - 12) + "px";
  }
  const hideTip = () => tip.classList.add("hidden");
  window.addEventListener("scroll", hideTip, { passive: true });

  // Tope del eje: 4 divisiones de un paso "redondo"
  function niceMax(v) {
    if (v <= 0) return 4;
    const raw = v / 4, p = Math.pow(10, Math.floor(Math.log10(raw)));
    return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((m) => m >= raw) * 4;
  }
  // Marco común: eje Y con 4 divisiones y líneas guía
  function frame(el, max, h = 200) {
    const W = Math.max(260, el.clientWidth), H = h;
    const m = { l: 46, r: 10, t: 10, b: 24 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const top = niceMax(max);
    const y = (v) => m.t + ph - (v / top) * ph;
    let g = "";
    for (let i = 0; i <= 4; i++) {
      const v = (top / 4) * i, yy = Math.round(y(v)) + 0.5;
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}" stroke="${css(i ? "--grid" : "--axis")}" stroke-width="1"/>`;
      g += `<text x="${m.l - 6}" y="${yy + 4}" text-anchor="end" class="tick">${fmt0(v)}</text>`;
    }
    return { W, H, m, pw, ph, y, g };
  }
  const tickEvery = (n, pw, minPx = 64) => Math.max(1, Math.ceil(n / Math.max(1, Math.floor(pw / minPx))));

  // Columnas agrupadas: valores >= 0
  function barChart(el, { labels, series, tipExtra }) {
    const n = labels.length;
    if (!n) { el.innerHTML = `<p class="muted small">Sin datos.</p>`; return; }
    const max = Math.max(...series.flatMap((s) => s.values));
    const F = frame(el, max);
    const band = F.pw / n, k = series.length;
    const bw = Math.max(3, Math.min(24, (band * 0.72 - 2 * (k - 1)) / k));
    const groupW = bw * k + 2 * (k - 1);
    const every = tickEvery(n, F.pw);
    let bars = "", hits = "", ticks = "";
    labels.forEach((lab, i) => {
      const x0 = F.m.l + band * i + (band - groupW) / 2;
      series.forEach((s, j) => {
        const v = s.values[i], x = x0 + j * (bw + 2), yTop = F.y(v), base = F.y(0);
        const h = base - yTop, r = Math.min(4, h, bw / 2);
        if (h > 0) bars += `<path fill="${css(s.color)}" d="M${x},${base}V${yTop + r}Q${x},${yTop} ${x + r},${yTop}H${x + bw - r}Q${x + bw},${yTop} ${x + bw},${yTop + r}V${base}Z"/>`;
      });
      hits += `<rect class="hit" data-i="${i}" x="${F.m.l + band * i}" y="${F.m.t}" width="${band}" height="${F.ph}" fill="transparent"/>`;
      if (i % every === 0) ticks += `<text x="${F.m.l + band * i + band / 2}" y="${F.H - 6}" text-anchor="middle" class="tick">${esc(lab)}</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${F.W} ${F.H}" width="100%" height="${F.H}" role="img" aria-label="${esc(series.map((s) => s.name).join(" y "))} por quincena">${F.g}${bars}${ticks}<rect class="hover-band" x="0" y="${F.m.t}" width="${band}" height="${F.ph}" fill="${css("--text")}" opacity="0"/>${hits}</svg>`;
    const hb = $(".hover-band", el);
    el.onpointermove = (e) => {
      const i = e.target.dataset?.i;
      if (i == null) { hideTip(); hb.setAttribute("opacity", 0); return; }
      hb.setAttribute("x", F.m.l + band * i); hb.setAttribute("opacity", 0.05);
      showTip(`<b>${esc(labels[i])}</b>${series.map((s) => `<div><i class="sw" style="background:var(${s.color})"></i>${esc(s.name)} <b>${fmt(s.values[i])}</b></div>`).join("")}${tipExtra ? tipExtra(i) : ""}`, e.clientX, e.clientY);
    };
    el.onpointerleave = () => { hideTip(); hb.setAttribute("opacity", 0); };
  }

  // Líneas con cruz al pasar; la primera serie lleva relleno suave si es la única
  // target: línea de referencia horizontal opcional { value, label }
  function lineChart(el, { labels, series, xTicks, target }) {
    const n = labels.length;
    if (n < 2) { el.innerHTML = `<p class="muted small">Se necesitan al menos dos quincenas.</p>`; return; }
    const max = Math.max(...series.flatMap((s) => s.values.filter((v) => v != null)), target?.value ?? 0);
    const F = frame(el, max);
    const x = (i) => F.m.l + (F.pw * i) / (n - 1);
    const ref = target ? `<line x1="${F.m.l}" x2="${F.W - F.m.r}" y1="${F.y(target.value)}" y2="${F.y(target.value)}" stroke="${css("--text")}" stroke-width="1" opacity=".45"/>
      <text x="${F.W - F.m.r}" y="${F.y(target.value) - 5}" text-anchor="end" class="tick ref">${esc(target.label)}</text>` : "";
    const every = tickEvery(n, F.pw, 80);
    let paths = "", ticks = "", dots = "";
    series.forEach((s) => {
      const pts = s.values.map((v, i) => (v == null ? null : [x(i), F.y(Math.max(0, v))])).filter(Boolean);
      const col = css(s.color);
      const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join("");
      if (series.length === 1) paths += `<path d="${d}L${pts.at(-1)[0]},${F.y(0)}L${pts[0][0]},${F.y(0)}Z" fill="${col}" opacity=".1"/>`;
      paths += `<path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      const last = pts.at(-1);
      dots += `<circle cx="${last[0]}" cy="${last[1]}" r="4" fill="${col}" stroke="${css("--surface")}" stroke-width="2"/>`;
    });
    for (let i = 0; i < n; i += every) {
      const anchor = i === 0 ? "start" : "middle";
      ticks += `<text x="${x(i)}" y="${F.H - 6}" text-anchor="${anchor}" class="tick">${esc(xTicks ? xTicks(i) : labels[i])}</text>`;
    }
    el.innerHTML = `<svg viewBox="0 0 ${F.W} ${F.H}" width="100%" height="${F.H}" role="img" aria-label="${esc(series.map((s) => s.name).join(" y "))}">${F.g}${ref}${paths}${ticks}
      <line class="xhair" y1="${F.m.t}" y2="${F.m.t + F.ph}" stroke="${css("--muted")}" stroke-width="1" opacity="0"/>
      ${series.map((s) => `<circle class="hdot" r="4" fill="${css(s.color)}" stroke="${css("--surface")}" stroke-width="2" opacity="0"/>`).join("")}
      ${dots}<rect x="${F.m.l}" y="${F.m.t}" width="${F.pw}" height="${F.ph}" fill="transparent" class="hit-all"/></svg>`;
    const svg = $("svg", el), xh = $(".xhair", el), hd = $$(".hdot", el);
    el.onpointermove = (e) => {
      const rect = svg.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * F.W;
      if (px < F.m.l - 10 || px > F.W - F.m.r + 10) { el.onpointerleave(); return; }
      const i = Math.max(0, Math.min(n - 1, Math.round(((px - F.m.l) / F.pw) * (n - 1))));
      xh.setAttribute("x1", x(i)); xh.setAttribute("x2", x(i)); xh.setAttribute("opacity", 0.6);
      series.forEach((s, j) => {
        const v = s.values[i];
        hd[j].setAttribute("opacity", v == null ? 0 : 1);
        if (v != null) { hd[j].setAttribute("cx", x(i)); hd[j].setAttribute("cy", F.y(Math.max(0, v))); }
      });
      showTip(`<b>${esc(labels[i])}</b>${series.map((s) => s.values[i] == null ? "" : `<div>${series.length > 1 ? `<i class="sw" style="background:var(${s.color})"></i>${esc(s.name)} ` : ""}<b>${fmt(s.values[i])}</b></div>`).join("")}`, e.clientX, rect.top + (F.m.t / F.H) * rect.height + 10);
    };
    el.onpointerleave = () => { hideTip(); xh.setAttribute("opacity", 0); hd.forEach((d) => d.setAttribute("opacity", 0)); };
  }

  // Barras horizontales (HTML): ranking por categoría
  function hbarChart(el, items) {
    const total = sum(items, (x) => x.value);
    if (!total) { el.innerHTML = `<p class="muted small">Sin gastos en este rango.</p>`; return; }
    const max = Math.max(...items.map((x) => x.value));
    el.innerHTML = `<div class="hbars">${items.map((x) => `
      <div class="hbar" data-tip="${esc(x.label)}: ${fmt(x.value)} (${((x.value / total) * 100).toFixed(0)}%)">
        <span class="hb-label">${ic(x.icon, 15)}${esc(x.label)}</span>
        <span class="hb-track"><span class="hb-fill" style="width:${(x.value / max) * 100}%"></span></span>
        <span class="hb-val">${fmt0(x.value)} <span class="muted">${((x.value / total) * 100).toFixed(0)}%</span></span>
      </div>`).join("")}</div>`;
    el.onpointermove = (e) => {
      const row = e.target.closest(".hbar");
      if (row) showTip(esc(row.dataset.tip), e.clientX, e.clientY); else hideTip();
    };
    el.onpointerleave = hideTip;
  }

  // ---------- Reportes ----------
  function renderReportes() {
    $$("#rangeSeg button").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.range === S.range));
    const all = [...S.periodos].sort((a, b) => a.fecha.localeCompare(b.fecha));
    const ps = S.range ? all.slice(-S.range) : all;
    const rows = ps.map((p) => ({ p, r: resumen(p) }));
    const n = rows.length || 1;

    $("#historyTotals").innerHTML = `
      <div class="stat"><span class="label">Ingresos</span><strong>${fmt(sum(rows, (x) => x.r.ingresos))}</strong></div>
      <div class="stat"><span class="label">Pagado</span><strong>${fmt(sum(rows, (x) => x.r.pagado))}</strong></div>
      <div class="stat"><span class="label">Sobrante prom.</span><strong>${fmt(sum(rows, (x) => x.r.balance) / n)}</strong></div>`;

    barChart($("#chartFlujo"), {
      labels: rows.map((x) => shortDate(x.p.fecha)),
      series: [
        { name: "Ingresos", color: "--series-1", values: rows.map((x) => x.r.ingresos) },
        { name: "Gastos pagados", color: "--series-2", values: rows.map((x) => x.r.pagado) },
      ],
      tipExtra: (i) => `<div class="muted">Sobrante <b class="${rows[i].r.balance < 0 ? "neg" : ""}">${fmt(rows[i].r.balance)}</b></div>`,
    });

    // Saldo de todas las deudas al cierre de cada quincena
    const deudaEn = (fecha) => sum(S.deudas, (d) => {
      const cargos = sum(S.cargos.filter((c) => c.deuda_id === d.id && c.created_at.slice(0, 10) <= fecha), (c) => c.monto);
      const abonos = sum(S.gastos.filter((g) => g.deuda_id === d.id && g.pagado && (byId("periodos", g.periodo_id)?.fecha ?? "") <= fecha), (g) => g.monto);
      return +d.saldo_inicial + cargos - abonos;
    });
    if (S.deudas.length) {
      lineChart($("#chartDeuda"), {
        labels: rows.map((x) => x.p.nombre),
        xTicks: (i) => shortDate(rows[i].p.fecha),
        series: [{ name: "Deuda total", color: "--series-1", values: rows.map((x) => round2(deudaEn(x.p.fecha))) }],
      });
    } else $("#chartDeuda").innerHTML = `<p class="muted small">No tienes deudas registradas.</p>`;

    // Ahorro de todas las metas al cierre de cada quincena
    const ahorroEn = (fecha) => sum(S.metas, (m) => {
      const movs = sum(S.metaMovs.filter((x) => x.meta_id === m.id && x.created_at.slice(0, 10) <= fecha), (x) => x.monto);
      const aportes = sum(S.gastos.filter((g) => g.meta_id === m.id && g.pagado && (byId("periodos", g.periodo_id)?.fecha ?? "") <= fecha), (g) => g.monto);
      return +m.saldo_inicial + movs + aportes;
    });
    $("#ahorroCard").classList.toggle("hidden", !S.metas.length);
    if (S.metas.length) {
      lineChart($("#chartAhorro"), {
        labels: rows.map((x) => x.p.nombre),
        xTicks: (i) => shortDate(rows[i].p.fecha),
        series: [{ name: "Ahorro total", color: "--series-1", values: rows.map((x) => round2(ahorroEn(x.p.fecha))) }],
      });
    }

    // Topes vs. usado (pagado + pendiente, igual que la barra de la quincena)
    const conTopes = rows.some((x) => x.r.topes.length);
    $("#topesCard").classList.toggle("hidden", !conTopes);
    if (conTopes) {
      barChart($("#chartTopes"), {
        labels: rows.map((x) => shortDate(x.p.fecha)),
        series: [
          { name: "Topes", color: "--series-1", values: rows.map((x) => round2(sum(x.r.topes, (t) => t.tope))) },
          { name: "Usado", color: "--series-2", values: rows.map((x) => round2(sum(x.r.topes, (t) => t.usado))) },
        ],
        tipExtra: (i) => rows[i].r.topes.map((t) => { const c = catInfo(t.cat);
          return `<div class="muted">${ic(c[1], 14)} ${c[2]} <b class="${t.queda < 0 ? "neg" : ""}">${fmt(t.usado)}</b> / ${fmt(t.tope)}</div>`; }).join(""),
      });
    }

    const ids = new Set(ps.map((p) => p.id));
    const gs = S.gastos.filter((g) => ids.has(g.periodo_id) && +g.monto > 0);
    const porCat = {};
    gs.forEach((g) => { const k = catInfo(g.categoria) ? g.categoria : "_"; porCat[k] = (porCat[k] || 0) + +g.monto; });
    hbarChart($("#chartCats"), Object.entries(porCat)
      .map(([k, v]) => { const c = catInfo(k); return { label: c ? c[2] : "Sin categoría", icon: c ? c[1] : "circle-help", value: round2(v) }; })
      .sort((a, b) => b.value - a.value));

    const sinCat = S.gastos.filter((g) => !catInfo(g.categoria) && guessCat(g.descripcion, g));
    const ab = $("#autoCatBtn");
    ab.classList.toggle("hidden", !sinCat.length);
    ab.innerHTML = ic("wand-sparkles", 16) + ` Asignar categoría a ${sinCat.length} gasto(s) sin categoría`;

    $("#historyList").innerHTML = [...rows].reverse().map(({ p, r }) => {
      const pct = r.ingresos > 0 ? Math.min(100, (r.pagado / r.ingresos) * 100) : 0;
      const tTope = round2(sum(r.topes, (t) => t.tope)), tUsado = round2(sum(r.topes, (t) => t.usado));
      return `
      <li class="item hist" data-id="${p.id}">
        <div class="body">
          <div class="hero-row"><span class="desc">${esc(p.nombre)}</span><b class="${r.balance < 0 ? "neg" : "pos"}">${fmt(r.balance)}</b></div>
          <div class="bar"><div style="width:${pct}%"></div></div>
          <div class="nums"><span>Ingresos ${fmt(r.ingresos)}</span><span>Pagado ${fmt(r.pagado)}</span><span>${r.nPagados}/${r.gs.length} gastos</span>${r.topes.length ? `<span class="${tUsado > tTope + 0.005 ? "neg" : ""}">Topes: ${fmt(tUsado)} / ${fmt(tTope)}</span>` : ""}</div>
        </div>
      </li>`;
    }).join("");
  }

  $("#rangeSeg").addEventListener("click", (e) => {
    const b = e.target.closest("[data-range]");
    if (!b) return;
    S.range = +b.dataset.range; store.set("range", S.range);
    renderReportes();
  });
  $("#autoCatBtn").addEventListener("click", () => {
    const grupos = {};
    S.gastos.forEach((g) => {
      if (catInfo(g.categoria)) return;
      const c = guessCat(g.descripcion, g);
      if (c) (grupos[c] ||= []).push(g.id);
    });
    const n = sum(Object.values(grupos), (ids) => ids.length);
    if (!n || !confirm(`Asignar categoría automáticamente a ${n} gasto(s)? Puedes cambiarlas después.`)) return;
    Object.entries(grupos).forEach(([cat, ids]) => db.update("gastos", ids, { categoria: cat }));
    render(); toast("Categorías asignadas");
  });

  let resizeT;
  const redrawCharts = () => {
    if (S.tab === "reportes") renderReportes();
    if (S.tab === "deudas") renderSim();
    if (S.tab === "ahorro") $$("#metaList details.plan[open]").forEach(drawProyeccion);
  };
  window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(redrawCharts, 150); });
  window.addEventListener("themechange", redrawCharts);

  // ---------- Navegación ----------
  function setTab(tab) {
    S.tab = tab;
    document.body.dataset.tab = tab;
    hideTip();
    $$(".tab").forEach((t) => t.classList.toggle("hidden", t.id !== "tab-" + tab));
    $$("#bottomNav button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    window.scrollTo({ top: 0 });
    if (tab === "reportes") renderReportes();
    if (tab === "deudas") renderSim();
    if (tab === "ahorro") $$("#metaList details.plan[open]").forEach(drawProyeccion);
  }
  $("#bottomNav").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-tab]");
    if (b) setTab(b.dataset.tab);
  });

  $("#periodSelect").addEventListener("change", (e) => { S.currentId = e.target.value; renderPeriodo(); });
  $("#historyList").addEventListener("click", (e) => {
    const li = e.target.closest("[data-id]");
    if (!li) return;
    S.currentId = li.dataset.id;
    renderPeriodSelect(); renderPeriodo(); setTab("periodo");
  });
  $("#hidePaidBtn").addEventListener("click", () => {
    S.hidePaid = !S.hidePaid;
    store.set("hidePaid", S.hidePaid ? "1" : "0");
    renderPeriodo();
  });

  $("#fab").addEventListener("click", () => {
    if (S.tab === "deudas") return openDeuda();
    if (S.tab === "ahorro") return openMeta();
    if (S.tab === "reportes" || !current()) return openPeriod();
    openGasto();
  });
  $("#addGastoBtn").addEventListener("click", () => openGasto());

  // Menú de quincena
  const menu = $("#menuSheet"), userMenu = $("#userMenu");
  function toggleMenu(m, e) {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    m.style.top = r.bottom + 6 + "px";
    m.style.right = Math.max(8, document.documentElement.clientWidth - r.right) + "px";
    (m === menu ? userMenu : menu).classList.add("hidden");
    m.classList.toggle("hidden");
  }
  $("#alerts").addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches(".alert[data-action]")) { e.preventDefault(); e.target.click(); }
  });
  $("#periodMenuBtn").addEventListener("click", (e) => toggleMenu(menu, e));
  $("#userBtn").addEventListener("click", (e) => toggleMenu(userMenu, e));
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target)) menu.classList.add("hidden");
    if (!userMenu.contains(e.target)) userMenu.classList.add("hidden");
    const a = e.target.closest("[data-action]");
    if (!a) return;
    menu.classList.add("hidden"); userMenu.classList.add("hidden");
    if (a.dataset.action === "apariencia") window.abrirApariencia?.();
    if (a.dataset.action === "change-pass") openClave();
    if (a.dataset.action === "logout") cerrarSesion();
    if (a.dataset.action === "new-period") openPeriod();
    if (a.dataset.action === "edit-period") openPeriod(current());
    if (a.dataset.action === "mark-all") markAllPaid();
    if (a.dataset.action === "new-meta") openMeta();
    if (a.dataset.action === "ir-en-curso") {
      const q = quincenaEnCurso();
      if (q) { S.currentId = q.id; renderPeriodSelect(); renderPeriodo(); window.scrollTo({ top: 0 }); }
    }
    if (a.dataset.action === "add-aporte") {
      const m = byId("metas", a.dataset.meta);
      if (!m || !current()) return;
      db.insert("gastos", nuevoAporte(m, +a.dataset.monto, current().id, Math.max(0, ...gastosDe(current().id).map((g) => g.orden)) + 1));
      render(); toast(`Aporte a ${m.nombre} agregado`);
    }
  });

  // ---------- Salario ----------
  const salaryInput = $("#salaryInput");
  salaryInput.addEventListener("focus", () => { salaryInput.value = +current().salario || ""; salaryInput.select(); });
  salaryInput.addEventListener("keydown", (e) => { if (e.key === "Enter") salaryInput.blur(); });
  salaryInput.addEventListener("blur", () => {
    const p = current();
    const v = parseNum(salaryInput.value);
    if (v == null || Number.isNaN(v) || v === +p.salario) { renderPeriodo(); return; }
    db.update("periodos", p.id, { salario: v });
    render();
  });

  // ---------- Gastos ----------
  $("#gastoList").addEventListener("click", (e) => {
    const li = e.target.closest(".item");
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!li || !act) return;
    const g = byId("gastos", li.dataset.id);
    if (act === "edit") return openGasto(g);
    if (act === "toggle") { db.update("gastos", g.id, { pagado: !g.pagado }); render(); }
  });

  const gastoDialog = $("#gastoDialog");
  const gastoForm = $("#gastoForm");
  let editingGastoId = null;
  gastoForm.categoria.innerHTML = `<option value="">— Sin categoría —</option>` + CATS.map(([k, , l]) => `<option value="${k}">${l}</option>`).join("");

  // preset: valores para un gasto nuevo, p. ej. { categoria: "ocio", pagado: true } desde un tope
  function openGasto(g = null, preset = {}) {
    editingGastoId = g?.id ?? null;
    $("#gastoTitle").textContent = g ? "Editar gasto" : "Nuevo gasto";
    $("#gastoDelete").classList.toggle("hidden", !g);
    gastoForm.vinculo.innerHTML = `<option value="">— Ninguno —</option>` +
      (S.deudas.length ? `<optgroup label="Abono a deuda">${S.deudas.map((d) => `<option value="d:${d.id}">${esc(d.nombre)}</option>`).join("")}</optgroup>` : "") +
      (S.metas.length ? `<optgroup label="Aporte a meta">${S.metas.map((m) => `<option value="m:${m.id}">${esc(m.nombre)}</option>`).join("")}</optgroup>` : "") +
      (S.prestamos.length ? `<optgroup label="Préstamo a">${S.prestamos.map((x) => `<option value="p:${x.id}">${esc(x.nombre)}</option>`).join("")}</optgroup>` : "");
    gastoForm.descripcion.value = g?.descripcion ?? "";
    gastoForm.monto.value = g ? +g.monto : "";
    gastoForm.vence.value = g?.vence ?? "";
    gastoForm.categoria.value = g?.categoria ?? preset.categoria ?? "";
    gastoForm.vinculo.value = g?.deuda_id ? "d:" + g.deuda_id : g?.meta_id ? "m:" + g.meta_id : g?.prestamo_id ? "p:" + g.prestamo_id : "";
    gastoForm.repetir.value = !g?.fijo ? "no" : g.frecuencia === "mensual" ? "mensual" : "quincenal";
    gastoForm.pagado.checked = g?.pagado ?? preset.pagado ?? false;
    gastoDialog.showModal();
    if (!g) gastoForm.descripcion.focus();
  }

  // Sugerir deuda/meta y categoría según la descripción
  gastoForm.descripcion.addEventListener("change", () => {
    const desc = gastoForm.descripcion.value.trim().toLowerCase();
    if (!gastoForm.vinculo.value) {
      const d = S.deudas.find((x) => x.nombre.toLowerCase() === desc);
      const m = S.metas.find((x) => x.nombre.toLowerCase() === desc);
      const pr = S.prestamos.find((x) => x.nombre.toLowerCase() === desc);
      if (d) gastoForm.vinculo.value = "d:" + d.id; else if (m) gastoForm.vinculo.value = "m:" + m.id; else if (pr) gastoForm.vinculo.value = "p:" + pr.id;
    }
    if (!gastoForm.categoria.value) {
      const v = gastoForm.vinculo.value;
      gastoForm.categoria.value = guessCat(desc, { deuda_id: v.startsWith("d:"), meta_id: v.startsWith("m:") }) ?? "";
    }
  });
  gastoForm.vinculo.addEventListener("change", () => {
    const v = gastoForm.vinculo.value;
    if (!gastoForm.categoria.value || ["deudas", "ahorro"].includes(gastoForm.categoria.value)) {
      if (v.startsWith("d:")) gastoForm.categoria.value = "deudas";
      if (v.startsWith("m:")) gastoForm.categoria.value = "ahorro";
    }
  });

  gastoForm.addEventListener("submit", (e) => {
    if (e.submitter?.value !== "ok") return;
    const monto = parseNum(gastoForm.monto.value) ?? 0;
    if (Number.isNaN(monto)) { e.preventDefault(); toast("Monto inválido"); return; }
    const v = gastoForm.vinculo.value;
    const row = {
      descripcion: gastoForm.descripcion.value.trim(),
      monto,
      pagado: gastoForm.pagado.checked,
      fijo: gastoForm.repetir.value !== "no",
      frecuencia: gastoForm.repetir.value === "mensual" ? "mensual" : "quincenal",
      vence: gastoForm.vence.value || null,
      categoria: gastoForm.categoria.value || null,
      deuda_id: v.startsWith("d:") ? v.slice(2) : null,
      meta_id: v.startsWith("m:") ? v.slice(2) : null,
      prestamo_id: v.startsWith("p:") ? v.slice(2) : null,
    };
    if (editingGastoId && byId("gastos", editingGastoId)) {
      db.update("gastos", editingGastoId, row);
    } else {
      const orden = Math.max(0, ...gastosDe(S.currentId).map((g) => g.orden)) + 1;
      db.insert("gastos", { ...row, periodo_id: S.currentId, orden });
    }
    render();
  });

  $("#gastoDelete").addEventListener("click", () => {
    const g = byId("gastos", editingGastoId);
    if (!g || !confirm(`¿Eliminar "${g.descripcion}"?`)) return;
    db.remove("gastos", g.id);
    gastoDialog.close(); render();
  });

  const nuevoAporte = (m, monto, periodo_id, orden) => ({
    periodo_id, descripcion: m.nombre, monto: round2(monto), meta_id: m.id, deuda_id: null, prestamo_id: null,
    categoria: "ahorro", fijo: false, frecuencia: "quincenal", vence: null, pagado: false, orden,
  });

  function markAllPaid() {
    const pend = gastosDe(S.currentId).filter((g) => !g.pagado);
    if (!pend.length) return toast("Ya está todo pagado");
    if (!confirm(`¿Marcar ${pend.length} gasto(s) como pagados?`)) return;
    db.update("gastos", pend.map((g) => g.id), { pagado: true });
    render();
  }

  // ---------- Ingresos extra ----------
  const ingresoDialog = $("#ingresoDialog");
  const ingresoForm = $("#ingresoForm");
  let editingIngresoId = null;
  function openIngreso(i = null) {
    editingIngresoId = i?.id ?? null;
    $("#ingresoTitle").textContent = i ? "Editar ingreso extra" : "Ingreso extra";
    $("#ingresoDelete").classList.toggle("hidden", !i);
    ingresoForm.descripcion.value = i?.descripcion ?? "";
    ingresoForm.monto.value = i ? +i.monto : "";
    ingresoForm.prestamo_id.innerHTML = `<option value="">— No —</option>` + S.prestamos.map((x) => `<option value="${x.id}">${esc(x.nombre)} (te debe ${fmt(saldoPrestamo(x))})</option>`).join("");
    ingresoForm.prestamo_id.value = i?.prestamo_id ?? "";
    ingresoDialog.showModal();
  }
  $("#addIngresoBtn").addEventListener("click", () => openIngreso());
  $("#ingresoList").addEventListener("click", (e) => {
    const li = e.target.closest("[data-id]");
    if (li) openIngreso(byId("ingresos", li.dataset.id));
  });
  ingresoForm.addEventListener("submit", (e) => {
    if (e.submitter?.value !== "ok") return;
    const monto = parseNum(ingresoForm.monto.value);
    if (monto == null || Number.isNaN(monto)) { e.preventDefault(); toast("Monto inválido"); return; }
    const row = { descripcion: ingresoForm.descripcion.value.trim(), monto, prestamo_id: ingresoForm.prestamo_id.value || null };
    if (editingIngresoId && byId("ingresos", editingIngresoId)) db.update("ingresos", editingIngresoId, row);
    else db.insert("ingresos", { ...row, periodo_id: S.currentId });
    render();
  });
  $("#ingresoDelete").addEventListener("click", () => {
    const i = byId("ingresos", editingIngresoId);
    if (!i || !confirm(`¿Eliminar "${i.descripcion}"?`)) return;
    db.remove("ingresos", i.id);
    ingresoDialog.close(); render();
  });

  // ---------- Topes por categoría ----------
  // Se guardan en la quincena: periodos.topes = { ocio: 80, comida: 120 }
  const topeDialog = $("#topeDialog");
  const topeForm = $("#topeForm");
  let editingTopeCat = null;
  function openTope(cat = null, sugerida = null) {
    const p = current();
    if (!p) return;
    const usadas = Object.keys(p.topes ?? {});
    const libres = CATS_TOPE().filter(([k]) => k === cat || !usadas.includes(k));
    if (!libres.length) return toast("Todas las categorías ya tienen tope");
    editingTopeCat = cat;
    $("#topeTitle").textContent = cat ? `Tope de ${catInfo(cat)[2]}` : "Nuevo tope";
    $("#topeDelete").classList.toggle("hidden", !cat);
    topeForm.categoria.innerHTML = libres.map(([k, i, l]) => `<option value="${k}">${i} ${l}</option>`).join("");
    topeForm.categoria.value = cat ?? (libres.some(([k]) => k === sugerida) ? sugerida : libres[0][0]);
    topeForm.categoria.disabled = !!cat;
    topeForm.monto.value = cat ? +p.topes[cat] : "";
    topeDialog.showModal();
    topeForm.monto.focus();
  }
  $("#addTopeBtn").addEventListener("click", () => openTope());
  $("#topeInvite").addEventListener("click", () => openTope(null, "ocio"));
  $("#topeList").addEventListener("click", (e) => {
    const li = e.target.closest("[data-cat]");
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!li || !act) return;
    if (act === "edit") return openTope(li.dataset.cat);
    if (act === "add") openGasto(null, { categoria: li.dataset.cat, pagado: true });
  });
  topeForm.addEventListener("submit", (e) => {
    if (e.submitter?.value !== "ok") return;
    const p = current();
    const monto = parseNum(topeForm.monto.value);
    if (monto == null || Number.isNaN(monto) || monto <= 0) { e.preventDefault(); toast("Pon un monto mayor que $0"); return; }
    const cat = editingTopeCat ?? topeForm.categoria.value;
    db.update("periodos", p.id, { topes: { ...(p.topes ?? {}), [cat]: round2(monto) } });
    render();
  });
  $("#topeDelete").addEventListener("click", () => {
    const p = current(), cat = editingTopeCat;
    if (!p || !cat || !confirm(`¿Quitar el tope de ${catInfo(cat)[2]}? Los gastos se conservan.`)) return;
    const { [cat]: _, ...resto } = p.topes ?? {};
    db.update("periodos", p.id, { topes: resto });
    topeDialog.close(); render();
  });

  // ---------- Quincenas ----------
  const periodDialog = $("#periodDialog");
  const periodForm = $("#periodForm");
  let editingPeriodId = null;

  function nextQuincena() {
    const last = S.periodos[0];
    let d;
    if (!last) {
      const t = new Date();
      d = t.getDate() <= 15 ? new Date(t.getFullYear(), t.getMonth(), 15) : new Date(t.getFullYear(), t.getMonth(), 30);
      // Ajuste para febrero (o meses sin día 30)
      if (d.getDate() !== 15 && d.getDate() !== 30) d = new Date(d.getFullYear(), d.getMonth(), 0);
    } else d = parseISO(finQuincena(last.fecha));
    return { fecha: iso(d), nombre: `${d.getDate()} de ${MESES[d.getMonth()]}` };
  }

  // Qué gastos pasan a una quincena nueva:
  //  - de la quincena actual: los fijos "cada quincena" (o todos, según el modo), sin los mensuales;
  //  - los fijos "cada mes" vienen de la última quincena del mismo tipo (del 15 o del 30).
  const mitad = (fecha) => (parseISO(fecha).getDate() <= 15 ? 1 : 2);
  function gastosACopiar(src, fecha, modo) {
    if (modo === "ninguno") return [];
    const out = [];
    if (src) gastosDe(src.id)
      .filter((g) => (modo === "todos" || g.fijo) && !(g.fijo && g.frecuencia === "mensual"))
      .forEach((g) => out.push({ g, from: src }));
    const mismaMitad = S.periodos
      .filter((p) => mitad(p.fecha) === mitad(fecha) && p.fecha < fecha)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
    if (mismaMitad) {
      const ya = new Set(out.map(({ g }) => g.descripcion.trim().toLowerCase()));
      gastosDe(mismaMitad.id)
        .filter((g) => g.fijo && g.frecuencia === "mensual" && !ya.has(g.descripcion.trim().toLowerCase()))
        .forEach((g) => out.push({ g, from: mismaMitad }));
    }
    return out;
  }

  function openPeriod(p = null) {
    editingPeriodId = p?.id ?? null;
    $("#periodTitle").textContent = p ? "Editar quincena" : "Nueva quincena";
    $("#periodDelete").classList.toggle("hidden", !p);
    $(".copy-row").classList.toggle("hidden", !!p || !current());
    const sug = nextQuincena();
    periodForm.nombre.value = p?.nombre ?? sug.nombre;
    periodForm.fecha.value = p?.fecha ?? sug.fecha;
    periodForm.salario.value = p ? +p.salario : (current() ? +current().salario : "");
    periodForm.copiar.value = S.gastos.some((g) => g.fijo) ? "fijos" : "todos";
    periodDialog.showModal();
  }

  periodForm.fecha.addEventListener("change", () => {
    if (editingPeriodId) return;
    const [, m, d] = periodForm.fecha.value.split("-").map(Number);
    if (m && d) periodForm.nombre.value = `${d} de ${MESES[m - 1]}`;
  });

  periodForm.addEventListener("submit", (e) => {
    if (e.submitter?.value !== "ok") return;
    const salario = parseNum(periodForm.salario.value) ?? 0;
    if (Number.isNaN(salario)) { e.preventDefault(); toast("Salario inválido"); return; }
    const row = { nombre: periodForm.nombre.value.trim(), fecha: periodForm.fecha.value, salario };

    if (editingPeriodId && byId("periodos", editingPeriodId)) {
      db.update("periodos", editingPeriodId, row);
    } else {
      const src = current();
      const modo = periodForm.copiar.value;
      const copyFrom = gastosACopiar(src, row.fecha, modo);
      // Los topes vienen de la quincena en curso (o de la última que ya empezó); lo que sobró no pasa
      const hoy = iso(today());
      const fuenteTopes = quincenaEnCurso() ?? S.periodos.find((x) => x.fecha <= hoy);
      const ins = db.insert("periodos", { ...row, topes: { ...(fuenteTopes?.topes ?? {}) } });
      if (copyFrom.length) {
        db.insert("gastos", copyFrom.map(({ g, from }, i) => ({
          periodo_id: ins.id, descripcion: g.descripcion, monto: g.monto,
          deuda_id: g.deuda_id, meta_id: g.meta_id ?? null, prestamo_id: g.prestamo_id ?? null,
          categoria: g.categoria ?? null, fijo: !!g.fijo, frecuencia: g.frecuencia ?? "quincenal",
          // Los vencimientos se corren lo mismo que la fecha de la quincena de origen
          vence: g.vence ? addDays(g.vence, daysBetween(parseISO(from.fecha), parseISO(row.fecha))) : null,
          pagado: false, orden: i + 1,
        })));
      }
      // Aporte planeado de cada meta (si no venía ya en los gastos copiados)
      const yaVinculadas = new Set(copyFrom.map(({ g }) => g.meta_id).filter(Boolean));
      const aportes = S.metas
        .filter((m) => +m.aporte_quincenal > 0 && !yaVinculadas.has(m.id) && saldoMeta(m) < +m.objetivo && tocaAbono(patronMeta(m), row.fecha))
        .map((m, i) => nuevoAporte(m, Math.min(+m.aporte_quincenal, round2(+m.objetivo - saldoMeta(m))), ins.id, copyFrom.length + i + 1));
      if (aportes.length) db.insert("gastos", aportes);
      // Abono planeado de cada deuda (si no venía ya en los gastos copiados)
      const yaDeudas = new Set(copyFrom.map(({ g }) => g.deuda_id).filter(Boolean));
      const abonos = S.deudas
        .filter((d) => +d.pago_plan > 0 && !yaDeudas.has(d.id) && saldoDeuda(d) > 0 && tocaAbono(patronDeuda(d), row.fecha))
        .map((d, i) => ({
          periodo_id: ins.id, descripcion: "Abono " + d.nombre, monto: round2(Math.min(+d.pago_plan, saldoDeuda(d))),
          deuda_id: d.id, meta_id: null, prestamo_id: null, categoria: "deudas", fijo: false, frecuencia: "quincenal",
          vence: null, pagado: false, orden: copyFrom.length + aportes.length + i + 1,
        }));
      if (abonos.length) db.insert("gastos", abonos);
      S.currentId = ins.id;
      const n = copyFrom.length + aportes.length + abonos.length;
      const extras = [aportes.length && `${aportes.length} aporte(s) a metas`, abonos.length && `${abonos.length} abono(s) a deudas`].filter(Boolean).join(", ");
      toast(n ? `Quincena creada con ${n} gasto(s)${extras ? ` (${extras})` : ""}` : "Quincena creada");
    }
    render(); setTab("periodo");
  });

  $("#periodDelete").addEventListener("click", () => {
    const p = byId("periodos", editingPeriodId);
    if (!p || !confirm(`¿Eliminar la quincena "${p.nombre}" y todos sus gastos?`)) return;
    db.remove("periodos", p.id);
    // En el servidor se borran en cascada; aquí se quitan del estado local
    S.gastos = S.gastos.filter((g) => g.periodo_id !== p.id);
    S.ingresos = S.ingresos.filter((i) => i.periodo_id !== p.id);
    persist();
    S.currentId = S.periodos[0]?.id ?? null;
    periodDialog.close(); render();
  });

  // ---------- Deudas ----------
  const deudaDialog = $("#deudaDialog");
  const deudaForm = $("#deudaForm");
  let editingDeudaId = null;

  function openDeuda(d = null) {
    editingDeudaId = d?.id ?? null;
    $("#deudaTitle").textContent = d ? "Editar deuda" : "Nueva deuda";
    $("#deudaDelete").classList.toggle("hidden", !d);
    $("#deudaEditHint").classList.toggle("hidden", !d);
    deudaForm.querySelector("[name=saldo_inicial]").previousSibling.textContent = d ? "Saldo inicial" : "Saldo actual";
    deudaForm.nombre.value = d?.nombre ?? "";
    deudaForm.saldo_inicial.value = d ? +d.saldo_inicial : "";
    deudaForm.limite.value = d?.limite ?? "";
    deudaForm.meta.value = d?.meta ?? "";
    deudaForm.interes_pct.value = d ? +d.interes_pct || "" : "";
    deudaForm.interes_frec.value = d?.interes_frec ?? "mensual";
    deudaForm.dia_corte.value = d?.dia_corte ?? "";
    deudaForm.dia_pago.value = d?.dia_pago ?? "";
    deudaForm.pago_minimo.value = d?.pago_minimo ?? "";
    deudaForm.cargo_mensual.value = d?.cargo_mensual ?? "";
    deudaForm.cargo_nota.value = d?.cargo_nota ?? "";
    deudaForm.pago_plan.value = d?.pago_plan ?? "";
    deudaForm.fecha_meta.value = d?.fecha_meta ?? "";
    deudaDialog.showModal();
  }

  deudaForm.addEventListener("submit", (e) => {
    if (e.submitter?.value !== "ok") return;
    const nums = ["saldo_inicial", "limite", "meta", "interes_pct", "pago_minimo", "pago_plan", "cargo_mensual"].map((k) => parseNum(deudaForm[k].value));
    if (nums.some(Number.isNaN)) { e.preventDefault(); toast("Revisa los montos"); return; }
    const [saldo_inicial, limite, meta, interes_pct, pago_minimo, pago_plan, cargo_mensual] = nums;
    const row = {
      nombre: deudaForm.nombre.value.trim(), saldo_inicial: saldo_inicial ?? 0, limite, meta, interes_pct: interes_pct ?? 0,
      interes_frec: deudaForm.interes_frec.value, pago_minimo,
      pago_plan: pago_plan > 0 ? pago_plan : null, fecha_meta: deudaForm.fecha_meta.value || null,
      cargo_mensual: cargo_mensual > 0 ? cargo_mensual : null, cargo_nota: deudaForm.cargo_nota.value.trim() || null,
      dia_corte: parseDay(deudaForm.dia_corte.value), dia_pago: parseDay(deudaForm.dia_pago.value),
    };
    if (editingDeudaId && byId("deudas", editingDeudaId)) db.update("deudas", editingDeudaId, row);
    else db.insert("deudas", row);
    render();
  });

  $("#deudaDelete").addEventListener("click", () => {
    const d = byId("deudas", editingDeudaId);
    if (!d || !confirm(`¿Eliminar la deuda "${d.nombre}"? Los gastos se conservan.`)) return;
    db.remove("deudas", d.id);
    S.cargos = S.cargos.filter((c) => c.deuda_id !== d.id);
    S.gastos.forEach((g) => { if (g.deuda_id === d.id) g.deuda_id = null; });
    persist();
    deudaDialog.close(); render();
  });

  // Diálogo de monto ± (cargos a deudas y movimientos de metas)
  const cargoDialog = $("#cargoDialog");
  const cargoForm = $("#cargoForm");
  let cargoTarget = null;   // { table, field, id }
  function openCargo(title, target, placeholder) {
    cargoTarget = target;
    $("#cargoTitle").textContent = title;
    cargoForm.reset();
    cargoForm.monto.placeholder = placeholder;
    cargoDialog.showModal();
  }

  $("#deudaList").addEventListener("click", (e) => {
    const card = e.target.closest(".deuda");
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!card || !act) return;
    const d = byId("deudas", card.dataset.id);
    if (act === "edit") return openDeuda(d);
    const escBtn = e.target.closest("[data-esc]");
    if (escBtn) { planEsc.set(d.id, escBtn.dataset.esc); renderDeudas(); return; }
    if (act === "usar-plan") {
      const pago = +e.target.closest("[data-pago]").dataset.pago;
      db.update("deudas", d.id, { pago_plan: pago });
      planEsc.delete(d.id);
      render(); toast(`Plan de ${d.nombre}: ${fmt(pago)} ${cadaTxt(patronDeuda(d))}`);
      return;
    }
    if (act === "cargo") openCargo("Cargo a " + d.nombre, { table: "deuda_cargos", field: "deuda_id", id: d.id }, "Positivo suma, negativo resta");
    if (act === "interes") {
      const monto = round2((saldoDeuda(d) * +d.interes_pct) / 100);
      if (monto <= 0) return toast("No hay saldo para aplicar interés");
      if (!confirm(`Aplicar ${+d.interes_pct}% de interés (${fmt(monto)}) a ${d.nombre}?`)) return;
      db.insert("deuda_cargos", { deuda_id: d.id, monto, nota: `Interés ${+d.interes_pct}%` });
      render(); toast("Interés aplicado");
    }
    if (act === "cargo-fijo") {
      const monto = round2(+d.cargo_mensual);
      const nota = d.cargo_nota || "Cargos fijos del mes";
      if (!confirm(`¿Sumar ${nota} (${fmt(monto)}) a ${d.nombre}?`)) return;
      db.insert("deuda_cargos", { deuda_id: d.id, monto, nota });
      render(); toast("Cargos fijos aplicados");
    }
    if (act === "del-cargo") {
      const c = S.cargos.find((x) => x.id === e.target.closest("[data-cargo]").dataset.cargo);
      if (!c || !confirm(`¿Eliminar "${c.nota || "Cargo"}" (${fmt(+c.monto)}) de ${d.nombre}?`)) return;
      db.remove("deuda_cargos", c.id);
      render();
      toast("Cargo eliminado");
    }
  });

  cargoForm.addEventListener("submit", (e) => {
    if (e.submitter?.value !== "ok") return;
    const monto = parseNum(cargoForm.monto.value);
    if (monto == null || Number.isNaN(monto) || monto === 0) { e.preventDefault(); toast("Monto inválido"); return; }
    const t = cargoTarget;
    db.insert(t.table, { [t.field]: t.id, monto: round2(monto * (t.sign ?? 1)), nota: cargoForm.nota.value.trim() || t.nota || null });
    render();
  });

  // ---------- Metas ----------
  const metaDialog = $("#metaDialog");
  const metaForm = $("#metaForm");
  let editingMetaId = null;
  function openMeta(m = null) {
    editingMetaId = m?.id ?? null;
    $("#metaTitle").textContent = m ? "Editar meta" : "Nueva meta";
    $("#metaDelete").classList.toggle("hidden", !m);
    metaForm.nombre.value = m?.nombre ?? "";
    const conLista = !!m && itemsDe(m).length > 0;
    metaForm.objetivo.value = m ? (conLista ? objetivoLista(m) : +m.objetivo || "") : "";
    metaForm.objetivo.readOnly = conLista;
    $("#metaObjHint").classList.toggle("hidden", !conLista);
    metaForm.saldo_inicial.value = m ? +m.saldo_inicial || "" : "";
    metaForm.fecha_meta.value = m?.fecha_meta ?? "";
    metaForm.aporte_quincenal.value = m?.aporte_quincenal ?? "";
    metaForm.rendimiento_pct.value = m ? +m.rendimiento_pct || "" : "";
    metaDialog.showModal();
  }
  metaForm.addEventListener("submit", (e) => {
    if (e.submitter?.value !== "ok") return;
    const [objetivo, ini, aporte, rend] = ["objetivo", "saldo_inicial", "aporte_quincenal", "rendimiento_pct"].map((k) => parseNum(metaForm[k].value));
    if ([objetivo, ini, aporte, rend].some(Number.isNaN)) { e.preventDefault(); toast("Revisa los montos"); return; }
    const editando = editingMetaId && byId("metas", editingMetaId);
    const row = {
      nombre: metaForm.nombre.value.trim(),
      objetivo: editando && itemsDe(editando).length ? objetivoLista(editando) : objetivo ?? 0, saldo_inicial: ini ?? 0, fecha_meta: metaForm.fecha_meta.value || null,
      aporte_quincenal: aporte > 0 ? aporte : null, rendimiento_pct: rend ?? 0,
    };
    if (editingMetaId && byId("metas", editingMetaId)) db.update("metas", editingMetaId, row);
    else db.insert("metas", row);
    render();
  });
  $("#metaDelete").addEventListener("click", () => {
    const m = byId("metas", editingMetaId);
    if (!m || !confirm(`¿Eliminar la meta "${m.nombre}"? Los gastos se conservan.`)) return;
    db.remove("metas", m.id);
    S.metaMovs = S.metaMovs.filter((x) => x.meta_id !== m.id);
    S.metaItems = S.metaItems.filter((x) => x.meta_id !== m.id);
    S.gastos.forEach((g) => { if (g.meta_id === m.id) g.meta_id = null; });
    persist();
    metaDialog.close(); render();
  });
  // ---------- Artículos de la lista de compras ----------
  const itemDialog = $("#itemDialog");
  const itemForm = $("#itemForm");
  let editingItem = null, itemMetaId = null;
  let lastItemCat = store.get("itemCat") || "regalos";
  itemForm.categoria.innerHTML = ITEM_CATS.map(([k, , name]) => `<option value="${k}">${name}</option>`).join("");

  // El dato extra y la fecha cambian según la categoría
  function itemCampos() {
    const c = itemCat(itemForm.categoria.value);
    $("#itemParaLbl").classList.toggle("hidden", !c[3]);
    $("#itemParaLbl span").textContent = c[3] ?? "";
    $("#itemFechaLbl").classList.toggle("hidden", !c[4]);
    $("#itemFechaLbl span").textContent = c[4] ?? "";
  }
  itemForm.categoria.addEventListener("change", itemCampos);

  function openItem(m, it = null) {
    editingItem = it?.id ?? null;
    itemMetaId = m.id;
    $("#itemTitle").textContent = it ? "Editar artículo" : `Agregar a ${m.nombre}`;
    $("#itemDelete").classList.toggle("hidden", !it);
    itemForm.nombre.value = it?.nombre ?? "";
    itemForm.categoria.value = it?.categoria ?? lastItemCat;
    itemForm.para.value = it?.para ?? "";
    itemForm.fecha.value = it?.fecha ?? "";
    itemForm.costo_est.value = it ? +it.costo_est || "" : "";
    itemForm.costo_real.value = it?.costo_real != null ? +it.costo_real : "";
    itemForm.nota.value = it?.nota ?? "";
    itemForm.comprado.checked = !!it?.comprado;
    itemCampos();
    itemDialog.showModal();
  }

  itemForm.addEventListener("submit", (e) => {
    if (e.submitter?.value !== "ok") return;
    const [est, real] = ["costo_est", "costo_real"].map((k) => parseNum(itemForm[k].value));
    if ([est, real].some(Number.isNaN)) { e.preventDefault(); toast("Revisa los montos"); return; }
    const m = byId("metas", itemMetaId);
    if (!m) return;
    const c = itemCat(itemForm.categoria.value);
    lastItemCat = c[0]; store.set("itemCat", c[0]);
    const row = {
      nombre: itemForm.nombre.value.trim(), categoria: c[0],
      para: c[3] ? itemForm.para.value.trim() || null : null, fecha: c[4] ? itemForm.fecha.value || null : null,
      costo_est: est ?? 0, costo_real: real, nota: itemForm.nota.value.trim() || null,
    };
    let it = editingItem && byId("metaItems", editingItem);
    if (it) db.update("meta_items", it.id, row);
    else it = db.insert("meta_items", { ...row, meta_id: m.id, comprado: false, mov_id: null, orden: Math.max(0, ...itemsDe(m).map((i) => i.orden)) + 1 });
    marcarComprado(it, itemForm.comprado.checked, real ?? est ?? 0);
    syncObjetivo(m);
    listasAbiertas.add(m.id);
    render();
  });

  $("#itemDelete").addEventListener("click", () => {
    const it = byId("metaItems", editingItem);
    if (!it) return;
    if (!confirm(`¿Quitar "${it.nombre}" de la lista?${it.comprado ? " La compra se queda registrada en los movimientos de la meta." : ""}`)) return;
    db.remove("meta_items", it.id);
    syncObjetivo(byId("metas", it.meta_id));
    itemDialog.close(); render();
  });

  $("#metaList").addEventListener("click", (e) => {
    const card = e.target.closest(".deuda");
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!card || !act) return;
    const m = byId("metas", card.dataset.id);
    if (act === "edit") return openMeta(m);
    if (act === "item-add") return openItem(m);
    const itemEl = e.target.closest("[data-item]");
    const it = itemEl && byId("metaItems", itemEl.dataset.item);
    if (act === "item-edit" && it) return openItem(m, it);
    if (act === "item-toggle" && it) {
      marcarComprado(it, e.target.checked);
      render(); toast(e.target.checked ? `${it.nombre}: comprado (${fmt(costoItem(it))} sale del ahorro)` : `${it.nombre}: por comprar`);
      return;
    }
    const escBtn = e.target.closest("[data-esc]");
    if (escBtn) { planEsc.set(m.id, escBtn.dataset.esc); renderMetas(); return; }
    if (act === "usar-plan") {
      const aporte = +e.target.closest("[data-pago]").dataset.pago;
      db.update("metas", m.id, { aporte_quincenal: aporte });
      planEsc.delete(m.id);
      render(); toast(`Plan de ${m.nombre}: ${fmt(aporte)} ${cadaTxt(patronMeta(m))}`);
      return;
    }
    if (act === "mov") openCargo("Movimiento en " + m.nombre, { table: "meta_movs", field: "meta_id", id: m.id }, "Positivo aporta, negativo retira");
    if (act === "rend") {
      const monto = round2((saldoMeta(m) * +m.rendimiento_pct) / 100);
      if (monto <= 0) return toast("No hay saldo para calcular rendimiento");
      if (!confirm(`Sumar ${+m.rendimiento_pct}% de rendimiento (${fmt(monto)}) a ${m.nombre}?`)) return;
      db.insert("meta_movs", { meta_id: m.id, monto, nota: `Rendimiento ${+m.rendimiento_pct}%` });
      render(); toast("Rendimiento sumado");
    }
    if (act === "del-mov") {
      const x = byId("metaMovs", e.target.closest("[data-mov]").dataset.mov);
      if (!x || !confirm(`¿Eliminar "${x.nota || (x.monto < 0 ? "Retiro" : "Aporte")}" (${fmt(+x.monto)}) de ${m.nombre}?`)) return;
      db.remove("meta_movs", x.id);
      const it = S.metaItems.find((i) => i.mov_id === x.id);
      if (it) { db.update("meta_items", it.id, { comprado: false, mov_id: null }); syncObjetivo(m); }
      render(); toast(it ? `Movimiento eliminado: ${it.nombre} vuelve a estar por comprar` : "Movimiento eliminado");
    }
  });

  // ---------- Préstamos ----------
  const prestamoDialog = $("#prestamoDialog");
  const prestamoForm = $("#prestamoForm");
  let editingPrestamoId = null;
  function openPrestamo(pr = null) {
    editingPrestamoId = pr?.id ?? null;
    $("#prestamoTitle").textContent = pr ? "Editar préstamo" : "Nuevo préstamo";
    $("#prestamoDelete").classList.toggle("hidden", !pr);
    $("#prestamoEditHint").classList.toggle("hidden", !pr);
    prestamoForm.nombre.value = pr?.nombre ?? "";
    prestamoForm.saldo_inicial.value = pr ? +pr.saldo_inicial || "" : "";
    prestamoForm.nota.value = pr?.nota ?? "";
    prestamoForm.fecha.value = pr ? pr.fecha ?? "" : iso(today());
    prestamoForm.fecha_pago.value = pr?.fecha_pago ?? "";
    prestamoDialog.showModal();
  }
  $("#addPrestamoBtn").addEventListener("click", () => openPrestamo());
  prestamoForm.addEventListener("submit", (e) => {
    if (e.submitter?.value !== "ok") return;
    const ini = parseNum(prestamoForm.saldo_inicial.value);
    if (Number.isNaN(ini)) { e.preventDefault(); toast("Monto inválido"); return; }
    const row = {
      nombre: prestamoForm.nombre.value.trim(), saldo_inicial: ini ?? 0, nota: prestamoForm.nota.value.trim() || null,
      fecha: prestamoForm.fecha.value || null, fecha_pago: prestamoForm.fecha_pago.value || null,
    };
    if (editingPrestamoId && byId("prestamos", editingPrestamoId)) db.update("prestamos", editingPrestamoId, row);
    else db.insert("prestamos", row);
    render();
  });
  function deletePrestamo(pr) {
    if (!pr || !confirm(`¿Eliminar el préstamo de "${pr.nombre}"? Los gastos e ingresos se conservan.`)) return false;
    db.remove("prestamos", pr.id);
    S.prestamoMovs = S.prestamoMovs.filter((x) => x.prestamo_id !== pr.id);
    S.gastos.forEach((g) => { if (g.prestamo_id === pr.id) g.prestamo_id = null; });
    S.ingresos.forEach((i) => { if (i.prestamo_id === pr.id) i.prestamo_id = null; });
    persist();
    render(); toast(`Préstamo de ${pr.nombre} eliminado`);
    return true;
  }
  $("#prestamoDelete").addEventListener("click", () => {
    if (deletePrestamo(byId("prestamos", editingPrestamoId))) prestamoDialog.close();
  });
  $("#prestamoList").addEventListener("click", (e) => {
    const card = e.target.closest(".prestamo");
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!card || !act) return;
    const pr = byId("prestamos", card.dataset.id);
    if (act === "edit") return openPrestamo(pr);
    if (act === "delete") return deletePrestamo(pr);
    const target = { table: "prestamo_movs", field: "prestamo_id", id: pr.id };
    if (act === "presto") openCargo(`Le presté a ${pr.nombre}`, { ...target, nota: "Le presté" }, "Monto");
    if (act === "devolvio") openCargo(`${pr.nombre} me devolvió`, { ...target, sign: -1, nota: "Me devolvió" }, "Monto");
    if (act === "del-mov") {
      const x = byId("prestamoMovs", e.target.closest("[data-mov]").dataset.mov);
      if (!x || !confirm(`¿Eliminar "${x.nota || "Movimiento"}" (${fmt(Math.abs(+x.monto))})?`)) return;
      db.remove("prestamo_movs", x.id);
      render(); toast("Movimiento eliminado");
    }
  });
  // Al marcar una devolución, sugerir la descripción
  ingresoForm.prestamo_id.addEventListener("change", () => {
    const pr = byId("prestamos", ingresoForm.prestamo_id.value);
    if (pr && !ingresoForm.descripcion.value.trim()) ingresoForm.descripcion.value = "Devolución " + pr.nombre;
  });

  // ---------- Cuenta ----------
  const loginForm = $("#loginForm");
  let registrando = false;
  function modoLogin(reg) {
    registrando = reg;
    $$(".reg-only", loginForm).forEach((el) => el.classList.toggle("hidden", !reg));
    loginForm.clave2.required = reg;
    loginForm.clave.autocomplete = reg ? "new-password" : "current-password";
    $("#loginTitle").textContent = reg ? "Crear cuenta" : "Entrar";
    $("#loginSubmit").textContent = reg ? "Crear cuenta" : "Entrar";
    $("#loginSwitch").textContent = reg ? "Ya tengo cuenta" : "Crear cuenta nueva";
    loginError("");
  }
  $("#loginSwitch").addEventListener("click", () => modoLogin(!registrando));
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = loginForm;
    const usuario = f.usuario.value.trim().toLowerCase(), clave = f.clave.value;
    if (registrando && clave !== f.clave2.value) return loginError("Las contraseñas no coinciden");
    let res;
    try {
      res = await busy(registrando
        ? sb.rpc("registrar", { p_usuario: usuario, p_clave: clave, p_nombre: f.nombre.value.trim() || null })
        : sb.rpc("login", { p_usuario: usuario, p_clave: clave }));
    } catch (err) { res = { error: err, status: 0 }; }
    if (res.error) {
      if (isSchemaErr(res.error)) return needsMigration();
      return loginError(!res.status ? "Sin conexión. Inténtalo cuando vuelva la red." : res.error.message);
    }
    if (!res.data?.ok) return loginError(res.data?.error || "No se pudo entrar");
    const { token, id, nombre } = res.data;
    store.set(SESSION_KEY, JSON.stringify({ token, id, usuario: res.data.usuario, nombre }));
    location.reload();                              // arranca limpio con la cuenta nueva
  });

  async function cerrarSesion() {
    await flush();
    if (queue.length && !confirm(`Tienes ${queue.length} cambio${queue.length === 1 ? "" : "s"} sin guardar que se perderán. ¿Cerrar sesión de todos modos?`)) return;
    try { await busy(sb.rpc("logout")); } catch { /* sin red: el token vence solo */ }
    store.del(SESSION_KEY); store.del(CACHE_KEY); store.del(QUEUE_KEY);
    location.reload();
  }

  const claveDialog = $("#claveDialog");
  const claveForm = $("#claveForm");
  function openClave() {
    claveForm.reset();
    claveDialog.showModal();
  }
  claveForm.addEventListener("submit", async (e) => {
    if (e.submitter?.value !== "ok") return;
    e.preventDefault();
    if (claveForm.nueva.value !== claveForm.nueva2.value) return toast("Las contraseñas nuevas no coinciden");
    let res;
    try {
      res = await busy(sb.rpc("cambiar_clave", { p_actual: claveForm.actual.value, p_nueva: claveForm.nueva.value }));
    } catch (err) { res = { error: err, status: 0 }; }
    if (res.error) return toast(!res.status ? "Sin conexión: inténtalo cuando vuelva la red" : "No se pudo cambiar: " + res.error.message);
    if (!res.data?.ok) return toast(res.data?.error || "No se pudo cambiar la contraseña");
    claveDialog.close();
    toast("Contraseña actualizada");
  });

  // Cerrar diálogos tocando el fondo
  $$("dialog").forEach((dlg) => dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }));

  if (session?.token) { renderUser(); loadAll(); }
  else showLogin("", session?.usuario);
})();
