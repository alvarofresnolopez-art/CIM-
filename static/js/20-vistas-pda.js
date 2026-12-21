/* =====================================================================
   20-vistas-pda.js — Modo operario (PDA / móvil industrial): tareas,
   escaneo ultrarrápido con respuesta a pantalla completa, sonido y
   vibración, modo sin conexión con cola; y la ayuda de cada pantalla.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos;
  const { html, raw, cls } = U;
  const { App, ic, medidor, vacio } = CIM.ui;

  const MODOS = {
    carga: { t: 'Cargar vehículo', i: 'camion', d: 'Escanea cada paquete al subirlo' },
    clasificar: { t: 'Clasificar a mano', i: 'ruta', d: 'Te dice a qué salida va' },
    contenedor: { t: 'Consolidar en jaula', i: 'contenedor', d: 'Jaula primero, luego paquetes' },
    descarga: { t: 'Descargar camión', i: 'muelle', d: 'Recepción en muelle' },
    buscar: { t: 'Consultar paquete', i: 'buscar', d: 'Dónde está y qué le pasa' },
    incidencia: { t: 'Reportar incidencia', i: 'incidencia', d: 'Con foto, en 3 toques' }
  };
  const P = () => App.S.pda || (App.S.pda = { pantalla: 'inicio', modo: null, salida: null, contenedor: null, camion: null, resp: null, hist: [], cola: [], offline: false, cuenta: 0 });

  /* ---------- sonido y vibración ---------- */
  let ac = null;
  function pitido(tono) {
    try {
      ac = ac || new (root.AudioContext || root.webkitAudioContext)();
      const seq = tono === 'ok' ? [[1760, 0.07]] : tono === 'bad' ? [[220, 0.16], [0, 0.06], [220, 0.16]] : [[880, 0.08], [0, 0.05], [880, 0.08]];
      let t = ac.currentTime;
      for (const [f, d] of seq) {
        if (f) { const o = ac.createOscillator(), g = ac.createGain(); o.type = tono === 'bad' ? 'square' : 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); }
        t += d;
      }
    } catch (e) { /* sin audio */ }
    try { if (navigator.vibrate) navigator.vibrate(tono === 'bad' ? [120, 60, 120] : 40); } catch (e) { /* sin vibración */ }
  }

  /* ---------- vista ---------- */
  CIM.vistas.pda = function () {
    const S = P();
    const u = App.S.usuario;
    const T = App.ahora();
    const d = CIM.api.q('/pda', { usuario: u.i });
    let cuerpo;
    if (S.pantalla === 'inicio') cuerpo = inicioPDA(S, d, T);
    else if (S.pantalla === 'escanear') cuerpo = escanearPDA(S, d, T);
    else if (S.pantalla === 'tarea') cuerpo = tareaPDA(S, d, T);
    else if (S.pantalla === 'incidencia') cuerpo = incidenciaPDA(S, T);
    const consola = App.puede('inicio.ver') || App.puede('tareas.ver_todas');
    return html`<div class="pda-marco">
      <aside class="pda-nota">
        <div class="marca" style="padding:0;font-size:18px;color:var(--ink)"><span class="marca-sq"></span><span>${D.MARCA.nombre}</span></div>
        <div class="eyebrow">Modo operario</div>
        <h2 style="font-size:22px;font-weight:800">La PDA solo muestra lo necesario.</h2>
        <p class="muted" style="margin:0">El ordenador de la oficina puede enseñar 50 variables; el terminal del operario, sus tareas y un botón de escanear. Respuesta a pantalla completa, pitido y vibración: sin formularios.</p>
        <ul class="muted small" style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px">
          <li>Usa «Simular lectura» o escribe un código y pulsa Intro (una pistola Bluetooth funciona igual).</li>
          <li>En «Cargar vehículo», el sistema avisa si un paquete no es de esa ruta.</li>
          <li>Desactiva la red arriba a la derecha: sigue funcionando y sincroniza al volver.</li>
        </ul>
        ${consola ? html`<button class="btn" data-a="pdaSalirConsola">${ic('pantalla', 's')}Volver a la consola</button>` : ''}
      </aside>
      <div class="pda" role="application" aria-label="Terminal del operario">
        <div class="pda-top"><span>${U.hhmm(T)} · ${u.dispositivo || 'PDA'}</span><span>${u.nombre} ${u.apellidos.split(' ')[0][0]}.</span>
          <button class="${S.offline ? 'off' : 'ok'}" data-a="pdaRed" style="background:none;border:0;font:inherit;color:inherit;cursor:pointer" title="Cambiar conexión">${S.offline ? '● SIN RED' : '● EN LÍNEA'}${S.cola.length ? ' · ' + S.cola.length : ''}</button></div>
        ${d.mensajes.length && S.pantalla === 'inicio' ? html`<div class="pda-msg">${ic('campana', 's')}<span><b>${d.mensajes[0].u}:</b> ${d.mensajes[0].texto}</span></div>` : ''}
        <div class="pda-cuerpo">${cuerpo}</div>
      </div>
    </div>`;
  };

  // Fila de tarea con la casilla «No puedo ahora mismo»: la casilla va fuera del botón
  // que abre la tarea, para que marcarla no abra el detalle.
  function filaTarea(S, t) {
    const np = t.estado === 'Bloqueada';
    const color = ({ 'Crítica': '#E5484D', Alta: '#F97316', Media: '#F5C518', Baja: '#3CB6A2' })[t.prioridad];
    const info = np ? 'no puedo ahora' : t.estado === 'En curso' ? 'en curso' : 'hasta las ' + U.hhmm(t.limite);
    return html`<div class="${cls('pda-fila', np && 'np')}">
      <button class="pda-tarea" data-a="pdaTarea" data-id="${t.id}"><span class="pr" style="${'background:' + (np ? '#6B645C' : color)}"></span><span style="min-width:0;flex:1"><b>${t.titulo}</b><small>${CIM.ia.ZONA_NOMBRE[t.zona] || t.ubicacion} · ${info}</small></span>${ic('chev', 's')}</button>
      <button class="pda-casilla" role="checkbox" aria-checked="${np ? 'true' : 'false'}" data-a="pdaNoPuedo" data-id="${t.id}" data-marcar="${np ? '' : '1'}"><span class="pda-caja"></span>No puedo ahora mismo</button>
    </div>`;
  }

  function inicioPDA(S, d, T) {
    const urg = d.urgentes;
    return html`
      <div><div class="lbl">Turno · ${d.usuario ? d.usuario.zonaNombre : ''}</div><h2>Tareas</h2></div>
      <div class="fila" style="gap:10px">
        <div class="pda-cifra ${urg ? 'bad' : ''}"><b>${urg}</b><span>urgentes</span></div>
        <div class="pda-cifra"><b>${d.tareas.length}</b><span>pendientes</span></div>
        <div class="pda-cifra ok"><b>${d.hechas}</b><span>hechas</span></div>
      </div>
      ${d.tareas.length ? html`<div class="col" style="gap:8px">${[...d.tareas.filter((t) => t.estado !== 'Bloqueada').slice(0, 5), ...d.tareas.filter((t) => t.estado === 'Bloqueada')].map((t) => filaTarea(S, t))}</div>`
        : html`<div class="pda-vacio">${ic('check')}<span>Sin tareas pendientes. Escanea para empezar.</span></div>`}
      <div class="pda-mosaico">${Object.entries(MODOS).map(([k, m]) => html`<button class="pda-tile" data-a="pdaModo" data-modo="${k}">${ic(m.i)}<span>${m.t}<small style="display:block">${m.d}</small></span></button>`)}</div>
      <button class="pda-btn pri grande" data-a="pdaModo" data-modo="${d.tareas[0] && d.tareas[0].tipo === 'Carga' ? 'carga' : 'buscar'}">${ic('escaner')}ESCANEAR</button>
      ${S.cola.length ? html`<div class="pda-cola">${S.cola.length} escaneos guardados sin conexión · se envían al recuperar la red</div>` : ''}
      <button class="pda-btn" data-a="salir" style="background:transparent;border:1px solid #3A3531">${ic('salir', 's')} Cerrar sesión</button>`;
  }

  function cabeceraModo(S, extra) {
    const m = MODOS[S.modo];
    return html`<div class="fila entre"><button class="pda-atras" data-a="pdaInicio">${ic('chevI', 's')} Inicio</button><span class="lbl">${m.t}</span></div>${extra || ''}`;
  }
  function escanearPDA(S, d, T) {
    const m = CIM.api.mundo;
    // paso previo: elegir vehículo, jaula o camión
    if (S.modo === 'carga' && !S.salida) return html`${cabeceraModo(S)}<h2>¿Qué vehículo cargas?</h2>
      ${d.salidas.length ? html`<div class="col" style="gap:8px">${d.salidas.map((s) => html`<button class="pda-tarea" data-a="pdaElegir" data-campo="salida" data-valor="${s.id}"><span class="pr" style="${'background:' + (s.riesgo && s.riesgo.nivel === 'alto' ? '#E5484D' : '#F59E0B')}"></span><span style="flex:1;min-width:0"><b>${s.vehiculo} · ${s.codigo}</b><small>${s.muelle} · sale ${U.hhmm(s.hora)} · ${s.cargados}/${s.previstos}</small></span>${ic('chev', 's')}</button>`)}</div>` : html`<div class="pda-vacio">No hay vehículos cargando ahora.</div>`}`;
    if (S.modo === 'contenedor' && !S.contenedor) {
      const l = m.contenedores({ estado: 'ABIERTO', tipo: 'J', horas: 6 }, T).items.slice(0, 6);
      return html`${cabeceraModo(S)}<h2>Escanea la jaula</h2><div class="col" style="gap:8px">${l.map((c) => html`<button class="pda-tarea" data-a="pdaElegir" data-campo="contenedor" data-valor="${c.id}"><span class="pr" style="background:#F59E0B"></span><span style="flex:1"><b>${c.id} · ${c.ruta}</b><small>${c.ubicacion} · ${c.paquetes} paquetes</small></span>${ic('chev', 's')}</button>`)}</div>`;
    }
    if (S.modo === 'descarga' && !S.camion) {
      const l = m.entradas({ estado: 'DESCARGANDO,EN_MUELLE' }, T).items.slice(0, 6);
      return html`${cabeceraModo(S)}<h2>¿Qué camión descargas?</h2>${l.length ? html`<div class="col" style="gap:8px">${l.map((c) => html`<button class="pda-tarea" data-a="pdaElegir" data-campo="camion" data-valor="${c.id}"><span class="pr" style="background:#3CB6A2"></span><span style="flex:1"><b>Camión ${c.id} · ${c.muelle}</b><small>${c.origen} · ${c.recibidos}/${c.previstos}</small></span>${ic('chev', 's')}</button>`)}</div>` : html`<div class="pda-vacio">Ningún camión descargando ahora.</div>`}`;
    }
    let contexto = '';
    if (S.modo === 'carga') { const s = m.fichaSalida(S.salida, T); const hechos = Math.max(s.cargados, S.resp && S.resp.contador ? S.resp.contador.hechos : 0); contexto = html`<div class="pda-ctx"><div class="fila entre"><b>${s.vehiculo} · ${s.codigo}</b><button class="pda-atras" data-a="pdaElegir" data-campo="salida" data-valor="">Cambiar</button></div><div class="contador-g"><span>Cargados</span><b>${U.fmtN(hechos)} / ${U.fmtN(s.previstos)}</b></div>${medidor(100 * hechos / Math.max(1, s.previstos), '')}<small>Sale a las ${U.hhmm(s.hora)} · ${s.muelle}</small></div>`; }
    if (S.modo === 'contenedor') contexto = html`<div class="pda-ctx"><div class="fila entre"><b>Jaula ${S.contenedor}</b><button class="pda-atras" data-a="pdaElegir" data-campo="contenedor" data-valor="">Cambiar</button></div></div>`;
    if (S.modo === 'descarga') { const c = m.fichaCamion(S.camion, T); contexto = html`<div class="pda-ctx"><div class="fila entre"><b>Camión ${c.id} · ${c.muelle}</b><button class="pda-atras" data-a="pdaElegir" data-campo="camion" data-valor="">Cambiar</button></div><div class="contador-g"><span>Recibidos</span><b>${U.fmtN(c.recibidos)} / ${U.fmtN(c.previstos)}</b></div>${medidor(c.prog, '')}</div>`; }
    const r = S.resp;
    return html`${cabeceraModo(S, contexto)}
      <div class="${cls('pda-respuesta', r ? r.tono : 'esperando')}" aria-live="assertive">${r ? html`<span class="det" style="opacity:.85">${r.paquete || ''}</span><span class="grande">${r.titulo}</span><span class="det">${r.detalle}</span>${r.contador ? html`<span class="det">${U.fmtN(r.contador.hechos)} de ${U.fmtN(r.contador.total)}</span>` : ''}` : html`${ic('escaner')}<span class="det">Apunta y dispara</span><small>o escribe el código abajo</small>`}</div>
      <form class="fila" data-form="pdaEscanear" autocomplete="off"><input class="inp" id="pda-codigo" data-g="pdaCodigo" value="${App.S.pdaCodigo || ''}" placeholder="Código" inputmode="text" autocomplete="off" aria-label="Código escaneado"><button class="pda-btn pri" type="submit" style="min-width:76px">OK</button></form>
      <div class="pda-btns"><button class="pda-btn" data-a="pdaSimular">${ic('escaner', 's')}Simular lectura</button><button class="pda-btn" data-a="pdaModo" data-modo="incidencia">${ic('incidencia', 's')}Problema</button><button class="pda-btn" data-a="pdaInicio">${ic('inicio', 's')}Inicio</button></div>
      ${S.hist.length ? html`<div class="pda-hist">${S.hist.slice(0, 6).map((h) => html`<div class="${'h ' + h.tono}"><span class="mono">${U.hhmmss(h.t)}</span><span class="mono">${h.codigo}</span><b>${h.titulo}</b></div>`)}</div>` : ''}`;
  }

  function tareaPDA(S, d, T) {
    const t = CIM.api.mundo.tareas(T, { horas: 6 }).find((x) => x.id === S.tarea);
    if (!t) return html`<button class="pda-atras" data-a="pdaInicio">${ic('chevI', 's')} Inicio</button><div class="pda-vacio">La tarea ya no está.</div>`;
    const modo = { Carga: 'carga', Descarga: 'descarga' }[t.tipo];
    return html`<button class="pda-atras" data-a="pdaInicio">${ic('chevI', 's')} Inicio</button>
      <div class="lbl">${t.tipo} · prioridad ${t.prioridad.toLowerCase()}</div><h2>${t.titulo}</h2>
      <div class="pda-ctx"><b>${ic('mapa', 's')} ${CIM.ia.ZONA_NOMBRE[t.zona] || t.ubicacion}</b><small>Hasta las ${U.hhmm(t.limite)}${t.origen === 'Revisor' ? ' · puesta por el agente revisor' : ''}</small></div>
      ${t.evidencia ? html`<div class="pda-ctx"><small>Evidencia: ${t.evidencia}</small></div>` : ''}
      ${t.estado === 'Bloqueada' ? html`<div class="pda-ctx" style="border:1px solid #F59E0B"><b>No puedes ahora mismo</b><small>El supervisor ya lo ve</small></div>` : ''}
      <div class="pda-btns" style="grid-template-columns:1fr 1fr">
        ${t.estado === 'Pendiente' || t.estado === 'Bloqueada' ? html`<button class="pda-btn pri" data-a="pdaTareaEstado" data-id="${t.id}" data-estado="En curso">EMPEZAR</button>` : html`<button class="pda-btn pri" data-a="pdaTareaEstado" data-id="${t.id}" data-estado="Completada">${ic('check', 's')} HECHA</button>`}
        ${modo ? html`<button class="pda-btn" data-a="pdaTareaEscanear" data-modo="${modo}" data-ref="${t.ref ? t.ref.id : ''}">${ic('escaner', 's')} Escanear</button>` : ''}
        ${t.estado === 'Bloqueada' ? html`<button class="pda-btn" data-a="pdaNoPuedo" data-id="${t.id}" data-marcar="">Ya puedo</button>` : html`<button class="pda-btn" data-a="pdaNoPuedo" data-id="${t.id}" data-marcar="1">No puedo ahora mismo</button>`}
      </div>`;
  }

  function incidenciaPDA(S, T) {
    const I = S.inc || (S.inc = { tipo: null, paquete: '', fotos: 0 });
    const tipos = ['DAN', 'ETQ', 'SIN', 'DES', 'SOB', 'ADR'];
    return html`<button class="pda-atras" data-a="pdaInicio">${ic('chevI', 's')} Inicio</button><h2>¿Qué pasa?</h2>
      <div class="pda-mosaico">${tipos.map((k) => html`<button class="${cls('pda-tile', I.tipo === k && 'sel')}" data-a="pdaIncTipo" data-tipo="${k}">${ic(k === 'ADR' ? 'alerta' : 'incidencia')}<span>${D.TIPO_INC[k].nombre}</span></button>`)}</div>
      ${I.tipo ? html`<form class="fila" data-form="pdaIncPaquete"><input class="inp" data-g="pdaIncCodigo" value="${App.S.pdaIncCodigo || ''}" placeholder="Escanea el paquete (opcional)"></form>
        <div class="pda-btns" style="grid-template-columns:1fr 1fr"><button class="pda-btn" data-a="pdaIncFoto">${ic('foto', 's')} Foto${I.fotos ? ' (' + I.fotos + ')' : ''}</button><button class="pda-btn pri" data-a="pdaIncEnviar">ENVIAR</button></div>` : ''}`;
  }

  /* ---------- acciones ---------- */
  Object.assign(App.acciones, {
    pdaSalirConsola() { App.ir(App.puede('inicio.ver') ? 'inicio' : 'ta-todas'); },
    pdaInicio() { Object.assign(P(), { pantalla: 'inicio', resp: null }); App.programar(); },
    pdaModo(d) {
      const S = P();
      if (d.modo === 'incidencia') { S.pantalla = 'incidencia'; S.inc = null; App.programar(); return; }
      Object.assign(S, { pantalla: 'escanear', modo: d.modo, resp: null });
      App.programar();
      enfocar();
    },
    pdaElegir(d) { const S = P(); S[d.campo] = d.valor || null; S.resp = null; App.programar(); enfocar(); },
    pdaTarea(d) { Object.assign(P(), { pantalla: 'tarea', tarea: d.id }); App.programar(); },
    async pdaTareaEstado(d) { await App.cmd('tarea.estado', { id: d.id, estado: d.estado }); pitido(d.estado === 'Bloqueada' ? 'warn' : 'ok'); if (d.estado !== 'En curso') App.acciones.pdaInicio(); else App.programar(); },
    async pdaNoPuedo(d) {
      await App.cmd('tarea.estado', { id: d.id, estado: d.marcar ? 'Bloqueada' : 'Pendiente' });
      pitido(d.marcar ? 'warn' : 'ok');
      App.programar();
    },
    pdaTareaEscanear(d) {
      const S = P();
      Object.assign(S, { pantalla: 'escanear', modo: d.modo, resp: null });
      if (d.modo === 'carga' && d.ref) S.salida = d.ref;
      if (d.modo === 'descarga' && d.ref) S.camion = d.ref;
      if (d.modo === 'contenedor' && d.ref) S.contenedor = d.ref;
      App.programar(); enfocar();
    },
    pdaRed() {
      const S = P();
      S.offline = !S.offline;
      if (!S.offline && S.cola.length) sincronizarCola();
      App.aviso(S.offline ? 'Terminal sin conexión: los escaneos se guardan y se envían al volver.' : 'Conexión recuperada.');
      App.programar();
    },
    pdaEscanear() { const c = (App.S.pdaCodigo || '').trim(); App.S.pdaCodigo = ''; if (c) escanear(c); },
    pdaSimular() { const c = codigoSimulado(); if (c) escanear(c); else App.aviso('No hay paquetes para simular en este modo ahora mismo.', 'bad'); },
    pdaIncTipo(d) { P().inc.tipo = d.tipo; App.programar(); },
    pdaIncFoto() { P().inc.fotos++; pitido('ok'); App.programar(); },
    pdaIncPaquete() { /* el Intro del lector no envía el formulario: espera a ENVIAR */ },
    async pdaIncEnviar() {
      const S = P();
      const I = S.inc;
      const r = await App.cmd('incidencia.crear', { tipo: I.tipo, paquete: (App.S.pdaIncCodigo || '').trim() || undefined, zona: D.TIPO_INC[I.tipo].zona, descripcion: 'Reportada desde la terminal', fotos: I.fotos, reporta: App.S.usuario.i });
      App.S.pdaIncCodigo = '';
      if (r && r.ok) { pitido('ok'); App.aviso('Incidencia ' + r.id + ' enviada. Llévalo a la zona de incidencias.'); S.inc = null; S.pantalla = 'inicio'; App.programar(); }
    }
  });
  function enfocar() { setTimeout(() => { const i = document.getElementById('pda-codigo'); if (i) i.focus(); }, 40); }

  async function escanear(codigo) {
    const S = P();
    const datos = { codigo, modo: S.modo, salida: S.salida, contenedor: S.contenedor, camion: S.camion };
    let r;
    if (S.offline && S.modo !== 'buscar') {
      S.cola.push({ datos, t: App.ahora() });
      r = { tono: 'info', titulo: 'GUARDADO', detalle: 'Sin conexión: se enviará al volver la red', paquete: codigo };
    } else {
      r = await CIM.api.cmd('escaneo', datos, App.usuarioCmd());
      if (r && r.error) r = { tono: 'bad', titulo: 'ERROR', detalle: r.error };
    }
    S.resp = r;
    S.hist.unshift({ t: App.ahora(), codigo, titulo: r.titulo, tono: r.tono });
    S.hist = S.hist.slice(0, 20);
    pitido(r.tono === 'ok' ? 'ok' : r.tono === 'bad' ? 'bad' : 'warn');
    App.programar();
    enfocar();
  }
  async function sincronizarCola() {
    const S = P();
    const l = S.cola.splice(0);
    let ok = 0, mal = [];
    for (const x of l) { const r = await CIM.api.cmd('escaneo', x.datos, App.usuarioCmd()); if (r && r.ok) ok++; else mal.push(x.datos.codigo + ': ' + (r && r.titulo ? r.titulo.toLowerCase() : 'error')); }
    App.aviso(ok + ' escaneos sincronizados' + (mal.length ? '; ' + mal.length + ' con problema (' + mal.slice(0, 2).join(', ') + ')' : '') + '.', mal.length ? 'bad' : null);
    App.programar();
  }
  function codigoSimulado() {
    const S = P();
    const m = CIM.api.mundo, T = App.ahora();
    const azar = (l) => l[Math.floor(Math.random() * l.length)];
    if (S.modo === 'carga' && S.salida) {
      const s = m.fichaSalida(S.salida, T);
      const pend = s.pendientesLista.filter((x) => x.estado !== 'En incidencia' && x.estado !== 'En custodia');
      if (pend.length && Math.random() < 0.85) return azar(pend.slice(0, 15)).id;
      const otra = m.consultaPaquetes({ estado: 'EN_STAGING', fecha: 'hoy', size: 30, facetas: '0' }, T).items.filter((x) => x.salida !== s.codigo);
      return otra.length ? azar(otra).id : pend.length ? pend[0].id : null;
    }
    if (S.modo === 'contenedor' && S.contenedor) {
      const c = m.fichaCont(S.contenedor, T);
      const misma = m.consultaPaquetes({ ruta: c.ruta, estado: 'CLASIFICADO,INDUCIDO,RECIBIDO', fecha: 'hoy', size: 20, facetas: '0' }, T).items;
      if (misma.length && Math.random() < 0.85) return azar(misma).id;
      const otra = m.consultaPaquetes({ estado: 'CLASIFICADO,INDUCIDO', fecha: 'hoy', size: 20, facetas: '0' }, T).items;
      return otra.length ? azar(otra).id : misma[0] && misma[0].id;
    }
    if (S.modo === 'descarga' && S.camion) {
      const l = m.consultaPaquetes({ camion: S.camion, fecha: 'todo', size: 40, facetas: '0' }, T).items;
      return l.length ? azar(l).id : null;
    }
    if (S.modo === 'clasificar') {
      const l = m.consultaPaquetes({ estado: 'RECIBIDO,INDUCIDO', fecha: 'hoy', size: 30, facetas: '0' }, T).items;
      return l.length ? azar(l).id : azar(m.consultaPaquetes({ fecha: 'hoy', size: 30, facetas: '0' }, T).items).id;
    }
    const l = m.consultaPaquetes({ fecha: 'hoy', size: 40, facetas: '0' }, T).items;
    return l.length ? (Math.random() < 0.5 ? azar(l).trk : azar(l).id) : null;
  }

  App.vistas.pda = { titulo: 'Modo operario', permiso: 'pda.usar', render: () => '' };

  /* =================================================================
     AYUDA (cada pantalla explica para qué sirve) y atajos
     ================================================================= */
  const AYUDA = {
    inicio: 'El control del turno. Arriba, los indicadores clave; debajo, lo que dice el asistente, el flujo de paquetes por etapa (la etapa en rojo es el cuello de botella), el ritmo frente al plan, los muelles, las próximas salidas y las alertas. Todo es clicable.',
    'op-vivo': 'El centro dibujado como la nave. Verde: normal; amarillo: saturación; rojo: bloqueado; gris: inactivo. Toca una zona o un muelle para ver qué pasa.',
    'op-entradas': 'Camiones que llegan: prealerta, portería, muelle y descarga. El patio muestra los que esperan muelle; si esperan demasiado, salta una alerta.',
    'op-clasificacion': 'El sorter: velocidad, errores, pendientes y cómo va cada destino. El plan de clasificación define la salida del sorter de cada código postal.',
    'op-staging': 'Carriles de preparación de cada ruta. Si un carril supera su capacidad, se indica cuántos paquetes sobran y salta una alerta.',
    'op-salidas': 'Vehículos que salen hoy. El riesgo se calcula con los paquetes pendientes, el ritmo real de carga y el tiempo que queda.',
    'paq-db': 'Todos los paquetes con filtros avanzados. Selecciona varios para reencaminarlos, retenerlos o exportarlos. Puedes guardar filtros y elegir columnas.',
    'paq-historial': 'El historial completo del centro. Elige un día y pulsa «Reproducir» para ver cómo evolucionó hora a hora.',
    'ta-plan': 'Personas necesarias frente a presentes por zona y hora. Las propuestas de la IA se aplican con un clic: crean la tarea y la asignan.',
    'inc-abiertas': 'Incidencias pendientes, las críticas primero. Cada una sigue un flujo guiado y guarda causa, solución y tiempo de resolución.',
    'adm-reglas': 'Reglas SI… ENTONCES… que se aplican al inducir cada paquete. Puedes probarlas con un paquete real antes de activarlas.'
  };
  App.modales.ayuda = (d) => {
    const v = App.vistas[d.ruta];
    return {
      titulo: 'Ayuda · ' + (v ? v.titulo : 'Pantalla'), ancho: true,
      cuerpo: html`<p style="margin:0">${AYUDA[d.ruta] || 'Cada número y cada fila se pueden tocar para ver el detalle en el panel lateral, sin salir de la pantalla. Los colores siempre van con texto: verde normal, amarillo atención, rojo problema, azul información.'}</p>
        <div class="bloque"><span class="lbl">Atajos de teclado</span><dl class="kv">
          <dt><span class="kbd">Ctrl</span> <span class="kbd">K</span></dt><dd>Buscar cualquier cosa o ir a una pantalla</dd>
          <dt><span class="kbd">Esc</span></dt><dd>Cerrar el panel, el menú o la ventana</dd>
          <dt><span class="kbd">↑</span> <span class="kbd">↓</span></dt><dd>Con el panel abierto, pasar al elemento anterior o siguiente de la lista</dd>
          <dt>Lector de códigos</dt><dd>Dispara en cualquier pantalla: abre el paquete al instante</dd></dl></div>
        <div class="bloque"><span class="lbl">Sobre esta demostración</span><p class="muted small" style="margin:0">Centro ficticio simulado con ${U.fmtN(CIM.api.mundo.paquetes.length)} paquetes y todos sus eventos. Los cambios que hagas se guardan en este navegador${CIM.api.modo === 'servidor' ? ' y en el servidor del centro' : ''}. Puedes reiniciarla desde la banda superior.</p></div>`,
      pie: html`<button type="button" class="btn pri" data-a="cerrarModal">Entendido</button>`
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
