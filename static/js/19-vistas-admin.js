/* =====================================================================
   19-vistas-admin.js — Administración: centro, zonas y muelles, motor de
   reglas, integraciones y API, usuarios y permisos, auditoría y sistema.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos;
  const { html, raw, cls } = U;
  const { App, ic, est, medidor, kv, vacio, cabecera, card, chips, grupo, selV, busq, tabla, timeline, exportarCSV } = CIM.ui;
  const V = App.vistas;
  const mini = (...a) => CIM.vistas.mini(...a);
  const editar = () => App.puede('admin.editar') && !App.soloLectura();

  /* =================================================================
     CENTRO
     ================================================================= */
  V['adm-centro'] = {
    titulo: 'Centro', permiso: 'admin.ver',
    render() {
      const T = App.T();
      const s = App.q('/sistema');
      const c = s.centro;
      const aj = (s.ajustes && s.ajustes.centro) || {};
      const red = App.q('/red');
      return html`
      ${cabecera({ eyebrow: 'Administración', titulo: 'Centro', sub: 'Datos del centro, capacidad, muelles y horarios. Cada empresa trabaja de una manera: casi todo se configura sin programar.',
        acciones: editar() ? html`<button class="btn pri" data-a="modal" data-tipo="editarCentro" data-datos="${JSON.stringify({ nombre: aj.nombre || c.nombre, direccion: aj.direccion || c.direccion, horario: aj.horario || '24 horas · 7 días', capacidad: aj.capacidad || '' })}">Editar datos</button>` : '' })}
      <div class="grid g2">
        ${card({ titulo: aj.nombre || c.nombre, icono: 'muelle', cuerpo: kv([['Código', c.codigo], ['Tipo', c.tipo], ['Dirección', aj.direccion || c.direccion], ['Superficie', U.fmtN(c.superficie) + ' m²'], ['Zona horaria', c.tz], ['Horario', aj.horario || '24 horas · 7 días'], ['Turnos', D.TURNOS.map((t) => t.nombre + ' ' + U.p2(t.ini) + '–' + U.p2(t.fin)).join(' · ')]]) })}
        ${card({ titulo: 'Capacidad', icono: 'operacion', cuerpo: html`${kv([['Sorter', c.sorter], ['Líneas de inducción', c.lineas + ' · ' + c.ritmoLinea + ' paquetes/min por línea'], ['Capacidad nominal', U.fmtN(c.lineas * c.ritmoLinea * 60) + ' paquetes/hora'], ['Salidas del sorter', c.salidasSorter + ' (+ rechazo y desbordamiento)'], ['Muelles', c.muellesEntrada + ' de entrada · ' + c.muellesSalida + ' de salida'], ['Rutas', c.rutas], ['Volumen diario previsto', U.fmtN(D.CENTROS[c.id].volumen) + ' paquetes'], ['Capacidad máxima declarada', aj.capacidad ? U.fmtN(+aj.capacidad) + ' paquetes/día' : null]])}` })}
      </div>
      ${card({ titulo: 'Centros de la empresa', icono: 'red', sinPad: true, cuerpo: tabla({ clave: 'id', filas: red.centros, cols: [
        { t: 'Centro', r: (x) => html`<b>${x.nombre}</b><span class="sub">${D.CENTROS[x.id].codigo} · ${x.ciudad}</span>` }, { t: 'Tipo', k: 'tipo' },
        { t: 'Muelles', r: (x) => D.CENTROS[x.id].muellesEntrada + ' + ' + D.CENTROS[x.id].muellesSalida }, { t: 'Volumen diario', n: 1, r: (x) => U.fmtN(D.CENTROS[x.id].volumen) },
        { t: 'Estado', r: (x) => est(x.tono, x.activo ? 'Abierto ahora' : 'Operativo') }] }) })}`;
    }
  };
  App.modales.editarCentro = (d) => ({
    titulo: 'Editar el centro', form: 'editarCentroOk', ancho: true,
    cuerpo: html`<div class="form-g"><label class="campo todo"><span>Nombre</span><input class="inp" data-m="nombre" value="${d.nombre}"></label>
      <label class="campo todo"><span>Dirección</span><input class="inp" data-m="direccion" value="${d.direccion}"></label>
      <label class="campo"><span>Horario</span><input class="inp" data-m="horario" value="${d.horario}"></label>
      <label class="campo"><span>Capacidad máxima (paquetes/día)</span><input class="inp" type="number" data-m="capacidad" value="${d.capacidad}"></label></div>`,
    pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Guardar</button>`
  });
  App.acciones.editarCentroOk = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('ajustes.guardar', { clave: 'centro', valor: { nombre: d.nombre, direccion: d.direccion, horario: d.horario, capacidad: d.capacidad } }, { ok: 'Datos del centro guardados.' }); };

  /* =================================================================
     ZONAS Y MUELLES
     ================================================================= */
  V['adm-zonas'] = {
    titulo: 'Zonas', permiso: 'admin.ver',
    render() {
      const T = App.T();
      const vv = App.q('/operacion/vivo');
      const pers = {};
      vv.personal.zonas.forEach((z) => (pers[z.id] = z));
      const tipoZ = { PAT: 'Recepción', RCP: 'Recepción', IND: 'Clasificación', CLS: 'Clasificación', CON: 'Clasificación', STA: 'Staging', STB: 'Staging', EXP: 'Expedición', INC: 'Control', CUS: 'Control', AV: 'Restringida', ADR: 'Restringida' };
      return html`
      ${cabecera({ eyebrow: 'Administración', titulo: 'Zonas y muelles', sub: 'Recepción, clasificación, staging y expedición; los muelles con su tipo, capacidad y estado; los carriles de cada ruta.' })}
      ${card({ titulo: 'Zonas', icono: 'zona', sinPad: true, cuerpo: tabla({ clave: 'id', panel: 'zona', filas: vv.zonas, cols: [
        { t: 'Zona', r: (z) => html`<b>${z.nombre}</b><span class="sub mono">${z.id}</span>` }, { t: 'Tipo', r: (z) => tipoZ[z.id] || '—' },
        { t: 'Capacidad', n: 1, r: (z) => U.fmtN(z.capacidad) + (z.id === 'PAT' ? ' camiones' : ' paquetes') }, { t: 'Ocupación ahora', w: '200px', r: (z) => html`<div class="fila">${medidor(z.ocupacion, z.tono === 'idle' ? '' : z.tono)}<span class="num small nowrap">${z.ocupacion} %</span></div>` },
        { t: 'Personal', r: (z) => (pers[z.id] ? pers[z.id].presentes + ' / ' + pers[z.id].plan : '—') }, { t: 'Estado', r: (z) => est(z.tono, z.estado) }] }) })}
      ${card({ titulo: 'Muelles', icono: 'muelle', sinPad: true, cuerpo: tabla({ clave: 'id', panel: 'muelle', filas: vv.muelles, cols: [
        { t: 'Muelle', r: (m) => html`<b class="mono">${m.id}</b>` }, { t: 'Tipo', r: (m) => (m.tipo === 'entrada' ? 'Entrada (descarga)' : 'Salida (carga)') },
        { t: 'Capacidad', r: (m) => (m.tipo === 'entrada' ? 'Tráiler · cinta extensible' : 'Tráiler · rampa niveladora') }, { t: 'Estado', r: (m) => est(m.tono, m.estado) }, { t: 'Ahora', r: (m) => (m.camion ? 'Camión ' + m.camion : m.codigo || m.motivo || '—') }] }) })}
      ${card({ titulo: 'Carriles de staging por ruta', icono: 'ruta', sinPad: true, cuerpo: tabla({ clave: 'ruta', panel: 'ruta', filas: vv.staging, alto: '420px', cols: [
        { t: 'Carril', r: (x) => html`<b class="mono">${x.carril}</b>` }, { t: 'Zona', r: (x) => (x.tipo === 'arrastre' ? 'A · red' : 'B · reparto') }, { t: 'Ruta', k: 'ruta' }, { t: 'Destino', cls: 'wrap', k: 'destino' }, { t: 'Capacidad', n: 1, r: (x) => U.fmtN(x.capacidad) }] }) })}`;
    }
  };

  /* =================================================================
     MOTOR DE REGLAS
     ================================================================= */
  const OPS = ['=', '≠', '>', '<', 'empieza'];
  function valoresCampo(campo) {
    const m = CIM.api.mundo;
    if (campo === 'destino') return [...new Set(m.rutas.filter((r) => r.tipo === 'arrastre').map((r) => r.dest))].map((n) => [n, D.NODOS[n].nombre]);
    if (campo === 'servicio') return D.SERVICIOS.map((s) => [s.id, s.nombre]);
    if (campo === 'cliente') return D.CLIENTES.map((c) => [c.id, c.nombre]);
    if (campo === 'manipulacion') return D.MANIP_INFO.map((x) => [x.id, x.nombre]);
    return null;
  }
  const ACCIONES_REGLA = { prioridad: 'Prioridad', zona: 'Zona', ruta: 'Ruta', aviso: 'Aviso en la terminal', retener: 'Retener en custodia' };
  function textoCond(c, campos) {
    const vals = valoresCampo(c.campo);
    const v = vals ? (vals.find((x) => x[0] === c.valor) || [0, c.valor])[1] : c.valor;
    return (campos[c.campo] || c.campo) + ' ' + c.op + ' ' + v;
  }
  V['adm-reglas'] = {
    titulo: 'Reglas', permiso: 'admin.ver',
    render() {
      const d = App.q('/reglas');
      return html`
      ${cabecera({ eyebrow: 'Administración', titulo: 'Motor de reglas', sub: 'En lugar de programar cada caso, el centro define reglas: SI se cumplen unas condiciones, ENTONCES se aplican unas acciones. Se evalúan en orden al inducir cada paquete.',
        acciones: editar() ? html`<button class="btn pri" data-a="modal" data-tipo="regla" data-datos="${JSON.stringify({ nombre: '', activa: true, si: [{ campo: 'destino', op: '=', valor: '' }], entonces: [{ campo: 'prioridad', valor: 'Alta' }] })}">${ic('mas', 's')}Nueva regla</button>` : '' })}
      <div class="col">${d.reglas.map((r) => html`<section class="${cls('card regla', !r.activa && 'inactiva')}" data-k="${r.id}">
        <div class="card-cab"><h2><span class="mono muted small">${r.id}</span> ${r.nombre}</h2><div class="fila wrap">${est(r.activa ? 'ok' : 'idle', r.activa ? 'Activa' : 'Inactiva')}<span class="muted small">${r.activa ? U.fmtN(r.afectadosHoy) + ' paquetes hoy' : ''}</span>
          ${editar() ? html`<button class="${cls('interruptor', r.activa && 'on')}" data-a="reglaActiva" data-id="${r.id}" aria-label="${r.activa ? 'Desactivar' : 'Activar'}" aria-pressed="${r.activa ? 'true' : 'false'}"></button><button class="btn s" data-a="modal" data-tipo="regla" data-datos="${JSON.stringify(r)}">Editar</button>` : ''}</div></div>
        <div class="card-c"><div class="regla-g">
          <div><span class="lbl">Si</span>${r.si.map((c, i) => html`<div class="cond">${i ? html`<span class="y">y</span>` : ''}${textoCond(c, d.campos)}</div>`)}</div>
          <span class="flecha-r">${ic('flecha')}</span>
          <div><span class="lbl">Entonces</span>${r.entonces.map((a) => html`<div class="cond acc">${ACCIONES_REGLA[a.campo] || a.campo} = <b>${a.valor}</b></div>`)}</div>
        </div><div class="muted small">Creada por ${r.autor} el ${U.fecha(r.creada)}${r.editor ? ' · editada por ' + r.editor : ''}</div></div></section>`)}</div>
      ${card({ titulo: 'Probar una regla con un paquete real', icono: 'escaner', cuerpo: html`<div class="fila wrap"><select class="sel s" data-g="probarRegla" style="max-width:340px">${d.reglas.map((r) => html`<option value="${r.id}" ${App.S.probarRegla === r.id ? raw('selected') : ''}>${r.id} · ${r.nombre}</option>`)}</select>
          <input class="inp s mono" data-g="probarPaq" value="${App.S.probarPaq || ''}" placeholder="Código de paquete" style="max-width:220px"><button class="btn s" data-a="probarRegla">Probar</button><button class="btn s fantasma" data-a="probarAzar">Paquete al azar</button></div>
        ${App.S.probarRes ? (App.S.probarRes.error ? html`<div class="est bad" style="height:auto;padding:8px">${App.S.probarRes.error}</div>` : html`<div class="caja"><b>${App.S.probarRes.paquete}: ${App.S.probarRes.cumple ? 'cumple la regla' : 'no cumple la regla'}</b>
          <table class="t compacta"><thead><tr><th>Condición</th><th>Esperado</th><th>Valor del paquete</th></tr></thead><tbody>${App.S.probarRes.valores.map((x) => html`<tr><td>${x.campo}</td><td>${x.esperado}</td><td>${x.real}</td></tr>`)}</tbody></table>
          ${App.S.probarRes.cumple ? html`<div class="small">Se aplicaría: ${App.S.probarRes.acciones.map((a) => (ACCIONES_REGLA[a.campo] || a.campo) + ' = ' + a.valor).join(' · ')}</div>` : ''}</div>`) : ''}` })}`;
    },
    acciones: {
      probarRegla() {
        const d = App.q('/reglas');
        const r = d.reglas.find((x) => x.id === (App.S.probarRegla || d.reglas[0].id));
        App.S.probarRes = CIM.api.post('/reglas/probar', { paquete: (App.S.probarPaq || '').trim(), regla: r });
        App.programar();
      },
      probarAzar() {
        const m = CIM.api.mundo;
        const d = App.q('/reglas');
        const r = d.reglas.find((x) => x.id === (App.S.probarRegla || d.reglas[0].id));
        let p = null;
        for (let k = 0; k < 4000; k++) { const x = m.paquetes[(k * 7919 + Date.now() % 997) % m.paquetes.length]; if (x.tInd && m.cumpleRegla(r, x)) { p = x; break; } }
        p = p || m.paquetes[(Date.now() % m.paquetes.length)];
        App.S.probarPaq = m.idPaq(p);
        App.acciones.probarRegla();
      }
    }
  };
  App.acciones.reglaActiva = async (d) => { const r = CIM.api.mundo.extra.reglas.find((x) => x.id === d.id); if (!r) return; await App.cmd('regla.guardar', { regla: Object.assign({}, r, { activa: !r.activa }) }, { ok: 'Regla ' + d.id + (r.activa ? ' desactivada.' : ' activada.') }); };
  App.modales.regla = (d) => {
    const campos = CIM.api.mundo.reglasLista(App.T()).campos;
    return {
      titulo: d.id ? 'Editar regla ' + d.id : 'Nueva regla', form: 'reglaOk', ancho: true,
      cuerpo: html`<label class="campo"><span>Nombre</span><input class="inp" data-m="nombre" value="${d.nombre}" placeholder="p. ej. Express a Madrid con prioridad alta"></label>
        <div class="bloque"><span class="lbl">Si (todas se cumplen)</span>${d.si.map((c, i) => { const vals = valoresCampo(c.campo); return html`<div class="fila wrap regla-ed">
          <select class="sel s" data-cambio="reglaCampo" data-lado="si" data-i="${i}" data-k="campo">${Object.entries(campos).map(([k, t]) => html`<option value="${k}" ${c.campo === k ? raw('selected') : ''}>${t}</option>`)}</select>
          <select class="sel s" data-cambio="reglaCampo" data-lado="si" data-i="${i}" data-k="op" style="width:110px">${OPS.map((o) => html`<option ${c.op === o ? raw('selected') : ''}>${o}</option>`)}</select>
          ${vals ? html`<select class="sel s" data-cambio="reglaCampo" data-lado="si" data-i="${i}" data-k="valor"><option value="">Elige…</option>${vals.map(([k, t]) => html`<option value="${k}" ${c.valor === k ? raw('selected') : ''}>${t}</option>`)}</select>` : html`<input class="inp s" data-cambio="reglaCampo" data-lado="si" data-i="${i}" data-k="valor" value="${c.valor}" placeholder="${c.campo === 'peso' ? 'kg' : 'valor'}">`}
          ${d.si.length > 1 ? html`<button type="button" class="btn icono xs fantasma" data-a="reglaQuitar" data-lado="si" data-i="${i}" aria-label="Quitar">${ic('x', 's')}</button>` : ''}</div>`; })}
          <div><button type="button" class="btn s fantasma" data-a="reglaAnadir" data-lado="si">${ic('mas', 's')}Añadir condición</button></div></div>
        <div class="bloque"><span class="lbl">Entonces</span>${d.entonces.map((a, i) => html`<div class="fila wrap regla-ed">
          <select class="sel s" data-cambio="reglaCampo" data-lado="entonces" data-i="${i}" data-k="campo">${Object.entries(ACCIONES_REGLA).map(([k, t]) => html`<option value="${k}" ${a.campo === k ? raw('selected') : ''}>${t}</option>`)}</select>
          ${a.campo === 'prioridad' ? html`<select class="sel s" data-cambio="reglaCampo" data-lado="entonces" data-i="${i}" data-k="valor">${D.PRIORIDADES.map((p) => html`<option ${a.valor === p ? raw('selected') : ''}>${p}</option>`)}</select>`
            : a.campo === 'ruta' ? html`<select class="sel s" data-cambio="reglaCampo" data-lado="entonces" data-i="${i}" data-k="valor">${CIM.api.mundo.rutas.map((r) => html`<option value="${r.id}" ${a.valor === r.id ? raw('selected') : ''}>${r.id}</option>`)}</select>`
            : html`<input class="inp s" data-cambio="reglaCampo" data-lado="entonces" data-i="${i}" data-k="valor" value="${a.valor}" placeholder="valor">`}
          ${d.entonces.length > 1 ? html`<button type="button" class="btn icono xs fantasma" data-a="reglaQuitar" data-lado="entonces" data-i="${i}" aria-label="Quitar">${ic('x', 's')}</button>` : ''}</div>`)}
          <div><button type="button" class="btn s fantasma" data-a="reglaAnadir" data-lado="entonces">${ic('mas', 's')}Añadir acción</button></div></div>
        <label class="chk"><input type="checkbox" data-m="activa" ${d.activa ? raw('checked') : ''}>Activa</label>`,
      pie: html`${d.id ? html`<button type="button" class="btn peligro" data-a="reglaBorrar" style="margin-right:auto">Archivar</button>` : ''}<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Guardar regla</button>`
    };
  };
  App.acciones.reglaCampo = (d, el) => { const M = App.S.modal; const x = M.datos[d.lado][+d.i]; x[d.k] = el.value; if (d.k === 'campo') { x.valor = d.lado === 'entonces' && el.value === 'prioridad' ? 'Alta' : ''; if (x.op === undefined && d.lado === 'si') x.op = '='; } App.programar(); };
  App.acciones.reglaAnadir = (d) => { const M = App.S.modal; M.datos[d.lado].push(d.lado === 'si' ? { campo: 'servicio', op: '=', valor: '' } : { campo: 'aviso', valor: '' }); App.programar(); };
  App.acciones.reglaQuitar = (d) => { const M = App.S.modal; M.datos[d.lado].splice(+d.i, 1); App.programar(); };
  App.acciones.reglaBorrar = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('regla.borrar', { id: d.id }, { ok: 'Regla archivada. Su historial se conserva.' }); };
  App.acciones.reglaOk = async () => {
    const d = App.S.modal.datos;
    if (!(d.nombre || '').trim() || d.si.some((c) => c.valor === '')) { App.aviso('Pon un nombre y completa todas las condiciones.', 'bad'); return; }
    App.cerrarModal();
    const regla = { nombre: d.nombre.trim(), activa: !!d.activa, si: d.si, entonces: d.entonces.filter((a) => a.valor !== '') };
    if (d.id) regla.id = d.id;
    await App.cmd('regla.guardar', { regla }, { ok: (r) => 'Regla ' + r.id + ' guardada. Se aplica a los paquetes que se induzcan desde ahora.' });
  };

  /* =================================================================
     INTEGRACIONES Y API
     ================================================================= */
  const API_DOC = [
    ['GET', '/api/v1/paquetes/{id}', 'Ficha de un paquete con su historial de eventos', '/paquetes/:id'],
    ['GET', '/api/v1/paquetes?estado=&ruta=&fecha=', 'Búsqueda con filtros y paginación', '/paquetes'],
    ['POST', '/api/v1/comandos', 'Registrar una acción o un evento (escaneo, incidencia, cambio de ruta…)', null],
    ['GET', '/api/v1/comandos?desde=', 'Eventos nuevos desde un número de secuencia (sincronización)', null],
    ['GET', '/api/v1/rutas', 'Rutas con su próxima salida', '/rutas'],
    ['GET', '/api/v1/vehiculos', 'Flota y estado de cada vehículo', '/vehiculos'],
    ['GET', '/api/v1/salidas/{id}', 'Salida con carga, checklist y riesgo de retraso', '/salidas/:id'],
    ['GET', '/api/v1/incidencias', 'Incidencias abiertas o del periodo', '/incidencias'],
    ['GET', '/api/v1/estado', 'Estado del servicio (salud)', null]
  ];
  V['adm-integraciones'] = {
    titulo: 'Integraciones', permiso: 'admin.ver',
    render() {
      const v = App.v();
      const l = App.q('/integraciones');
      const grupos = {};
      for (const x of l) (grupos[x.tipo] || (grupos[x.tipo] = [])).push(x);
      const tono = { ok: 'ok', aviso: 'warn', error: 'bad', off: 'idle' }, txt = { ok: 'Conectada', aviso: 'Con avisos', error: 'Error', off: 'Desactivada' };
      const pest = v.pest || 'conexiones';
      return html`
      ${cabecera({ eyebrow: 'Administración', titulo: 'Integraciones', sub: 'Conectores con los sistemas de cada cliente (ERP, TMS, sorter, básculas, PDA, GPS…), la API para que otros programas lean y escriban, y los webhooks que avisan de cada evento.' })}
      <div class="filtros">${grupo('pest', [['conexiones', 'Conexiones'], ['api', 'API'], ['webhooks', 'Webhooks']], pest)}</div>
      ${pest === 'conexiones' ? html`<div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">${mini('Conectadas', l.filter((x) => x.estado === 'ok').length)}${mini('Con avisos', l.filter((x) => x.estado === 'aviso').length)}${mini('Con error', l.filter((x) => x.estado === 'error').length, '', l.some((x) => x.estado === 'error') ? 'bad' : '')}${mini('Mensajes hoy', U.fmtCompact(U.sum(l, (x) => x.mensajesHoy)))}</div>
        ${Object.entries(grupos).map(([g, xs]) => card({ titulo: g, icono: 'enchufe', sinPad: true, cuerpo: tabla({ clave: 'id', filas: xs, cols: [
          { t: 'Integración', cls: 'wrap', r: (x) => html`<b>${x.nombre}</b><span class="sub">${x.para}</span>` }, { t: 'Cómo', k: 'como' },
          { t: 'Estado', r: (x) => est(tono[x.estado], txt[x.estado]) }, { t: 'Mensajes hoy', n: 1, r: (x) => (x.estado === 'off' ? '—' : U.fmtN(x.mensajesHoy)) },
          { t: 'Errores', n: 1, r: (x) => (x.estado === 'off' ? '—' : html`<span class="${x.errores > 20 ? 'rojo' : ''}">${U.fmtN(x.errores)}</span>`) },
          { t: 'Último mensaje', r: (x) => (x.ultimo ? U.rel(x.ultimo, App.T()) : '—') }, { t: 'Latencia', n: 1, r: (x) => (x.latencia ? x.latencia + ' ms' : '—') },
          { t: '', r: (x) => (editar() ? html`<span class="fila">${x.estado !== 'off' ? html`<button class="btn xs" data-a="intProbar" data-nombre="${x.nombre}">Probar</button>` : ''}<button class="${cls('interruptor', x.estado !== 'off' && 'on')}" data-a="intEstado" data-id="${x.id}" data-estado="${x.estado === 'off' ? 'ok' : 'off'}" aria-label="${x.estado === 'off' ? 'Activar' : 'Desactivar'}"></button></span>` : '') }] }) }))}` : ''}
      ${pest === 'api' ? html`${card({ titulo: 'API REST · versión 1', icono: 'enlace', sinPad: true, acciones: html`<span class="muted small">JSON · autenticación con clave de API por cliente</span>`,
          cuerpo: tabla({ clave: 'r', filas: API_DOC.map((x) => ({ r: x[0] + x[1], m: x[0], ruta: x[1], d: x[2], local: x[3] })), cols: [
            { t: 'Método', r: (x) => html`<span class="${'etq ' + (x.m === 'POST' ? 'exp' : '')}">${x.m}</span>` }, { t: 'Ruta', r: (x) => html`<span class="mono">${x.ruta}</span>` }, { t: 'Para qué', cls: 'wrap', k: 'd' },
            { t: '', r: (x) => (x.local ? html`<button class="btn xs" data-a="apiProbar" data-ruta="${x.local}">Probar</button>` : '') }] }) })}
        ${card({ titulo: 'Consola', icono: 'escaner', cuerpo: html`<div class="fila wrap"><span class="mono small">GET /api/v1</span><input class="inp s mono" data-g="apiRuta" value="${App.S.apiRuta || '/paquetes/' + CIM.api.mundo.idPaq(CIM.api.mundo.paquetes[1500])}" style="flex:1;min-width:220px"><button class="btn s pri" data-a="apiEjecutar">Ejecutar</button></div>
          <pre class="codigo">${App.S.apiRes || 'Pulsa «Ejecutar» para ver la respuesta real del centro simulado.'}</pre>
          <p class="muted small" style="margin:0">Ejemplo con curl: <span class="mono">curl -H "Authorization: Bearer $CLAVE" https://centro.ejemplo/api/v1/paquetes/PK-2400123</span></p>` })}
        ${card({ titulo: 'Claves de API', icono: 'candado', sinPad: true, cuerpo: tabla({ clave: 'n', filas: [{ n: 'Sistema central (TMS)', k: 'sk_live_••••••••3f9a', u: 'hace 2 min', p: 'Lectura y escritura' }, { n: 'Portal de clientes', k: 'sk_live_••••••••c210', u: 'hace 14 min', p: 'Solo lectura de paquetes' }, { n: 'Herramienta de BI', k: 'sk_live_••••••••7d4e', u: 'ayer', p: 'Solo lectura' }], cols: [{ t: 'Aplicación', k: 'n' }, { t: 'Clave', r: (x) => html`<span class="mono">${x.k}</span>` }, { t: 'Permisos', k: 'p' }, { t: 'Último uso', k: 'u' }] }) })}` : ''}
      ${pest === 'webhooks' ? card({ titulo: 'Webhooks', icono: 'enlace', sinPad: true, acciones: html`<span class="muted small">El centro avisa al instante a otros sistemas cuando ocurre un evento</span>`,
        cuerpo: tabla({ clave: 'e', filas: [
          { e: 'PackageReceived · PackageSorted · PackageLoaded · PackageDispatched', u: 'https://tms.cliente.ejemplo/eventos', s: 'ok', n: '≈ 2 por paquete' },
          { e: 'PackageException · PackageExceptionResolved', u: 'https://atencion.cliente.ejemplo/incidencias', s: 'ok', n: '≈ 300 al día' },
          { e: 'VehicleArrived · VehicleDeparted', u: 'https://flota.ejemplo/llegadas', s: 'ok', n: '≈ 250 al día' },
          { e: 'AlertRaised (críticas)', u: 'Email y SMS al jefe de turno', s: 'ok', n: 'según alertas' },
          { e: 'ReportReady', u: 'direccion@empresa.demo', s: 'off', n: '—' }], cols: [{ t: 'Eventos', cls: 'wrap', r: (x) => html`<span class="mono small">${x.e}</span>` }, { t: 'Destino', cls: 'wrap', r: (x) => html`<span class="mono small">${x.u}</span>` }, { t: 'Volumen', k: 'n' }, { t: 'Estado', r: (x) => est(x.s === 'ok' ? 'ok' : 'idle', x.s === 'ok' ? 'Activo' : 'Pausado') }] }) }) : ''}`;
    }
  };
  App.acciones.intEstado = (d) => App.cmd('integracion.estado', { id: d.id, estado: d.estado }, { ok: d.estado === 'off' ? 'Integración desactivada.' : 'Integración activada.' });
  App.acciones.intProbar = (d) => App.aviso('Conexión con «' + d.nombre + '» correcta (prueba simulada).');
  App.acciones.apiProbar = (d) => {
    const m = CIM.api.mundo;
    const ej = { '/paquetes/:id': '/paquetes/' + m.idPaq(m.paquetes[1500]), '/salidas/:id': '/salidas/' + m.salidas[10].id, '/paquetes': '/paquetes?estado=EN_INCIDENCIA&size=3' }[d.ruta] || d.ruta;
    App.S.apiRuta = ej;
    App.acciones.apiEjecutar();
  };
  App.acciones.apiEjecutar = () => {
    const r = (App.S.apiRuta || '').trim();
    const [path, qs] = r.split('?');
    const params = {};
    if (qs) for (const kvp of qs.split('&')) { const [k, v] = kvp.split('='); if (k) params[decodeURIComponent(k)] = decodeURIComponent(v || ''); }
    if (!params.size && path === '/paquetes') params.size = '3';
    let out;
    try {
      let res = CIM.api.q(path, params);
      if (res && res.items && res.items.length > 5) res = Object.assign({}, res, { items: res.items.slice(0, 5), nota: 'Se muestran 5 de ' + res.items.length });
      if (Array.isArray(res) && res.length > 5) res = res.slice(0, 5);
      out = res === null || res === undefined ? '404 · No encontrado' : '200 OK\n' + JSON.stringify(res, (k, v) => (typeof v === 'number' && v > 1e12 ? new Date(v).toISOString() : v), 2);
    } catch (e) { out = 'Error · ' + e.message; }
    App.S.apiRes = out.length > 6000 ? out.slice(0, 6000) + '\n…' : out;
    App.programar();
  };

  /* =================================================================
     USUARIOS Y PERMISOS
     ================================================================= */
  V['adm-permisos'] = {
    titulo: 'Usuarios y permisos', permiso: 'admin.ver',
    render() {
      const v = App.v();
      const us = App.q('/usuarios', {}).items;
      const porRol = U.groupCount(us, (u) => u.rol);
      const cnt = (r) => (porRol instanceof Map ? porRol.get(r) : porRol[r]) || 0;
      const sel = v.rol || 'SUPERVISOR';
      const rol = D.ROL[sel];
      const aud = App.q('/auditoria', { accion: 'Cambio de rol o permisos', size: 10 }).items;
      return html`
      ${cabecera({ eyebrow: 'Administración', titulo: 'Usuarios y permisos', sub: 'No todos deben poder ver o modificar todo. Cada rol tiene sus permisos; la pantalla inicial también depende del rol.',
        acciones: html`<button class="btn" data-a="ir" data-ruta="per-usuarios">${ic('personal', 's')}Gestionar usuarios</button>` })}
      ${card({ titulo: 'Matriz de permisos por rol', icono: 'escudo', sinPad: true, cuerpo: html`<div class="scroll-x"><table class="t matriz"><thead><tr><th>Permiso</th>${D.ROLES.map((r) => html`<th class="${cls('c', r.id === sel && 'sel')}"><button class="lnk" data-a="setv" data-campo="rol" data-valor="${r.id}">${r.nombre}</button><small>${cnt(r.id)} usuarios</small></th>`)}</tr></thead>
        <tbody>${D.PERMISOS.map(([p, t]) => html`<tr><td>${t}<span class="sub mono">${p}</span></td>${D.ROLES.map((r) => html`<td class="${cls('c', r.id === sel && 'sel')}">${r.permisos.includes(p) ? html`<span class="si" title="Sí">${ic('check', 's')}</span>` : html`<span class="no" title="No">·</span>`}</td>`)}</tr>`)}</tbody></table></div>` })}
      <div class="grid g2">
        ${card({ titulo: rol.nombre, icono: 'usuario', cuerpo: html`<p style="margin:0">${rol.desc}</p>${kv([['Pantalla inicial', ({ pda: 'Mis tareas (modo terminal)', inicio: 'Control operativo', 'an-operacion': 'Analítica y KPIs', 'adm-sistema': 'Sistema', 'op-vivo': 'Vista en vivo', 'op-entradas': 'Entradas', 'tr-planificacion': 'Planificación', 'inc-abiertas': 'Incidencias abiertas' })[rol.inicio] || rol.inicio], ['Usuarios con este rol', cnt(rol.id)], ['Solo lectura', rol.soloLectura ? 'Sí' : 'No'], ['Permisos', rol.permisos.length + ' de ' + D.PERMISOS.length]])}` })}
        ${card({ titulo: 'Cambios recientes de rol y permisos', icono: 'informe', cuerpo: aud.length ? html`<ol class="tl">${aud.map((a) => html`<li><span class="h">${U.hhmm(a.t)}</span><span class="p"></span><div class="x"><b>${a.usuario}: ${a.elemento}</b><div class="m"><span>${a.nuevo}</span></div></div></li>`)}</ol>` : vacio('Sin cambios recientes. Cada cambio de rol queda en la auditoría.') })}
      </div>
      ${card({ titulo: 'Seguridad del acceso', icono: 'candado', cuerpo: kv([['Contraseñas', 'Mínimo 12 caracteres, caducan cada 180 días, bloqueo tras 5 intentos'], ['Doble factor (MFA)', 'Obligatorio para administradores y responsables'], ['Sesiones', '5 min de inactividad en terminales compartidas · 30 min en escritorio'], ['Terminales', 'Tarjeta + PIN de 4 a 6 cifras'], ['Datos personales', 'Ocultos salvo permiso; cada consulta queda registrada con su motivo']]) })}`;
    }
  };

  /* =================================================================
     AUDITORÍA
     ================================================================= */
  V['adm-auditoria'] = {
    titulo: 'Auditoría', permiso: 'auditoria.ver',
    render() {
      const v = App.v();
      const d = App.q('/auditoria', { usuario: v.usuario || '', accion: v.accion || '', q: v.q || '', size: 300 });
      return html`
      ${cabecera({ eyebrow: 'Administración', titulo: 'Registro de auditoría', sub: 'Quién hizo cada cambio, cuándo, sobre qué, el valor anterior y el nuevo, y desde qué dispositivo. No se puede borrar ni modificar.', acciones: CIM.vistas.btnExp() })}
      <div class="filtros">${selV('accion', [['', 'Todas las acciones']].concat(d.acciones.map((a) => [a, a])), v.accion || '', { s: 1, label: 'Acción' })}${busq('usuario', v.usuario, 'Usuario…')}${busq('q', v.q, 'Elemento o valor…')}</div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'id', filas: d.items, alto: '72vh', vacio: 'Sin registros con estos filtros.', cols: [
        { t: 'Fecha', r: (a) => U.fecha(a.t) }, { t: 'Hora', r: (a) => html`<span class="mono">${U.hhmmss(a.t)}</span>` }, { t: 'Usuario', k: 'usuario' }, { t: 'Acción', r: (a) => html`<b>${a.accion}</b>` },
        { t: 'Elemento', cls: 'wrap', r: (a) => html`<span class="mono small">${a.elemento}</span>` }, { t: 'Valor anterior', cls: 'wrap', r: (a) => a.anterior || '—' }, { t: 'Valor nuevo', cls: 'wrap', r: (a) => a.nuevo || '—' },
        { t: 'IP / dispositivo', r: (a) => html`<span class="mono small">${a.dispositivo || '—'}</span>` }] }) })}
      <p class="muted small" style="margin:0">Ejemplo de lectura: «${d.items.find((a) => a.accion === 'Cambio de ruta') ? (() => { const a = d.items.find((x) => x.accion === 'Cambio de ruta'); return U.hhmm(a.t) + ' — ' + a.usuario + ' cambió la ruta de ' + a.elemento + ' de ' + a.anterior + ' a ' + a.nuevo; })() : '10:43 — Carlos López cambió la ruta de un paquete de R-18 a R-21'}».</p>`;
    },
    acciones: {
      exportar() {
        const v = App.v();
        const d = App.q('/auditoria', { usuario: v.usuario || '', accion: v.accion || '', q: v.q || '', size: 10000 });
        exportarCSV('auditoria', [{ label: 'Fecha y hora', csv: (a) => U.fecha(a.t) + ' ' + U.hhmmss(a.t) }, { label: 'Usuario', key: 'usuario' }, { label: 'Acción', key: 'accion' }, { label: 'Elemento', key: 'elemento' }, { label: 'Valor anterior', key: 'anterior' }, { label: 'Valor nuevo', key: 'nuevo' }, { label: 'IP/dispositivo', key: 'dispositivo' }], d.items);
      }
    }
  };

  /* =================================================================
     SISTEMA
     ================================================================= */
  const UMBRALES = [['esperaPatio', 'Camión esperando muelle (aviso)', 'min'], ['esperaPatioCritica', 'Camión esperando muelle (crítico)', 'min'], ['carrilAviso', 'Carril de staging casi lleno', '%'], ['riesgoImportante', 'Salida en riesgo (importante)', '% prob.'],
    ['riesgoCritico', 'Salida en riesgo (crítico)', '% prob.'], ['sinAsignar', 'Paquetes desplazados sin salida', 'paquetes'], ['capVehiculo', 'Vehículo cerca de su capacidad', '%'], ['cuello', 'Cuello de botella (espera / normal)', 'veces']];
  V['adm-sistema'] = {
    titulo: 'Sistema', permiso: 'admin.ver',
    render() {
      const s = App.q('/sistema');
      const e = s.estado;
      const con = CIM.api.conexion;
      const serv = CIM.api.modo === 'servidor';
      const ints = App.q('/integraciones');
      const malas = ints.filter((x) => x.estado === 'error' || x.estado === 'aviso');
      return html`
      ${cabecera({ eyebrow: 'Administración', titulo: 'Sistema', sub: 'Estado del servicio, conexión, copias de seguridad, seguridad y los umbrales que hacen saltar las alertas.' })}
      <div class="kpis">
        <div class="kpi"><span class="lbl">Sistema</span><span class="v" style="font-size:20px">${est('ok', e.sistema)}</span><span class="d">versión ${e.version}</span></div>
        <div class="kpi"><span class="lbl">Servidor</span><span class="v" style="font-size:20px">${serv ? est(con.error ? 'bad' : 'ok', con.error ? 'Sin conexión' : 'Conectado') : est('info', 'Demostración')}</span><span class="d">${serv ? 'latencia ' + (con.latencia || '—') + ' ms' : 'simulación en el navegador'}</span></div>
        <div class="kpi"><span class="lbl">Escáneres</span><span class="v num">${e.escaneres}<small>de ${e.escaneresTotal}</small></span><span class="d">terminales en línea</span></div>
        <div class="kpi"><span class="lbl">Base de datos</span><span class="v" style="font-size:20px">${est('ok', e.bd)}</span><span class="d">copia completa ${U.fechaHora(e.ultimaCopia)}</span></div>
        <div class="kpi"><span class="lbl">Integraciones</span><span class="v" style="font-size:20px">${est(malas.length ? 'warn' : 'ok', malas.length ? malas.length + ' con avisos' : 'Todas bien')}</span><span class="d">${malas.map((x) => x.nombre.split(' (')[0]).join(', ')}</span></div>
        <div class="kpi"><span class="lbl">Eventos registrados</span><span class="v num">${U.fmtCompact(e.motor.eventos)}</span><span class="d">${U.fmtN(e.motor.paquetes)} paquetes en memoria</span></div>
      </div>
      <div class="grid g2">
        ${card({ titulo: 'Umbrales de las alertas', icono: 'campana', cuerpo: html`<form data-form="guardarUmbrales" class="col" style="gap:8px">${UMBRALES.map(([k, t, u]) => html`<label class="fila entre"><span>${t}</span><span class="fila"><input class="inp s" type="number" step="${k === 'cuello' ? '0.1' : '1'}" style="width:90px;text-align:right" data-g="${'umb_' + k}" value="${App.S['umb_' + k] !== undefined ? App.S['umb_' + k] : s.umbrales[k]}" ${editar() ? '' : raw('disabled')}><span class="muted small" style="width:60px">${u}</span></span></label>`)}
          ${editar() ? html`<div class="fila"><button class="btn pri s" type="submit">Guardar umbrales</button><span class="muted small">Se aplican a partir de ahora.</span></div>` : ''}</form>` })}
        ${card({ titulo: 'Seguridad y datos', icono: 'escudo', cuerpo: kv([['Contraseñas', s.seguridad.contrasena], ['Doble factor', s.seguridad.mfa], ['Sesiones', s.seguridad.sesionInactiva], ['Cifrado', s.seguridad.cifrado], ['Copias de seguridad', s.seguridad.copias], ['Retención', s.seguridad.retencion], ['Borrar historial', s.seguridad.borradoHistorial]]) })}
      </div>
      <div class="grid g2">
        ${card({ titulo: 'Conexión y modo sin conexión', icono: 'nube', cuerpo: html`${kv([['Modo', serv ? 'Servidor del centro (' + location.host + ')' : 'Demostración: todo corre en este navegador'], ['Sincronización', serv ? 'Cada 2 s · última ' + (con.ultimo ? U.rel(con.ultimo, Date.now()) : '—') : 'Las acciones se guardan en este navegador'], ['Acciones pendientes de enviar', serv ? String(con.pendientes || 0) : '—'], ['Terminales', 'Siguen escaneando sin red y sincronizan al volver (cola local con número de secuencia)']])}` })}
        ${card({ titulo: 'Motor de eventos', icono: 'operacion', cuerpo: kv([['Modelo', 'Registro de eventos inmutable: cada escaneo es un evento; el estado se reconstruye a cualquier hora'], ['Paquetes en memoria', U.fmtN(e.motor.paquetes)], ['Eventos', U.fmtN(e.motor.eventos)], ['Simulado hasta', U.fechaHora(e.motor.generacionHasta)], ['Centro', s.centro.nombre + ' · ' + s.centro.codigo]]) })}
      </div>`;
    },
    acciones: {
      async guardarUmbrales() {
        const s = App.q('/sistema');
        const val = {};
        for (const [k] of UMBRALES) { const x = App.S['umb_' + k]; val[k] = x !== undefined && x !== '' ? +x : s.umbrales[k]; }
        await App.cmd('ajustes.guardar', { clave: 'umbrales', valor: val }, { ok: 'Umbrales guardados.' });
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
