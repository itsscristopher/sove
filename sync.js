/* Sove · sincronización opcional con Firebase Firestore.
   Si firebase-config.js no está configurado, Sove trabaja en modo local y esto no hace nada. */
(function () {
  'use strict';
  var cfg = window.SOVE_FIREBASE_CONFIG || {};
  var configured = !!(cfg.apiKey && cfg.projectId && cfg.apiKey.indexOf('PEGA_AQUI') === -1 && cfg.projectId.indexOf('PEGA_AQUI') === -1);
  var V = '10.12.2';
  var db = null, unsubs = [], spaceId = null, handlers = {}, ready = null;

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = res; s.onerror = function () { rej(new Error('No se pudo cargar ' + src)); };
      document.head.appendChild(s);
    });
  }

  function init() {
    if (ready) return ready;
    ready = loadScript('https://www.gstatic.com/firebasejs/' + V + '/firebase-app-compat.js')
      .then(function () { return loadScript('https://www.gstatic.com/firebasejs/' + V + '/firebase-firestore-compat.js'); })
      .then(function () {
        var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
        db = firebase.firestore(app);
        return db.enablePersistence({ synchronizeTabs: true }).catch(function () { /* sin caché offline en este navegador */ });
      })
      .catch(function (e) { ready = null; throw e; });
    return ready;
  }

  /* Contraseña compartida -> código largo del espacio (nunca se guarda la contraseña) */
  function hash(password) {
    var enc = new TextEncoder();
    var norm = String(password).normalize('NFKC').trim();
    if (!(window.crypto && crypto.subtle)) return Promise.reject(new Error('Este navegador no permite crear el código seguro.'));
    return crypto.subtle.importKey('raw', enc.encode(norm), 'PBKDF2', false, ['deriveBits'])
      .then(function (key) {
        return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode('sove.v1.espacio'), iterations: 150000, hash: 'SHA-256' }, key, 256);
      })
      .then(function (bits) {
        return Array.prototype.map.call(new Uint8Array(bits), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      });
  }

  function space() { return db.collection('spaces').doc(spaceId); }

  /* ¿existe ya un espacio con ese código? (siempre consulta al servidor) */
  function exists(id) {
    return init().then(function () {
      return db.collection('spaces').doc(id).get({ source: 'server' });
    }).then(function (d) { return d.exists; });
  }

  function create(id, meta) {
    return init().then(function () { return db.collection('spaces').doc(id).set(meta); });
  }

  function status(s) { if (handlers.onStatus) handlers.onStatus(s); }

  function connect(id, h) {
    disconnect();
    spaceId = id; handlers = h || {};
    status('busy');
    return init().then(function () {
      unsubs.push(space().onSnapshot({ includeMetadataChanges: true }, function (doc) {
        if (doc.exists && handlers.onMeta) handlers.onMeta(doc.data());
      }, function () { status('err'); }));
      unsubs.push(space().collection('movs').onSnapshot({ includeMetadataChanges: true }, function (snap) {
        var list = [];
        snap.forEach(function (d) { var x = d.data(); x.id = d.id; list.push(x); });
        if (handlers.onMovs) handlers.onMovs(list);
        if (!navigator.onLine) status('offline');
        else if (snap.metadata.hasPendingWrites) status('busy');
        else if (snap.metadata.fromCache) status('offline');
        else status('ok');
      }, function () { status('err'); }));
      return true;
    }).catch(function () { status('err'); return false; });
  }

  function disconnect() {
    unsubs.forEach(function (u) { try { u(); } catch (e) {} });
    unsubs = []; spaceId = null;
  }

  function track(p) {
    status('busy');
    return p.catch(function (e) { status('err'); throw e; });
  }

  function setMov(m) {
    if (!db || !spaceId) return false;
    var data = { type: m.type, amount: m.amount, reason: m.reason || '', date: m.date, by: m.by, updated: m.updated };
    var p = space().collection('movs').doc(m.id).set(data);
    p.catch(function () { status('err'); }); // sin red, Firestore la guarda en cola y la envía sola
    return true;
  }
  function delMov(id) {
    if (!db || !spaceId) return false;
    space().collection('movs').doc(id).delete().catch(function () { status('err'); });
    return true;
  }
  function setMeta(meta) {
    if (!db || !spaceId) return false;
    space().set({ goal: meta.goal, currency: meta.currency, updated: meta.updated }).catch(function () { status('err'); });
    return true;
  }
  function wipe(ids) {
    if (!db || !spaceId) return Promise.resolve();
    var col = space().collection('movs'), chunks = [];
    for (var i = 0; i < ids.length; i += 400) chunks.push(ids.slice(i, i + 400));
    return Promise.all(chunks.map(function (c) {
      var b = db.batch(); c.forEach(function (id) { b.delete(col.doc(id)); }); return b.commit();
    }));
  }

  window.addEventListener('online', function () { if (spaceId) status('busy'); });
  window.addEventListener('offline', function () { if (spaceId) status('offline'); });

  window.SoveSync = {
    available: configured,
    hash: hash, exists: exists, create: create, connect: connect, disconnect: disconnect,
    setMov: setMov, delMov: delMov, setMeta: setMeta, wipe: wipe, track: track
  };
})();
