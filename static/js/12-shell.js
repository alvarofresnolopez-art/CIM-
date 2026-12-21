/* =====================================================================
   12-shell.js — estructura fija del programa: arranque, inicio de sesión,
   selección de centro, barra superior, menú lateral, panel de detalle,
   paleta de comandos (Ctrl+K), alertas, avisos y ventanas modales.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos;
  const { html, raw, cls } = U;
  const { App, ic, est, NAV } = CIM.ui;
  const LS = CIM.LS;

  /* ---------------- paletas de color (las de la web + tinta de imprenta) ---------------- */
  const PALETAS = {
    'Ámbar y grafito': null,
    'Naranja industrial': { bg: '#F4F1EA', ink: '#14212B', muted: '#3B4A55', 'muted-2': '#5A6872', line: '#D9D4C7', 'line-2': '#C6C0B2', 'surface-2': '#FBF9F4', 'surface-3': '#ECE8DD', dark: '#0F1E2B', 'dark-2': '#17293A', 'dark-line': '#2A3E50', 'on-dark-muted': '#A9B4BC', accent: '#C2410C', 'accent-ink': '#9A3412', 'accent-light': '#FFB88A', 'accent-light2': '#FF9A5C', 'accent-bg': '#FCE9DE', 'chart-1': '#33475A' },
    'Terracota y petróleo': { bg: '#F5F0E8', ink: '#16232A', muted: '#3D4C54', 'muted-2': '#5B6A72', line: '#DDD5C8', 'line-2': '#CBC2B4', 'surface-2': '#FBF8F2', 'surface-3': '#EDE6DA', dark: '#0F2F3A', 'dark-2': '#173F4D', 'dark-line': '#2C5666', 'on-dark-muted': '#A9BEC6', accent: '#B5421E', 'accent-ink': '#92330F', 'accent-light': '#F7B79C', 'accent-light2': '#EE8F6B', 'accent-bg': '#FBE7DD', 'chart-1': '#24505F' },
    'Ladrillo y marino': { bg: '#F5F1EB', ink: '#14203A', muted: '#3B4660', 'muted-2': '#59637A', line: '#DCD6CB', 'line-2': '#C9C2B6', 'surface-2': '#FBF9F4', 'surface-3': '#EDE8DE', dark: '#14233F', 'dark-2': '#1E3358', 'dark-line': '#324C7A', 'on-dark-muted': '#AEBBD2', accent: '#B02A1A', 'accent-ink': '#8E2113', 'accent-light': '#FFB0A0', 'accent-light2': '#F2735D', 'accent-bg': '#FBE4E0', 'chart-1': '#2B3E63', info: '#6B4FA0', 'info-bg': '#EEE8F7', 'info-ink': '#4F3A7A' },
    'Tinta y cartón (Pantone 534 C)': { bg: '#F3EFE7', 'surface-2': '#FBF9F5', 'surface-3': '#E9E3D8', ink: '#16253B', muted: '#3A4A60', 'muted-2': '#5A687A', line: '#DDD6C9', 'line-2': '#C9C1B2', dark: '#1B365D', 'dark-2': '#24436F', 'dark-line': '#355585', 'on-dark-muted': '#B7C6DB', accent: '#1B365D', 'accent-ink': '#1B365D', 'accent-light': '#C7A57E', 'accent-light2': '#C7A57E', 'accent-bg': '#E3E8F0', 'chart-1': '#1B365D', 'chart-2': '#B07D45', info: '#6B4FA0', 'info-bg': '#EEE8F7', 'info-ink': '#4F3A7A' }
  };
  function aplicarApariencia() {
    const r = document.documentElement;
    const s = App.S;
    if (s.tema === 'claro') r.setAttribute('data-theme', 'light');
    else if (s.tema === 'oscuro') r.setAttribute('data-theme', 'dark');
    else if (App._temaHost) r.setAttribute('data-theme', App._temaHost); else r.removeAttribute('data-theme');
    r.setAttribute('data-densidad', s.densidad);
    let st = document.getElementById('paleta-css');
    if (!st) { st = document.createElement('style'); st.id = 'paleta-css'; document.head.appendChild(st); }
    const p = PALETAS[s.paletaColor];
    st.textContent = p ? ':root:not([data-theme="dark"]){' + Object.entries(p).map(([k, v]) => '--' + k + ':' + v).join(';') + '}' +
      '@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--dark:' + shade(p.dark) + ';--accent:' + (p.accent === p.dark ? '#7FA3D6' : '') + '}}' : '';
    if (p && p.accent === p.dark) st.textContent += ':root[data-theme="dark"]{--accent:#7FA3D6;--accent-ink:#A9C2E6;--accent-bg:rgba(127,163,214,.16);--on-accent:#0D1726}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--accent:#7FA3D6;--accent-ink:#A9C2E6;--accent-bg:rgba(127,163,214,.16);--on-accent:#0D1726}}';
    st.textContent = st.textContent.replace(/--accent:;?/g, '');
  }
  function shade(hex) { return hex; }
  /* Filtros de cada pantalla (estado, zona, búsqueda, orden…): se guardan en este
     navegador y se recuperan al volver a abrir la aplicación. */
  function guardarFiltros() {
    const out = {};
    for (const [ruta, v] of Object.entries(App.V || {})) {
      const limpio = {};
      for (const [k, x] of Object.entries(v || {})) {
        if (k === 'sel') continue;
        if (typeof x === 'string' ? x.length <= 200 : typeof x === 'number' || typeof x === 'boolean') limpio[k] = x;
      }
      if (Object.keys(limpio).length) out[ruta] = limpio;
    }
    LS.set('cim:filtros', out);
  }
  function restaurarFiltros() {
    const f = LS.get('cim:filtros');
    if (f && typeof f === 'object') for (const [ruta, v] of Object.entries(f)) App.V[ruta] = Object.assign({}, v);
  }
  function guardarPrefs() { LS.set('cim:prefs', { tema: App.S.tema, densidad: App.S.densidad, paletaColor: App.S.paletaColor, plegado: App.S.plegado }); }

  /* ---------------- render principal ---------------- */
  App.render = function () {
    const raiz = document.getElementById('app');
    if (!raiz) return;
    const cont = document.querySelector('.contenido');
    App._ancho = cont ? cont.clientWidth : Math.max(320, innerWidth - (innerWidth > 980 ? 290 : 32));
    let h;
    try {
      if (App.S.fase === 'cargando') h = vistaCargando();
      else if (App.S.fase === 'login') h = vistaLogin();
      else if (App.S.fase === 'centro') h = vistaCentros();
      else h = vistaApp();
    } catch (e) {
      console.error(e);
      h = html`<div class="contenido"><div class="card card-c"><h2>Algo ha fallado al dibujar la pantalla</h2><p class="muted">${String(e && e.message || e)}</p><div><button class="btn" data-a="ir" data-ruta="inicio">Volver al inicio</button></div></div></div>`;
    }
    CIM.ui.morph(raiz, h);
    App._ultimoRender = Date.now();
  };

  function vistaCargando() {
    return html`<div class="cargando"><div class="c">
      <div class="marca" style="font-size:26px"><span class="marca-sq" style="width:30px;height:30px"></span><span>${D.MARCA.nombre}</span></div>
      <div class="lbl" style="color:var(--on-dark-muted)">${App._cargaTexto || 'Preparando la operación del centro…'}</div>
      <div class="carga-barra"><i></i></div></div></div>`;
  }

  /* ---------------- inicio de sesión ---------------- */
  function vistaLogin() {
    const L = App.S.login || (App.S.login = { usuario: '', clave: '', modo: 'pass', pin: '' });
    const m = CIM.api.mundo;
    const T = App.ahora();
    const ini = m ? m.inicio(T) : null;
    const demo = D.DEMO_USUARIOS;
    return html`<div class="franja-entorno" title="Entorno de demostración"></div>
    <div class="login">
      <section class="login-izq">
        <div>
          <div class="marca" style="font-size:22px;padding:0"><span class="marca-sq"></span><span>${D.MARCA.nombre}</span></div>
          <div class="eyebrow" style="color:var(--accent-light);margin-top:34px">${D.MARCA.producto}</div>
          <h1>Todo lo que pasa en el centro, en una sola pantalla.</h1>
          <p>Del camión que llega a la furgoneta que sale: cada escaneo queda registrado, cada problema avisa y la IA propone dónde poner a la gente.</p>
        </div>
        ${ini ? html`<div class="vista-previa" aria-label="Estado del centro ahora">
          <div class="fila entre"><b style="font-family:var(--f-display);font-size:16px;color:var(--on-dark)">${m.cfg.nombre} · ahora</b><span class="ia-badge">EN VIVO</span></div>
          <div class="vp-i"><div><b style="color:var(--on-dark)">${U.fmtN(ini.kpis.recibidos.dia)} paquetes recibidos hoy</b><div class="m">Previsión del día: ${U.fmtN(ini.kpis.recibidos.previstoDia)}</div></div><div class="r">${ini.turno.etiqueta.replace('Turno ', '')}</div></div>
          <div class="vp-i"><div><b style="color:var(--on-dark)">${U.fmtN(ini.kpis.pendientes.n)} en proceso</b><div class="m">${ini.flujo.cuello ? 'Atención: ' + CIM.alertas.nombreCuello(ini.flujo.cuello) : 'Flujo sin atascos'}</div></div><div class="r">${ini.kpis.ritmo.n ? U.fmtN(ini.kpis.ritmo.n) + ' paq/h' : ''}</div></div>
          <div class="vp-i"><div><b style="color:var(--on-dark)">${ini.proximasSalidas[0] ? 'Próxima salida ' + ini.proximasSalidas[0].codigo : 'Sin salidas próximas'}</b><div class="m">${ini.proximasSalidas[0] ? U.hhmm(ini.proximasSalidas[0].hora) + ' · ' + ini.proximasSalidas[0].pct + ' % cargado' : ''}</div></div><div class="r">${ini.kpis.alertas.criticas ? ini.kpis.alertas.criticas + ' alerta' + (ini.kpis.alertas.criticas > 1 ? 's' : '') + ' crítica' + (ini.kpis.alertas.criticas > 1 ? 's' : '') : 'Sin alertas críticas'}</div></div>
          <div class="ia-pie">Vista ilustrativa. Datos simulados de un centro ficticio.</div>
        </div>` : ''}
        <div class="login-pie" style="color:var(--on-dark-muted)"><span>Versión ${D.MARCA.version}</span><span class="fila"><span class="punto"></span>Servicio operativo</span><span>${CIM.api.modo === 'servidor' ? 'Conectado al servidor del centro' : 'Modo demostración'}</span></div>
      </section>
      <section class="login-der">
        ${L.modo === 'pin' ? html`<form class="login-form" data-form="loginPin" autocomplete="off">
          <div class="eyebrow">Terminales y quioscos</div>
          <h2>Entrar con tarjeta</h2>
          <p class="muted" style="margin:0">Acerca la tarjeta al lector (o escribe su código) y teclea tu PIN de 4 a 6 cifras.</p>
          <label class="campo"><span>Tarjeta</span><input class="inp" id="l-tarjeta" data-g="loginTarjeta" value="${App.S.loginTarjeta || 'TRJ-ANA'}" autocomplete="off"></label>
          <label class="campo"><span>PIN</span><input class="inp" id="l-pin" type="password" inputmode="numeric" maxlength="6" data-g="loginPin" value="${App.S.loginPin || ''}" placeholder="••••"></label>
          <button class="btn pri l" type="submit">Entrar</button>
          <button class="btn fantasma" type="button" data-a="loginModo" data-modo="pass">Entrar con usuario y contraseña</button>
          <div class="muted small">PIN de demostración: 1234 (entra como operaria de carga).</div>
        </form>` : html`<form class="login-form" data-form="login" autocomplete="off">
          <div class="eyebrow">Acceso</div>
          <h2>Iniciar sesión</h2>
          <label class="campo"><span>Usuario</span><input class="inp" id="l-usuario" data-g="loginUsuario" value="${App.S.loginUsuario || ''}" placeholder="p. ej. clopez" autocomplete="username"></label>
          <label class="campo"><span>Contraseña</span><input class="inp" id="l-clave" type="password" data-g="loginClave" value="${App.S.loginClave || ''}" placeholder="••••••••" autocomplete="current-password"></label>
          ${App.S.loginError ? html`<div class="est bad solo" role="alert" style="height:auto;padding:8px 10px;white-space:normal">${App.S.loginError}</div>` : ''}
          <button class="btn pri l" type="submit">Entrar</button>
          <div class="fila wrap"><button class="btn" type="button" data-a="loginSSO">${ic('escudo', 's')}Entrar con cuenta corporativa</button><button class="btn" type="button" data-a="loginModo" data-modo="pin">${ic('escaner', 's')}Entrar con tarjeta</button></div>
          <a href="#" data-a="loginOlvido" class="small">¿Has olvidado tu contraseña?</a>
        </form>`}
        <div class="col" style="max-width:520px">
          <div class="lbl">Cuentas de demostración · contraseña «demo»</div>
          <div class="cuentas">${demo.map((u) => html`<button class="cuenta" type="button" data-a="loginDemo" data-usuario="${u.usuario}">
            <span class="avatar">${U.iniciales(u.nombre + ' ' + u.apellidos)}</span>
            <span><b>${u.nombre} ${u.apellidos}</b><small>${D.ROL[u.rol].nombre} · entra en ${({ SUPERVISOR: 'el control operativo', OPERARIO: 'su terminal (modo operario)', RESPONSABLE: 'analítica y KPIs', ADMIN: 'administración del sistema', AUDITOR: 'el inicio, solo lectura' })[u.rol]}</small></span>
            ${ic('chev', 's')}</button>`)}</div>
        </div>
      </section>
    </div>
    ${avisos()}${modalHost()}`;
  }

  /* ---------------- selección de centro ---------------- */
  function vistaCentros() {
    const u = App.S.usuario;
    const red = CIM.api.mundo.red(App.ahora());
    const tr = CIM.api.mundo.turnoEn(App.ahora());
    return html`<div class="franja-entorno"></div><div class="login" style="grid-template-columns:1fr"><section class="login-der" style="align-items:center">
      <div class="col" style="max-width:760px;width:100%;gap:18px">
        <div><div class="eyebrow">Hola, ${u.nombre}</div><h1 style="font-size:30px;margin-top:8px;font-weight:800">¿En qué centro trabajas hoy?</h1>
        <p class="muted" style="margin:8px 0 0">Turno detectado automáticamente: <b>${tr.etiqueta}</b>. Puedes cambiar de centro más tarde desde la barra superior.</p></div>
        <div class="centros-g">${red.centros.filter((c) => u.centros.includes(c.id)).map((c) => html`<button class="centro-c" data-a="elegirCentro" data-centro="${c.id}">
          <div class="fila entre"><span class="lbl">${c.tipo} · ${D.CENTROS[c.id].codigo}</span>${est(c.tono, c.tono === 'bad' ? 'Alertas críticas' : c.tono === 'warn' ? 'Atención' : 'Normal')}</div>
          <h3>${c.nombre}</h3><div class="muted small">${c.ciudad}</div>
          <div class="fila wrap" style="gap:16px;margin-top:4px"><span><b class="num">${U.fmtN(c.recibidos)}</b> <span class="muted small">recibidos hoy</span></span><span><b class="num">${U.fmtN(c.pendientes)}</b> <span class="muted small">en proceso</span></span></div>
          ${App.S.ultimoCentro === c.id ? html`<span class="etq">Último usado</span>` : ''}
        </button>`)}</div>
      </div></section></div>${avisos()}`;
  }

  /* ---------------- aplicación ---------------- */
  function vistaApp() {
    const S = App.S;
    if (S.ruta === 'pda') return html`${CIM.vistas.pda()}${modalHost()}${avisos()}`;
    if (S.ruta === 'planta') return html`${CIM.vistas.planta()}${avisos()}`;
    const vista = App.vistas[S.ruta] || App.vistas.inicio;
    let cuerpo;
    try { cuerpo = vista.render(); } catch (e) { console.error(e); cuerpo = html`<div class="card card-c"><h2>No se ha podido mostrar esta pantalla</h2><p class="muted">${String(e && e.message || e)}</p></div>`; }
    return html`<div class="${cls('app', S.plegado && 'plegado', S.menuMovil && 'menu-abierto')}">
      ${barraSuperior()}
      <div class="banda">${bandas()}</div>
      ${menuLateral()}
      <main class="main" id="principal"><div class="contenido">${cuerpo}</div></main>
      ${S.panel ? panelHost() : ''}
    </div>
    ${S.cajonAlertas ? cajonAlertas() : ''}
    ${S.paleta ? paleta() : ''}
    ${modalHost()}${avisos()}`;
  }

  function barraSuperior() {
    const S = App.S, u = S.usuario, m = CIM.api.mundo;
    const T = App.T();
    const tr = m.turnoEn(T);
    const al = m.alertasEn(T).filter((a) => a.activa);
    const crit = al.filter((a) => a.sev === 'critica').length;
    const con = CIM.api.conexion;
    const servidorOk = CIM.api.modo === 'demo' || (con.servidor && !con.error);
    return html`<header class="topbar">
      <button class="tb-icono solo-movil" data-a="menuMovil" aria-label="Abrir menú">${ic('menu')}</button>
      <button class="marca" data-a="ir" data-ruta="${D.ROL[u.rol].inicio === 'pda' ? 'ta-mias' : D.ROL[u.rol].inicio}" aria-label="Ir al inicio"><span class="marca-sq"></span><span class="txt">${D.MARCA.nombre}</span></button>
      <div style="position:relative" class="fila">
        <button class="tb-btn" data-a="menu" data-cual="centro" aria-haspopup="true" aria-expanded="${S.menu === 'centro'}"><span class="tb-centro"><span class="lbl">Centro</span><b>${m.cfg.nombre}</b></span>${ic('abajo', 's')}</button>
        ${S.menu === 'centro' ? menuCentro() : ''}
      </div>
      <div class="tb-turno"><span class="lbl">Turno actual</span><span>${tr.nombre} · ${U.hhmm(tr.ini)}–${U.hhmm(tr.fin)}</span></div>
      <button class="buscador" data-a="paleta" aria-label="Buscar o escanear (Ctrl+K)" style="background:none;border:0;padding:0;text-align:left">
        ${ic('buscar', 's')}<input tabindex="-1" readonly placeholder="Buscar o escanear paquete, camión, matrícula, ruta, muelle…" aria-hidden="true"><span class="kbd">Ctrl K</span>
      </button>
      <span style="flex:1" class="solo-movil"></span>
      <div class="vivo" title="${S.t ? 'Viaje en el tiempo' : 'Hora del centro'}">
        ${S.t ? html`${ic('viaje', 's')}<span class="reloj">${U.hhmm(S.t)}</span><span class="txt">pasado</span>` : html`<span class="${cls('punto', 'latido', !servidorOk && 'bad')}"></span><span class="reloj" id="reloj">${U.hhmmss(App.ahora())}</span><span class="txt" id="vivo-txt">En vivo</span>`}
      </div>
      <div style="position:relative">
        <button class="tb-icono" data-a="menu" data-cual="conexion" aria-label="Estado de la conexión" title="Estado del sistema"><span class="${cls('punto', !servidorOk && 'bad', CIM.api.modo === 'demo' && 'idle')}" style="${CIM.api.modo === 'demo' ? 'background:#3CB6A2' : ''}"></span></button>
        ${S.menu === 'conexion' ? menuConexion() : ''}
      </div>
      ${App.puede('ia.usar') ? html`<button class="tb-icono" data-a="abrir" data-tipo="asistente" data-id="chat" aria-label="Asistente de operaciones" title="Preguntar al asistente">${ic('ia')}</button>` : ''}
      <button class="tb-icono" data-a="alertas" aria-label="${al.length + ' alertas activas'}" title="Alertas">${ic('campana')}${al.length ? html`<span class="contador" style="${crit ? '' : 'background:#B98900'}">${al.length}</span>` : ''}</button>
      <button class="tb-icono solo-escritorio" data-a="ayuda" aria-label="Ayuda" title="Ayuda de esta pantalla">${ic('ayuda')}</button>
      <div style="position:relative">
        <button class="tb-usuario" data-a="menu" data-cual="usuario" aria-haspopup="true"><span class="avatar">${U.iniciales(u.nombre + ' ' + u.apellidos)}</span><span class="n">${u.nombre} ${u.apellidos.split(' ')[0]}<small>${D.ROL[u.rol].nombre}</small></span></button>
        ${S.menu === 'usuario' ? menuUsuario() : ''}
      </div>
    </header>`;
  }

  function menuCentro() {
    const u = App.S.usuario, m = CIM.api.mundo;
    return html`<div class="menu" style="left:0;min-width:300px" role="menu">
      <div class="menu-titulo lbl">Cambiar de centro</div>
      ${u.centros.map((c) => html`<button class="${cls('menu-item', c === m.centroId && 'activo')}" data-a="elegirCentro" data-centro="${c}">${ic('muelle', 's')}<span><b>${D.CENTROS[c].nombre}</b><small>${D.CENTROS[c].codigo} · ${D.CENTROS[c].ciudad}</small></span></button>`)}
      ${u.centros.length > 1 ? html`<div class="menu-sep"></div><button class="menu-item" data-a="ir" data-ruta="red">${ic('red', 's')}<span><b>Vista de red</b><small>Todos los centros con su semáforo</small></span></button>` : ''}
    </div>`;
  }
  function menuConexion() {
    const s = CIM.api.mundo.sistema(App.ahora());
    const con = CIM.api.conexion;
    const fila = (ok, t, d) => html`<div class="menu-item" style="cursor:default"><span class="${cls('punto', ok === false && 'bad', ok === 'warn' && 'warn')}"></span><span><b>${t}</b><small>${d}</small></span></div>`;
    const ints = CIM.api.mundo.integraciones(App.ahora());
    const malas = ints.filter((i) => i.estado === 'error' || i.estado === 'aviso');
    return html`<div class="menu" style="right:0;min-width:300px">
      <div class="menu-titulo lbl">Estado del sistema</div>
      ${fila(true, 'Sistema operativo', 'Todos los servicios responden')}
      ${CIM.api.modo === 'servidor' ? fila(con.servidor && !con.error, con.servidor && !con.error ? 'Servidor conectado' : 'Sin conexión con el servidor', con.error ? 'Reintentando… las acciones se guardarán al volver' : 'Latencia ' + (con.latencia || '—') + ' ms · sincronizado ' + U.rel(con.ultimo, Date.now()))
        : fila(true, 'Modo demostración', 'La simulación corre en este navegador')}
      ${CIM.api.modo === 'servidor' && CIM.api.pendientes().length ? fila('warn', CIM.api.pendientes().length + ' acciones guardadas en este equipo', 'Se enviarán solas al servidor en cuanto vuelva la conexión') : ''}
      ${fila(true, 'Escáneres conectados', s.estado.escaneres + ' de ' + s.estado.escaneresTotal + ' terminales en línea')}
      ${fila(true, 'Base de datos sincronizada', 'Última copia completa: ' + U.fechaHora(s.estado.ultimaCopia))}
      ${fila(malas.length ? 'warn' : true, 'Integraciones', malas.length ? malas.map((i) => i.nombre).join(', ') + ' con avisos' : 'Todas operativas')}
      <div class="menu-sep"></div><button class="menu-item" data-a="ir" data-ruta="adm-sistema">${ic('ajustes', 's')}Ver estado del sistema</button>
    </div>`;
  }
  function menuUsuario() {
    const S = App.S;
    return html`<div class="menu" style="right:0;min-width:270px">
      <div class="menu-titulo"><b>${S.usuario.nombre} ${S.usuario.apellidos}</b><div class="muted small">${D.ROL[S.usuario.rol].nombre} · ${S.usuario.usuario}</div></div>
      <div class="menu-sep"></div>
      <div class="menu-titulo lbl">Tema</div>
      <div style="padding:2px 8px 6px">${CIM.ui.grupo('tema', [['claro', 'Claro'], ['oscuro', 'Oscuro'], ['sistema', 'Sistema']], S.tema, 'preferencia')}</div>
      <div class="menu-titulo lbl">Densidad</div>
      <div style="padding:2px 8px 6px">${CIM.ui.grupo('densidad', [['compacta', 'Compacta'], ['normal', 'Normal'], ['amplia', 'Amplia']], S.densidad, 'preferencia')}</div>
      <div class="menu-titulo lbl">Paleta de color</div>
      ${Object.keys(PALETAS).map((p) => html`<button class="${cls('menu-item', S.paletaColor === p && 'activo')}" data-a="preferencia" data-campo="paletaColor" data-valor="${p}"><span style="${'width:14px;height:14px;border-radius:4px;flex:none;background:' + (PALETAS[p] ? PALETAS[p].accent : '#B45309')}"></span>${p}</button>`)}
      <div class="menu-sep"></div>
      ${App.puede('pda.usar') ? html`<button class="menu-item" data-a="ir" data-ruta="pda">${ic('movil', 's')}Modo operario (terminal)</button>` : ''}
      ${App.puede('inicio.ver') ? html`<button class="menu-item" data-a="ir" data-ruta="planta">${ic('pantalla', 's')}Pantalla de planta</button>` : ''}
      <button class="menu-item" data-a="abrir" data-tipo="usuario" data-id="${S.usuario.i}">${ic('usuario', 's')}Mi perfil</button>
      <div class="menu-sep"></div>
      <button class="menu-item" data-a="salir">${ic('salir', 's')}Cerrar sesión</button>
    </div>`;
  }

  function menuLateral() {
    const S = App.S, m = CIM.api.mundo, T = App.T();
    const incAb = m.incidenciasLista({ estado: 'abiertas' }, T).resumen.abiertas;
    const grupoActivo = NAV.find((g) => g.id === S.ruta || (g.sub && g.sub.some((s) => s.id === S.ruta)));
    return html`<aside class="sidebar" aria-label="Menú principal"><nav class="nav">
      ${NAV.filter((g) => App.puede(g.perm)).map((g) => {
        const activo = grupoActivo === g;
        const abierto = g.sub && (S.abiertos[g.id] || activo);
        return html`<div data-k="${g.id}">
          <button class="${cls('nav-g', activo && 'activo', abierto && 'abierto')}" data-a="${g.sub ? 'navGrupo' : 'ir'}" data-grupo="${g.id}" data-ruta="${g.id}" title="${g.t}" aria-expanded="${g.sub ? String(!!abierto) : 'false'}">
            ${ic(g.ic)}<span>${g.t}</span>${g.id === 'inc' && incAb ? html`<span class="nav-cont bad" style="margin-left:auto">${incAb}</span>` : ''}${g.sub ? ic('chev', 's chev') : ''}
          </button>
          ${abierto ? html`<div class="nav-sub">${g.sub.filter((s) => !s.perm || App.puede(s.perm)).map((s) => html`<button class="${cls('nav-s', S.ruta === s.id && 'activo')}" data-a="ir" data-ruta="${s.id}" aria-current="${S.ruta === s.id ? 'page' : 'false'}">${s.t}${s.cont === 'inc' && incAb ? html`<span class="nav-cont bad">${incAb}</span>` : ''}</button>`)}</div>` : ''}
        </div>`;
      })}
    </nav>
    <div class="nav-pie">
      ${App.puede('pda.usar') ? html`<button class="nav-g" data-a="ir" data-ruta="pda" title="Modo operario">${ic('movil')}<span>Modo operario</span></button>` : ''}
      <button class="nav-g solo-escritorio" data-a="plegar" title="${S.plegado ? 'Desplegar menú' : 'Plegar menú'}">${ic('plegar')}<span>${S.plegado ? 'Desplegar' : 'Plegar menú'}</span></button>
    </div></aside>`;
  }

  function bandas() {
    const S = App.S, m = CIM.api.mundo;
    const out = [];
    if (S.t) {
      const now = App.ahora();
      const min = Math.max(m.anchor + 6 * U.HOUR, now - 30 * U.HOUR);
      out.push(html`<div class="banda-tiempo" role="status">${ic('viaje')}<span>No es tiempo real: estás viendo el centro el <b>${U.fecha(S.t)} a las ${U.hhmm(S.t)}</b></span>
        <button class="btn s" data-a="viajeMover" data-min="-60">−1 h</button><button class="btn s" data-a="viajeMover" data-min="-15">−15 min</button>
        <input type="range" min="${Math.floor(min / 60000)}" max="${Math.floor(now / 60000)}" step="5" value="${Math.floor(S.t / 60000)}" data-cambio="viajeRango" aria-label="Momento del día">
        <button class="btn s" data-a="viajeMover" data-min="15">+15 min</button><button class="btn s" data-a="viajeMover" data-min="60">+1 h</button>
        <button class="btn s osc" data-a="viajeSalir">Volver a tiempo real</button></div>`);
    }
    if (CIM.api.modo === 'demo' && !S.ocultarBandaDemo) out.push(html`<div class="banda-demo"><span class="etq">DEMO</span><span>Datos simulados de un centro ficticio. Tus acciones se guardan en este navegador.</span><button class="btn xs fantasma" data-a="reiniciarDemo">Reiniciar demostración</button><button class="btn xs fantasma" data-a="ocultarBanda" aria-label="Ocultar aviso">${ic('x', 's')}</button></div>`);
    return out;
  }

  /* ---------------- panel de detalle ---------------- */
  function panelHost() {
    const p = App.S.panel;
    const fn = App.paneles[p.tipo];
    let r;
    try { r = fn ? fn(p.id, p) : null; } catch (e) { console.error(e); r = { titulo: 'Error', cuerpo: html`<p class="muted">${String(e.message || e)}</p>` }; }
    if (!r) r = { titulo: 'No encontrado', cuerpo: CIM.ui.vacio('Este elemento no existe o todavía no ha llegado al centro.') };
    return html`<aside class="${cls('panel', p.ancho && 'ancho')}" aria-label="Detalle" data-k="panel-${p.tipo}">
      <div class="panel-cab">
        <div class="fila1"><div style="min-width:0"><div class="eyebrow">${r.eyebrow || ''}</div><h2>${r.titulo}</h2></div>
          <div class="fila" style="flex:none"><button class="btn icono s fantasma solo-escritorio" data-a="anchoPanel" aria-label="Ampliar" title="Ampliar">${ic('expandir', 's')}</button><button class="btn icono s fantasma" data-a="cerrarPanel" aria-label="Cerrar" title="Cerrar (Esc)">${ic('x')}</button></div></div>
        ${r.sub ? html`<div class="fila wrap">${r.sub}</div>` : ''}
        ${r.acciones ? html`<div class="panel-acc">${r.acciones}</div>` : ''}
        ${r.tabs ? html`<div class="tabs" role="tablist">${r.tabs.map(([k, t]) => html`<button role="tab" class="${p.tab === k ? 'activo' : ''}" data-a="tabPanel" data-tab="${k}">${t}</button>`)}</div>` : ''}
      </div>
      <div class="panel-cuerpo">${r.cuerpo}</div>
    </aside>`;
  }

  /* ---------------- alertas (cajón) ---------------- */
  function cajonAlertas() {
    const m = CIM.api.mundo, T = App.T();
    const l = m.alertasEn(T);
    const act = l.filter((a) => a.activa);
    const pest = App.S.cajonPest || 'activas';
    const lista = pest === 'activas' ? act : l.filter((a) => !a.activa).slice(0, 40);
    return html`<div class="cajon" role="dialog" aria-label="Alertas">
      <div class="cajon-cab"><div><b style="font-family:var(--f-display);font-size:16px">Alertas</b><div class="muted small">${act.length} activas · ${act.filter((a) => a.sev === 'critica').length} críticas</div></div>
        <div class="fila">${CIM.ui.grupo('cajonPest', [['activas', 'Activas'], ['historial', 'Historial']], pest, 'cajonPest')}</div></div>
      <div class="cajon-cuerpo">${lista.length ? html`<div class="al-l">${lista.map((a) => itemAlerta(a))}</div>` : CIM.ui.vacio(pest === 'activas' ? 'No hay alertas activas. El turno va bien.' : 'Sin alertas en el historial.', 'check')}</div>
      <div class="card-pie"><span class="muted small">Se evalúan cada 2 minutos</span><button class="btn s" data-a="ir" data-ruta="alertas">Abrir centro de alertas</button></div>
    </div>`;
  }
  function itemAlerta(a) {
    const icono = { critica: 'alerta', importante: 'incidencia', aviso: 'reloj', info: 'ia' }[a.sev];
    return html`<button class="${cls('al-i', a.estado === 'Nueva' && a.activa && 'nueva')}" data-a="abrir" data-tipo="alerta" data-id="${a.id}" data-k="${a.id}">
      <span class="${'icono-sev ' + a.sev}">${ic(icono, 's')}</span>
      <span style="min-width:0"><span class="tit">${a.titulo}</span><span class="meta"><span class="${'sev ' + a.sev}">${a.sevNombre}</span><span>${U.hhmm(a.t)} · ${a.activa ? U.dur(App.T() - a.t) : 'duró ' + U.dur(a.duracion)}</span>${a.vista ? html`<span>Vista por ${a.vista.u}</span>` : ''}</span></span>
      ${ic('chev', 's')}</button>`;
  }
  CIM.ui.itemAlerta = itemAlerta;

  /* ---------------- paleta de comandos y búsqueda global ---------------- */
  function resultadosPaleta(q) {
    const m = CIM.api.mundo, T = App.T();
    const out = [];
    const nq = U.normaliza(q);
    if (q.trim().length >= 2) {
      for (const g of m.buscar(q, T).grupos) for (const it of g.items) out.push({ grupo: g.tipo, icono: { paquete: 'paquete', camion: 'camion', salida: 'ruta', contenedor: 'contenedor', muelle: 'muelle', usuario: 'usuario', incidencia: 'incidencia', ruta: 'ruta' }[it.tipo], titulo: it.titulo, sub: it.sub, a: 'abrir', tipo: it.tipo, id: it.id });
    }
    const pantallas = [];
    for (const g of NAV) { if (!App.puede(g.perm)) continue; if (!g.sub) pantallas.push({ id: g.id, t: g.t, g: '' }); else for (const s of g.sub) if (!s.perm || App.puede(s.perm)) pantallas.push({ id: s.id, t: s.t, g: g.t }); }
    pantallas.push({ id: 'alertas', t: 'Centro de alertas', g: '' }, { id: 'pda', t: 'Modo operario (terminal)', g: '' }, { id: 'planta', t: 'Pantalla de planta', g: '' }, { id: 'red', t: 'Vista de red (todos los centros)', g: '' });
    const acciones = [
      { t: 'Nueva incidencia', a: 'modal', tipo: 'incidencia', perm: 'incidencias.reportar' }, { t: 'Nueva tarea', a: 'modal', tipo: 'tarea', perm: 'tareas.asignar' },
      { t: 'Nuevo usuario', a: 'modal', tipo: 'usuario', perm: 'usuarios.gestionar' }, { t: 'Viaje en el tiempo', a: 'viajeEntrar' }, { t: 'Preguntar al asistente', a: 'abrir', tipo: 'asistente', id: 'chat', perm: 'ia.usar' },
      { t: 'Cambiar a tema oscuro', a: 'preferencia', campo: 'tema', valor: 'oscuro' }, { t: 'Cambiar a tema claro', a: 'preferencia', campo: 'tema', valor: 'claro' }, { t: 'Búsqueda masiva de paquetes', a: 'ir', ruta: 'paq-buscar' }
    ].filter((x) => !x.perm || App.puede(x.perm));
    const coincide = (t) => !nq || U.normaliza(t).includes(nq);
    for (const p of pantallas) if (coincide(p.t + ' ' + p.g)) out.push({ grupo: 'Ir a', icono: 'flecha', titulo: p.t, sub: p.g, a: 'ir', ruta: p.id });
    for (const x of acciones) if (coincide(x.t)) out.push({ grupo: 'Acciones', icono: 'mas', titulo: x.t, a: x.a, tipo: x.tipo, id: x.id, ruta: x.ruta, campo: x.campo, valor: x.valor });
    return out.slice(0, 40);
  }
  function paleta() {
    const P = App.S.paleta;
    const res = resultadosPaleta(P.q || '');
    P.res = res;
    const sel = Math.min(P.sel || 0, Math.max(0, res.length - 1));
    let grupo = null;
    return html`<div class="paleta" data-a="cerrarPaleta"><div class="paleta-c" role="dialog" aria-label="Buscar" data-a="noop">
      <div class="inp-g">${ic('buscar')}<input id="paleta-q" value="${P.q || ''}" placeholder="Busca o escanea un código, o escribe a dónde quieres ir…" autocomplete="off" aria-label="Buscar"><span class="kbd">Esc</span></div>
      <div class="paleta-res">${res.length ? res.map((r, i) => {
        const cab = r.grupo !== grupo ? (grupo = r.grupo, html`<div class="g lbl">${r.grupo}</div>`) : '';
        return html`${cab}<button class="${i === sel ? 'sel' : ''}" data-a="paletaElegir" data-i="${i}">${ic(r.icono || 'flecha', 's')}<span><span class="t">${r.titulo}</span>${r.sub ? html`<small>${r.sub}</small>` : ''}</span></button>`;
      }) : CIM.ui.vacio(P.q ? 'Nada coincide con «' + P.q + '». Prueba con un código de paquete (PK-…), un camión, una matrícula, una ruta o un muelle.' : 'Escribe para buscar.', 'buscar')}</div>
      <div class="paleta-pie"><span>↑↓ para moverte · Intro para abrir</span><span>Ejemplos: «PK-${CIM.api.mundo.baseNum + 1200}», «camión ${CIM.api.mundo.camiones[0].id}», «muelle 7», «BCN-MAD»</span></div>
    </div></div>`;
  }

  /* ---------------- avisos y modales ---------------- */
  function avisos() {
    return html`<div class="avisos" aria-live="polite">${App.S.avisos.map((a) => html`<div class="${cls('aviso', a.tipo)}" data-k="${a.id}">${a.tipo === 'bad' ? ic('alerta', 's') : ic('check', 's')}<span>${a.texto}</span>${a.accion ? html`<button data-a="${a.accion.a}" data-tipo="${a.accion.tipo || ''}" data-id="${a.accion.id || ''}" data-ruta="${a.accion.ruta || ''}">${a.accion.t}</button>` : ''}</div>`)}</div>`;
  }
  function modalHost() {
    const M = App.S.modal;
    if (!M) return '';
    const fn = App.modales[M.tipo];
    if (!fn) return '';
    const r = fn(M.datos, M);
    return html`<div class="velo" data-a="cerrarModalFuera"><form class="${cls('modal', r.ancho && 'ancho')}" data-form="${r.form || 'noop'}" data-a="noop" role="dialog" aria-label="${r.titulo}" autocomplete="off">
      <div class="modal-cab"><div><div class="eyebrow">${r.eyebrow || ''}</div><h2>${r.titulo}</h2></div><button type="button" class="btn icono s fantasma" data-a="cerrarModal" aria-label="Cerrar">${ic('x')}</button></div>
      <div class="modal-cuerpo">${r.cuerpo}</div>
      <div class="modal-pie">${r.pie || html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button>`}</div>
    </form></div>`;
  }

  /* ---------------- acciones del armazón ---------------- */
  Object.assign(App.acciones, {
    loginDemo(d) { App.S.loginUsuario = d.usuario; App.S.loginClave = 'demo'; App.acciones.login(); },
    loginModo(d) { App.S.login.modo = d.modo; App.S.loginError = null; App.programar(); },
    loginSSO() { App.aviso('El inicio de sesión corporativo (SSO) no está configurado en esta demostración. Se activa en Administración › Integraciones.', 'bad'); },
    loginOlvido() { App.aviso('Te enviaríamos un enlace a tu email. Si no tienes email corporativo, tu supervisor puede desbloquearte desde Personal › Usuarios.'); },
    login() {
      const usuario = (App.S.loginUsuario || '').trim().toLowerCase(), clave = App.S.loginClave || '';
      const p = CIM.api.mundo.personal.find((x) => x.usuario === usuario);
      if (!p || clave !== 'demo') { App.S.loginError = 'Usuario o contraseña incorrectos. En esta demostración la contraseña es «demo».'; App.programar(); return; }
      entrar(p, 'Usuario y contraseña');
    },
    loginPin() {
      const pin = App.S.loginPin || '';
      if (pin !== '1234') { App.aviso('PIN incorrecto. El de demostración es 1234.', 'bad'); return; }
      const p = CIM.api.mundo.personal.find((x) => x.usuario === 'agarcia');
      entrar(p, 'Tarjeta y PIN');
    },
    async elegirCentro(d) {
      App.S.menu = null;
      if (d.centro !== CIM.api.mundo.centroId) {
        App._cargaTexto = 'Cargando ' + D.CENTROS[d.centro].nombre + '…';
        const u = App.S.usuario;
        App.set({ fase: 'cargando' });
        App.render();
        await new Promise((r) => setTimeout(r, 30));
        await CIM.api.cambiarCentro(d.centro);
        const p = CIM.api.mundo.personal.find((x) => x.usuario === u.usuario) || u;
        App.S.usuario = Object.assign({}, CIM.api.mundo.filaUsuario(p, App.ahora()), { centros: u.centros });
      }
      App.S.ultimoCentro = d.centro;
      LS.set('cim:sesion', { usuario: App.S.usuario.usuario, centro: d.centro });
      App.S.t = null; App.S.panel = null;
      App.S.fase = 'app';
      if (!App.vistas[App.S.ruta] || App.S.ruta === 'red' || App.S.ruta === 'inicio') App.S.ruta = D.ROL[App.S.usuario.rol].inicio;
      App.ir(App.S.ruta);
    },
    salir() {
      App.cmd('sesion.logout', {});
      LS.del('cim:sesion');
      App.S.usuario = null; App.S.panel = null; App.S.menu = null; App.S.t = null; App.S.loginClave = ''; App.S.loginError = null; App.S.loginPin = '';
      App.set({ fase: 'login' });
    },
    menuMovil() { App.set({ menuMovil: !App.S.menuMovil }); },
    plegar() { App.S.plegado = !App.S.plegado; guardarPrefs(); App.programar(); },
    navGrupo(d) { const abierto = App.S.abiertos[d.grupo]; App.S.abiertos[d.grupo] = !abierto; const g = NAV.find((x) => x.id === d.grupo); if (!abierto && g && g.sub) { const prim = g.sub.find((s) => !s.perm || App.puede(s.perm)); if (prim && !g.sub.some((s) => s.id === App.S.ruta)) { App.ir(prim.id); return; } } App.programar(); },
    preferencia(d) { App.S[d.campo] = d.valor; aplicarApariencia(); guardarPrefs(); App.programar(); },
    alertas() { App.set({ cajonAlertas: !App.S.cajonAlertas, menu: null }); },
    cajonPest(d) { App.set({ cajonPest: d.valor }); },
    paleta() { App.set({ paleta: { q: '', sel: 0 }, menu: null, cajonAlertas: false }); setTimeout(() => { const i = document.getElementById('paleta-q'); if (i) i.focus(); }, 30); },
    cerrarPaleta() { App.set({ paleta: null }); },
    paletaTecla(d, el, ev) {
      const P = App.S.paleta; if (!P) return;
      const n = (P.res || []).length;
      if (ev.key === 'ArrowDown') { ev.preventDefault(); P.sel = Math.min(n - 1, (P.sel || 0) + 1); App.programar(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); P.sel = Math.max(0, (P.sel || 0) - 1); App.programar(); }
      else if (ev.key === 'Enter') { ev.preventDefault(); App.accion('paletaElegir', { dataset: { i: String(P.sel || 0) } }); }
    },
    paletaElegir(d) {
      const P = App.S.paleta; const r = P && P.res && P.res[+d.i];
      App.S.paleta = null;
      if (!r) { App.programar(); return; }
      if (r.a === 'abrir') App.abrir(r.tipo, r.id);
      else if (r.a === 'ir') App.ir(r.ruta);
      else App.accion(r.a, { dataset: { tipo: r.tipo || '', id: r.id || '', campo: r.campo || '', valor: r.valor || '', ruta: r.ruta || '' } });
      App.programar();
    },
    escaneoGlobal(d) {
      const p = CIM.api.mundo.buscarPaquete(d.codigo);
      if (p) { App.abrir('paquete', CIM.api.mundo.idPaq(p)); App.aviso('Escaneado ' + d.codigo); }
      else App.set({ paleta: { q: d.codigo, sel: 0 } });
    },
    cerrarModalFuera(d, el, ev) { if (ev && ev.target === el) App.cerrarModal(); },
    ayuda() { App.modal('ayuda', { ruta: App.S.ruta }); },
    viajeEntrar() { const now = App.ahora(); App.set({ t: Math.floor((now - 2 * U.HOUR) / (5 * U.MIN)) * 5 * U.MIN, menu: null }); App.aviso('Viaje en el tiempo: mueve la barra para ver el centro en otro momento.'); },
    viajeMover(d) { const now = App.ahora(); const m = CIM.api.mundo; const min = Math.max(m.anchor + 6 * U.HOUR, now - 30 * U.HOUR); const t = Math.min(now, Math.max(min, (App.S.t || now) + (+d.min) * U.MIN)); App.set({ t: t >= now - 60000 ? null : t }); },
    viajeRango(d, el) { const now = App.ahora(); const t = (+el.value) * 60000; App.set({ t: t >= now - 60000 ? null : t }); },
    viajeSalir() { App.set({ t: null }); },
    reiniciarDemo() { App.modal('confirmar', { titulo: 'Reiniciar la demostración', texto: 'Se borran las acciones guardadas en este navegador (incidencias, tareas, usuarios, reglas…) y la simulación vuelve a su estado original de hoy.', accion: 'reiniciarDemoOk', boton: 'Reiniciar' }); },
    async reiniciarDemoOk() { App.cerrarModal(); await CIM.api.reiniciarDemo(); App.S.panel = null; App.aviso('Demostración reiniciada.'); App.programar(); },
    ocultarBanda() { App.set({ ocultarBandaDemo: true }); },
    confirmarOk(d) { const M = App.S.modal; const a = M && M.datos.accion; App.cerrarModal(); if (a) App.accion(a, { dataset: M.datos.args || {} }); }
  });

  function entrar(p, medio) {
    const fila = CIM.api.mundo.filaUsuario(p, App.ahora());
    App.S.usuario = fila;
    App.S.loginClave = ''; App.S.loginPin = ''; App.S.loginError = null;
    CIM.api.cmd('sesion.login', { medio }, { i: fila.i, nombre: fila.nombre + ' ' + fila.apellidos.split(' ')[0], dispositivo: medio === 'Tarjeta y PIN' ? fila.dispositivo : 'Consola web' });
    const centros = fila.centros || [CIM.api.mundo.centroId];
    App.S.ruta = D.ROL[fila.rol].inicio;
    if (centros.length > 1 && fila.rol !== 'OPERARIO') { App.set({ fase: 'centro' }); return; }
    App.acciones.elegirCentro({ centro: centros[0] });
  }

  /* modales básicos */
  App.modales.confirmar = (d) => ({ titulo: d.titulo, cuerpo: html`<p style="margin:0">${d.texto}</p>`, pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="button" class="${cls('btn', d.peligro ? 'peligro' : 'pri')}" data-a="confirmarOk">${d.boton || 'Confirmar'}</button>` });

  /* ---------------- arranque ---------------- */
  async function arrancar() {
    App._temaHost = document.documentElement.getAttribute('data-theme');
    const prefs = LS.get('cim:prefs');
    if (prefs) Object.assign(App.S, prefs);
    restaurarFiltros();
    aplicarApariencia();
    CIM.ui.enlazar();
    App.render();
    await new Promise((r) => setTimeout(r, 40));
    const ses = LS.get('cim:sesion');
    await CIM.api.iniciar(ses && ses.centro ? ses.centro : 'BCN');
    if (ses && ses.usuario) {
      const p = CIM.api.mundo.personal.find((x) => x.usuario === ses.usuario);
      if (p) {
        App.S.usuario = CIM.api.mundo.filaUsuario(p, App.ahora());
        App.S.ultimoCentro = ses.centro;
        App.S.fase = 'app';
        const r = location.hash.slice(1);
        App.S.ruta = App.vistas[r] && r !== 'inicio' ? r : D.ROL[p.rol].inicio;
        App.ir(App.S.ruta);
      } else App.S.fase = 'login';
    } else App.S.fase = 'login';
    App.render();
    // reloj de la barra (cada segundo, sin redibujar) y simulación (cada 3 s).
    // Con la pestaña oculta no se calcula ni se dibuja nada: al volver se pone al día de golpe.
    setInterval(() => {
      if (document.hidden) return;
      const r = document.getElementById('reloj');
      if (r) r.textContent = U.hhmmss(App.ahora());
    }, 1000);
    const pasoSimulacion = () => {
      if (App.S.fase !== 'app' && App.S.fase !== 'login') return;
      CIM.api.avanzar();
      App.tick++;
      if (App.S.t && App.S.ruta !== 'pda' && App.S.ruta !== 'planta') return; // en el pasado no cambia nada
      App.render();
    };
    setInterval(() => { if (!document.hidden) pasoSimulacion(); }, 3000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) guardarFiltros(); else pasoSimulacion(); });
    window.addEventListener('pagehide', guardarFiltros);
    setInterval(guardarFiltros, 30000);
    CIM.api.on((tipo) => { if (tipo === 'sync' || tipo === 'dia' || tipo === 'conexion' || tipo === 'pendientes') App.programar(); });
  }

  CIM.shell = { arrancar, PALETAS, aplicarApariencia };
})(typeof window !== 'undefined' ? window : globalThis);
