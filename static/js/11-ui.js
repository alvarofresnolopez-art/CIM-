/* =====================================================================
   11-ui.js — núcleo de la interfaz: estado, render, eventos y
   componentes reutilizables (sin librerías: plantillas HTML + morph).
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos;
  const { html, raw, cls } = U;

  /* ---------------- iconos (familia única, trazo 1,8) ---------------- */
  const P = {
    inicio: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11h5v-6h4v6h5V9"/>',
    operacion: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    paquete: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
    camion: '<path d="M2 6h11v10H2z"/><path d="M13 9h4.5L21 12.5V16h-8z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    tareas: '<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="m8 9 2 2 4-4M8 15h8"/>',
    incidencia: '<path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.2v.1"/>',
    personal: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.6 3-5.5 6-5.5s5.4 1.9 6 5.5"/><path d="M16 4.6a3 3 0 0 1 0 6.2M18 14.8c1.8.7 3 2.4 3.4 5.2"/>',
    analitica: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    buscar: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    campana: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    ayuda: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8v.1"/>',
    chev: '<path d="m9 6 6 6-6 6"/>', chevI: '<path d="m15 6-6 6 6 6"/>', abajo: '<path d="m6 9 6 6 6-6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>', mas: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', viaje: '<path d="M3 12a9 9 0 1 0 2.6-6.4"/><path d="M3 4v4.5h4.5"/><path d="M12 7.5V12l3 2"/>',
    descarga: '<path d="M12 4v11M7 10.5 12 15.5 17 10.5M4 20h16"/>', filtro: '<path d="M3.5 5h17l-6.5 8v6l-4-2v-4z"/>',
    mapa: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
    contenedor: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M8 5v14M12 5v14M16 5v14"/>',
    ruta: '<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8 18h6.5a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7H16"/>',
    calendario: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    ia: '<path d="M12 3.5 13.7 9l5.8 1.5-5.8 1.6L12 17.5l-1.7-5.4L4.5 10.5 10.3 9z"/><path d="M19 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    usuario: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>',
    salir: '<path d="M10 4H5v16h5M14.5 8l4 4-4 4M18.5 12H9"/>', luna: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
    pantalla: '<rect x="2.5" y="4" width="19" height="13" rx="1.5"/><path d="M8.5 21h7M12 17v4"/>', movil: '<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M11 18.5h2"/>',
    escaner: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M7.5 8v8M10 8v8M12.5 8v8M15 8v5M16.5 8v8"/>',
    copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
    imprimir: '<path d="M7 9V3.5h10V9M7 17H4.5V10a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1v7H17"/><path d="M7 14h10v6.5H7z"/>',
    pausa: '<path d="M9 5v14M15 5v14"/>', play: '<path d="M7 4.5v15l12-7.5z"/>', expandir: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', plegar: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M9.5 4v16M15.5 10l-2 2 2 2"/>',
    enlace: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
    escudo: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8.2 7.5 9.5 4.3-1.3 7.5-5 7.5-9.5V6z"/>', regla: '<path d="M4 6h10M4 12h16M4 18h7"/><circle cx="17" cy="6" r="2.2"/><circle cx="14" cy="18" r="2.2"/>',
    enchufe: '<path d="M8 3v5M16 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>', foto: '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.6"/><path d="M8.5 6 10 3.5h4L15.5 6"/>',
    zona: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>',
    muelle: '<path d="M3 20V8l9-5 9 5v12"/><path d="M7 20v-8h10v8M7 15h10"/>', lista: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/>',
    flecha: '<path d="M5 12h14M13 6l6 6-6 6"/>', candado: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>', red: '<circle cx="12" cy="5" r="2.2"/><circle cx="5" cy="18" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M11 7 6 16M13 7l5 9M7.2 18h9.6"/>',
    informe: '<path d="M6 3h9l4 4v14H6z"/><path d="M14.5 3v4.5H19M9 12h7M9 16h7"/>', alerta: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.4v.1"/>',
    nube: '<path d="M7 18.5h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 11a3.8 3.8 0 0 0 1 7.5z"/>', bateria: '<rect x="2.5" y="7.5" width="17" height="9" rx="2"/><path d="M21.5 10.5v3M5.5 10.5h7v3h-7z"/>'
  };
  function ic(n, c) { return raw('<svg class="ic' + (c ? ' ' + c : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || P.alerta) + '</svg>'); }

  /* ---------------- estado de la aplicación ---------------- */
  const App = {
    S: {
      fase: 'cargando', usuario: null, centro: 'BCN', ruta: 'inicio', params: {}, t: null, panel: null, modal: null, paleta: null,
      menu: null, cajonAlertas: false, avisos: [], tema: 'sistema', densidad: 'normal', paletaColor: 'Ámbar y grafito', plegado: false, menuMovil: false, abiertos: {}
    },
    V: {},
    acciones: {},
    vistas: {},
    paneles: {},
    modales: {},
    tick: 0,
    set(patch) { Object.assign(this.S, patch); this.programar(); },
    v(ruta) { const r = ruta || this.S.ruta; return this.V[r] || (this.V[r] = {}); },
    setV(patch, ruta) { Object.assign(this.v(ruta), patch); this.programar(); },
    programar() { if (this._raf) return; this._raf = requestAnimationFrame(() => { this._raf = 0; this.render(); }); },
    ahora() { return CIM.api.ahora(); },
    T() { return this.S.t || this.ahora(); },
    q(path, params) { const p = Object.assign({}, params || {}); if (this.S.t) p.t = this.S.t; return CIM.api.q(path, p); },
    puede(perm) { const u = this.S.usuario; if (!u) return false; const r = D.ROL[u.rol]; return !!(r && r.permisos.includes(perm)); },
    soloLectura() { const u = this.S.usuario; return !u || !!(D.ROL[u.rol] && D.ROL[u.rol].soloLectura) || !!this.S.t; },
    usuarioCmd() { const u = this.S.usuario || {}; return { i: u.i, nombre: (u.nombre || '') + ' ' + (u.apellidos || '').split(' ')[0], rol: u.rol, dispositivo: this.S.ruta === 'pda' ? (u.dispositivo || 'PDA') : 'Consola web' }; },
    async cmd(tipo, datos, opts = {}) {
      if (this.soloLectura() && tipo !== 'sesion.login' && tipo !== 'sesion.logout') { this.aviso(this.S.t ? 'Estás viendo el pasado: vuelve a tiempo real para hacer cambios.' : 'Tu perfil es de solo lectura.', 'bad'); return { error: 'solo lectura' }; }
      const r = await CIM.api.cmd(tipo, datos, this.usuarioCmd());
      if (r && r.error && !opts.silencio) this.aviso(r.error, 'bad');
      else if (opts.ok) this.aviso(typeof opts.ok === 'function' ? opts.ok(r) : opts.ok);
      this.programar();
      return r;
    },
    aviso(texto, tipo, accion) {
      const id = U.uid('a');
      const av = { id, texto, tipo, accion };
      this.S.avisos = this.S.avisos.concat(av).slice(-4);
      this.programar();
      setTimeout(() => { this.S.avisos = this.S.avisos.filter((x) => x.id !== id); this.programar(); }, tipo === 'bad' ? 6500 : 4200);
    },
    ir(ruta, params, opts = {}) {
      if (!this.vistas[ruta]) ruta = 'inicio';
      const vista = this.vistas[ruta];
      if (vista.permiso && !this.puede(vista.permiso)) { this.aviso('No tienes permiso para abrir esta pantalla.', 'bad'); return; }
      this.S.ruta = ruta; this.S.params = params || {}; this.S.menu = null; this.S.menuMovil = false; this.S.cajonAlertas = false;
      if (!opts.mantenerPanel) this.S.panel = null;
      const g = NAV.find((n) => n.id === ruta || (n.sub && n.sub.some((s) => s.id === ruta)));
      if (g) this.S.abiertos[g.id] = true;
      try { if (location.hash !== '#' + ruta) history.replaceState(null, '', '#' + ruta); } catch (e) { /* sin historial */ }
      const m = document.querySelector('.main'); if (m) m.scrollTop = 0;
      this.programar();
    },
    abrir(tipo, id, opts) { this.S.panel = Object.assign({ tipo, id, tab: 'resumen' }, opts || {}); this.S.menu = null; this.S.cajonAlertas = false; this.programar(); },
    cerrarPanel() { this.S.panel = null; this.programar(); },
    modal(tipo, datos) { this.S.modal = { tipo, datos: datos || {} }; this.S.menu = null; this.programar(); },
    cerrarModal() { this.S.modal = null; this.programar(); },
    accion(nombre, el, ev) {
      const vista = this.vistas[this.S.ruta];
      const fn = (vista && vista.acciones && vista.acciones[nombre]) || this.acciones[nombre];
      if (!fn) { console.warn('Acción sin definir:', nombre); return; }
      return fn.call(this, el ? el.dataset : {}, el, ev);
    }
  };

  /* ---------------- morph: actualiza el DOM sin perder foco ni scroll ---------------- */
  function compatible(a, b) {
    if (a.nodeType !== b.nodeType) return false;
    if (a.nodeType !== 1) return true;
    return a.nodeName === b.nodeName && a.getAttribute('data-k') === b.getAttribute('data-k') && (a.id || '') === (b.id || '');
  }
  function morphNodo(a, b) {
    if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    const ba = b.attributes;
    for (let i = 0; i < ba.length; i++) { const at = ba[i]; if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value); }
    const aa = a.attributes;
    for (let i = aa.length - 1; i >= 0; i--) { const n = aa[i].name; if (!b.hasAttribute(n)) a.removeAttribute(n); }
    const tag = a.nodeName;
    if (tag === 'INPUT') {
      if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.hasAttribute('checked');
      else if (document.activeElement !== a) { const v = b.getAttribute('value') || ''; if (a.value !== v) a.value = v; }
      return;
    }
    if (tag === 'TEXTAREA') { if (document.activeElement !== a) { const v = b.textContent; if (a.value !== v) a.value = v; } return; }
    if (a.hasAttribute('data-fijo')) return;
    morphHijos(a, b);
    if (tag === 'SELECT' && document.activeElement !== a) {
      const sel = b.querySelector('option[selected]');
      const v = sel ? sel.getAttribute('value') : null;
      if (v !== null && a.value !== v) a.value = v;
    }
  }
  function morphHijos(a, b) {
    const nuevos = Array.from(b.childNodes);
    const conClave = new Map();
    for (let c = a.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.hasAttribute('data-k')) conClave.set(c.getAttribute('data-k'), c);
    let cur = a.firstChild;
    for (const nb of nuevos) {
      let m = null;
      const k = nb.nodeType === 1 ? nb.getAttribute('data-k') : null;
      if (k !== null) { m = conClave.get(k) || null; if (m && m.nodeName !== nb.nodeName) m = null; if (m) conClave.delete(k); }
      else if (cur && compatible(cur, nb) && !(cur.nodeType === 1 && cur.hasAttribute('data-k'))) m = cur;
      if (m) {
        if (m === cur) cur = cur.nextSibling; else a.insertBefore(m, cur);
        morphNodo(m, nb);
      } else a.insertBefore(nb, cur);
    }
    while (cur) { const nx = cur.nextSibling; a.removeChild(cur); cur = nx; }
  }
  function morph(el, h) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(h);
    morphHijos(el, tpl.content);
  }

  /* ---------------- componentes ---------------- */
  const TONO_ESTADO = {};
  D.ESTADOS.forEach((e) => (TONO_ESTADO[e.id] = e.tono));
  function est(tono, texto, extra) { return html`<span class="${cls('est', tono || 'neutral', extra)}">${texto}</span>`; }
  function estPaq(f) { return est(f.tono, f.estadoNombre); }
  function prio(p) { const k = U.normaliza(p || 'Media'); return html`<span class="${'prio ' + k}"><i></i>${p}</span>`; }
  function etqs(manip, express, extra) {
    const out = [];
    if (express) out.push(html`<span class="etq exp" title="Servicio express">EXP</span>`);
    for (const m of manip || []) { const x = D.MANIP_INFO.find((y) => y.id === m); if (x) out.push(html`<span class="${cls('etq', m === 'adr' && 'adr', m === 'av' && 'av')}" title="${x.nombre}">${x.corto}</span>`); }
    if (extra) out.push(extra);
    return out;
  }
  function delta(n, opts = {}) {
    if (n === null || n === undefined || isNaN(n)) return '';
    const bueno = opts.invertido ? n < 0 : n > 0;
    const c = n === 0 ? 'neutral' : bueno ? 'up' : 'down';
    return html`<span class="${'delta ' + c}">${(n > 0 ? '▲ ' : n < 0 ? '▼ ' : '') + U.fmtSigned(n, opts.dec || 0, opts.suf || '')}</span>`;
  }
  function medidor(pct, tono, obj, extra) {
    const p = Math.max(0, Math.min(100, pct || 0));
    return html`<div class="${cls('medidor', tono, extra)}" role="meter" aria-valuenow="${Math.round(pct || 0)}" aria-valuemin="0" aria-valuemax="100"><i style="${'width:' + p + '%'}"></i>${obj ? html`<span class="marca-obj" style="${'left:' + Math.min(100, obj) + '%'}"></span>` : ''}</div>`;
  }
  function kv(pares) {
    return html`<dl class="kv">${pares.filter((p) => p && p[1] !== undefined && p[1] !== null && p[1] !== '').map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`;
  }
  function vacio(texto, icono) { return html`<div class="vacio">${ic(icono || 'lista')}<div>${texto}</div></div>`; }
  function cabecera(o) {
    return html`<div class="pagina-cab">
      <div style="min-width:0">
        ${o.eyebrow ? html`<div class="eyebrow migas">${o.eyebrow}</div>` : ''}
        <h1>${o.titulo}</h1>
        ${o.sub ? html`<div class="sub">${o.sub}</div>` : ''}
      </div>
      <div class="pagina-acc">${o.acciones || ''}</div>
    </div>`;
  }
  function card(o) {
    return html`<section class="${cls('card', o.cls)}" ${o.id ? raw('id="' + o.id + '"') : ''}>
      ${o.titulo ? html`<div class="card-cab"><h2>${o.icono ? ic(o.icono, 's') : ''}${o.titulo}</h2><div class="fila wrap">${o.acciones || ''}</div></div>` : ''}
      ${o.sinPad ? o.cuerpo : html`<div class="card-c">${o.cuerpo}</div>`}
      ${o.pie ? html`<div class="card-pie">${o.pie}</div>` : ''}
    </section>`;
  }
  function chips(nombre, opciones, valor, opts = {}) {
    return html`<div class="filtros" role="group" aria-label="${opts.label || nombre}">${opciones.map((o) => {
      const [v, t, n] = Array.isArray(o) ? o : [o, o];
      return html`<button type="button" class="${cls('chip', String(valor) === String(v) && 'activo')}" data-a="setv" data-campo="${nombre}" data-valor="${v}">${t}${n !== undefined ? html` <span class="n">${U.fmtN(n)}</span>` : ''}</button>`;
    })}</div>`;
  }
  function grupo(nombre, opciones, valor, accion) {
    return html`<div class="grupo-btn" role="group">${opciones.map(([v, t]) => html`<button type="button" class="${String(valor) === String(v) ? 'activo' : ''}" data-a="${accion || 'setv'}" data-campo="${nombre}" data-valor="${v}">${t}</button>`)}</div>`;
  }
  function selV(nombre, opciones, valor, opts = {}) {
    return html`<select class="${cls('sel', opts.s && 's')}" data-v="${nombre}" aria-label="${opts.label || nombre}" style="${opts.w ? 'width:' + opts.w : ''}">${opciones.map(([v, t]) => html`<option value="${v}" ${String(v) === String(valor) ? raw('selected') : ''}>${t}</option>`)}</select>`;
  }
  function busq(nombre, valor, ph) {
    return html`<label class="busq">${ic('buscar', 's')}<span class="sr">${ph}</span><input class="inp" type="search" data-v="${nombre}" value="${valor || ''}" placeholder="${ph}" autocomplete="off"></label>`;
  }

  /* Tabla con orden, selección y clic en fila */
  function tabla(o) {
    const V = App.v();
    const ord = V[o.ordenCampo || 'sort'], dir = V[o.dirCampo || 'dir'] || 'desc';
    const sel = o.seleccion ? (V.sel || {}) : null;
    const filas = o.filas || [];
    const todos = sel && filas.length && filas.every((f) => sel[f[o.clave]]);
    return html`<div class="tabla-w" style="${o.alto ? 'max-height:' + o.alto : ''}"><table class="t">
      <thead><tr>
        ${sel ? html`<th style="width:34px"><input type="checkbox" aria-label="Seleccionar todo" data-a="seltodo" data-claves="${filas.map((f) => f[o.clave]).join(',')}" ${todos ? raw('checked') : ''}></th>` : ''}
        ${o.cols.map((c) => {
          const ordenable = c.ord && o.ordenable !== false;
          return html`<th class="${cls(c.n && 'n', ordenable && 'ord')}" style="${c.w ? 'width:' + c.w : ''}" ${ordenable ? raw('data-a="ordenar" data-campo="' + c.ord + '"') : ''}>${c.t}${ordenable && ord === c.ord ? html`<span class="flecha">${dir === 'asc' ? '↑' : '↓'}</span>` : ''}</th>`;
        })}
      </tr></thead>
      <tbody>
        ${filas.length ? filas.map((f) => {
          const k = f[o.clave];
          const tp = typeof o.panel === 'function' ? o.panel(f) : o.panel;
          const ip = o.idPanel ? o.idPanel(f) : k;
          const activa = App.S.panel && tp && App.S.panel.tipo === tp && String(App.S.panel.id) === String(ip);
          return html`<tr data-k="${k}" class="${cls(tp && 'clic', activa && 'sel', o.claseFila && o.claseFila(f))}" ${tp ? raw('data-a="abrir" data-tipo="' + U.esc(tp) + '" data-id="' + U.esc(ip) + '"') : ''}>
            ${sel ? html`<td data-a="noop"><input type="checkbox" aria-label="Seleccionar" data-a="selfila" data-clave="${k}" ${sel[k] ? raw('checked') : ''}></td>` : ''}
            ${o.cols.map((c) => html`<td class="${cls(c.n && 'n', c.cls)}">${c.r ? c.r(f) : f[c.k]}</td>`)}
          </tr>`;
        }) : html`<tr><td colspan="${o.cols.length + (sel ? 1 : 0)}">${vacio(o.vacio || 'No hay resultados con estos filtros.')}</td></tr>`}
      </tbody></table></div>`;
  }
  function paginador(total, page, size) {
    const pags = Math.max(1, Math.ceil(total / size));
    return html`<div class="paginador"><span class="muted small">${U.fmtN(total)} resultados · página ${page + 1} de ${U.fmtN(pags)}</span>
      <div class="fila"><button class="btn s" data-a="pagina" data-valor="${page - 1}" ${page <= 0 ? raw('disabled') : ''}>${ic('chevI', 's')}Anterior</button>
      <button class="btn s" data-a="pagina" data-valor="${page + 1}" ${page + 1 >= pags ? raw('disabled') : ''}>Siguiente${ic('chev', 's')}</button></div></div>`;
  }
  function timeline(evs, opts = {}) {
    if (!evs || !evs.length) return vacio('Sin eventos todavía.');
    return html`<ol class="tl">${evs.map((e) => html`<li>
      <span class="h">${opts.fecha ? U.fechaCorta(e.t) + ' ' : ''}${U.hhmm(e.t)}</span><span class="${'p ' + (e.tono || '')}"></span>
      <div class="x"><b>${e.ref ? html`<a href="#" data-a="abrir" data-tipo="${e.ref.tipo}" data-id="${e.ref.id}">${e.nombre}</a>` : e.nombre}</b>
        <div class="m">${e.lugar ? html`<span>${e.lugar}</span>` : ''}${e.actor ? html`<span>${ic('usuario', 's')}</span><span>${e.actor}</span>` : ''}${e.dispositivo ? html`<span class="mono">${e.dispositivo}</span>` : ''}${e.codigo ? html`<span class="cod">${e.codigo}</span>` : ''}</div></div>
    </li>`)}</ol>`;
  }

  /* ---------------- gráficos SVG (marcas finas, rejilla tenue, tooltip) ---------------- */
  function escala(max) {
    if (max <= 0) return { max: 1, paso: 1 };
    const exp = Math.pow(10, Math.floor(Math.log10(max)));
    const f = max / exp;
    const paso = (f <= 1.5 ? 0.25 : f <= 3 ? 0.5 : f <= 6 ? 1 : 2) * exp;
    return { max: Math.ceil(max / paso) * paso, paso };
  }
  /* ancho del gráfico según el sitio que ocupa (así el texto del SVG no se agranda ni se encoge) */
  function anchoGraf(frac) {
    const c = App._ancho || 1000;
    const f = c < 900 ? 1 : (frac || 0.5);
    return Math.max(300, Math.round(c * f - (f < 1 ? 46 : 34)));
  }
  function barras(datos, o = {}) {
    // datos: [{x: etiqueta, v: valor, v2?: valor plan, hl?: true, tip?: texto}]
    const W = o.w || anchoGraf(o.frac), H = o.h || 200, ml = 44, mr = 8, mt = 10, mb = 24;
    const pw = W - ml - mr, ph = H - mt - mb;
    const maxV = Math.max(1, ...datos.map((d) => Math.max(d.v || 0, d.v2 || 0)));
    const e = escala(maxV);
    if (o.entero && e.paso % 1) { e.paso = Math.ceil(e.paso); e.max = Math.ceil(maxV / e.paso) * e.paso; } // cantidades pequeñas: sin medias unidades en el eje
    const n = datos.length;
    const bw = Math.min(24, (pw / n) * 0.62);
    const x = (i) => ml + (pw / n) * (i + 0.5);
    const y = (v) => mt + ph - (v / e.max) * ph;
    const ticks = [];
    for (let v = 0; v <= e.max + 1e-9; v += e.paso) ticks.push(v);
    const cada = Math.ceil(n / Math.min(o.maxEtiquetas || 12, Math.max(4, Math.floor((W - 60) / 46))));
    const r = (v) => Math.round(v * 10) / 10;
    let s = '<svg class="graf" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + U.esc(o.titulo || 'Gráfico') + '">';
    for (const v of ticks) s += '<line class="grid" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + r(y(v)) + '" y2="' + r(y(v)) + '"/><text x="' + (ml - 6) + '" y="' + r(y(v) + 3.5) + '" text-anchor="end">' + U.esc(U.fmtCompact(v)) + '</text>';
    datos.forEach((d, i) => {
      const cx = x(i);
      if (d.v !== null && d.v !== undefined) {
        const top = y(d.v), h0 = mt + ph - top, rr = Math.min(4, h0);
        s += '<g class="b" data-tip="' + U.esc(d.tip || d.x + ': ' + U.fmtN(d.v)) + '"><rect class="hit" x="' + r(cx - pw / n / 2) + '" y="' + mt + '" width="' + r(pw / n) + '" height="' + ph + '"/>';
        s += '<path class="' + (d.hl ? 'barra hl' : d.tenue ? 'barra tenue' : 'barra') + '" d="M' + r(cx - bw / 2) + ' ' + r(mt + ph) + 'V' + r(top + rr) + 'Q' + r(cx - bw / 2) + ' ' + r(top) + ' ' + r(cx - bw / 2 + rr) + ' ' + r(top) + 'H' + r(cx + bw / 2 - rr) + 'Q' + r(cx + bw / 2) + ' ' + r(top) + ' ' + r(cx + bw / 2) + ' ' + r(top + rr) + 'V' + r(mt + ph) + 'Z"/></g>';
      }
      if (i % cada === 0) s += '<text x="' + r(cx) + '" y="' + (H - 7) + '" text-anchor="middle">' + U.esc(d.x) + '</text>';
    });
    if (datos.some((d) => d.v2 !== undefined && d.v2 !== null)) {
      const pts = datos.map((d, i) => (d.v2 === null || d.v2 === undefined ? null : [x(i), y(d.v2)])).filter(Boolean);
      s += '<path class="linea" d="M' + pts.map((p) => r(p[0]) + ' ' + r(p[1])).join('L') + '"/>';
    }
    s += '<line class="eje" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + (mt + ph) + '" y2="' + (mt + ph) + '"/></svg>';
    return raw(s);
  }
  function lineas(series, etiquetas, o = {}) {
    // series: [{nombre, valores, clase: 'a'|'b', area}]
    const W = o.w || anchoGraf(o.frac), H = o.h || 200, ml = 44, mr = 10, mt = 10, mb = 24;
    const pw = W - ml - mr, ph = H - mt - mb;
    const todos = series.flatMap((s) => s.valores.filter((v) => v !== null && v !== undefined));
    const e = escala(Math.max(1, ...todos));
    const n = etiquetas.length;
    const x = (i) => ml + (n === 1 ? pw / 2 : (pw * i) / (n - 1));
    const y = (v) => mt + ph - (v / e.max) * ph;
    const r = (v) => Math.round(v * 10) / 10;
    let s = '<svg class="graf" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + U.esc(o.titulo || 'Gráfico') + '">';
    for (let v = 0; v <= e.max + 1e-9; v += e.paso) s += '<line class="grid" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + r(y(v)) + '" y2="' + r(y(v)) + '"/><text x="' + (ml - 6) + '" y="' + r(y(v) + 3.5) + '" text-anchor="end">' + U.esc(U.fmtCompact(v)) + '</text>';
    const cada = Math.ceil(n / Math.min(o.maxEtiquetas || 10, Math.max(4, Math.floor((W - 60) / 46))));
    etiquetas.forEach((t, i) => { if (i % cada === 0) s += '<text x="' + r(x(i)) + '" y="' + (H - 7) + '" text-anchor="middle">' + U.esc(t) + '</text>'; });
    for (const se of series) {
      const pts = se.valores.map((v, i) => (v === null || v === undefined ? null : [x(i), y(v)]));
      const seg = [];
      let cur = [];
      for (const p of pts) { if (p) cur.push(p); else if (cur.length) { seg.push(cur); cur = []; } }
      if (cur.length) seg.push(cur);
      for (const sg of seg) {
        if (se.area) s += '<path class="area" d="M' + r(sg[0][0]) + ' ' + (mt + ph) + 'L' + sg.map((p) => r(p[0]) + ' ' + r(p[1])).join('L') + 'L' + r(sg[sg.length - 1][0]) + ' ' + (mt + ph) + 'Z"/>';
        s += '<path class="' + (se.clase === 'b' ? 'linea b' : 'linea') + '" d="M' + sg.map((p) => r(p[0]) + ' ' + r(p[1])).join('L') + '"/>';
      }
      const last = pts.filter(Boolean).pop();
      if (last && se.punto !== false) s += '<circle class="pto" cx="' + r(last[0]) + '" cy="' + r(last[1]) + '" r="4.5"' + (se.clase === 'b' ? ' style="fill:var(--chart-1)"' : '') + '/>';
    }
    // zonas de tooltip por posición
    etiquetas.forEach((t, i) => {
      const tip = t + ' · ' + series.map((se) => se.nombre + ': ' + (se.valores[i] === null || se.valores[i] === undefined ? '—' : U.fmtN(se.valores[i]))).join(' · ');
      const w = pw / Math.max(1, n - 1);
      s += '<rect class="hit" data-tip="' + U.esc(tip) + '" x="' + r(x(i) - w / 2) + '" y="' + mt + '" width="' + r(w) + '" height="' + ph + '"/>';
    });
    s += '<line class="eje" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + (mt + ph) + '" y2="' + (mt + ph) + '"/></svg>';
    return raw(s);
  }
  function spark(vals, o = {}) {
    const W = o.w || 120, H = o.h || 26;
    const max = Math.max(1, ...vals);
    const n = vals.length;
    const bw = Math.max(2, (W / n) * 0.62);
    let s = '<svg class="graf spark" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" style="height:' + H + 'px">';
    vals.forEach((v, i) => {
      const h = Math.max(1, (v / max) * (H - 2));
      const x = (W / n) * i + (W / n - bw) / 2;
      s += '<rect class="' + (i === n - 1 ? 'barra hl' : 'barra tenue') + '" x="' + x.toFixed(1) + '" y="' + (H - h).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="1.5"/>';
    });
    return raw(s + '</svg>');
  }
  function hbars(items, o = {}) {
    const max = Math.max(1, ...items.map((i) => i.v));
    return html`<div>${items.map((it) => html`<div class="hbar" data-tip="${it.tip || it.t + ': ' + U.fmtN(it.v)}"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${it.t}</span><span class="b"><i class="${it.hl ? 'hl' : ''}" style="${'width:' + (100 * it.v / max).toFixed(1) + '%'}"></i></span><span class="num right">${it.etq || U.fmtN(it.v)}</span></div>`)}</div>`;
  }
  function leyenda(items) {
    return html`<div class="leyenda-g">${items.map(([t, color, lin]) => html`<span><i class="${lin ? 'lin' : ''}" style="${'background:' + color}"></i>${t}</span>`)}</div>`;
  }

  /* ---------------- exportar (CSV) ---------------- */
  async function exportarCSV(nombre, cols, filas) {
    const csv = U.toCSV(cols, filas);
    const fichero = nombre.replace(/[^\w\-]+/g, '_') + '_' + U.dayKey(App.ahora()) + '.csv';
    let hecho = false;
    try {
      const dl = root.claude && root.claude.use ? await root.claude.use('downloads') : null;
      if (dl) { await dl.save({ filename: fichero, data: csv }); hecho = true; }
    } catch (e) { if (e && e.code === 'declined') return; }
    if (!hecho) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      a.download = fichero;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
    CIM.api.cmd('exportar', { que: nombre, filas: filas.length, formato: 'CSV' }, App.usuarioCmd());
    App.aviso('Exportado: ' + fichero + ' (' + U.fmtN(filas.length) + ' filas)');
  }

  /* ---------------- navegación (menú agrupado como el documento) ---------------- */
  const NAV = [
    { id: 'inicio', t: 'Inicio', ic: 'inicio', perm: 'inicio.ver' },
    { id: 'op', t: 'Operación', ic: 'operacion', perm: 'operacion.ver', sub: [
      { id: 'op-vivo', t: 'Vista en vivo' }, { id: 'op-entradas', t: 'Entradas' }, { id: 'op-clasificacion', t: 'Clasificación' }, { id: 'op-staging', t: 'Staging' }, { id: 'op-salidas', t: 'Salidas' }] },
    { id: 'paq', t: 'Paquetes', ic: 'paquete', perm: 'paquetes.ver', sub: [
      { id: 'paq-buscar', t: 'Buscar' }, { id: 'paq-db', t: 'Base de datos' }, { id: 'paq-contenedores', t: 'Contenedores' }, { id: 'paq-historial', t: 'Historial', perm: 'operacion.ver' }] },
    { id: 'tr', t: 'Transporte', ic: 'camion', perm: 'transporte.ver', sub: [
      { id: 'tr-rutas', t: 'Rutas' }, { id: 'tr-vehiculos', t: 'Vehículos' }, { id: 'tr-camiones', t: 'Camiones' }, { id: 'tr-planificacion', t: 'Planificación' }] },
    { id: 'ta', t: 'Tareas', ic: 'tareas', perm: 'tareas.ver_propias', sub: [
      { id: 'ta-mias', t: 'Mis tareas' }, { id: 'ta-todas', t: 'Todas', perm: 'tareas.ver_todas' }, { id: 'ta-plan', t: 'Planificación', perm: 'tareas.ver_todas' }] },
    { id: 'inc', t: 'Incidencias', ic: 'incidencia', perm: 'incidencias.reportar', sub: [
      { id: 'inc-abiertas', t: 'Abiertas', cont: 'inc' }, { id: 'inc-historial', t: 'Historial' }, { id: 'inc-analisis', t: 'Análisis', perm: 'incidencias.gestionar' }] },
    { id: 'per', t: 'Personal', ic: 'personal', perm: 'personal.ver', sub: [
      { id: 'per-usuarios', t: 'Usuarios' }, { id: 'per-turnos', t: 'Turnos' }, { id: 'per-productividad', t: 'Productividad' }] },
    { id: 'an', t: 'Analítica', ic: 'analitica', perm: 'analitica.ver', sub: [
      { id: 'an-operacion', t: 'Operación' }, { id: 'an-rendimiento', t: 'Rendimiento' }, { id: 'an-calidad', t: 'Calidad' }, { id: 'an-historico', t: 'Histórico' }, { id: 'an-informes', t: 'Informes' }] },
    { id: 'adm', t: 'Administración', ic: 'ajustes', perm: 'admin.ver', sub: [
      { id: 'adm-centro', t: 'Centro' }, { id: 'adm-zonas', t: 'Zonas' }, { id: 'adm-reglas', t: 'Reglas' }, { id: 'adm-integraciones', t: 'Integraciones' },
      { id: 'adm-permisos', t: 'Usuarios y permisos' }, { id: 'adm-auditoria', t: 'Auditoría', perm: 'auditoria.ver' }, { id: 'adm-sistema', t: 'Sistema' }] }
  ];

  /* ---------------- eventos delegados ---------------- */
  function enlazar() {
    document.addEventListener('click', (ev) => {
      const el = ev.target.closest('[data-a]');
      // cerrar menús al hacer clic fuera
      if (App.S.menu && !ev.target.closest('.menu') && !(el && el.dataset.a === 'menu')) { App.S.menu = null; App.programar(); }
      if (App.S.cajonAlertas && !ev.target.closest('.cajon') && !(el && el.dataset.a === 'alertas')) { App.S.cajonAlertas = false; App.programar(); }
      if (!el) return;
      if (el.dataset.a === 'noop') { ev.stopPropagation(); return; }
      if (el.tagName === 'A' || el.tagName === 'BUTTON' || el.closest('tr')) ev.preventDefault();
      if (el.type === 'checkbox') ev.preventDefault();
      ev.stopPropagation();
      App.accion(el.dataset.a, el, ev);
    });
    const alEscribir = U.debounce(() => App.render(), 160);
    document.addEventListener('input', (ev) => {
      const el = ev.target;
      if (el.dataset.v !== undefined) {
        const V = App.v();
        V[el.dataset.v] = el.type === 'checkbox' ? el.checked : el.value;
        if (el.dataset.v !== 'page') V.page = 0;
        if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'range') App.render(); else alEscribir();
      } else if (el.dataset.m !== undefined && App.S.modal) {
        App.S.modal.datos[el.dataset.m] = el.type === 'checkbox' ? el.checked : el.value;
        if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.dataset.vivo !== undefined) App.programar();
      } else if (el.id === 'paleta-q' && App.S.paleta) {
        App.S.paleta.q = el.value; App.S.paleta.sel = 0;
        alEscribir();
      } else if (el.dataset.g !== undefined) {
        App.S[el.dataset.g] = el.value;
        if (el.tagName === 'SELECT' || el.type === 'range') App.programar(); else alEscribir();
      }
    });
    document.addEventListener('change', (ev) => {
      const el = ev.target;
      if (el.dataset.cambio) App.accion(el.dataset.cambio, el, ev);
    });
    document.addEventListener('submit', (ev) => {
      const f = ev.target.closest('form[data-form]');
      if (!f) return;
      ev.preventDefault();
      App.accion(f.dataset.form, f, ev);
    });
    // tooltip de gráficos
    const tip = document.createElement('div');
    tip.className = 'tooltip';
    tip.hidden = true;
    document.body.appendChild(tip);
    document.addEventListener('mousemove', (ev) => {
      const el = ev.target.closest && ev.target.closest('[data-tip]');
      if (!el) { if (!tip.hidden) tip.hidden = true; return; }
      tip.textContent = el.getAttribute('data-tip');
      tip.hidden = false;
      const x = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8), y = Math.min(ev.clientY + 14, innerHeight - tip.offsetHeight - 8);
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    });
    // teclado: paleta, escape, flechas y lector de códigos
    let buf = '', ultimo = 0;
    document.addEventListener('keydown', (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); App.accion('paleta'); return; }
      if (ev.key === 'Escape') {
        if (App.S.modal) App.cerrarModal(); else if (App.S.paleta) App.set({ paleta: null }); else if (App.S.menu || App.S.cajonAlertas) App.set({ menu: null, cajonAlertas: false }); else if (App.S.panel) App.cerrarPanel();
        return;
      }
      const enCampo = /INPUT|TEXTAREA|SELECT/.test((ev.target.tagName || '')) || ev.target.isContentEditable;
      if (App.S.paleta && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === 'Enter')) { App.accion('paletaTecla', null, ev); return; }
      if (!enCampo && App.S.panel && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && App._listaPanel) {
        const l = App._listaPanel;
        if (l.tipo === App.S.panel.tipo) {
          const i = l.ids.indexOf(String(App.S.panel.id));
          const j = i + (ev.key === 'ArrowDown' ? 1 : -1);
          if (j >= 0 && j < l.ids.length) { ev.preventDefault(); App.abrir(l.tipo, l.ids[j]); const tr = document.querySelector('tr[data-k="' + CSS.escape(l.ids[j]) + '"]'); if (tr) tr.scrollIntoView({ block: 'nearest' }); }
        }
        return;
      }
      // lector de códigos de barras: teclas muy rápidas acabadas en Intro
      if (enCampo || App.S.fase !== 'app' || App.S.ruta === 'pda') return;
      const now = Date.now();
      if (now - ultimo > 60) buf = '';
      ultimo = now;
      if (ev.key === 'Enter') { if (buf.length >= 6) { App.accion('escaneoGlobal', { dataset: { codigo: buf } }); } buf = ''; return; }
      if (ev.key.length === 1) buf += ev.key;
    });
    window.addEventListener('hashchange', () => {
      const r = location.hash.slice(1);
      if (App.S.fase === 'app' && r && r !== App.S.ruta && App.vistas[r]) App.ir(r);
    });
  }

  /* acciones genéricas */
  Object.assign(App.acciones, {
    noop() {},
    ir(d) { App.ir(d.ruta, d.params ? JSON.parse(d.params) : {}); },
    abrir(d) { App.abrir(d.tipo, d.id, d.tab ? { tab: d.tab } : undefined); },
    cerrarPanel() { App.cerrarPanel(); },
    tabPanel(d) { if (App.S.panel) { App.S.panel.tab = d.tab; App.programar(); } },
    anchoPanel() { if (App.S.panel) { App.S.panel.ancho = !App.S.panel.ancho; App.programar(); } },
    setv(d) { const V = App.v(); V[d.campo] = V[d.campo] === d.valor && d.toggle !== undefined ? '' : d.valor; V.page = 0; V.sel = {}; App.programar(); },
    ordenar(d) { const V = App.v(); if (V.sort === d.campo) V.dir = V.dir === 'asc' ? 'desc' : 'asc'; else { V.sort = d.campo; V.dir = 'asc'; } V.page = 0; App.programar(); },
    pagina(d) { App.v().page = Math.max(0, +d.valor); App.programar(); const t = document.querySelector('.main'); if (t) t.scrollTop = 0; },
    selfila(d) { const V = App.v(); V.sel = V.sel || {}; if (V.sel[d.clave]) delete V.sel[d.clave]; else V.sel[d.clave] = true; App.programar(); },
    seltodo(d) { const V = App.v(); const ks = (d.claves || '').split(',').filter(Boolean); const todos = ks.every((k) => V.sel && V.sel[k]); V.sel = {}; if (!todos) ks.forEach((k) => (V.sel[k] = true)); App.programar(); },
    modal(d) { App.modal(d.tipo, d.datos ? JSON.parse(d.datos) : {}); },
    cerrarModal() { App.cerrarModal(); },
    menu(d) { App.set({ menu: App.S.menu === d.cual ? null : d.cual }); },
    copiar(d) {
      const t = d.texto;
      const ok = () => App.aviso('Copiado: ' + t);
      try { navigator.clipboard.writeText(t).then(ok, () => App.aviso('Selecciona y copia: ' + t)); } catch (e) { App.aviso('Selecciona y copia: ' + t); }
    }
  });

  CIM.ui = { App, ic, est, estPaq, prio, etqs, delta, medidor, kv, vacio, cabecera, card, chips, grupo, selV, busq, tabla, paginador, timeline, barras, lineas, spark, hbars, leyenda, exportarCSV, morph, NAV, TONO_ESTADO };
  CIM.App = App;
  CIM.ui.enlazar = enlazar;
})(typeof window !== 'undefined' ? window : globalThis);
