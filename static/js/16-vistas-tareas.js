/* =====================================================================
   16-vistas-tareas.js — Tareas (mis tareas, todas, planificación) e
   Incidencias (abiertas, historial, análisis) con sus paneles y modales.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos;
  const { html, raw, cls } = U;
  const { App, ic, est, prio, medidor, kv, vacio, cabecera, card, chips, grupo, selV, busq, tabla, timeline, barras, lineas, hbars, leyenda, exportarCSV } = CIM.ui;
  const V = App.vistas;
  const ZN = () => CIM.ia.ZONA_NOMBRE;
  const mini = (...a) => CIM.vistas.mini(...a);
  const TONO_TAREA = { Pendiente: 'neutral', 'En curso': 'info', Bloqueada: 'warn', Completada: 'ok', Cancelada: 'idle' };
  const COLOR_PRIO = { 'Crítica': 'var(--bad)', Alta: '#EA7A1A', Media: 'var(--warn)', Baja: 'var(--ok)' };

  function tareaItem(t, T) {
    const restante = t.limite - T;
    return html`<button class="tarea-i" data-a="abrir" data-tipo="tarea" data-id="${t.id}" data-k="${t.id}">
      <span class="pr" style="${'background:' + COLOR_PRIO[t.prioridad]}" title="${'Prioridad ' + t.prioridad}"></span>
      <span style="min-width:0"><b>${t.titulo}</b><span class="m">${prio(t.prioridad)}<span>${ic('mapa', 's')} ${(ZN()[t.zona] || t.ubicacion)}</span>${t.origen === 'IA' || t.origen === 'Revisor' ? html`<span class="etq ia">${t.origen === 'Revisor' ? 'Revisor' : 'IA'}</span>` : ''}</span></span>
      <span class="der">${est(TONO_TAREA[t.estado], t.estado)}<span class="${cls('mono small', t.vencida && 'rojo')}">${t.estado === 'Completada' ? 'hecha' : t.vencida ? 'vencida hace ' + U.dur(-restante) : 'límite ' + U.hhmm(t.limite)}</span></span>
    </button>`;
  }
  CIM.vistas.tareaItem = tareaItem;

  /* =================================================================
     MIS TAREAS
     ================================================================= */
  V['ta-mias'] = {
    titulo: 'Mis tareas', permiso: 'tareas.ver_propias',
    render() {
      const v = App.v();
      const T = App.T();
      const u = App.S.usuario;
      const d = App.q('/tareas', { usuario: u.i, estado: v.estado || 'abiertas' });
      App._listaPanel = { tipo: 'tarea', ids: d.items.map((t) => t.id) };
      const urg = d.items.filter((t) => t.prioridad === 'Crítica' || t.prioridad === 'Alta').length;
      return html`
      ${cabecera({ eyebrow: 'Tareas', titulo: 'Mis tareas', sub: 'Lo que tienes asignado, ordenado por lo más urgente. Cada tarea indica dónde, para cuándo y qué hacer.',
        acciones: html`${App.puede('pda.usar') ? html`<button class="btn" data-a="ir" data-ruta="pda">${ic('movil', 's')}Abrir en modo terminal</button>` : ''}${App.puede('tareas.asignar') && !App.soloLectura() ? html`<button class="btn pri" data-a="modal" data-tipo="tarea" data-datos="{}">${ic('mas', 's')}Nueva tarea</button>` : ''}` })}
      <div class="filtros">${chips('estado', [['abiertas', 'Abiertas'], ['En curso', 'En curso'], ['Completada', 'Completadas']], v.estado || 'abiertas')}${urg ? est('bad', urg + ' urgentes') : ''}</div>
      ${d.items.length ? card({ sinPad: true, cuerpo: html`<div class="tareas-l">${d.items.map((t) => tareaItem(t, T))}</div>` })
        : card({ cuerpo: html`${vacio(App.puede('tareas.ver_todas') ? 'No tienes tareas asignadas a tu nombre. Como ' + D.ROL[u.rol].nombre.toLowerCase() + ', las tareas del turno están en «Todas».' : 'No tienes tareas pendientes. ¡Buen trabajo!', 'check')}${App.puede('tareas.ver_todas') ? html`<div style="text-align:center"><button class="btn" data-a="ir" data-ruta="ta-todas">Ver todas las tareas del turno</button></div>` : ''}` })}`;
    }
  };

  /* =================================================================
     TODAS LAS TAREAS
     ================================================================= */
  V['ta-todas'] = {
    titulo: 'Todas las tareas', permiso: 'tareas.ver_todas',
    render() {
      const v = App.v();
      const T = App.T();
      const d = App.q('/tareas', { estado: v.estado || 'abiertas', tipo: v.tipo || '', zona: v.zona || '', origen: v.origen || '', q: v.q || '', size: 300 });
      let items = d.items;
      if (v.estado === 'vencidas') items = App.q('/tareas', { estado: 'abiertas', tipo: v.tipo || '', zona: v.zona || '', origen: v.origen || '', q: v.q || '', size: 300 }).items.filter((t) => t.vencida);
      App._listaPanel = { tipo: 'tarea', ids: items.map((t) => t.id) };
      const r = d.resumen;
      return html`
      ${cabecera({ eyebrow: 'Tareas', titulo: 'Todas las tareas', sub: 'El programa no solo registra: dice qué hay que hacer. Las tareas se generan solas (descargas, movimientos, cargas, incidencias y controles) y se pueden crear a mano o aceptar las que propone la IA.',
        acciones: html`${App.puede('informes.exportar') ? html`<button class="btn" data-a="exportar">${ic('descarga', 's')}Exportar</button>` : ''}${App.puede('tareas.asignar') && !App.soloLectura() ? html`<button class="btn pri" data-a="modal" data-tipo="tarea" data-datos="{}">${ic('mas', 's')}Nueva tarea</button>` : ''}` })}
      <div class="kpis" style="grid-template-columns:repeat(5,minmax(0,1fr))">
        ${mini('Pendientes', U.fmtN(r.pendientes))}${mini('En curso', U.fmtN(r.enCurso))}${mini('Vencidas', U.fmtN(r.vencidas), 'fuera de su hora límite', r.vencidas ? 'bad' : '')}
        ${mini('Completadas en el turno', U.fmtN(r.completadasTurno))}${mini('Propuestas por la IA', U.fmtN(r.ia), 'aplicadas hoy')}
      </div>
      <div class="filtros">
        ${chips('estado', [['abiertas', 'Abiertas'], ['Pendiente', 'Pendientes'], ['En curso', 'En curso'], ['vencidas', 'Vencidas'], ['Completada', 'Completadas'], ['', 'Todas']], v.estado === undefined ? 'abiertas' : v.estado)}
        ${selV('tipo', [['', 'Todos los tipos'], ['Descarga', 'Descarga'], ['Movimiento', 'Movimiento'], ['Carga', 'Carga'], ['Incidencia', 'Incidencia'], ['Control', 'Control'], ['IA', 'Propuesta por la IA'], ['Manual', 'Manual']], v.tipo || '', { s: 1, label: 'Tipo' })}
        ${selV('zona', [['', 'Todas las zonas']].concat(D.ZONAS_TRABAJO.map((z) => [z.id, z.nombre])), v.zona || '', { s: 1, label: 'Zona' })}
        ${busq('q', v.q, 'Tarea, ubicación o persona…')}
      </div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'id', panel: 'tarea', filas: items, claseFila: (t) => (t.vencida ? 'bad' : t.prioridad === 'Crítica' ? 'warn' : ''), cols: [
        { t: 'Prioridad', r: (t) => prio(t.prioridad) },
        { t: 'Tarea', cls: 'wrap', r: (t) => html`<b>${t.titulo}</b>${t.origen === 'IA' || t.origen === 'Revisor' ? html` <span class="etq ia">${t.origen === 'Revisor' ? 'Revisor' : 'IA'}</span>` : ''}<span class="sub">${t.tipo}</span>` },
        { t: 'Zona', r: (t) => (ZN()[t.zona] || t.ubicacion) },
        { t: 'Responsables', cls: 'wrap', r: (t) => (t.responsablesNombres.length ? t.responsablesNombres.join(', ') : html`<span class="rojo">Sin asignar</span>`) },
        { t: 'Límite', r: (t) => html`<span class="${cls('mono', t.vencida && 'rojo')}">${U.hhmm(t.limite)}</span>` },
        { t: 'Estado', r: (t) => est(TONO_TAREA[t.estado], t.estado) }] }) })}`;
    },
    acciones: {
      exportar() {
        const v = App.v();
        const d = App.q('/tareas', { estado: v.estado || 'abiertas', tipo: v.tipo || '', zona: v.zona || '', q: v.q || '', size: 1000 });
        exportarCSV('tareas', [{ label: 'ID', key: 'id' }, { label: 'Tarea', key: 'titulo' }, { label: 'Tipo', key: 'tipo' }, { label: 'Prioridad', key: 'prioridad' }, { label: 'Estado', key: 'estado' },
          { label: 'Ubicación', key: 'ubicacion' }, { label: 'Responsables', csv: (t) => t.responsablesNombres.join(', ') }, { label: 'Límite', csv: (t) => U.fechaHora(t.limite) }, { label: 'Origen', key: 'origen' }], d.items);
      }
    }
  };

  /* =================================================================
     PLANIFICACIÓN DE PERSONAL Y ASIGNACIÓN AUTOMÁTICA
     ================================================================= */
  V['ta-plan'] = {
    titulo: 'Planificación de tareas', permiso: 'tareas.ver_todas',
    render() {
      const T = App.T();
      const d = App.q('/tareas/plan');
      const ia = App.q('/ia');
      const carga = CIM.api.mundo.cargaZonas(T).filter((z) => z.demanda !== null);
      const hAhora = d.ahora;
      return html`
      ${cabecera({ eyebrow: 'Tareas', titulo: 'Planificación', sub: 'Personas necesarias por zona y hora (según el volumen y la productividad estándar) frente a las presentes. La IA propone movimientos y, al aplicarlos, crea la tarea y la asigna al personal disponible.' })}
      ${card({ titulo: 'Asignación automática: propuestas de la IA', icono: 'ia', cuerpo: ia.recomendaciones.length ? html`<div class="col">${ia.recomendaciones.map((r) => html`<div class="caja" style="flex-direction:row;gap:14px;align-items:center;flex-wrap:wrap" data-k="${r.id}">
          <span style="flex:1;min-width:240px"><b style="font-family:var(--f-body);font-size:14.5px">${r.texto}</b><span class="muted small" style="display:block;margin-top:3px">${r.motivo}</span></span>
          <span class="fila wrap small" style="gap:10px"><span>${prio(r.tarea.prioridad)}</span><span>Zona <b>${ZN()[r.tarea.zona] || r.tarea.zona}</b></span><span>Operarios <b>${r.tarea.operarios}</b></span><span>Tiempo <b>${r.tarea.estimado} min</b></span></span>
          ${App.puede('tareas.asignar') && !App.soloLectura() ? html`<button class="btn s pri" data-a="aplicarRec" data-id="${r.id}">${ic('check', 's')}Aplicar y asignar</button>` : ''}</div>`)}</div>` : vacio('Ahora mismo no hay nada que reorganizar: el personal cubre la carga prevista.', 'check') })}
      ${card({ titulo: 'Carga de la próxima hora por zona', icono: 'personal', sinPad: true, cuerpo: tabla({ clave: 'id', filas: carga, cols: [
        { t: 'Zona', r: (z) => html`<b>${ZN()[z.id]}</b>` }, { t: 'Paquetes previstos', n: 1, r: (z) => U.fmtN(z.demanda) }, { t: 'Necesarios', n: 1, k: 'necesarios' }, { t: 'Presentes', n: 1, k: 'presentes' },
        { t: 'Carga', w: '220px', r: (z) => html`<div class="fila">${medidor(Math.min(100, 100 * z.necesarios / Math.max(1, z.presentes)), z.margen < 0 ? 'bad' : z.margen === 0 ? 'warn' : 'ok')}<span class="num small nowrap">${z.ocupacion} %</span></div>` },
        { t: 'Estado', r: (z) => (z.margen < 0 ? est('bad', 'Faltan ' + -z.margen) : z.margen === 0 ? est('warn', 'Justo') : est('ok', 'Margen ' + z.margen)) }] }) })}
      ${card({ titulo: 'Personas necesarias frente a presentes, hora a hora', icono: 'calendario', acciones: html`<div class="leyenda"><span><i style="background:var(--ok-bg);border:1px solid var(--ok)"></i>Cubierto</span><span><i style="background:var(--warn-bg);border:1px solid var(--warn)"></i>Justo</span><span><i style="background:var(--bad-bg);border:1px solid var(--bad)"></i>Faltan</span></div>`,
        cuerpo: html`<div class="scroll-x"><table class="t plan-p"><thead><tr><th>Zona</th>${d.filas[0].horas.map((h) => html`<th class="${cls('n', h.h === hAhora && 'ahora')}">${U.p2(h.h)}</th>`)}</tr></thead>
          <tbody>${d.filas.map((f) => html`<tr><td><b>${f.nombre}</b></td>${f.horas.map((h) => { const dif = h.presentes - h.necesarios; const c = dif < 0 ? 'bad' : dif === 0 ? 'warn' : 'ok'; return html`<td class="${cls('n celda', c, h.h === hAhora && 'ahora')}" title="${U.p2(h.h) + ':00 · ' + U.fmtN(h.demanda) + ' paquetes · ' + h.necesarios + ' necesarios · ' + h.presentes + ' presentes'}">${h.necesarios}<small>/${h.presentes}</small></td>`; })}</tr>`)}</tbody></table></div>
          <p class="muted small" style="margin:0">Cada celda: personas necesarias / presentes. Las necesarias salen del volumen real de esa hora dividido por la productividad estándar de la zona.</p>` })}`;
    }
  };

  /* panel de tarea */
  App.paneles.tarea = function (id) {
    const T = App.T();
    const m = CIM.api.mundo;
    const t = m.tareas(T, { horas: 14 }).find((x) => x.id === id);
    if (!t) return null;
    const u = App.S.usuario;
    const mia = (t.responsables || []).includes(u.i);
    const puede = !App.soloLectura() && (mia || App.puede('tareas.asignar'));
    const abierta = t.estado !== 'Completada' && t.estado !== 'Cancelada';
    const refBtn = t.ref ? (t.ref.tipo === 'vista' ? html`<button class="btn s" data-a="ir" data-ruta="${t.ref.id}">Ir a la pantalla</button>` : html`<button class="btn s" data-a="abrir" data-tipo="${t.ref.tipo}" data-id="${t.ref.id}">Ver ${({ camion: 'camión', contenedor: 'contenedor', salida: 'salida', incidencia: 'incidencia' })[t.ref.tipo] || 'detalle'}</button>`) : '';
    return {
      eyebrow: 'Tarea · ' + t.tipo + (t.origen === 'Revisor' ? ' · puesta por el agente revisor' : t.origen === 'IA' ? ' · propuesta por la IA' : t.origen === 'Manual' ? ' · creada a mano' : ' · generada por el sistema'), titulo: t.titulo,
      sub: html`${est(TONO_TAREA[t.estado], t.estado === 'Bloqueada' && t.bloqueoPor ? 'No puede ahora · ' + t.bloqueoPor : t.estado)}${prio(t.prioridad)}${t.vencida ? est('bad', 'Vencida') : ''}`,
      acciones: html`${puede && t.estado === 'Pendiente' ? html`<button class="btn s pri" data-a="tareaEstado" data-id="${t.id}" data-estado="En curso">${ic('play', 's')}Empezar</button>` : ''}
        ${puede && abierta && t.estado !== 'Pendiente' ? html`<button class="btn s pri" data-a="tareaEstado" data-id="${t.id}" data-estado="Completada">${ic('check', 's')}Completar</button>` : ''}
        ${puede && t.estado === 'Bloqueada' ? html`<button class="btn s" data-a="tareaEstado" data-id="${t.id}" data-estado="Pendiente">Volver a pendiente</button>` : ''}
        ${puede && abierta && t.estado !== 'Bloqueada' ? html`<button class="btn s" data-a="tareaEstado" data-id="${t.id}" data-estado="Bloqueada">Bloqueada</button>` : ''}
        ${App.puede('tareas.asignar') && !App.soloLectura() && abierta ? html`<button class="btn s" data-a="modal" data-tipo="asignarTarea" data-datos="${JSON.stringify({ id: t.id, zona: t.zona, responsables: t.responsables || [] })}">${ic('personal', 's')}Asignar</button>` : ''}
        ${App.puede('tareas.asignar') && !App.soloLectura() && abierta && t.origen !== 'Sistema' ? html`<button class="btn s fantasma" data-a="tareaEstado" data-id="${t.id}" data-estado="Cancelada">Cancelar</button>` : ''}${refBtn}`,
      cuerpo: html`
        <div class="dos"><div class="caja"><span class="lbl">Zona</span><b>${(ZN()[t.zona] || t.ubicacion)}</b></div>
          <div class="caja"><span class="lbl">Para cuándo</span><b>${U.hhmm(t.limite)}</b><span class="${cls('small', t.vencida ? 'rojo' : 'muted')}">${t.vencida ? 'Vencida hace ' + U.dur(T - t.limite) : abierta ? 'Quedan ' + U.dur(t.limite - T) : t.estado}</span></div></div>
        <div class="bloque"><span class="lbl">Detalle</span>${kv([['Responsables', t.responsablesNombres.length ? t.responsablesNombres.join(', ') : 'Sin asignar'], ['Prioridad', prio(t.prioridad)], ['Estado', t.estado], ['Creada', U.fechaHora(t.creada) + (t.creadaPor ? ' por ' + t.creadaPor : '')], ['Inicio previsto', U.hhmm(t.inicio)], ['Hora límite', U.hhmm(t.limite)],
          ['Operarios recomendados', t.operarios], ['Evidencia', t.evidencia || 'No necesaria'], ['Origen', t.origen]])}</div>
        ${t.evidencia && abierta && puede ? html`<div class="bloque"><span class="lbl">Evidencia</span><div class="fila wrap"><button class="btn s" data-a="tareaEvidencia" data-id="${t.id}">${ic('foto', 's')}${t.evidencia.includes('Foto') ? 'Hacer foto' : t.evidencia.includes('Escaneo') ? 'Escanear' : 'Adjuntar'}</button><span class="muted small">Desde la terminal o el móvil se adjunta con la cámara.</span></div></div>` : ''}`
    };
  };
  App.acciones.tareaEstado = (d) => App.cmd('tarea.estado', { id: d.id, estado: d.estado }, { ok: 'Tarea ' + d.estado.toLowerCase() + '.' });
  App.acciones.tareaEvidencia = (d) => App.cmd('tarea.estado', { id: d.id, estado: 'En curso' }, { ok: 'Evidencia adjuntada (simulada en la demostración).' });

  function candidatos(zona) {
    const m = CIM.api.mundo, T = App.ahora();
    const l = m.personal.filter((p) => p.rol === 'OPERARIO').map((p) => m.filaUsuario(p, T)).filter((u) => u.presente);
    return l.sort((a, b) => (b.zona === zona) - (a.zona === zona) || a.apellidos.localeCompare(b.apellidos));
  }
  App.modales.asignarTarea = (d) => {
    const l = candidatos(d.zona);
    const sel = new Set((d.responsables || []).map(Number));
    return {
      titulo: 'Asignar la tarea', form: 'asignarTareaOk',
      cuerpo: html`<p class="muted small" style="margin:0">Personal presente en el turno. Primero, los de la zona de la tarea.</p>
        <div class="lista-chk">${l.map((u) => html`<label class="chk"><input type="checkbox" ${sel.has(u.i) ? raw('checked') : ''} data-cambio="selResp" data-i="${u.i}"><span>${u.nombre} ${u.apellidos}</span><span class="muted small">${u.zonaNombre}</span></label>`)}</div>`,
      pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Asignar ${sel.size || ''}</button>`
    };
  };
  App.acciones.selResp = (d, el) => {
    const M = App.S.modal; if (!M) return;
    const s = new Set((M.datos.responsables || []).map(Number));
    if (el.checked) s.add(+d.i); else s.delete(+d.i);
    M.datos.responsables = [...s];
    App.programar();
  };
  App.acciones.asignarTareaOk = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('tarea.asignar', { id: d.id, responsables: d.responsables }, { ok: 'Tarea asignada.' }); };

  /* modal: nueva tarea */
  App.modales.tarea = (d) => {
    if (d.zona === undefined) d.zona = '';
    if (!d.prioridad) d.prioridad = 'Media';
    if (!d.responsables) d.responsables = [];
    const l = d.zona ? candidatos(d.zona).slice(0, 40) : [];
    const sel = new Set(d.responsables.map(Number));
    return {
      titulo: 'Nueva tarea', ancho: true, form: 'tareaOk',
      cuerpo: html`<div class="form-g">
        <label class="campo todo"><span>Qué hay que hacer</span><input class="inp" data-m="titulo" value="${d.titulo || ''}" placeholder="p. ej. Mover jaula J-32 al carril A-04" required></label>
        <label class="campo"><span>Zona</span><select class="sel" data-m="zona" data-vivo>${[['', 'Elige una zona…']].concat(D.ZONAS_TRABAJO.map((z) => [z.id, z.nombre])).map(([k, t]) => html`<option value="${k}" ${d.zona === k ? raw('selected') : ''}>${t}</option>`)}</select></label>
        <label class="campo"><span>Prioridad</span><select class="sel" data-m="prioridad">${D.PRIORIDADES.map((p) => html`<option ${d.prioridad === p ? raw('selected') : ''}>${p}</option>`)}</select></label>
        <label class="campo"><span>Evidencia</span><select class="sel" data-m="evidencia">${['', 'Foto', 'Escaneo SSCC', 'Firma'].map((x) => html`<option value="${x}" ${d.evidencia === x ? raw('selected') : ''}>${x || 'No necesaria'}</option>`)}</select></label>
        <div class="campo todo"><span>Responsables ${sel.size ? '(' + sel.size + ')' : ''}</span>${d.zona ? html`<div class="lista-chk">${l.map((u) => html`<label class="chk"><input type="checkbox" ${sel.has(u.i) ? raw('checked') : ''} data-cambio="selResp" data-i="${u.i}"><span>${u.nombre} ${u.apellidos}</span><span class="muted small">${u.zonaNombre}</span></label>`)}</div>` : html`<span class="muted small">Elige primero la zona para ver quién está disponible.</span>`}</div>
      </div>`,
      pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Crear tarea</button>`
    };
  };
  App.acciones.tareaOk = async () => {
    const d = App.S.modal.datos;
    if (!(d.titulo || '').trim()) { App.aviso('Escribe qué hay que hacer.', 'bad'); return; }
    App.cerrarModal();
    const r = await App.cmd('tarea.crear', { titulo: d.titulo.trim(), tipo: 'Manual', zona: d.zona, prioridad: d.prioridad, evidencia: d.evidencia, responsables: d.responsables, origen: 'Manual' });
    if (r && r.ok) App.aviso('Tarea creada' + (d.responsables.length ? ' y asignada.' : '. Sin responsables todavía.'), null, { a: 'abrir', tipo: 'tarea', id: r.id, t: 'Ver' });
  };

  /* =================================================================
     INCIDENCIAS
     ================================================================= */
  const TONO_INC = { Abierta: 'bad', 'En curso': 'warn', Investigando: 'info', Resuelta: 'ok', Cerrada: 'idle' };
  CIM.vistas.TONO_INC = TONO_INC;
  V['inc-abiertas'] = {
    titulo: 'Incidencias abiertas', permiso: 'incidencias.reportar',
    render() {
      const v = App.v();
      const T = App.T();
      const d = App.q('/incidencias', { estado: 'abiertas', tipo: v.tipo || '', prioridad: v.prioridad || '', q: v.q || '', dias: 2 });
      App._listaPanel = { tipo: 'incidencia', ids: d.items.map((i) => i.id) };
      const r = d.resumen;
      const tipos = Object.entries(r.porTipo).sort((a, b) => b[1] - a[1]);
      return html`
      ${cabecera({ eyebrow: 'Incidencias', titulo: 'Abiertas', sub: 'Cada incidencia guarda qué pasó, cuándo, dónde, quién, la causa, la solución y el tiempo de resolución. Las más urgentes, arriba.',
        acciones: App.puede('incidencias.reportar') && !App.soloLectura() ? html`<button class="btn pri" data-a="modal" data-tipo="incidencia" data-datos="{}">${ic('mas', 's')}Nueva incidencia</button>` : '' })}
      <div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">
        ${mini('Abiertas', U.fmtN(r.abiertas))}${mini('Críticas', U.fmtN(r.criticas), '', r.criticas ? 'bad' : '')}${mini('Fuera de plazo', U.fmtN(r.vencidas), 'superan su tiempo objetivo', r.vencidas ? 'bad' : '')}
        ${mini('Registradas hoy', U.fmtN(App.q('/incidencias', { dias: '0' }).total))}
      </div>
      <div class="filtros">${chips('tipo', [['', 'Todos los tipos', r.abiertas]].concat(tipos.map(([k, n]) => [k, D.TIPO_INC[k].nombre, n])), v.tipo || '')}</div>
      <div class="filtros">${grupo('prioridad', [['', 'Todas']].concat(D.PRIORIDADES.map((p) => [p, p])), v.prioridad || '')}${busq('q', v.q, 'ID, paquete, camión o texto…')}</div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'id', panel: 'incidencia', filas: d.items, claseFila: (i) => (i.prioridad === 'Crítica' ? 'bad' : i.vencida ? 'warn' : ''), vacio: 'No hay incidencias abiertas con estos filtros.', cols: [
        { t: 'ID', r: (i) => html`<b class="mono">${i.id}</b>` },
        { t: 'Tipo', cls: 'wrap', r: (i) => html`<b>${i.tipoNombre}</b><span class="sub">${i.paquete ? 'Paquete ' + i.paquete : i.camion ? 'Camión ' + i.camion : i.salida ? 'Salida ' + i.salida : i.descripcion}</span>` },
        { t: 'Prioridad', r: (i) => prio(i.prioridad) }, { t: 'Estado', r: (i) => est(TONO_INC[i.estado], i.estado) },
        { t: 'Dónde', k: 'zonaNombre' }, { t: 'Asignada a', k: 'asignado' },
        { t: 'Abierta', r: (i) => html`<span class="mono">${U.hhmm(i.t)}</span><span class="${cls('sub', i.vencida && 'rojo')}">hace ${U.dur(i.edad)}</span>` },
        { t: 'Fotos', n: 1, r: (i) => (i.fotos ? html`${ic('foto', 's')} ${i.fotos}` : '—') }] }) })}`;
    }
  };
  V['inc-historial'] = {
    titulo: 'Historial de incidencias', permiso: 'incidencias.reportar',
    render() {
      const v = App.v();
      const d = App.q('/incidencias', { dias: v.dias || 7, estado: v.estado || '', tipo: v.tipo || '', q: v.q || '', size: 400 });
      App._listaPanel = { tipo: 'incidencia', ids: d.items.map((i) => i.id) };
      return html`
      ${cabecera({ eyebrow: 'Incidencias', titulo: 'Historial', sub: 'Todas las incidencias con su ciclo completo: qué pasó → cuándo → dónde → quién → causa → solución → tiempo de resolución.', acciones: CIM.vistas.btnExp() })}
      <div class="filtros">${grupo('dias', [['1', 'Hoy y ayer'], ['7', '7 días'], ['30', '30 días']], String(v.dias || 7))}
        ${chips('estado', [['', 'Todas'], ['abiertas', 'Abiertas'], ['cerradas', 'Resueltas']], v.estado || '')}
        ${selV('tipo', [['', 'Todos los tipos']].concat(D.TIPOS_INCIDENCIA.map((t) => [t.id, t.nombre])), v.tipo || '', { s: 1, label: 'Tipo' })}${busq('q', v.q, 'Buscar…')}</div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'id', panel: 'incidencia', filas: d.items, alto: '70vh', cols: [
        { t: 'ID', r: (i) => html`<span class="mono">${i.id}</span>` }, { t: 'Qué pasó', cls: 'wrap', r: (i) => html`<b>${i.tipoNombre}</b><span class="sub">${i.paquete || i.camion || i.salida || ''}</span>` },
        { t: 'Cuándo', r: (i) => html`${U.fechaCorta(i.t)} <span class="mono">${U.hhmm(i.t)}</span>` }, { t: 'Dónde', k: 'zonaNombre' }, { t: 'Quién', k: 'reporta' },
        { t: 'Causa', cls: 'wrap', r: (i) => i.causa || '—' }, { t: 'Solución', cls: 'wrap', r: (i) => i.solucion || '—' },
        { t: 'Resolución', n: 1, r: (i) => (i.resuelta ? U.dur(i.edad) : est(TONO_INC[i.estado], i.estado)) }] }) })}`;
    },
    acciones: {
      exportar() {
        const v = App.v();
        const d = App.q('/incidencias', { dias: v.dias || 7, estado: v.estado || '', tipo: v.tipo || '', q: v.q || '', size: 5000 });
        exportarCSV('incidencias', [{ label: 'ID', key: 'id' }, { label: 'Tipo', key: 'tipoNombre' }, { label: 'Prioridad', key: 'prioridad' }, { label: 'Estado', key: 'estado' }, { label: 'Cuándo', csv: (i) => U.fechaHora(i.t) },
          { label: 'Dónde', key: 'zonaNombre' }, { label: 'Quién', key: 'reporta' }, { label: 'Paquete', key: 'paquete' }, { label: 'Camión', key: 'camion' }, { label: 'Causa', key: 'causa' }, { label: 'Solución', key: 'solucion' },
          { label: 'Minutos hasta resolver', csv: (i) => (i.resuelta ? Math.round(i.edad / 60000) : '') }], d.items);
      }
    }
  };
  V['inc-analisis'] = {
    titulo: 'Análisis de incidencias', permiso: 'incidencias.gestionar',
    render() {
      const v = App.v();
      const dias = v.dias || 7;
      const a = App.q('/incidencias/analisis', { dias });
      const tot = Math.max(1, a.total);
      const top = a.porTipo[0];
      const pico = a.porHora.indexOf(Math.max(...a.porHora));
      return html`
      ${cabecera({ eyebrow: 'Incidencias', titulo: 'Análisis', sub: 'De dónde vienen los problemas: por tipo, zona, origen, cliente y hora. Sirve para atacar la causa, no solo el síntoma.' })}
      <div class="filtros">${grupo('dias', [['1', 'Hoy'], ['7', '7 días'], ['30', '30 días']], String(dias))}</div>
      <div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">
        ${mini('Incidencias', U.fmtN(a.total), 'desde el ' + U.fecha(a.desde))}${mini('Tipo más frecuente', top ? top[0] : '—', top ? Math.round(100 * top[1] / tot) + ' % del total' : '')}
        ${mini('Franja con más incidencias', U.p2(pico) + ':00–' + U.p2((pico + 1) % 24) + ':00', U.fmtN(a.porHora[pico]) + ' incidencias')}${mini('Más lenta de resolver', a.tiempos[0] ? a.tiempos[0][0] : '—', a.tiempos[0] ? a.tiempos[0][1] + ' min de media' : '')}
      </div>
      <div class="grid g2">
        ${card({ titulo: 'Por tipo', icono: 'incidencia', cuerpo: hbars(a.porTipo.slice(0, 10).map(([t, n], k) => ({ t, v: n, hl: k === 0, etq: U.fmtN(n) + ' · ' + Math.round(100 * n / tot) + ' %' }))) })}
        ${card({ titulo: 'Por franja horaria', icono: 'reloj', cuerpo: barras(a.porHora.map((n, h) => ({ x: U.p2(h), v: n, hl: h === pico, tip: U.p2(h) + ':00 · ' + n + ' incidencias' })), { h: 200, titulo: 'Incidencias por hora', maxEtiquetas: 12 }) })}
        ${card({ titulo: 'Por zona', icono: 'zona', cuerpo: hbars(a.porZona.map(([t, n], k) => ({ t, v: n, hl: k === 0 }))) })}
        ${card({ titulo: 'Tiempo medio de resolución', icono: 'reloj', cuerpo: hbars(a.tiempos.map(([t, n], k) => ({ t, v: n, hl: k === 0, etq: n + ' min' }))) })}
        ${card({ titulo: 'Por centro de origen', icono: 'camion', cuerpo: hbars(a.porOrigen.map(([t, n]) => ({ t, v: n }))) })}
        ${card({ titulo: 'Por cliente', icono: 'usuario', cuerpo: hbars(a.porCliente.map(([t, n]) => ({ t, v: n }))) })}
      </div>
      ${card({ titulo: 'Tendencia de los últimos 14 días', icono: 'analitica', cuerpo: lineas([{ nombre: 'Incidencias', valores: a.tendencia.map((x) => x.n), area: true }], a.tendencia.map((x) => x.fecha.slice(8) + '/' + x.fecha.slice(5, 7)), { h: 200, titulo: 'Incidencias por día', frac: 1 }) })}`;
    }
  };

  /* panel de incidencia: flujo guiado */
  App.paneles.incidencia = function (id) {
    const T = App.T();
    const f = App.q('/incidencias/' + id);
    if (!f) return null;
    const gest = App.puede('incidencias.gestionar') && !App.soloLectura();
    const tiempoObj = { 'Crítica': 15, Alta: 45, Media: 120, Baja: 240 }[f.prioridad];
    return {
      eyebrow: 'Incidencia · ' + (f.auto ? 'detectada por el sistema' : 'reportada por ' + f.reporta), titulo: f.id + ' · ' + f.tipoNombre,
      sub: html`${est(TONO_INC[f.estado], f.estado)}${prio(f.prioridad)}${f.vencida ? est('bad', 'Fuera de plazo') : ''}`,
      acciones: html`${gest && !f.resuelta ? html`<button class="btn s pri" data-a="modal" data-tipo="resolverInc" data-datos="${JSON.stringify({ id: f.id, causa: '', solucion: '', accion: f.paquete ? 'devolver' : '', cerrar: false, paquete: f.paquete })}">${ic('check', 's')}Resolver</button>
          <button class="btn s" data-a="modal" data-tipo="asignarInc" data-datos="${JSON.stringify({ id: f.id, asignado: '' })}">Asignar</button>
          ${f.estado !== 'Investigando' ? html`<button class="btn s" data-a="incEstado" data-id="${f.id}" data-estado="Investigando">Investigando</button>` : ''}` : ''}
        ${f.paquete ? html`<button class="btn s" data-a="abrir" data-tipo="paquete" data-id="${f.paquete}">${ic('paquete', 's')}${f.paquete}</button>` : ''}${f.salidaId ? html`<button class="btn s" data-a="abrir" data-tipo="salida" data-id="${f.salidaId}">${ic('ruta', 's')}${f.salida}</button>` : ''}${f.camion && !f.paquete ? html`<button class="btn s" data-a="abrir" data-tipo="camion" data-id="${f.camion}">${ic('camion', 's')}Camión ${f.camion}</button>` : ''}`,
      cuerpo: html`
        <div class="ciclo">${[['Qué pasó', f.que || f.tipoNombre], ['Cuándo', U.fechaHora(f.cuando)], ['Dónde', f.donde], ['Quién', f.quien], ['Causa', f.causa || (f.resuelta ? '—' : 'Por determinar')], ['Solución', f.solucion || (f.resuelta ? '—' : 'Pendiente')], ['Tiempo de resolución', f.resuelta ? U.dur(f.edad) : 'Abierta hace ' + U.dur(f.edad) + ' · objetivo ' + tiempoObj + ' min']].map(([k, v2], i) => html`<div class="${cls('c', (i < 4 || f.resuelta) && 'hecho')}"><span class="lbl">${k}</span><span>${v2}</span></div>`)}</div>
        <div class="bloque"><span class="lbl">Pasos a seguir</span><div class="col" style="gap:6px">${f.pasos.map((p, k) => html`<label class="chk caja" style="flex-direction:row;padding:9px 12px"><input type="checkbox" ${p.hecho ? raw('checked') : ''} ${p.hecho || !gest || f.resuelta ? raw('disabled') : ''} data-cambio="incPaso" data-id="${f.id}" data-paso="${k}"><span>${k + 1}. ${p.texto}</span></label>`)}</div></div>
        <div class="bloque"><span class="lbl">Evidencias</span><div class="fotos">${Array.from({ length: f.fotos }, (_, i) => html`<div class="foto" title="Foto adjunta">${ic('foto')}<span>Foto ${i + 1}</span><small>${f.zonaNombre} · ${U.hhmm(f.t + i * 40000)}</small></div>`)}${!App.soloLectura() && !f.resuelta ? html`<button class="foto mas" data-a="incFoto" data-id="${f.id}">${ic('mas')}<span>Añadir foto</span></button>` : ''}${!f.fotos && (App.soloLectura() || f.resuelta) ? html`<span class="muted small">Sin fotos</span>` : ''}</div></div>
        <div class="bloque"><span class="lbl">Actividad</span>${timeline(f.acciones.slice().reverse().map((a) => ({ t: a.t, nombre: a.texto, actor: a.u, tono: a.fin ? 'ok' : a.comentario ? 'info' : '' })))}
          ${!App.soloLectura() && !f.resuelta ? html`<form class="fila" data-form="incComentar" data-id="${f.id}"><input class="inp" data-g="incComentarioTxt" value="${App.S.incComentarioTxt || ''}" placeholder="Añadir un comentario…"><button class="btn" type="submit">Comentar</button></form>` : ''}</div>
        <div class="bloque"><span class="lbl">Datos</span>${kv([['Tipo', f.tipoNombre], ['Prioridad', f.prioridad], ['Asignada a', f.asignado], ['Zona', f.zonaNombre], ['Paquete', f.paquete], ['Camión', f.camion], ['Salida', f.salida], ['Origen', f.origen], ['Cliente', f.cliente], ['Descripción', f.descripcion], ['Incidencias parecidas en 6 h', f.relacionadas ? f.relacionadas : null]])}</div>`
    };
  };
  App.acciones.incPaso = (d) => App.cmd('incidencia.paso', { id: d.id, paso: +d.paso });
  App.acciones.incEstado = (d) => App.cmd('incidencia.estado', { id: d.id, estado: d.estado }, { ok: 'Estado: ' + d.estado + '.' });
  App.acciones.incFoto = (d) => App.cmd('incidencia.comentario', { id: d.id, texto: 'Foto adjuntada', foto: true }, { ok: 'Foto añadida (simulada en la demostración).' });
  App.acciones.incComentar = async (d, el) => {
    const t = (App.S.incComentarioTxt || '').trim();
    if (!t) return;
    App.S.incComentarioTxt = '';
    await App.cmd('incidencia.comentario', { id: el.dataset.id, texto: t });
  };
  App.modales.asignarInc = (d) => {
    const m = CIM.api.mundo, T = App.ahora();
    const l = m.personal.map((p) => m.filaUsuario(p, T)).filter((u) => u.presente && (u.rol !== 'OPERARIO' || u.zona === 'INC'));
    return {
      titulo: 'Asignar ' + d.id, form: 'asignarIncOk',
      cuerpo: html`<label class="campo"><span>Responsable</span><select class="sel" data-m="asignado"><option value="">Elige…</option><option value="Equipo de incidencias">Equipo de incidencias</option>${l.map((u) => html`<option value="${u.nombre + ' ' + u.apellidos}" ${d.asignado === u.nombre + ' ' + u.apellidos ? raw('selected') : ''}>${u.nombre} ${u.apellidos} · ${u.rolNombre}</option>`)}</select></label>`,
      pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Asignar</button>`
    };
  };
  App.acciones.asignarIncOk = async () => { const d = App.S.modal.datos; if (!d.asignado) return; App.cerrarModal(); await App.cmd('incidencia.asignar', { id: d.id, asignado: d.asignado }, { ok: 'Asignada a ' + d.asignado + '.' }); };
  App.modales.resolverInc = (d) => ({
    titulo: 'Resolver ' + d.id, form: 'resolverIncOk',
    cuerpo: html`<label class="campo"><span>Causa</span><input class="inp" data-m="causa" value="${d.causa}" placeholder="p. ej. Etiqueta mojada en el transporte"></label>
      <label class="campo"><span>Solución</span><input class="inp" data-m="solucion" value="${d.solucion}" placeholder="p. ej. Reetiquetado y devuelto al flujo"></label>
      ${d.paquete ? html`<label class="campo"><span>Qué se hace con el paquete</span><select class="sel" data-m="accion">${[['devolver', 'Devolver al flujo (vuelve a clasificación)'], ['custodia', 'Retener en custodia'], ['devolver_remitente', 'Devolver al remitente']].map(([k, t]) => html`<option value="${k}" ${d.accion === k ? raw('selected') : ''}>${t}</option>`)}</select></label>` : ''}
      <label class="chk"><input type="checkbox" data-m="cerrar" ${d.cerrar ? raw('checked') : ''}>Cerrar definitivamente (no se espera más información)</label>`,
    pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Resolver</button>`
  });
  App.acciones.resolverIncOk = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('incidencia.resolver', { id: d.id, causa: d.causa, solucion: d.solucion || 'Resuelta', accion: d.accion, cerrar: d.cerrar }, { ok: d.id + ' resuelta.' }); };

  /* modal: nueva incidencia */
  App.modales.incidencia = (d) => {
    const m = CIM.api.mundo;
    if (!d._init) { d._init = true; d.zonaFija = !!d.zona; }
    if (!d.tipo) d.tipo = 'DAN';
    const ti = D.TIPO_INC[d.tipo];
    if (!d.prioridad || d._tipo !== d.tipo) { d.prioridad = ti.prioridad; if (!d.zonaFija) d.zona = ti.zona === 'STG' ? 'STG' : ti.zona; d._tipo = d.tipo; }
    if (d.fotos === undefined) d.fotos = 0;
    const pq = d.paquete ? m.buscarPaquete(String(d.paquete).trim()) : null;
    return {
      titulo: 'Nueva incidencia', ancho: true, form: 'incidenciaOk',
      cuerpo: html`<div class="form-g">
        <label class="campo"><span>Tipo</span><select class="sel" data-m="tipo" data-vivo>${D.TIPOS_INCIDENCIA.map((t) => html`<option value="${t.id}" ${d.tipo === t.id ? raw('selected') : ''}>${t.nombre}</option>`)}</select></label>
        <label class="campo"><span>Prioridad</span><select class="sel" data-m="prioridad">${D.PRIORIDADES.map((p) => html`<option ${d.prioridad === p ? raw('selected') : ''}>${p}</option>`)}</select></label>
        ${ti.ambito === 'paquete' ? html`<label class="campo todo"><span>Paquete (escanea o escribe)</span><input class="inp mono" data-m="paquete" data-vivo value="${d.paquete || ''}" placeholder="PK-… o número de seguimiento">${d.paquete ? html`<small class="${pq ? 'muted' : 'rojo'}">${pq ? 'Encontrado: ' + m.idPaq(pq) + ' · ' + m.filaPaquete(pq, App.T()).estadoNombre : 'No encontrado: se registrará como paquete sin datos'}</small>` : ''}</label>` : ''}
        ${ti.ambito === 'camion' ? html`<label class="campo"><span>Camión</span><input class="inp mono" data-m="camion" value="${d.camion || ''}" placeholder="p. ej. ${m.camiones[0].id}"></label>` : ''}
        ${ti.ambito === 'vehiculo' ? html`<label class="campo"><span>Salida</span><select class="sel" data-m="salida"><option value="">Elige…</option>${m.salidasLista({ proximas: '1', n: 30 }, App.T()).items.map((s) => html`<option value="${s.id}" ${d.salida === s.id ? raw('selected') : ''}>${s.codigo} · ${U.hhmm(s.hora)} · ${s.vehiculo}</option>`)}</select></label>` : ''}
        ${ti.ambito === 'muelle' ? html`<label class="campo"><span>Muelle</span><select class="sel" data-m="muelle"><option value="">Elige…</option>${m.muellesEntrada.concat(m.muellesSalida).map((x) => html`<option value="${x.id}" ${d.muelle === x.id ? raw('selected') : ''}>${x.id} · ${x.tipo}</option>`)}</select></label>` : ''}
        <label class="campo"><span>Zona</span><select class="sel" data-m="zona">${D.ZONAS_TRABAJO.concat([{ id: 'ADR', nombre: 'Mercancía peligrosa' }]).map((z) => html`<option value="${z.id}" ${d.zona === z.id ? raw('selected') : ''}>${z.nombre}</option>`)}</select></label>
        <label class="campo todo"><span>Qué ha pasado</span><textarea class="inp" rows="3" data-m="descripcion" placeholder="Describe lo que ves">${d.descripcion || ''}</textarea></label>
        <div class="campo todo"><span>Fotos</span><div class="fotos">${Array.from({ length: d.fotos }, (_, i) => html`<div class="foto">${ic('foto')}<span>Foto ${i + 1}</span></div>`)}<button type="button" class="foto mas" data-a="incFotoNueva">${ic('mas')}<span>Añadir foto</span></button></div></div>
        <div class="todo muted small">Pasos que seguirá: ${ti.pasos.join(' → ')}</div>
      </div>`,
      pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Registrar incidencia</button>`
    };
  };
  App.acciones.incFotoNueva = () => { const M = App.S.modal; if (M) { M.datos.fotos = (M.datos.fotos || 0) + 1; App.programar(); } };
  App.acciones.incidenciaOk = async () => {
    const d = App.S.modal.datos;
    App.cerrarModal();
    const r = await App.cmd('incidencia.crear', { tipo: d.tipo, prioridad: d.prioridad, paquete: d.paquete || undefined, camion: d.camion || undefined, salida: d.salida || undefined, muelle: d.muelle || undefined, zona: d.zona, descripcion: d.descripcion || '', fotos: d.fotos, reporta: App.S.usuario.i });
    if (r && r.ok) App.aviso('Incidencia ' + r.id + ' registrada.', null, { a: 'abrir', tipo: 'incidencia', id: r.id, t: 'Abrir' });
  };
})(typeof window !== 'undefined' ? window : globalThis);
