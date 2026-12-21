/* =====================================================================
   17-vistas-transporte-personal.js — Transporte (rutas, vehículos,
   camiones, planificación de muelles) y Personal (usuarios, turnos,
   productividad) con sus paneles y modales.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos;
  const { html, raw, cls } = U;
  const { App, ic, est, prio, medidor, kv, vacio, cabecera, card, chips, grupo, selV, busq, tabla, timeline, barras, hbars, leyenda, exportarCSV } = CIM.ui;
  const V = App.vistas;
  const mini = (...a) => CIM.vistas.mini(...a);
  const ZN = () => CIM.ia.ZONA_NOMBRE;

  /* =================================================================
     RUTAS
     ================================================================= */
  V['tr-rutas'] = {
    titulo: 'Rutas', permiso: 'transporte.ver',
    render() {
      const v = App.v();
      const T = App.T();
      let l = App.q('/rutas');
      if (v.tipo) l = l.filter((r) => r.tipo === v.tipo);
      if (v.q) { const n = U.normaliza(v.q); l = l.filter((r) => U.normaliza(r.id + ' ' + r.destino + ' ' + r.zona).includes(n)); }
      if (v.f === 'riesgo') l = l.filter((r) => r.proxima && r.proxima.riesgo && r.proxima.riesgo.prob >= 35);
      App._listaPanel = { tipo: 'ruta', ids: l.map((r) => r.id) };
      const todas = App.q('/rutas');
      return html`
      ${cabecera({ eyebrow: 'Transporte', titulo: 'Rutas', sub: 'Cada ruta con su próxima salida: vehículo, capacidad, paquetes asignados, cargados y pendientes. Desde la salida se pueden reorganizar paquetes si hay una incidencia.' })}
      <div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">
        ${mini('Rutas activas', U.fmtN(todas.length), todas.filter((r) => r.tipo === 'arrastre').length + ' de red · ' + todas.filter((r) => r.tipo === 'reparto').length + ' de reparto')}
        ${mini('Salidas hoy', U.fmtN(U.sum(todas, (r) => r.salidasHoy)))}
        ${mini('Paquetes asignados hoy', U.fmtN(U.sum(todas, (r) => r.paquetesHoy)))}
        ${mini('Próximas salidas en riesgo', U.fmtN(todas.filter((r) => r.proxima && r.proxima.riesgo && r.proxima.riesgo.prob >= 35).length), '', todas.some((r) => r.proxima && r.proxima.riesgo && r.proxima.riesgo.nivel === 'alto') ? 'bad' : '')}
      </div>
      <div class="filtros">${grupo('tipo', [['', 'Todas'], ['arrastre', 'Red (arrastres)'], ['reparto', 'Reparto']], v.tipo || '')}${chips('f', [['', 'Todas'], ['riesgo', 'Con riesgo']], v.f || '')}${busq('q', v.q, 'Ruta, destino o código postal…')}</div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'id', panel: 'ruta', filas: l, cols: [
        { t: 'Ruta', r: (r) => html`<b class="mono">${r.id}</b><span class="sub">${r.tipo === 'arrastre' ? 'Red' : 'Reparto'} · ${r.salidaSorter} · ${r.carril}</span>` },
        { t: 'Destino', cls: 'wrap', r: (r) => html`${r.destino}<span class="sub">${r.zona}</span>` },
        { t: 'Salidas hoy', cls: 'wrap', r: (r) => html`<span class="mono small">${r.horas || '—'}</span>` },
        { t: 'Vehículo', r: (r) => html`${r.vehiculoTipo}<span class="sub">${U.fmtN(r.cap)} paquetes</span>` },
        { t: 'Próxima salida', r: (r) => (r.proxima ? html`<b>${r.proxima.codigo}</b> <span class="mono">${U.hhmm(r.proxima.hora)}</span><span class="sub">${r.proxima.vehiculo}</span>` : '—') },
        { t: 'Asignados', n: 1, r: (r) => (r.proxima ? U.fmtN(r.proxima.asignados) : '—') }, { t: 'Cargados', n: 1, r: (r) => (r.proxima ? U.fmtN(r.proxima.cargados) : '—') }, { t: 'Pendientes', n: 1, r: (r) => (r.proxima ? U.fmtN(r.proxima.pendientes) : '—') },
        { t: 'Estado', r: (r) => (r.proxima ? est(CIM.vistas.tonoRiesgo(r.proxima.riesgo), CIM.vistas.txtRiesgo(r.proxima.riesgo)) : est('idle', 'Sin salidas')) }] }) })}`;
    }
  };

  /* =================================================================
     VEHÍCULOS
     ================================================================= */
  const ESTADOS_VEH = ['Disponible', 'Esperando carga', 'Cargando', 'En ruta', 'Averiado', 'Fuera de servicio'];
  V['tr-vehiculos'] = {
    titulo: 'Vehículos', permiso: 'transporte.ver',
    render() {
      const v = App.v();
      const d = App.q('/vehiculos', { estado: v.estado || '', tipo: v.tipo || '', q: v.q || '' });
      App._listaPanel = { tipo: 'vehiculo', ids: d.items.map((x) => String(x.i)) };
      return html`
      ${cabecera({ eyebrow: 'Transporte', titulo: 'Vehículos', sub: 'Flota propia de reparto y tractoras de los transportistas que cargan hoy. El estado se calcula solo con las salidas; un jefe de turno puede marcar averías o mantenimiento.', acciones: CIM.vistas.btnExp() })}
      <div class="filtros">${chips('estado', [['', 'Todos', U.sum(Object.values(d.porEstado))]].concat(ESTADOS_VEH.filter((e) => d.porEstado[e]).map((e) => [e, e, d.porEstado[e]])), v.estado || '')}</div>
      <div class="filtros">${grupo('tipo', [['', 'Todos'], ['Furgoneta', 'Furgonetas'], ['Rígido', 'Rígidos'], ['Tráiler', 'Tráileres']], v.tipo || '')}${busq('q', v.q, 'Matrícula, conductor o ruta…')}</div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'i', panel: 'vehiculo', filas: d.items, claseFila: (x) => (x.tono === 'bad' ? 'bad' : ''), cols: [
        { t: 'Matrícula', r: (x) => html`<b class="mono">${x.matricula}</b>` }, { t: 'Tipo', k: 'tipo' }, { t: 'Capacidad', n: 1, r: (x) => U.fmtN(x.cap) + ' paq.' },
        { t: 'Peso máx.', n: 1, r: (x) => U.fmtN(x.pesoMax) + ' kg' }, { t: 'Volumen', n: 1, r: (x) => U.fmtN(x.vol) + ' m³' },
        { t: 'Estado', r: (x) => html`${est(x.tono, x.estado)}${x.motivo ? html`<span class="sub">${x.motivo}</span>` : ''}` },
        { t: 'Conductor', k: 'conductor' }, { t: 'Ruta', r: (x) => html`<span class="mono">${x.rutaActual || x.ruta}</span>` },
        { t: 'Última salida', r: (x) => (x.ultimaSalida ? U.hhmm(x.ultimaSalida) + (U.startOfDay(x.ultimaSalida) !== U.startOfDay(App.T()) ? ' · ayer' : '') : '—') },
        { t: 'Empresa', k: 'empresa' }] }) })}`;
    },
    acciones: {
      exportar() {
        const d = App.q('/vehiculos', {});
        exportarCSV('vehiculos', [{ label: 'Matrícula', key: 'matricula' }, { label: 'Tipo', key: 'tipo' }, { label: 'Capacidad (paquetes)', key: 'cap' }, { label: 'Peso máx (kg)', key: 'pesoMax' }, { label: 'Volumen (m3)', key: 'vol' },
          { label: 'Estado', key: 'estado' }, { label: 'Conductor', key: 'conductor' }, { label: 'Ruta', key: 'ruta' }, { label: 'Empresa', key: 'empresa' }], d.items);
      }
    }
  };
  App.paneles.vehiculo = function (id) {
    const T = App.T();
    const m = CIM.api.mundo;
    const x = m.vehiculosLista({}, T).items.find((y) => String(y.i) === String(id) || y.matricula === id);
    if (!x) return null;
    const sal = x.propio && m.rutas.find((r) => r.id === x.ruta) ? m.salidasLista({}, T).items.filter((s) => s.vehiculo === x.matricula) : m.salidasLista({}, T).items.filter((s) => s.vehiculo === x.matricula);
    const editar = App.puede('transporte.editar') && !App.soloLectura();
    return {
      eyebrow: 'Vehículo · ' + x.tipo + ' · ' + x.empresa, titulo: x.matricula,
      sub: html`${est(x.tono, x.estado)}${x.motivo ? html`<span class="muted small">${x.motivo}</span>` : ''}`,
      acciones: editar ? html`${x.estado !== 'Averiado' ? html`<button class="btn s" data-a="modal" data-tipo="estadoVehiculo" data-datos="${JSON.stringify({ i: x.i, matricula: x.matricula, estado: 'Averiado', motivo: '' })}">Marcar avería</button>` : ''}${x.estado !== 'Fuera de servicio' ? html`<button class="btn s" data-a="modal" data-tipo="estadoVehiculo" data-datos="${JSON.stringify({ i: x.i, matricula: x.matricula, estado: 'Fuera de servicio', motivo: '' })}">Fuera de servicio</button>` : ''}${x.estado === 'Averiado' || x.estado === 'Fuera de servicio' ? html`<button class="btn s pri" data-a="vehDisponible" data-i="${x.i}">Disponible</button>` : ''}` : '',
      cuerpo: html`<div class="grid g3" style="gap:8px"><div class="caja"><span class="lbl">Capacidad</span><b class="num">${U.fmtN(x.cap)}</b><span class="muted small">paquetes</span></div><div class="caja"><span class="lbl">Peso máximo</span><b class="num">${U.fmtN(x.pesoMax)} kg</b></div><div class="caja"><span class="lbl">Volumen</span><b class="num">${U.fmtN(x.vol)} m³</b></div></div>
        <div class="bloque"><span class="lbl">Datos</span>${kv([['Matrícula', x.matricula], ['Tipo', x.tipo], ['Empresa', x.empresa + (x.propio ? ' (flota propia)' : '')], ['Conductor', x.conductor], ['Ruta habitual', x.ruta], ['Ruta actual', x.rutaActual || '—'], ['Última salida', x.ultimaSalida ? U.fechaHora(x.ultimaSalida) : '—']])}</div>
        <div class="bloque"><span class="lbl">Salidas de hoy</span>${sal.length ? html`<div class="salidas-l" style="margin:0 calc(var(--pad) * -1)">${sal.map((s) => CIM.vistas.salidaItem(s, T))}</div>` : vacio('Sin salidas hoy.')}</div>`
    };
  };
  App.modales.estadoVehiculo = (d) => ({
    titulo: d.matricula + ': ' + d.estado.toLowerCase(), form: 'estadoVehiculoOk',
    cuerpo: html`<label class="campo"><span>Motivo</span><input class="inp" data-m="motivo" value="${d.motivo}" placeholder="${d.estado === 'Averiado' ? 'p. ej. Fallo eléctrico, no arranca' : 'p. ej. Revisión de la ITV'}"></label><p class="muted small" style="margin:0">Si tiene una salida asignada, salta una alerta para asignar un vehículo de sustitución.</p>`,
    pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Guardar</button>`
  });
  App.acciones.estadoVehiculoOk = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('vehiculo.estado', { i: d.i, estado: d.estado, motivo: d.motivo }, { ok: d.matricula + ': ' + d.estado.toLowerCase() + '.' }); };
  App.acciones.vehDisponible = (d) => App.cmd('vehiculo.estado', { i: +d.i, estado: 'Disponible' }, { ok: 'Vehículo disponible.' });

  /* =================================================================
     CAMIONES (arrastres que entran y salen)
     ================================================================= */
  V['tr-camiones'] = {
    titulo: 'Camiones', permiso: 'transporte.ver',
    render() {
      const v = App.v();
      const d = App.q('/camiones', { sentido: v.sentido || '' });
      let items = d.items;
      if (v.q) { const n = U.normaliza(v.q); items = items.filter((x) => U.normaliza(x.id + ' ' + x.matricula + ' ' + x.transportista + ' ' + x.origenDestino).includes(n)); }
      return html`
      ${cabecera({ eyebrow: 'Transporte', titulo: 'Camiones', sub: 'Arrastres entre centros del día: los que llegan con mercancía y los que salen cargados. Cada uno con su precinto y su muelle.' })}
      <div class="filtros">${grupo('sentido', [['', 'Entradas y salidas'], ['Entrada', 'Entradas'], ['Salida', 'Salidas']], v.sentido || '')}${busq('q', v.q, 'Camión, matrícula, transportista…')}</div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'k', filas: items.map((x) => Object.assign({ k: x.sentido + x.id }, x)), panel: (x) => x.ref.tipo, idPanel: (x) => x.ref.id, cols: [
        { t: 'Sentido', r: (x) => html`<span class="${'etq ' + (x.sentido === 'Entrada' ? '' : 'exp')}">${x.sentido === 'Entrada' ? '↓ ENTRA' : '↑ SALE'}</span>` },
        { t: 'Camión', r: (x) => html`<b class="mono">${x.id}</b>` }, { t: 'Matrícula', r: (x) => html`<span class="mono">${x.matricula}</span>` }, { t: 'Transportista', k: 'transportista' },
        { t: 'Origen / destino', k: 'origenDestino' }, { t: 'Prevista', r: (x) => html`<span class="mono">${U.hhmm(x.hora)}</span>` }, { t: 'Real', r: (x) => (x.real ? html`<span class="mono">${U.hhmm(x.real)}</span>` : '—') },
        { t: 'Muelle', k: 'muelle' }, { t: 'Paquetes', n: 1, r: (x) => U.fmtN(x.paquetes) }, { t: 'Precinto', r: (x) => html`<span class="mono small">${x.precinto || '—'}</span>` }, { t: 'Estado', r: (x) => est(x.tono, x.estado) }] }) })}`;
    }
  };

  /* =================================================================
     PLANIFICACIÓN DE MUELLES (Gantt del día)
     ================================================================= */
  V['tr-planificacion'] = {
    titulo: 'Planificación de muelles', permiso: 'transporte.ver',
    render() {
      const v = App.v();
      const d = App.q('/planificacion/muelles');
      const T = App.T();
      const dia = d.dia;
      const ventana = v.ventana || 'turno';
      let a = dia, b = dia + U.DAY;
      if (ventana === 'turno') { const tr = CIM.api.mundo.turnoEn(T); a = Math.max(dia, tr.ini - U.HOUR); b = Math.min(dia + U.DAY, tr.fin + U.HOUR); }
      const pos = (t) => (100 * (Math.max(a, Math.min(b, t)) - a) / (b - a));
      const horas = [];
      for (let t = Math.ceil(a / U.HOUR) * U.HOUR; t <= b; t += U.HOUR) horas.push(t);
      const filas = d.filas.filter((f) => !v.tipo || f.tipo === v.tipo);
      const ocup = filas.map((f) => U.sum(f.bloques.filter((x) => x.tipo !== 'bloqueo'), (x) => Math.max(0, Math.min(b, x.fin) - Math.max(a, x.ini))) / (b - a));
      return html`
      ${cabecera({ eyebrow: 'Transporte', titulo: 'Planificación de muelles', sub: 'Ocupación de cada muelle a lo largo del día: descargas de arrastres y recogidas, cargas de salida y bloqueos. Toca un bloque para abrirlo.' })}
      <div class="filtros">${grupo('ventana', [['turno', 'Turno actual'], ['dia', 'Día completo']], ventana)}${grupo('tipo', [['', 'Todos'], ['entrada', 'Entrada'], ['salida', 'Salida']], v.tipo || '')}
        <span style="flex:1"></span>${leyenda([['Arrastre', '#44403C'], ['Recogidas', '#8B847A'], ['Carga de salida', 'var(--accent)'], ['Bloqueo', 'var(--bad)']])}</div>
      ${card({ sinPad: true, cuerpo: html`<div class="scroll-x"><div class="gantt">
        <div class="gantt-esc"><span></span><div class="marcas">${horas.map((t) => html`<span style="${'left:' + pos(t).toFixed(2) + '%'}">${U.hhmm(t)}</span>`)}</div></div>
        ${filas.map((f, k) => html`<div class="gantt-fila" data-k="${f.id}"><span class="id" title="${'Ocupación ' + Math.round(100 * ocup[k]) + ' %'}">${f.id}<small class="muted"> ${Math.round(100 * ocup[k])}%</small></span><div class="gantt-pista">
          ${f.bloques.filter((x) => x.fin > a && x.ini < b).map((x) => html`<button class="${cls('gantt-b', x.tipo, x.previsto && 'previsto')}" style="${'left:' + pos(x.ini).toFixed(2) + '%;width:' + Math.max(0.4, pos(x.fin) - pos(x.ini)).toFixed(2) + '%'}" ${x.ref ? raw('data-a="abrir" data-tipo="' + x.ref.tipo + '" data-id="' + U.esc(x.ref.id) + '"') : ''} data-tip="${x.etiqueta + ' · ' + U.hhmm(x.ini) + '–' + U.hhmm(x.fin) + (x.previsto ? ' · previsto' : '')}">${x.etiqueta}</button>`)}
          ${T > a && T < b ? html`<span class="gantt-ahora" style="${'left:' + pos(T).toFixed(2) + '%'}"></span>` : ''}</div></div>`)}
      </div></div>` })}
      <p class="muted small" style="margin:0">Los bloques atenuados son previstos. El sistema propone el muelle libre más cercano a la cola de inducción; portería lo confirma y cualquier cambio queda registrado.</p>`;
    }
  };

  /* =================================================================
     PERSONAL: USUARIOS
     ================================================================= */
  V['per-usuarios'] = {
    titulo: 'Usuarios', permiso: 'personal.ver',
    render() {
      const v = App.v();
      const d = App.q('/usuarios', { rol: v.rol || '', turno: v.turno || '', zona: v.zona || '', estado: v.estado || '', q: v.q || '' });
      App._listaPanel = { tipo: 'usuario', ids: d.items.map((u) => String(u.i)) };
      const r = d.resumen;
      return html`
      ${cabecera({ eyebrow: 'Personal', titulo: 'Usuarios', sub: 'Todas las personas con acceso al programa: plantilla propia y de ETT, con su rol, centro, zona y turno.',
        acciones: html`${CIM.vistas.btnExp()}${App.puede('usuarios.gestionar') && !App.soloLectura() ? html`<button class="btn pri" data-a="modal" data-tipo="usuario" data-datos="{}">${ic('mas', 's')}Nuevo usuario</button>` : ''}` })}
      <div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">${mini('Usuarios', U.fmtN(r.total))}${mini('Activos', U.fmtN(r.activos))}${mini('Trabajando ahora', U.fmtN(r.enTurno), 'presentes en el turno')}${mini('De ETT', U.fmtN(r.ett))}</div>
      <div class="filtros">
        ${selV('rol', [['', 'Todos los roles']].concat(D.ROLES.map((x) => [x.id, x.nombre])), v.rol || '', { s: 1, label: 'Rol' })}
        ${grupo('turno', [['', 'Todos los turnos']].concat(D.TURNOS.map((t) => [t.id, t.nombre])), v.turno || '')}
        ${selV('zona', [['', 'Todas las zonas']].concat(D.ZONAS_TRABAJO.map((z) => [z.id, z.nombre])), v.zona || '', { s: 1, label: 'Zona' })}
        ${selV('estado', [['', 'Cualquier estado'], ['Activo', 'Activos'], ['Bloqueado', 'Bloqueados'], ['Baja', 'De baja']], v.estado || '', { s: 1, label: 'Estado' })}
        ${busq('q', v.q, 'Nombre, usuario, email o ID…')}
      </div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'i', panel: 'usuario', filas: d.items, cols: [
        { t: 'Nombre', r: (u) => html`<span class="fila" style="gap:9px"><span class="avatar s">${U.iniciales(u.nombre + ' ' + u.apellidos)}</span><span><b>${u.nombre} ${u.apellidos}</b><span class="sub">${u.email}</span></span></span>` },
        { t: 'Usuario', r: (u) => html`<span class="mono">${u.usuario}</span>` }, { t: 'ID empleado', r: (u) => html`<span class="mono small">${u.emp}</span>` },
        { t: 'Rol', k: 'rolNombre' }, { t: 'Zona', k: 'zonaNombre' }, { t: 'Turno', k: 'turnoNombre' },
        { t: 'Estado', r: (u) => html`${est(u.estado === 'Activo' ? (u.presente ? 'ok' : 'neutral') : u.estado === 'Bloqueado' ? 'bad' : 'idle', u.estado === 'Activo' && u.presente ? 'Trabajando' : u.estado)}` },
        { t: 'Empresa', r: (u) => (u.empresa === 'ETT' ? html`ETT${u.fin ? html`<span class="sub">hasta ${U.fecha(u.fin)}</span>` : ''}` : 'Propia') },
        { t: 'Último acceso', r: (u) => (u.ultimoAcceso ? U.rel(u.ultimoAcceso, App.T()) : '—') }] }) })}`;
    },
    acciones: {
      exportar() {
        const d = App.q('/usuarios', {});
        exportarCSV('usuarios', [{ label: 'ID empleado', key: 'emp' }, { label: 'Nombre', key: 'nombre' }, { label: 'Apellidos', key: 'apellidos' }, { label: 'Usuario', key: 'usuario' }, { label: 'Email', key: 'email' },
          { label: 'Teléfono', key: 'telefono' }, { label: 'Rol', key: 'rolNombre' }, { label: 'Zona', key: 'zonaNombre' }, { label: 'Turno', key: 'turnoNombre' }, { label: 'Estado', key: 'estado' }, { label: 'Empresa', key: 'empresa' },
          { label: 'Alta', csv: (u) => U.fecha(u.alta) }, { label: 'Último acceso', csv: (u) => (u.ultimoAcceso ? U.fechaHora(u.ultimoAcceso) : '') }], d.items);
      }
    }
  };
  function buscarUsuario(id) {
    const m = CIM.api.mundo;
    const p = m.personal.find((x) => String(x.i) === String(id) || x.emp === id || x.usuario === id);
    return p ? m.filaUsuario(p, App.T()) : null;
  }
  App.paneles.usuario = function (id) {
    const u = buscarUsuario(id);
    if (!u) return null;
    const yo = App.S.usuario && App.S.usuario.i === u.i;
    const gest = App.puede('usuarios.gestionar') && !App.soloLectura();
    const rol = D.ROL[u.rol];
    const hab = u.habil || {};
    return {
      eyebrow: (yo ? 'Mi perfil · ' : '') + u.rolNombre + ' · ' + u.emp, titulo: u.nombre + ' ' + u.apellidos,
      sub: html`${est(u.estado === 'Activo' ? (u.presente ? 'ok' : 'neutral') : 'bad', u.estado === 'Activo' ? (u.presente ? 'Trabajando ahora' : 'Activo, fuera de turno') : u.estado)}<span class="muted small">${u.zonaNombre} · turno de ${u.turnoNombre.toLowerCase()}</span>`,
      acciones: html`${gest ? html`<button class="btn s" data-a="modal" data-tipo="usuario" data-datos="${JSON.stringify({ editar: u.i })}">Editar</button>
        ${u.estado === 'Activo' ? html`<button class="btn s" data-a="usuarioEstado" data-i="${u.i}" data-estado="Bloqueado">Bloquear acceso</button>` : html`<button class="btn s pri" data-a="usuarioEstado" data-i="${u.i}" data-estado="Activo">Reactivar</button>`}
        <button class="btn s fantasma" data-a="usuarioClave" data-nombre="${u.nombre}">Restablecer contraseña</button>` : ''}
        ${App.puede('tareas.ver_todas') ? html`<button class="btn s fantasma" data-a="usuarioTareas" data-nombre="${u.nombre + ' ' + u.apellidos.split(' ')[0]}">Ver sus tareas</button>` : ''}`,
      cuerpo: html`
        <div class="bloque"><span class="lbl">Datos personales</span>${kv([['Nombre', u.nombre], ['Apellidos', u.apellidos], ['Usuario', html`<span class="mono">${u.usuario}</span>`], ['Email', u.email], ['Teléfono', u.telefono], ['ID de empleado', u.emp], ['Empresa', u.empresa + (u.fin ? ' · contrato hasta ' + U.fecha(u.fin) : '')]])}</div>
        <div class="bloque"><span class="lbl">Trabajo</span>${kv([['Rol', u.rolNombre], ['Centros', (u.centros || []).map((c) => D.CENTROS[c] ? D.CENTROS[c].nombre : c).join(', ')], ['Zona', u.zonaNombre], ['Turno', u.turnoNombre], ['Estado', u.estado], ['Fecha de alta', U.fecha(u.alta)], ['Último acceso', u.ultimoAcceso ? U.fechaHora(u.ultimoAcceso) : '—'], ['Tarjeta', u.tarjeta], ['Terminal habitual', u.dispositivo]])}</div>
        <div class="bloque"><span class="lbl">Habilitaciones</span><div class="fila wrap">${[['prl', 'Prevención de riesgos'], ['carretilla', 'Carretilla'], ['adr', 'Mercancía peligrosa (ADR)'], ['av', 'Alto valor']].map(([k, t]) => est(hab[k] ? 'ok' : 'idle', (hab[k] ? '✓ ' : '✗ ') + t))}</div></div>
        <div class="bloque"><span class="lbl">Qué puede hacer (${rol ? rol.nombre : u.rol})</span><p class="muted small" style="margin:0">${rol ? rol.desc : ''}</p>
          <ul class="permisos-l">${D.PERMISOS.filter(([p]) => rol && rol.permisos.includes(p)).map(([, t]) => html`<li>${ic('check', 's')}${t}</li>`)}</ul></div>`
    };
  };
  App.acciones.usuarioEstado = (d) => App.cmd('usuario.editar', { i: +d.i, cambios: { estado: d.estado } }, { ok: d.estado === 'Bloqueado' ? 'Acceso bloqueado. Sus sesiones abiertas se cierran.' : 'Usuario reactivado.' });
  App.acciones.usuarioClave = (d) => App.aviso('Se ha enviado a ' + d.nombre + ' un enlace para crear una contraseña nueva (en la demostración no se envía nada).');
  App.acciones.usuarioTareas = (d) => { App.V['ta-todas'] = { estado: '', q: d.nombre }; App.ir('ta-todas'); };

  App.modales.usuario = (d) => {
    const m = CIM.api.mundo;
    if (d.editar !== undefined && !d._cargado) {
      const u = buscarUsuario(d.editar);
      Object.assign(d, { nombre: u.nombre, apellidos: u.apellidos, usuario: u.usuario, email: u.email, telefono: u.telefono, emp: u.emp, rol: u.rol, zona: u.zona, turno: u.turno, empresa: u.empresa, centros: (u.centros || []).slice(), habil: Object.assign({}, u.habil), _cargado: true, _orig: u });
    }
    if (!d.rol) Object.assign(d, { rol: 'OPERARIO', zona: 'RCP', turno: 'M', empresa: 'Propia', centros: [m.centroId], habil: { prl: true } });
    const sug = d.nombre && d.apellidos ? U.normaliza(d.nombre[0] + d.apellidos.split(' ')[0]).replace(/[^a-z]/g, '') : '';
    const edit = d.editar !== undefined;
    const rol = D.ROL[d.rol];
    return {
      titulo: edit ? 'Editar usuario' : 'Nuevo usuario', eyebrow: edit ? d.emp : 'Alta', ancho: true, form: 'usuarioOk',
      cuerpo: html`<div class="form-g">
        <label class="campo"><span>Nombre</span><input class="inp" data-m="nombre" data-vivo value="${d.nombre || ''}" required></label>
        <label class="campo"><span>Apellidos</span><input class="inp" data-m="apellidos" data-vivo value="${d.apellidos || ''}"></label>
        <label class="campo"><span>Usuario</span><input class="inp mono" data-m="usuario" value="${d.usuario || ''}" placeholder="${sug || 'p. ej. jgarcia'}" ${edit ? raw('readonly') : ''}></label>
        <label class="campo"><span>ID de empleado</span><input class="inp mono" data-m="emp" value="${d.emp || ''}" placeholder="Se genera solo si lo dejas vacío"></label>
        <label class="campo"><span>Email</span><input class="inp" type="email" data-m="email" value="${d.email || ''}" placeholder="${(d.usuario || sug || 'usuario') + '@empresa.demo'}"></label>
        <label class="campo"><span>Teléfono</span><input class="inp" data-m="telefono" value="${d.telefono || ''}"></label>
        <label class="campo"><span>Rol</span><select class="sel" data-m="rol" data-vivo>${D.ROLES.map((x) => html`<option value="${x.id}" ${d.rol === x.id ? raw('selected') : ''}>${x.nombre}</option>`)}</select><small class="muted">${rol ? rol.desc : ''}</small></label>
        <label class="campo"><span>Turno</span><select class="sel" data-m="turno">${D.TURNOS.map((t) => html`<option value="${t.id}" ${d.turno === t.id ? raw('selected') : ''}>${t.nombre} (${U.p2(t.ini)}:00–${U.p2(t.fin)}:00)</option>`)}</select></label>
        <label class="campo"><span>Zona</span><select class="sel" data-m="zona">${D.ZONAS_TRABAJO.map((z) => html`<option value="${z.id}" ${d.zona === z.id ? raw('selected') : ''}>${z.nombre}</option>`)}</select></label>
        <label class="campo"><span>Empresa</span><select class="sel" data-m="empresa" data-vivo>${['Propia', 'ETT'].map((x) => html`<option ${d.empresa === x ? raw('selected') : ''}>${x}</option>`)}</select></label>
        ${d.empresa === 'ETT' ? html`<label class="campo"><span>Fin de contrato</span><input class="inp" type="date" data-m="finTxt" value="${d.finTxt || ''}"></label>` : ''}
        <div class="campo todo"><span>Centros</span><div class="fila wrap">${Object.values(D.CENTROS).map((c) => html`<label class="chk"><input type="checkbox" ${(d.centros || []).includes(c.id) ? raw('checked') : ''} data-cambio="usuarioCentro" data-c="${c.id}">${c.nombre}</label>`)}</div></div>
        <div class="campo todo"><span>Habilitaciones</span><div class="fila wrap">${[['prl', 'Prevención de riesgos'], ['carretilla', 'Carretilla'], ['adr', 'ADR'], ['av', 'Alto valor']].map(([k, t]) => html`<label class="chk"><input type="checkbox" ${(d.habil || {})[k] ? raw('checked') : ''} data-cambio="usuarioHabil" data-k="${k}">${t}</label>`)}</div></div>
      </div>
      ${!edit ? html`<p class="muted small" style="margin:0">El usuario recibirá un enlace para crear su contraseña (mínimo 12 caracteres). Los operarios también pueden entrar con tarjeta y PIN en las terminales.</p>` : ''}`,
      pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">${edit ? 'Guardar cambios' : 'Crear usuario'}</button>`
    };
  };
  App.acciones.usuarioCentro = (d, el) => { const M = App.S.modal; const s = new Set(M.datos.centros || []); if (el.checked) s.add(d.c); else s.delete(d.c); M.datos.centros = [...s]; App.programar(); };
  App.acciones.usuarioHabil = (d, el) => { const M = App.S.modal; M.datos.habil = Object.assign({}, M.datos.habil, { [d.k]: el.checked }); App.programar(); };
  App.acciones.usuarioOk = async () => {
    const d = App.S.modal.datos;
    if (!(d.nombre || '').trim()) { App.aviso('Falta el nombre.', 'bad'); return; }
    const sug = d.nombre && d.apellidos ? U.normaliza(d.nombre[0] + d.apellidos.split(' ')[0]).replace(/[^a-z]/g, '') : '';
    if (d.editar !== undefined) {
      const o = d._orig;
      const cambios = {};
      for (const k of ['nombre', 'apellidos', 'email', 'telefono', 'rol', 'zona', 'turno', 'empresa']) if (d[k] !== o[k]) cambios[k] = d[k];
      if (JSON.stringify(d.centros) !== JSON.stringify(o.centros)) cambios.centros = d.centros;
      if (JSON.stringify(d.habil) !== JSON.stringify(o.habil)) cambios.habil = d.habil;
      App.cerrarModal();
      if (!Object.keys(cambios).length) return;
      await App.cmd('usuario.editar', { i: d.editar, cambios }, { ok: 'Cambios guardados.' });
      return;
    }
    const usuario = (d.usuario || sug).trim().toLowerCase();
    App.cerrarModal();
    const r = await App.cmd('usuario.crear', { nombre: d.nombre.trim(), apellidos: (d.apellidos || '').trim(), usuario, email: d.email || usuario + '@empresa.demo', telefono: d.telefono, emp: d.emp, rol: d.rol, zona: d.zona, turno: d.turno, empresa: d.empresa, centros: d.centros, habil: d.habil, fin: d.finTxt ? U.fromDayKey(d.finTxt) : null });
    if (r && r.ok) App.aviso('Usuario «' + usuario + '» creado.', null, { a: 'abrir', tipo: 'usuario', id: String(r.i), t: 'Ver' });
  };

  /* =================================================================
     TURNOS
     ================================================================= */
  V['per-turnos'] = {
    titulo: 'Turnos', permiso: 'personal.ver',
    render() {
      const d = App.q('/turnos');
      return html`
      ${cabecera({ eyebrow: 'Personal', titulo: 'Turnos', sub: 'Mañana, tarde y noche: quién trabaja, dónde, cuántas personas, la carga de trabajo y la productividad del equipo.' })}
      <div class="grid g3">${d.turnos.map((t) => card({ cls: t.estado === 'En curso' ? 'actual' : '', titulo: 'Turno de ' + t.nombre.toLowerCase(), icono: 'reloj', acciones: est(t.estado === 'En curso' ? 'ok' : t.estado === 'Previsto' ? 'info' : 'idle', t.estado),
        cuerpo: html`<div class="fila entre"><b class="mono" style="font-size:17px">${t.horario}</b><span class="muted small">Jefe de turno: ${t.jefe}</span></div>
          <div class="grid g3" style="gap:8px"><div class="caja"><span class="lbl">Planificados</span><b class="num">${t.plan}</b></div><div class="caja"><span class="lbl">Presentes</span><b class="num">${t.presentes === null ? '—' : t.presentes}</b></div><div class="caja"><span class="lbl">Ausencias</span><b class="num">${t.ausencias === null ? '—' : t.ausencias}</b></div></div>
          <div><div class="fila entre small"><span>Carga de trabajo</span><span class="num">${U.fmtN(t.procesados)} de ${U.fmtN(t.previsto)} previstos</span></div>${medidor(t.carga, t.estado === 'En curso' ? 'info' : 'ok')}</div>
          ${kv([['Productividad', t.productividad ? t.productividad + ' paquetes/h por persona' : '—'], ['De ETT', t.ett + ' personas']])}
          <table class="t compacta"><thead><tr><th>Zona</th><th class="n">Plan</th><th class="n">Presentes</th></tr></thead><tbody>${t.zonas.map((z) => html`<tr><td>${z.zona}</td><td class="n">${z.plan}</td><td class="${cls('n', z.presentes !== null && z.presentes < z.plan && 'rojo')}">${z.presentes === null ? '—' : z.presentes}</td></tr>`)}</tbody></table>` }))}</div>
      <div class="grid g2">
        ${card({ titulo: 'Notas de relevo', icono: 'lista', cuerpo: html`${!App.soloLectura() ? html`<form class="fila" data-form="notaTurno"><input class="inp" data-g="notaTxt" value="${App.S.notaTxt || ''}" placeholder="p. ej. M07 con la puerta lenta; vigilar descargas de Valencia"><button class="btn" type="submit">Añadir</button></form>` : ''}
          ${d.notas.length ? html`<ol class="tl">${d.notas.map((n) => html`<li><span class="h">${U.hhmm(n.t)}</span><span class="p info"></span><div class="x"><b>${n.texto}</b><div class="m"><span>${n.u}</span></div></div></li>`)}</ol>` : vacio('Sin notas. Lo que escribas aquí lo verá el turno siguiente al empezar.')}` })}
        ${card({ titulo: 'Mensaje a las terminales', icono: 'movil', cuerpo: html`<p class="muted small" style="margin:0">Aparece en las PDA de los operarios del turno (de todos o de una zona).</p>
          ${!App.soloLectura() && App.puede('tareas.asignar') ? html`<form class="col" data-form="mensajeTerminal"><select class="sel" data-g="msgZona"><option value="">Todo el turno</option>${D.ZONAS_TRABAJO.map((z) => html`<option value="${z.id}" ${App.S.msgZona === z.id ? raw('selected') : ''}>${z.nombre}</option>`)}</select>
            <input class="inp" data-g="msgTxt" value="${App.S.msgTxt || ''}" placeholder="p. ej. Pausa escalonada a las 18:00: primero zona B"><div><button class="btn pri" type="submit">Enviar</button></div></form>` : html`<span class="muted small">Tu perfil no puede enviar mensajes.</span>`}` })}
      </div>`;
    },
    acciones: {
      async notaTurno() { const t = (App.S.notaTxt || '').trim(); if (!t) return; App.S.notaTxt = ''; await App.cmd('nota.turno', { texto: t }, { ok: 'Nota guardada para el relevo.' }); },
      async mensajeTerminal() { const t = (App.S.msgTxt || '').trim(); if (!t) return; App.S.msgTxt = ''; await App.cmd('mensaje.enviar', { texto: t, zona: App.S.msgZona || '' }, { ok: 'Mensaje enviado a las terminales.' }); }
    }
  };

  /* =================================================================
     PRODUCTIVIDAD
     ================================================================= */
  V['per-productividad'] = {
    titulo: 'Productividad', permiso: 'personal.ver',
    render() {
      const v = App.v();
      const d = App.q('/productividad', { turno: v.turno || '' });
      const indiv = App.puede('personal.individual');
      const z = d.zonas.slice().sort((a, b) => (CIM.ia.PROD_STD[b.zona] ? 1 : 0) - (CIM.ia.PROD_STD[a.zona] ? 1 : 0));
      return html`
      ${cabecera({ eyebrow: 'Personal', titulo: 'Productividad', sub: 'Pensada para detectar falta de personal, mala distribución de tareas, zonas saturadas, procesos lentos y problemas de equipamiento; no para vigilar a nadie.' })}
      <div class="filtros">${grupo('turno', [['', 'Turno actual'], ['anterior', 'Turno anterior']], v.turno || '')}<span class="muted small">${d.turno.etiqueta} · ${U.fmtD(d.horas, 1)} h analizadas</span></div>
      ${card({ titulo: 'Qué está pasando', icono: 'ia', cuerpo: html`<div class="col">${d.senales.map((s) => html`<div class="fila" style="align-items:flex-start;gap:10px">${est(s.tono, s.tono === 'warn' ? 'Personal' : s.tono === 'info' ? 'Equipo' : 'OK')}<span>${s.texto}</span></div>`)}</div>` })}
      ${card({ titulo: 'Por zona', icono: 'zona', sinPad: true, cuerpo: tabla({ clave: 'zona', filas: z, cols: [
        { t: 'Zona', r: (x) => html`<b>${x.nombre}</b>` }, { t: 'Personas', n: 1, k: 'personas' }, { t: 'Paquetes', n: 1, r: (x) => U.fmtN(x.paquetes) },
        { t: 'Paquetes/h por persona', n: 1, r: (x) => U.fmtN(x.porPersona) }, { t: 'Estándar', n: 1, r: (x) => (x.estandar ? U.fmtN(x.estandar) : '—') },
        { t: 'Frente al estándar', w: '220px', r: (x) => (x.estandar ? html`<div class="fila">${medidor(100 * x.porPersona / x.estandar, x.porPersona >= x.estandar * 0.9 ? 'ok' : x.porPersona >= x.estandar * 0.7 ? 'warn' : 'bad', 100 * 0.9)}<span class="num small nowrap">${Math.round(100 * x.porPersona / x.estandar)} %</span></div>` : '—') }] }) })}
      ${indiv ? card({ titulo: 'Por operario', icono: 'personal', sinPad: true, acciones: html`<span class="muted small">Visible solo para responsables. Úsalo para formación y reparto, nunca como ranking público.</span>`,
        cuerpo: tabla({ clave: 'i', panel: 'usuario', filas: d.operarios, alto: '480px', cols: [
          { t: 'Operario', r: (o) => html`<b>${o.nombre}</b>` }, { t: 'Zona', k: 'zonaNombre' }, { t: 'Paquetes', n: 1, r: (o) => U.fmtN(o.paquetes) }, { t: 'Paquetes/h', n: 1, r: (o) => U.fmtN(o.porHora) },
          { t: 'Tiempo activo', n: 1, r: (o) => Math.floor(o.activo) + 'h' + U.p2(Math.round((o.activo % 1) * 60)) }] }) })
        : card({ cuerpo: html`<div class="fila" style="gap:10px">${ic('candado')}<span class="muted">Las métricas individuales solo las ve el responsable de operaciones. Aquí ves los datos por zona, que son los que sirven para organizar el turno.</span></div>` })}`;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
