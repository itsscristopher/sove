/* Sove · ahorros en pareja */
(function () {
  'use strict';

  var SS = window.SoveSync || { available: false };
  var KEY = 'sove.v1';
  var $app = document.getElementById('app');

  /* ---------- almacenamiento local ---------- */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function freshState(name) {
    return { space: null, name: name || '', meta: { goal: 0, currency: 'C$', updated: 0 }, movs: [], queue: { sets: {}, dels: {}, meta: null } };
  }
  var state = (function () {
    try { var s = JSON.parse(lsGet(KEY)); if (s && Array.isArray(s.movs)) { s.queue = s.queue || { sets: {}, dels: {}, meta: null }; s.meta = s.meta || { goal: 0, currency: 'C$', updated: 0 }; return s; } } catch (e) {}
    return freshState();
  })();
  function save() { lsSet(KEY, JSON.stringify(state)); }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

  /* ---------- tema ---------- */
  function themePref() { try { return JSON.parse(lsGet('sove.theme') || '"auto"'); } catch (e) { return 'auto'; } }
  function applyTheme() {
    var p = themePref();
    var dark = p === 'dark' || (p === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var m = document.querySelector('meta[name=theme-color]');
    if (m) m.setAttribute('content', dark ? '#000000' : '#f4f4f6');
  }
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); } catch (e) {}

  /* ---------- utilidades ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function uid() {
    try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function cur() { return state.meta.currency || 'C$'; }
  function fmt(n, forceDec) {
    var v = Math.abs(n), isInt = Math.abs(v - Math.round(v)) < 0.005;
    var d = forceDec ? 2 : (isInt ? 0 : 2);
    return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function money(n, signed) {
    var s = '';
    if (signed) s = n > 0 ? '+' : (n < 0 ? '−' : '');
    else if (n < 0) s = '−';
    return s + cur() + ' ' + fmt(n);
  }
  function compact(n) {
    var v = Math.abs(n);
    if (v >= 1e6) return (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (v >= 1e3) return (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'k';
    return String(Math.round(v));
  }
  function sgn(m) { return m.type === 'in' ? m.amount : -m.amount; }
  function balance() { return Math.round(state.movs.reduce(function (a, m) { return a + sgn(m); }, 0) * 100) / 100; }
  function sod(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function ymd(ts) { var d = new Date(ts); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function fromYmd(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12).getTime(); }
  function cap1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function dayLabel(ts) {
    var d = sod(new Date(ts)), t = sod(new Date()), diff = Math.round((t - d) / 864e5);
    if (diff === 0) return 'Hoy';
    if (diff === 1) return 'Ayer';
    return cap1(d.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', ''));
  }
  function shortDate(ts) {
    var d = sod(new Date(ts)), t = sod(new Date()), diff = Math.round((t - d) / 864e5);
    if (diff === 0) return 'Hoy';
    if (diff === 1) return 'Ayer';
    var o = { day: 'numeric', month: 'short' };
    if (d.getFullYear() !== t.getFullYear()) o.year = 'numeric';
    return d.toLocaleDateString('es', o).replace('.', '');
  }
  function initial(n) { var c = Array.from(String(n || '?').trim())[0] || '?'; return esc(c.toUpperCase()); }
  function sorted() { return state.movs.slice().sort(function (a, b) { return (b.date - a.date) || ((b.updated || 0) - (a.updated || 0)); }); }
  function persons() {
    var list = [], seen = {};
    if (state.name) { list.push(state.name); seen[state.name] = 1; }
    state.movs.slice().sort(function (a, b) { return a.date - b.date; }).forEach(function (m) { if (!seen[m.by]) { seen[m.by] = 1; list.push(m.by); } });
    return list;
  }
  function pcls(name, ps) { return ps.indexOf(name) % 2 === 0 ? 'a' : 'b'; }

  /* ---------- iconos ---------- */
  function svg(p, w) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.9) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var IC = {
    home: svg('<path d="M3.5 10.8 12 3.8l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>'),
    list: svg('<path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20"/><path d="M4 6.5h.01M4 12h.01M4 17.5h.01" stroke-width="2.6"/>'),
    chart: svg('<path d="M5 20v-7M12 20V5M19 20v-10"/>', 2.3),
    gear: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>', 2.4),
    down: svg('<path d="M17 7 7 17"/><path d="M7 8v9h9"/>', 2.3),
    up: svg('<path d="M7 17 17 7"/><path d="M8 7h9v9"/>', 2.3),
    search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
    chev: svg('<path d="m9 6 6 6-6 6"/>', 2.2),
    coin: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M14.6 9.6c-.5-.8-1.5-1.2-2.6-1.2-1.4 0-2.5.7-2.5 1.800 0 2.400 5.200 1.200 5.200 3.600 0 1.100-1.100 1.800-2.700 1.800-1.100 0-2.100-.4-2.700-1.200"/>'),
    logo: '<svg class="logo" viewBox="0 0 84 84" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M60 30c0-8-9-12-19-12S24 23 24 31c0 17 36 8 36 25 0 8-8 12-18 12S24 63 24 55"/></svg>'
  };

  /* ---------- estado de interfaz ---------- */
  var ui = { tab: 'home', range: 'month', sel: null, q: '', hf: 'all', status: 'busy', lastBal: undefined, installOpen: false };
  var shell = false, connected = false, scrollMem = {};
  var TABS = [['home', 'Inicio', IC.home], ['history', 'Historial', IC.list], ['stats', 'Estadísticas', IC.chart], ['settings', 'Ajustes', IC.gear]];

  /* ---------- sincronización ---------- */
  var HANDLERS = {
    onStatus: function (s) { ui.status = s; updatePill(); },
    onMovs: function (list) {
      var map = {};
      list.forEach(function (m) { map[m.id] = m; });
      var q = state.queue;
      Object.keys(q.sets).forEach(function (id) { map[id] = q.sets[id]; });
      Object.keys(q.dels).forEach(function (id) { delete map[id]; });
      state.movs = Object.keys(map).map(function (k) { return map[k]; });
      save();
      flushQueue();
      renderView(false);
    },
    onMeta: function (m) {
      if (state.queue.meta) return;
      state.meta = { goal: +m.goal || 0, currency: m.currency || 'C$', updated: m.updated || 0 };
      save();
      renderView(false);
    }
  };
  function hasCloud() { return SS.available && state.space && state.space !== 'local'; }
  function startSync() {
    if (!hasCloud()) { ui.status = 'local'; updatePill(); return; }
    SS.connect(state.space, HANDLERS).then(function (ok) { connected = !!ok; });
  }
  function flushQueue() {
    var q = state.queue, changed = false;
    Object.keys(q.sets).forEach(function (id) { if (SS.setMov(q.sets[id])) { delete q.sets[id]; changed = true; } });
    Object.keys(q.dels).forEach(function (id) { if (SS.delMov(id)) { delete q.dels[id]; changed = true; } });
    if (q.meta && SS.setMeta(q.meta)) { q.meta = null; changed = true; }
    if (changed) save();
  }
  window.addEventListener('online', function () { if (hasCloud() && !connected) startSync(); });

  function pushMov(m) {
    if (!hasCloud()) return;
    if (!SS.setMov(m)) { state.queue.sets[m.id] = m; delete state.queue.dels[m.id]; }
  }
  function pushDel(id) {
    if (!hasCloud()) return;
    if (!SS.delMov(id)) { state.queue.dels[id] = 1; delete state.queue.sets[id]; }
  }
  function pushMeta() {
    if (!hasCloud()) return;
    if (!SS.setMeta(state.meta)) state.queue.meta = state.meta;
  }

  /* ---------- pantalla de acceso ---------- */
  function isStandalone() { return !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)); }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function needLogin() { return !state.name || !state.space || (SS.available && state.space === 'local'); }

  function renderLogin() {
    shell = false;
    var pw = SS.available;
    $app.innerHTML =
      '<div class="login"><div class="glass lcard">' + IC.logo +
      '<h1>Sove</h1><p class="tag">Sus ahorros, en un solo lugar</p>' +
      '<form id="lf" autocomplete="on" novalidate>' +
      '<label class="field"><input id="ln" name="username" type="text" autocomplete="given-name" autocapitalize="words" maxlength="40" placeholder="Tu nombre" value="' + esc(state.name) + '"></label>' +
      (pw ? '<label class="field"><input id="lp" name="password" type="password" autocomplete="current-password" placeholder="Contraseña compartida" maxlength="64"></label>' : '') +
      '<div class="err" id="lerr" role="alert"></div>' +
      '<button class="btn dark" id="lgo" type="submit">Entrar</button></form>' +
      (pw ? '<p class="foot">Usen la misma contraseña los dos para ver y editar los mismos ahorros. Elijan una larga que nadie adivine.</p>'
          : '<p class="foot">Modo local: tus datos se guardan solo en este teléfono.</p>') +
      '</div>' +
      (isIOS() && !isStandalone() ? '<p class="localnote">En iPhone: toca Compartir ⬆︎ → <b>Añadir a pantalla de inicio</b>, abre Sove desde ahí y entra con tu contraseña.</p>' : '') +
      '</div>';
  }

  function loginSubmit() {
    var name = ($('#ln').value || '').trim().slice(0, 40), err = $('#lerr'), btn = $('#lgo');
    err.textContent = '';
    if (!name) { err.textContent = 'Escribe tu nombre.'; $('#ln').focus(); return; }
    if (!SS.available) {
      state.name = name; state.space = 'local'; save(); ui.tab = 'home'; render(); return;
    }
    var pass = $('#lp').value;
    if (pass.trim().length < 6) { err.textContent = 'La contraseña debe tener al menos 6 caracteres.'; $('#lp').focus(); return; }
    btn.disabled = true; btn.textContent = 'Entrando…';
    var id, migrate = state.space === 'local' ? state.movs.slice() : [];
    SS.hash(pass).then(function (h) { id = h; return SS.exists(id); }).then(function (ex) {
      if (ex) return true;
      return confirmBox({ title: 'Espacio nuevo', text: 'No encontré ahorros con esa contraseña. ¿Quieres crear un espacio nuevo? Si tu pareja ya tiene uno, revisa que la contraseña sea idéntica.', ok: 'Crear', cancel: 'Revisar' })
        .then(function (yes) {
          if (!yes) return false;
          return SS.create(id, { goal: 0, currency: state.meta.currency || 'C$', updated: Date.now() }).then(function () { return 'created'; });
        });
    }).then(function (r) {
      if (!r) { btn.disabled = false; btn.textContent = 'Entrar'; return; }
      var keep = state.name !== name || state.space === 'local';
      var prevMeta = state.meta;
      state = freshState(name); state.space = id;
      if (r === 'created') state.meta = prevMeta.updated ? prevMeta : { goal: 0, currency: prevMeta.currency || 'C$', updated: Date.now() };
      save(); ui.tab = 'home'; ui.lastBal = undefined; connected = false;
      render();
      if (r === 'created' && migrate.length) {
        migrate.forEach(function (m) { state.movs.push(m); state.queue.sets[m.id] = m; });
        save();
      }
      startSync();
      if (r === 'created' && migrate.length) setTimeout(flushQueue, 1500);
    }).catch(function (e) {
      btn.disabled = false; btn.textContent = 'Entrar';
      var msg = String(e && e.code || e && e.message || '');
      err.textContent = /permission/i.test(msg) ? 'Faltan publicar las reglas de la base de datos (mira la guía).'
        : 'No pude conectar. Revisa tu internet e inténtalo de nuevo.';
    });
  }

  /* ---------- armazón de la app ---------- */
  function buildShell() {
    shell = true;
    $app.innerHTML =
      '<div class="view" id="view"></div>' +
      '<nav class="dock"><div class="tabs glass" id="tabs" style="--i:0"><span class="lens"></span>' +
      TABS.map(function (t) { return '<button data-act="tab" data-v="' + t[0] + '" aria-label="' + t[1] + '">' + t[2] + '<span>' + t[1] + '</span></button>'; }).join('') +
      '</div><button class="fab" data-act="add" data-v="in" aria-label="Nuevo movimiento">' + IC.plus + '</button></nav>';
    syncTabs();
  }
  function syncTabs() {
    var tabs = $('#tabs'); if (!tabs) return;
    var i = TABS.findIndex(function (t) { return t[0] === ui.tab; });
    tabs.style.setProperty('--i', i);
    Array.prototype.forEach.call(tabs.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.v === ui.tab); });
  }
  function render() { if (needLogin()) { renderLogin(); return; } if (!shell) buildShell(); syncTabs(); renderView(true); }

  function renderView(animate) {
    if (needLogin() || !shell) return;
    var view = $('#view'); if (!view) return;
    var ae = document.activeElement;
    if (ae && view.contains(ae)) {
      if (ae.id === 'hq') { refreshHistoryList(); return; }
      if (/INPUT|SELECT/.test(ae.tagName)) return;
    }
    var prev = view.scrollTop;
    var body;
    if (ui.tab === 'home') body = homeHTML();
    else if (ui.tab === 'history') body = historyHTML();
    else if (ui.tab === 'stats') body = statsHTML();
    else body = settingsHTML();
    view.className = 'view' + (animate ? '' : ' still');
    view.innerHTML = '<div class="' + (animate ? 'enter' : '') + '">' + body + '</div>';
    view.scrollTop = animate ? 0 : prev;
    updatePill();
    if (ui.tab === 'home') animateBalance();
  }

  /* ---------- estado de sincronización ---------- */
  function updatePill() {
    var p = $('#pill'); if (!p) return;
    var map = { ok: ['Sincronizado', 'ok'], busy: ['Sincronizando', 'busy'], offline: ['Sin conexión', ''], err: ['Sin sincronizar', 'err'], local: ['Solo local', ''] };
    var s = map[ui.status] || map.busy;
    p.className = 'pill ' + s[1]; p.lastChild.textContent = s[0];
  }
  function pillHTML() { return '<span class="pill" id="pill"><i></i><span>…</span></span>'; }

  /* ---------- inicio ---------- */
  function balHTML(v) {
    var neg = v < 0, a = Math.abs(v), parts = a.toFixed(2).split('.');
    var int = (+parts[0]).toLocaleString('en-US');
    return (neg ? '<span class="neg out">−</span>' : '') + '<span class="cur">' + esc(cur()) + '</span><span class="int' + (neg ? ' out' : '') + '">' + int + '</span><span class="dec">.' + parts[1] + '</span>';
  }
  function animateBalance() {
    var el = $('#bal'); if (!el) return;
    var to = balance(), from = ui.lastBal === undefined ? 0 : ui.lastBal;
    ui.lastBal = to;
    if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.innerHTML = balHTML(to); return; }
    var t0 = performance.now(), dur = 900;
    el.innerHTML = balHTML(from);
    (function step(t) {
      if (!document.body.contains(el)) return;
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      el.innerHTML = balHTML(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step); else el.innerHTML = balHTML(to);
    })(t0);
  }
  function rowHTML(m, ps, k) {
    var inn = m.type === 'in';
    return '<button class="row" style="--k:' + (k || 0) + '" data-act="edit" data-v="' + esc(m.id) + '">' +
      '<span class="av ' + pcls(m.by, ps) + '">' + initial(m.by) + '</span>' +
      '<span class="mid"><b' + (m.reason ? '' : ' class="dim"') + '>' + esc(m.reason || (inn ? 'Ingreso' : 'Gasto')) + '</b><small>' + esc(m.by) + ' · ' + shortDate(m.date) + '</small></span>' +
      '<span class="amt ' + (inn ? 'in' : 'out') + '">' + (inn ? '+' : '−') + esc(cur()) + ' ' + fmt(m.amount) + '</span></button>';
  }
  function greeting() { var h = new Date().getHours(); return (h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches') + ', ' + esc(state.name); }
  function homeHTML() {
    var bal = balance(), goal = state.meta.goal || 0, ps = persons();
    var now = new Date(), ms = +new Date(now.getFullYear(), now.getMonth(), 1), mIn = 0, mOut = 0;
    state.movs.forEach(function (m) { if (m.date >= ms) { if (m.type === 'in') mIn += m.amount; else mOut += m.amount; } });
    var pct = goal > 0 ? Math.max(0, Math.min(1, bal / goal)) : 0, C = 150.8;
    var goalRow = '<button class="goal" data-act="goal"><svg class="ring" viewBox="0 0 56 56" style="--c:' + C + '"><circle class="trk" cx="28" cy="28" r="24"/><circle class="prg" cx="28" cy="28" r="24" transform="rotate(-90 28 28)" stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - pct)).toFixed(1) + '"/></svg>' +
      '<span>' + (goal > 0
        ? '<b>' + Math.round(pct * 100) + '% de la meta</b><small>' + (bal >= goal ? '¡Meta alcanzada!' : 'Faltan ' + esc(money(goal - bal))) + '</small>'
        : '<b>Define una meta</b><small>¿Cuánto quieren ahorrar juntos?</small>') +
      '</span><span class="ch">' + IC.chev.replace('<svg', '<svg width="18" height="18"') + '</span></button>';
    var recent = sorted().slice(0, 5);
    return '<div class="top"><div><p class="eyebrow">' + greeting() + '</p><h1>Ahorros</h1></div>' + pillHTML() + '</div>' +
      '<section class="hero glass"><p class="label">Ahorrado juntos</p><div class="balance" id="bal">' + balHTML(bal) + '</div>' + goalRow +
      '<div class="mtotals"><div><small class="in"><i></i>Ingresos del mes</small><b class="in">+' + esc(money(mIn)) + '</b></div><div><small class="out"><i></i>Gastos del mes</small><b class="out">−' + esc(money(mOut)) + '</b></div></div></section>' +
      '<div class="actions"><button class="btn green" data-act="add" data-v="in">' + IC.down + 'Ingresar</button><button class="btn red" data-act="add" data-v="out">' + IC.up + 'Retirar</button></div>' +
      '<div class="sec-head"><h2>Recientes</h2>' + (state.movs.length > 5 ? '<button class="link" data-act="tab" data-v="history">Ver todo</button>' : '') + '</div>' +
      (recent.length ? '<div class="list glass">' + recent.map(function (m, i) { return rowHTML(m, ps, i); }).join('') + '</div>'
        : '<div class="empty glass"><div class="ico">' + IC.coin + '</div>Aún no hay movimientos.<br>Toca <b>Ingresar</b> para registrar su primer ahorro.</div>');
  }

  /* ---------- historial ---------- */
  function segHTML(act, items, curV, extra, style) {
    var i = Math.max(0, items.findIndex(function (x) { return x[0] === curV; }));
    return '<div class="seg ' + (extra || '') + '" style="--n:' + items.length + ';--i:' + i + ';' + (style || '') + '"><span class="thumb"></span>' +
      items.map(function (x) { return '<button data-act="' + act + '" data-v="' + x[0] + '" class="' + (x[0] === curV ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
  }
  function historyListHTML() {
    var ps = persons(), q = ui.q.trim().toLowerCase();
    var list = sorted().filter(function (m) {
      if (ui.hf !== 'all' && m.type !== ui.hf) return false;
      if (!q) return true;
      return (m.reason || '').toLowerCase().indexOf(q) > -1 || (m.by || '').toLowerCase().indexOf(q) > -1 || String(m.amount).indexOf(q) > -1;
    });
    if (!list.length) return '<div class="empty glass"><div class="ico">' + IC.search + '</div>' + (state.movs.length ? 'Nada coincide con tu búsqueda.' : 'Todavía no hay movimientos.') + '</div>';
    var out = '', day = '', open = false, k = 0, total = 0;
    list.forEach(function (m) {
      var d = ymd(m.date);
      if (d !== day) {
        if (open) out += '</div>';
        day = d; open = true; total = 0;
        var sum = list.filter(function (x) { return ymd(x.date) === d; }).reduce(function (a, x) { return a + sgn(x); }, 0);
        out += '<div class="day-head"><span>' + esc(dayLabel(m.date)) + '</span><span class="' + (sum >= 0 ? 'in' : 'out') + '">' + esc(money(sum, true)) + '</span></div><div class="list glass">';
      }
      out += rowHTML(m, ps, Math.min(k++, 14));
    });
    return out + (open ? '</div>' : '');
  }
  function historyHTML() {
    return '<div class="top"><div><p class="eyebrow">' + state.movs.length + (state.movs.length === 1 ? ' movimiento' : ' movimientos') + '</p><h1>Historial</h1></div>' + pillHTML() + '</div>' +
      '<label class="search glass">' + IC.search + '<input id="hq" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar" value="' + esc(ui.q) + '"></label>' +
      segHTML('hf', [['all', 'Todo'], ['in', 'Ingresos'], ['out', 'Gastos']], ui.hf) +
      '<div id="hlist">' + historyListHTML() + '</div>';
  }
  function refreshHistoryList() { var l = $('#hlist'); if (l) l.innerHTML = historyListHTML(); }

  /* ---------- estadísticas ---------- */
  function buckets(range) {
    var now = new Date(), today = sod(now), out = [], i, s, e, n;
    if (range === 'week' || range === 'month') {
      n = range === 'week' ? 7 : 30;
      for (i = n - 1; i >= 0; i--) {
        s = new Date(today); s.setDate(s.getDate() - i); e = new Date(s); e.setDate(e.getDate() + 1);
        out.push({ s: +s, e: +e, label: range === 'week' ? s.toLocaleDateString('es', { weekday: 'narrow' }).toUpperCase() : (i % 5 === 0 ? String(s.getDate()) : ''),
          full: cap1(s.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })) });
      }
    } else {
      var first = null;
      state.movs.forEach(function (m) { if (first === null || m.date < first) first = m.date; });
      var months = 12;
      if (range === 'all') {
        if (first !== null) { var f = new Date(first); months = (now.getFullYear() - f.getFullYear()) * 12 + now.getMonth() - f.getMonth() + 1; }
        else months = 6;
        months = Math.max(6, months);
      }
      if (range === 'all' && months > 24) {
        var y0 = new Date(first).getFullYear();
        for (i = y0; i <= now.getFullYear(); i++) out.push({ s: +new Date(i, 0, 1), e: +new Date(i + 1, 0, 1), label: String(i), full: String(i) });
      } else {
        var step = months > 12 ? 2 : 1;
        for (i = months - 1; i >= 0; i--) {
          s = new Date(now.getFullYear(), now.getMonth() - i, 1); e = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
          var idx = months - 1 - i;
          out.push({ s: +s, e: +e, label: (months - 1 - idx) % step === 0 ? s.toLocaleDateString('es', { month: 'short' }).replace('.', '') : '',
            full: cap1(s.toLocaleDateString('es', { month: 'long', year: 'numeric' })) });
        }
      }
    }
    return out;
  }
  function aggregate(bs) {
    var base = 0, totIn = 0, totOut = 0, lo = bs[0].s, hi = bs[bs.length - 1].e;
    bs.forEach(function (b) { b.in = 0; b.out = 0; });
    state.movs.forEach(function (m) {
      if (m.date < lo) { base += sgn(m); return; }
      if (m.date >= hi) return;
      for (var i = 0; i < bs.length; i++) if (m.date >= bs[i].s && m.date < bs[i].e) { if (m.type === 'in') { bs[i].in += m.amount; totIn += m.amount; } else { bs[i].out += m.amount; totOut += m.amount; } break; }
    });
    var run = base;
    bs.forEach(function (b) { run += b.in - b.out; b.bal = Math.round(run * 100) / 100; });
    return { bs: bs, base: base, totIn: totIn, totOut: totOut };
  }
  function niceCeil(v) {
    var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }
  var CW = 340, CH = 172, X0 = 38, X1 = 334, Y0 = 8, Y1 = 148;
  function barChart(a, sel) {
    var n = a.bs.length, slot = (X1 - X0) / n, max = 0, g = '', b = '', x = '', h = '', s = '';
    a.bs.forEach(function (q) { max = Math.max(max, q.in, q.out); });
    var nm = niceCeil(max > 0 ? max : 1), bw = Math.max(2, Math.min(slot * 0.36, 11));
    [0, 0.5, 1].forEach(function (f) {
      var y = Y1 - f * (Y1 - Y0);
      g += '<line class="grid" x1="' + X0 + '" x2="' + X1 + '" y1="' + y + '" y2="' + y + '"/><text class="ax" x="0" y="' + (y + 3) + '">' + compact(nm * f) + '</text>';
    });
    a.bs.forEach(function (q, i) {
      var cx = X0 + slot * (i + 0.5);
      [['in', q.in, cx - bw - 1], ['out', q.out, cx + 1]].forEach(function (p) {
        if (p[1] <= 0) return;
        var hh = Math.max(3, p[1] / nm * (Y1 - Y0));
        b += '<rect class="bar ' + p[0] + '" style="--k:' + i + '" x="' + p[2].toFixed(1) + '" y="' + (Y1 - hh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="' + Math.min(bw / 2, hh / 2).toFixed(1) + '"/>';
      });
      if (q.label) x += '<text class="xl" x="' + cx.toFixed(1) + '" y="' + (CH - 6) + '">' + esc(q.label) + '</text>';
      h += '<rect class="hit" data-act="sel" data-v="' + i + '" x="' + (X0 + slot * i).toFixed(1) + '" y="0" width="' + slot.toFixed(1) + '" height="' + (CH - 14) + '"/>';
      if (sel === i) s = '<rect class="selbg on" x="' + (X0 + slot * i + 1).toFixed(1) + '" y="' + (Y0 - 4) + '" width="' + (slot - 2).toFixed(1) + '" height="' + (Y1 - Y0 + 8) + '" rx="6"/>';
    });
    return '<svg class="chart" viewBox="0 0 ' + CW + ' ' + CH + '" role="img" aria-label="Ingresos y gastos">' + g + s + b + x + h + '</svg>';
  }
  function smooth(pts) {
    if (pts.length < 2) return '';
    var d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2, t = 0.18;
      var c1x = p1[0] + (p2[0] - p0[0]) * t, c1y = Math.max(Y0, Math.min(Y1, p1[1] + (p2[1] - p0[1]) * t));
      var c2x = p2[0] - (p3[0] - p1[0]) * t, c2y = Math.max(Y0, Math.min(Y1, p2[1] - (p3[1] - p1[1]) * t));
      d += 'C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d;
  }
  function lineChart(a, sel) {
    var n = a.bs.length, slot = (X1 - X0) / n, vals = a.bs.map(function (q) { return q.bal; });
    var mn = Math.min.apply(null, vals.concat([0])), mx = Math.max.apply(null, vals.concat([mn + 1]));
    var pad = (mx - mn) * 0.08; mx += pad; if (mn < 0) mn -= pad;
    function Y(v) { return Y1 - (v - mn) / (mx - mn) * (Y1 - Y0); }
    var pts = vals.map(function (v, i) { return [X0 + slot * (i + 0.5), Y(v)]; });
    var d = smooth(pts), g = '', x = '', h = '';
    [mx - pad, (mx - pad + (mn < 0 ? mn + pad : mn)) / 2, mn < 0 ? mn + pad : mn].forEach(function (v) {
      var y = Y(v);
      g += '<line class="grid" x1="' + X0 + '" x2="' + X1 + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/><text class="ax" x="0" y="' + (y + 3).toFixed(1) + '">' + (v < 0 ? '−' : '') + compact(v) + '</text>';
    });
    var mi = sel === null ? n - 1 : sel;
    a.bs.forEach(function (q, i) {
      if (q.label) x += '<text class="xl" x="' + pts[i][0].toFixed(1) + '" y="' + (CH - 6) + '">' + esc(q.label) + '</text>';
      h += '<rect class="hit" data-act="sel" data-v="' + i + '" x="' + (X0 + slot * i).toFixed(1) + '" y="0" width="' + slot.toFixed(1) + '" height="' + (CH - 14) + '"/>';
    });
    var area = d ? d + 'L' + pts[n - 1][0].toFixed(1) + ' ' + Y1 + 'L' + pts[0][0].toFixed(1) + ' ' + Y1 + 'Z' : '';
    return '<svg class="chart" viewBox="0 0 ' + CW + ' ' + CH + '" style="color:var(--fg)" role="img" aria-label="Evolución del ahorro">' +
      '<defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".2"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>' +
      g + (area ? '<path class="area" d="' + area + '" fill="url(#ag)"/>' : '') + (d ? '<path class="line" pathLength="1" d="' + d + '"/>' : '') +
      '<circle class="mk" r="5" cx="' + pts[mi][0].toFixed(1) + '" cy="' + pts[mi][1].toFixed(1) + '"/>' + x + h + '</svg>';
  }
  function monthKey(ts) { var d = new Date(ts); return d.getFullYear() * 12 + d.getMonth(); }
  function statsHTML() {
    var ranges = [['week', 'Semana'], ['month', 'Mes'], ['year', 'Año'], ['all', 'Todo']];
    var head = '<div class="top"><div><p class="eyebrow">Su progreso</p><h1>Estadísticas</h1></div>' + pillHTML() + '</div>' + segHTML('range', ranges, ui.range);
    if (!state.movs.length) return head + '<div class="empty glass"><div class="ico">' + IC.chart + '</div>Cuando registren movimientos, aquí verán<br>gráficas, promedios y su avance hacia la meta.</div>';
    var a = aggregate(buckets(ui.range)), n = a.bs.length;
    if (ui.sel !== null && ui.sel >= n) ui.sel = null;
    var net = a.totIn - a.totOut, sel = ui.sel, q = sel !== null ? a.bs[sel] : null;
    var rangeName = { week: 'Últimos 7 días', month: 'Últimos 30 días', year: 'Últimos 12 meses', all: 'Todo el tiempo' }[ui.range];

    var c1 = '<section class="card glass"><h3>Ingresos y gastos</h3><p class="sub">' + rangeName + ' · en ' + esc(cur()) + '</p>' +
      '<div class="kpis"><div class="kpi"><small>Ingresos</small><b class="in">+' + fmt(Math.round(a.totIn)) + '</b></div><div class="kpi"><small>Gastos</small><b class="out">−' + fmt(Math.round(a.totOut)) + '</b></div><div class="kpi"><small>Neto</small><b class="' + (net >= 0 ? 'in' : 'out') + '">' + (net > 0 ? '+' : net < 0 ? '−' : '') + fmt(Math.round(net)) + '</b></div></div>' +
      barChart(a, sel) + '<div class="legend"><span><i style="background:var(--green)"></i>Ingresos</span><span><i style="background:var(--red)"></i>Gastos</span></div>' +
      '<div class="cap">' + (q ? '<span>' + esc(q.full) + '</span><span><b class="in">+' + esc(money(q.in)) + '</b> · <b class="out">−' + esc(money(q.out)) + '</b></span>' : '<span>Toca una barra para ver el detalle</span>') + '</div></section>';
    var shown = q || a.bs[n - 1];
    var c2 = '<section class="card glass"><h3>Evolución del ahorro</h3><p class="sub">Balance acumulado</p>' + lineChart(a, sel) +
      '<div class="cap"><span>' + (q ? esc(q.full) : 'Ahora') + '</span><span><b>' + esc(money(shown.bal)) + '</b></span></div></section>';

    /* datos generales */
    var bal = balance(), goal = state.meta.goal || 0, first = null, byMonth = {}, bestIn = null, bestOut = null;
    state.movs.forEach(function (m) {
      if (first === null || m.date < first) first = m.date;
      var k = monthKey(m.date); byMonth[k] = (byMonth[k] || 0) + sgn(m);
      if (m.type === 'in' && (!bestIn || m.amount > bestIn.amount)) bestIn = m;
      if (m.type === 'out' && (!bestOut || m.amount > bestOut.amount)) bestOut = m;
    });
    var span = Math.max(1, monthKey(Date.now()) - monthKey(first) + 1), avg = bal / span, bestK = null;
    Object.keys(byMonth).forEach(function (k) { if (bestK === null || byMonth[k] > byMonth[bestK]) bestK = k; });
    var bm = bestK !== null ? new Date(Math.floor(bestK / 12), bestK % 12, 1) : null;
    function tile(l, v, cls, sub) { return '<div class="ins glass"><small>' + l + '</small><b class="' + cls + '">' + v + '</b><span>' + sub + '</span></div>'; }
    var proj;
    if (goal <= 0) proj = '<button class="ins wide glass" data-act="goal" style="text-align:left"><small>Meta</small><b>Define una meta de ahorro</b><span>Así podré estimar cuándo llegan.</span></button>';
    else if (bal >= goal) proj = '<div class="ins wide glass"><small>Meta</small><b class="in">¡Meta alcanzada! 🎉</b><span>Ahorraron ' + esc(money(bal)) + ' de ' + esc(money(goal)) + '.</span></div>';
    else if (avg > 0) {
      var mo = Math.ceil((goal - bal) / avg), when = new Date(); when.setMonth(when.getMonth() + mo);
      proj = '<div class="ins wide glass"><small>Al ritmo actual</small><b>Llegan a la meta en ' + (mo <= 1 ? 'cerca de 1 mes' : '~' + mo + ' meses') + '</b><span>Aprox. ' + esc(cap1(when.toLocaleDateString('es', { month: 'long', year: 'numeric' }))) + ' · faltan ' + esc(money(goal - bal)) + '</span></div>';
    } else proj = '<div class="ins wide glass"><small>Al ritmo actual</small><b>Aún no se acerca la meta</b><span>Un buen ingreso esta semana cambia todo.</span></div>';
    var ins = '<div class="ins-grid">' +
      tile('Promedio mensual', esc(money(avg, true)), avg >= 0 ? 'in' : 'out', 'en ' + span + (span === 1 ? ' mes' : ' meses')) +
      tile('Mejor mes', bm ? esc(money(byMonth[bestK], true)) : '—', bm && byMonth[bestK] >= 0 ? 'in' : 'out', bm ? esc(cap1(bm.toLocaleDateString('es', { month: 'long', year: 'numeric' }))) : '') +
      tile('Mayor ingreso', bestIn ? '+' + esc(money(bestIn.amount)) : '—', 'in', bestIn ? esc(bestIn.reason || bestIn.by) : 'Sin datos') +
      tile('Mayor gasto', bestOut ? '−' + esc(money(bestOut.amount)) : '—', 'out', bestOut ? esc(bestOut.reason || bestOut.by) : 'Sin datos') + proj + '</div>';

    /* aportes por persona */
    var ps = persons(), pd = {}, totalIn = 0;
    ps.forEach(function (p) { pd[p] = { i: 0, o: 0 }; });
    state.movs.forEach(function (m) { var o = pd[m.by] || (pd[m.by] = { i: 0, o: 0 }); if (m.type === 'in') { o.i += m.amount; totalIn += m.amount; } else o.o += m.amount; });
    var colors = ['var(--fg)', 'var(--fg3)', 'var(--fg2)'];
    var who = '<section class="card glass"><h3>Aportes</h3><p class="sub">Cuánto ha puesto cada quien</p>' +
      (totalIn > 0 ? '<div class="pbar">' + ps.map(function (p, i) { return '<i style="width:' + (pd[p].i / totalIn * 100).toFixed(1) + '%;background:' + colors[i % 3] + '"></i>'; }).join('') + '</div>' : '') +
      ps.map(function (p, i) {
        var o = pd[p], net = o.i - o.o;
        return '<div class="person"><span class="sw" style="background:' + colors[i % 3] + '"></span><span class="nm">' + esc(p) + '<small>' + (totalIn > 0 ? Math.round(o.i / totalIn * 100) + '% de los ingresos' : 'Sin aportes aún') + '</small></span><span class="v ' + (net >= 0 ? 'in' : 'out') + '">' + esc(money(net, true)) + '</span></div>';
      }).join('') + '</section>';
    return head + c1 + c2 + ins + who;
  }

  /* ---------- ajustes ---------- */
  var CURRENCIES = [['C$', 'C$ · Córdoba'], ['$', '$ · Dólar'], ['US$', 'US$ · Dólar'], ['€', '€ · Euro'], ['£', '£ · Libra'], ['MX$', 'MX$ · Peso mexicano'], ['COP$', 'COP$ · Peso colombiano'], ['Q', 'Q · Quetzal'], ['L', 'L · Lempira'], ['₡', '₡ · Colón'], ['S/', 'S/ · Sol']];
  function settingsHTML() {
    var c = cur(), opts = CURRENCIES.slice();
    if (!opts.some(function (o) { return o[0] === c; })) opts.unshift([c, c]);
    var goal = state.meta.goal || 0;
    return '<div class="top"><div><p class="eyebrow">Personaliza</p><h1>Ajustes</h1></div>' + pillHTML() + '</div>' +
      '<p class="glabel">Cuenta</p><div class="group glass">' +
      '<label class="srow"><span>Tu nombre</span><input id="setname" type="text" maxlength="40" autocomplete="off" value="' + esc(state.name) + '"></label>' +
      '<div class="srow"><span>Ahorro compartido</span><span class="val">' + (hasCloud() ? 'Conectado' : 'Solo este teléfono') + '</span></div>' +
      (hasCloud() ? '<button class="srow btnrow danger" data-act="logout"><span>Cerrar sesión</span></button>' : '') + '</div>' +
      '<p class="glabel">Ahorro</p><div class="group glass">' +
      '<button class="srow btnrow" data-act="goal"><span>Meta</span><span class="val">' + (goal > 0 ? esc(money(goal)) : 'Sin meta') + '</span></button>' +
      '<label class="srow"><span>Moneda</span><select id="setcur">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === c ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label></div>' +
      '<p class="glabel">Apariencia</p><div class="group glass"><div class="srow seg-row">' + segHTML('theme', [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']], themePref(), '', 'width:100%') + '</div></div>' +
      '<p class="glabel">Datos</p><div class="group glass">' +
      '<button class="srow btnrow" data-act="export"><span>Exportar a CSV</span><span class="val">' + state.movs.length + ' mov.</span></button>' +
      '<button class="srow btnrow danger" data-act="wipe"><span>Borrar todos los movimientos</span></button></div>' +
      '<p class="glabel">iPhone</p><div class="group glass"><button class="srow btnrow" data-act="install"><span>Instalar en pantalla de inicio</span><span class="val">' + (isStandalone() ? 'Instalada ✓' : (ui.installOpen ? 'Ocultar' : 'Ver cómo')) + '</span></button>' +
      '<div class="install' + (ui.installOpen ? ' open' : '') + '"><ol><li>Abre Sove en <b>Safari</b>.</li><li>Toca el botón <b>Compartir</b> (el cuadro con la flecha ⬆︎).</li><li>Elige <b>Añadir a pantalla de inicio</b>.</li><li>Ábrela desde el nuevo ícono: se ve a pantalla completa, como una app.</li></ol></div></div>' +
      '<p class="foot">Sove 1.0 · hecho con cariño para ahorrar de a dos</p>';
  }

  /* ---------- hojas (sheets) ---------- */
  var sheetEl = null, sheetOpen = false, ctx = {};
  function openSheet(html) {
    if (!sheetEl) { sheetEl = document.createElement('div'); sheetEl.className = 'sheet-wrap'; document.body.appendChild(sheetEl); }
    sheetEl.innerHTML = '<div class="scrim" data-act="close"></div><div class="sheet glass" role="dialog" aria-modal="true">' + html + '</div>';
    sheetOpen = true;
    void sheetEl.offsetWidth;
    requestAnimationFrame(function () { sheetEl.classList.add('open'); });
    bindDrag(sheetEl.querySelector('.sheet'));
  }
  function closeSheet() {
    if (!sheetOpen) return;
    sheetOpen = false; sheetEl.classList.remove('open');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    setTimeout(function () { if (!sheetOpen && sheetEl) sheetEl.innerHTML = ''; }, 600);
  }
  function bindDrag(sheet) {
    var y0 = null, dy = 0;
    function start(e) { if (sheet.scrollTop > 0 && !e.target.closest('.grab')) return; y0 = e.touches[0].clientY; dy = 0; }
    function move(e) { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); if (dy > 0) { sheet.style.transition = 'none'; sheet.style.transform = 'translateY(' + dy + 'px)'; } }
    function end() { if (y0 === null) return; y0 = null; sheet.style.transition = ''; sheet.style.transform = ''; if (dy > 110) closeSheet(); }
    var targets = [sheet.querySelector('.grab'), sheet.querySelector('.sheet-head')];
    targets.forEach(function (t) { if (!t) return; t.addEventListener('touchstart', start, { passive: true }); t.addEventListener('touchmove', move, { passive: true }); t.addEventListener('touchend', end); t.addEventListener('touchcancel', end); });
  }
  function confirmBox(o) {
    return new Promise(function (res) {
      var w = document.createElement('div'); w.className = 'alert-wrap';
      w.innerHTML = '<div class="scrim"></div><div class="alert glass" role="alertdialog"><h3>' + esc(o.title) + '</h3><p>' + esc(o.text || '') + '</p><div class="alert-btns"><button data-r="0">' + esc(o.cancel || 'Cancelar') + '</button><button data-r="1" class="' + (o.danger ? 'danger' : 'okb') + '">' + esc(o.ok || 'Aceptar') + '</button></div></div>';
      document.body.appendChild(w);
      void w.offsetWidth; requestAnimationFrame(function () { w.classList.add('open'); });
      w.addEventListener('click', function (e) {
        var b = e.target.closest('[data-r]');
        if (!b && !e.target.classList.contains('scrim')) return;
        w.classList.remove('open'); setTimeout(function () { w.remove(); }, 450);
        res(!!b && b.dataset.r === '1');
      });
    });
  }

  function suggestions(type) {
    var count = {};
    state.movs.forEach(function (m) { if (m.type === type && m.reason) count[m.reason] = (count[m.reason] || 0) + 1; });
    return Object.keys(count).sort(function (a, b) { return count[b] - count[a]; }).slice(0, 5);
  }
  function chipsHTML(type) { return suggestions(type).map(function (s) { return '<button type="button" class="chip" data-act="chip" data-v="' + esc(s) + '">' + esc(s) + '</button>'; }).join(''); }

  function movSheet(type, m) {
    ctx = { mode: 'mov', id: m ? m.id : null, type: m ? m.type : type, old: m || null };
    var today = ymd(Date.now());
    openSheet('<div class="grab"></div>' +
      '<div class="sheet-head"><button class="txt" data-act="close">Cancelar</button><h3>' + (m ? 'Editar' : 'Nuevo') + '</h3><button class="txt strong" id="sv" data-act="save" ' + (m ? '' : 'disabled') + '>Guardar</button></div>' +
      segHTML('mtype', [['in', 'Ingreso'], ['out', 'Gasto']], ctx.type, 'seg-type" data-type="' + ctx.type) +
      '<div class="amount ' + ctx.type + '" id="amtbox"><span class="cur">' + esc(cur()) + '</span><input id="amt" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="0" value="' + (m ? String(m.amount) : '') + '" style="width:' + Math.max(1, m ? String(m.amount).length : 1) + 'ch"></div>' +
      '<label class="field"><input id="rsn" type="text" maxlength="120" autocomplete="off" enterkeyhint="done" placeholder="Razón (opcional)" value="' + esc(m ? m.reason : '') + '"></label>' +
      '<div class="chips" id="chips">' + chipsHTML(ctx.type) + '</div>' +
      '<label class="field split"><span>Fecha</span><input id="dt" type="date" max="' + today + '" value="' + ymd(m ? m.date : Date.now()) + '"></label>' +
      (m ? '<p class="hint">Registrado por ' + esc(m.by) + '</p><button class="btn-del" data-act="del">Eliminar movimiento</button>' : ''));
    setTimeout(function () { if (!m) { var a = $('#amt'); if (a) a.focus(); } }, 380);
  }
  function goalSheet() {
    ctx = { mode: 'goal' };
    var g = state.meta.goal || 0;
    openSheet('<div class="grab"></div>' +
      '<div class="sheet-head"><button class="txt" data-act="close">Cancelar</button><h3>Meta de ahorro</h3><button class="txt strong" id="sv" data-act="save">Guardar</button></div>' +
      '<div class="amount neutral" id="amtbox"><span class="cur">' + esc(cur()) + '</span><input id="amt" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="' + (g ? String(g) : '') + '" style="width:' + Math.max(1, g ? String(g).length : 1) + 'ch"></div>' +
      '<p class="hint">¿Cuánto quieren juntar? Déjalo vacío para quitar la meta.</p>');
    setTimeout(function () { var a = $('#amt'); if (a) a.focus(); }, 380);
  }
  function parseAmt() { var v = parseFloat(($('#amt').value || '').replace(',', '.')); return isFinite(v) ? v : NaN; }
  function validate() {
    var sv = $('#sv'); if (!sv) return;
    var v = parseAmt(), ok = ctx.mode === 'goal' ? ($('#amt').value === '' || (v >= 0 && v < 1e12)) : (v > 0 && v < 1e9);
    sv.disabled = !ok;
  }
  function saveSheet() {
    if (ctx.mode === 'goal') {
      var g = Math.round((parseAmt() || 0) * 100) / 100;
      state.meta = { goal: g, currency: cur(), updated: Date.now() };
      save(); pushMeta(); save(); closeSheet(); renderView(false); return;
    }
    var v = Math.round(parseAmt() * 100) / 100;
    if (!(v > 0)) return;
    var reason = ($('#rsn').value || '').trim().slice(0, 120), ds = $('#dt').value, old = ctx.old, date;
    if (old && ds === ymd(old.date)) date = old.date;
    else if (!ds || ds === ymd(Date.now())) date = Date.now();
    else date = fromYmd(ds);
    var m = { id: ctx.id || uid(), type: ctx.type, amount: v, reason: reason, date: date, by: old ? old.by : state.name, updated: Date.now() };
    var i = state.movs.findIndex(function (x) { return x.id === m.id; });
    if (i > -1) state.movs[i] = m; else state.movs.push(m);
    pushMov(m); save(); closeSheet(); renderView(false);
  }

  /* ---------- exportar ---------- */
  function exportCSV() {
    var rows = [['fecha', 'tipo', 'monto', 'razon', 'por']].concat(sorted().map(function (m) { return [ymd(m.date), m.type === 'in' ? 'ingreso' : 'gasto', m.amount, m.reason || '', m.by]; }));
    var csv = '﻿' + rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
    var file; try { file = new File([csv], 'sove-ahorros.csv', { type: 'text/csv' }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: 'Sove' }).catch(function () {}); return; }
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'sove-ahorros.csv';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- eventos ---------- */
  function moveSeg(t) {
    var seg = t.closest('.seg'); if (!seg) return;
    var btns = Array.prototype.slice.call(seg.querySelectorAll('button')), i = btns.indexOf(t);
    seg.style.setProperty('--i', i);
    btns.forEach(function (b) { b.classList.toggle('on', b === t); });
  }
  function setTab(v) {
    if (ui.tab === v) { var view = $('#view'); if (view) view.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    ui.tab = v; ui.sel = null; syncTabs(); renderView(true);
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]'); if (!t) return;
    var a = t.dataset.act, v = t.dataset.v;
    switch (a) {
      case 'tab': setTab(v); break;
      case 'add': movSheet(v); break;
      case 'edit': var m = state.movs.find(function (x) { return x.id === v; }); if (m) movSheet(m.type, m); break;
      case 'goal': goalSheet(); break;
      case 'close': closeSheet(); break;
      case 'save': if (!t.disabled) saveSheet(); break;
      case 'chip': var r = $('#rsn'); if (r) { r.value = v; r.focus(); } break;
      case 'mtype':
        ctx.type = v; moveSeg(t);
        var sg = t.closest('.seg'); sg.dataset.type = v;
        $('#amtbox').className = 'amount ' + v; $('#chips').innerHTML = chipsHTML(v); break;
      case 'del':
        confirmBox({ title: 'Eliminar movimiento', text: 'Esta acción no se puede deshacer y también se borrará para tu pareja.', ok: 'Eliminar', danger: true }).then(function (ok) {
          if (!ok) return;
          state.movs = state.movs.filter(function (x) { return x.id !== ctx.id; });
          pushDel(ctx.id); save(); closeSheet(); renderView(false);
        }); break;
      case 'hf': moveSeg(t); ui.hf = v; setTimeout(function () { refreshHistoryList(); }, 120); break;
      case 'range': moveSeg(t); ui.range = v; ui.sel = null; setTimeout(function () { renderView(true); }, 160); break;
      case 'sel': ui.sel = ui.sel === +v ? null : +v; renderView(false); break;
      case 'theme': moveSeg(t); try { lsSet('sove.theme', JSON.stringify(v)); } catch (er) {} applyTheme(); break;
      case 'export': exportCSV(); break;
      case 'install': ui.installOpen = !ui.installOpen; renderView(false); break;
      case 'wipe':
        confirmBox({ title: 'Borrar todo', text: 'Se eliminarán TODOS los movimientos de ambos. Te recomiendo exportar un CSV antes.', ok: 'Borrar todo', danger: true }).then(function (ok) {
          if (!ok) return;
          var ids = state.movs.map(function (x) { return x.id; });
          state.movs = []; state.queue = { sets: {}, dels: {}, meta: state.queue.meta };
          if (hasCloud()) SS.wipe(ids).catch(function () {});
          save(); ui.lastBal = undefined; renderView(false);
        }); break;
      case 'logout':
        confirmBox({ title: 'Cerrar sesión', text: 'Sus ahorros siguen guardados. Para volver a entrar necesitas la contraseña compartida.', ok: 'Cerrar sesión', danger: true }).then(function (ok) {
          if (!ok) return;
          SS.disconnect(); connected = false;
          state = freshState(state.name); save(); ui.tab = 'home'; ui.lastBal = undefined; render();
        }); break;
    }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'amt') {
      var v = t.value.replace(/[^\d.,]/g, '').replace(',', '.');
      var p = v.split('.'); v = p.shift() + (p.length ? '.' + p.join('').slice(0, 2) : '');
      if (v.length > 12) v = v.slice(0, 12);
      if (t.value !== v) t.value = v;
      t.style.width = Math.max(1, v.length) + 'ch';
      validate();
    } else if (t.id === 'hq') { ui.q = t.value; refreshHistoryList(); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'setname') {
      var n = t.value.trim().slice(0, 40);
      if (n) { state.name = n; save(); } else t.value = state.name;
    } else if (t.id === 'setcur') {
      state.meta = { goal: state.meta.goal || 0, currency: t.value, updated: Date.now() };
      save(); pushMeta(); save();
    }
  });
  document.addEventListener('submit', function (e) { if (e.target.id === 'lf') { e.preventDefault(); loginSubmit(); } });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSheet();
    if (e.key === 'Enter' && sheetOpen && e.target.tagName === 'INPUT' && e.target.type !== 'date') { e.preventDefault(); var sv = $('#sv'); if (sv && !sv.disabled) saveSheet(); else e.target.blur(); }
  });

  /* teclado en iOS: la hoja sube sobre el teclado */
  if (window.visualViewport) {
    var vv = window.visualViewport, root = document.documentElement;
    var upd = function () {
      root.style.setProperty('--kb', Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px');
      root.style.setProperty('--vh', vv.height + 'px');
    };
    vv.addEventListener('resize', upd); vv.addEventListener('scroll', upd); upd();
  }

  /* ---------- inicio ---------- */
  applyTheme();
  render();
  if (!needLogin()) startSync();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  /* para pruebas */
  window.__sove = { get state() { return state; }, render: render };
})();
