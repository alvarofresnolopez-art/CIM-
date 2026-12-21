/* =====================================================================
   14-vistas-operacion.js — Operación: entradas, clasificación, staging,
   salidas y los paneles de camión, muelle, zona, ruta y salida.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos;
  const { html, raw, cls } = U;
  const { App, ic, est, prio, etqs, delta, medidor, kv, vacio, cabecera, card, chips, grupo, selV, busq, tabla, timeline, barras, hbars, leyenda, exportarCSV } = CIM.ui;
  const V = App.vistas;

  const tonoRiesgo = (r) => (!r ? 'ok' : r.nivel === 'alto' ? 'bad' : r.nivel === 'medio' ? 'warn' : 'ok');
  const txtRiesgo = (r) => (!r ? '—' : r.nivel === 'alto' ? 'Riesgo ' + r.prob + ' %' : r.nivel === 'medio' ? 'Atención ' + r.prob + ' %' : 'A tiempo');
  const mini = (lbl, v, sub, tono) => html`<div class="${cls('kpi', tono === 'bad' && 'alerta')}"><span class="lbl">${lbl}</span><span class="v num">${v}</span>${sub ? html`<span class="d">${sub}</span>` : ''}</div>`;
  const btnExp = (a) => (App.puede('informes.exportar') ? html`<button class="btn" data-a="${a || 'exportar'}">${ic('descarga', 's')}Exportar CSV</button>` : '');
  CIM.vistas.btnExp = btnExp;
  CIM.vistas.mini = mini;
  CIM.vistas.tonoRiesgo = tonoRiesgo;
  CIM.vistas.txtRiesgo = txtRiesgo;
  const hoyAyer = (v) => { const T = App.T(); return v.dia === 'ayer' ? U.dayKey(U.addDays(U.startOfDay(T), -1) + 12 * U.HOUR) : ''; };

  /* =================================================================
     ENTRADAS — camiones que llegan
     ================================================================= */
  V['op-entradas'] = {
    titulo: 'Entradas', permiso: 'operacion.ver',
    render() {
      const v = App.v();
      const T = App.T();
      const d = App.q('/entradas', { dia: hoyAyer(v), muelle: v.muelle || '', estado: v.estado || '', q: v.q || '' });
      App._listaPanel = { tipo: 'camion', ids: d.items.map((c) => c.id) };
      const pe = d.porEstado;
      const enDescarga = (pe.DESCARGANDO || 0) + (pe.EN_MUELLE || 0);
      const recibidosHoy = U.sum(d.items, (c) => c.recibidos);
      const previstosHoy = U.sum(d.items, (c) => c.previstos);
      return html`
      ${cabecera({ eyebrow: 'Operación', titulo: 'Entradas', sub: 'Los camiones que llegan al centro: prealerta, portería, muelle y descarga. Cada camión abre su ficha con el progreso de la descarga.',
        acciones: btnExp() })}
      <div class="kpis">
        ${mini('En camino', U.fmtN(pe.EN_CAMINO || 0), 'con prealerta')}
        ${mini('Esperando muelle', U.fmtN(d.patio.length), d.patio.length ? 'el primero desde hace ' + U.dur(d.patio[0].espera) : 'patio vacío', d.patio.some((c) => c.tono === 'bad') ? 'bad' : '')}
        ${mini('En muelle', U.fmtN(enDescarga), 'atracados o descargando')}
        ${mini('Descargados', U.fmtN((pe.DESCARGADO || 0) + (pe.SALIDO || 0)), v.dia === 'ayer' ? 'ayer' : 'hoy')}
        ${mini('Paquetes recibidos', U.fmtN(recibidosHoy), 'de ' + U.fmtN(previstosHoy) + ' prealertados')}
        ${mini('Sin prealerta', U.fmtN(d.items.filter((c) => c.sinPrealerta).length), 'camiones con manifiesto pendiente')}
      </div>
      ${d.patio.length ? card({ titulo: 'Patio: camiones esperando muelle', icono: 'camion', sinPad: true, cuerpo: tabla({ clave: 'id', panel: 'camion', filas: d.patio, cols: [
        { t: 'Camión', r: (c) => html`<b class="mono">${c.id}</b>` }, { t: 'Matrícula', r: (c) => html`<span class="mono">${c.matricula}</span>` }, { t: 'Origen', k: 'origen' },
        { t: 'Llegó', r: (c) => U.hhmm(c.llegada) }, { t: 'Espera', r: (c) => est(c.tono, U.dur(c.espera)) }, { t: 'Muelle sugerido', r: (c) => html`<b class="mono">${c.muelle}</b>` },
        { t: '', r: (c) => (App.puede('operacion.editar') && !App.soloLectura() ? html`<button class="btn xs" data-a="modal" data-tipo="asignarMuelle" data-datos="${JSON.stringify({ id: c.id, muelle: c.muelle })}">Cambiar muelle</button>` : '') }] }) }) : ''}
      ${card({ titulo: 'Muelles de entrada', icono: 'muelle', cuerpo: CIM.vistas.muellesHTML(d.muelles) })}
      <div class="filtros">
        ${grupo('dia', [['', 'Hoy'], ['ayer', 'Ayer']], v.dia || '')}
        ${selV('muelle', [['', 'Todos los muelles']].concat(d.muelles.map((m) => [m.id, 'Muelle ' + m.id])), v.muelle || '', { s: 1, label: 'Muelle' })}
        ${chips('estado', [['', 'Todos'], ['EN_CAMINO', 'En camino'], ['ESPERANDO', 'Esperando'], ['EN_MUELLE,DESCARGANDO', 'En muelle'], ['DESCARGADO,SALIDO', 'Descargados']], v.estado || '')}
        ${busq('q', v.q, 'Camión, matrícula, origen…')}
      </div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'id', panel: 'camion', filas: d.items, cols: [
        { t: 'Camión', r: (c) => html`<b class="mono">${c.id}</b>${c.sinPrealerta ? html` <span class="etq" title="Sin prealerta">SIN PREALERTA</span>` : ''}` },
        { t: 'Matrícula', r: (c) => html`<span class="mono">${c.matricula}</span>` },
        { t: 'Origen', cls: 'wrap', r: (c) => html`${c.origen}<span class="sub">${c.transportista}</span>` },
        { t: 'ETA', r: (c) => U.hhmm(c.eta) },
        { t: 'Llegada', r: (c) => (c.llegada ? html`${U.hhmm(c.llegada)}${c.retraso ? html` <span class="delta down">+${c.retraso} min</span>` : ''}` : '—') },
        { t: 'Muelle', r: (c) => html`<span class="mono">${c.muelle}</span>` },
        { t: 'Estado', r: (c) => est(c.tono, c.estadoNombre) },
        { t: 'Descarga', w: '190px', r: (c) => html`<div class="fila">${medidor(c.prog, c.prog >= 100 ? 'ok' : 'info')}<span class="num small nowrap">${U.fmtN(c.recibidos)}/${U.fmtN(c.previstos)}</span></div>` }] }) })}`;
    },
    acciones: {
      exportar() {
        const v = App.v();
        const d = App.q('/entradas', { dia: hoyAyer(v), muelle: v.muelle || '', estado: v.estado || '', q: v.q || '' });
        exportarCSV('entradas', [{ label: 'Camión', key: 'id' }, { label: 'Matrícula', key: 'matricula' }, { label: 'Transportista', key: 'transportista' }, { label: 'Origen', key: 'origen' },
          { label: 'ETA', csv: (c) => U.fechaHora(c.eta) }, { label: 'Llegada', csv: (c) => (c.llegada ? U.fechaHora(c.llegada) : '') }, { label: 'Muelle', key: 'muelle' }, { label: 'Estado', key: 'estadoNombre' },
          { label: 'Previstos', key: 'previstos' }, { label: 'Recibidos', key: 'recibidos' }], d.items);
      }
    }
  };

  App.modales.asignarMuelle = (d) => {
    const m = CIM.api.mundo, T = App.T();
    const ms = m.muellesEntrada.map((x) => m.filaMuelle(x, T));
    return {
      titulo: 'Cambiar el muelle del camión ' + d.id, form: 'asignarMuelleOk',
      cuerpo: html`<p class="muted" style="margin:0">El sistema sugiere el muelle libre más cercano a la cola de inducción. Si lo cambias, la descarga se replanifica y queda registrado en la auditoría.</p>
        <div class="muelles">${ms.map((x) => html`<button type="button" class="${cls('muelle', x.tono, d.muelle === x.id && 'sel')}" style="${d.muelle === x.id ? 'outline:2px solid var(--accent);outline-offset:1px' : ''}" data-a="elegirMuelle" data-id="${x.id}"><span class="id">${x.id}</span><span class="info"><b>${x.estado}</b></span><span class="info">${x.camion ? 'Camión ' + x.camion : x.fin ? 'libre a las ' + U.hhmm(x.fin) : '—'}</span></button>`)}</div>`,
      pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Asignar ${d.muelle}</button>`
    };
  };
  App.acciones.elegirMuelle = (x) => { App.S.modal.datos.muelle = x.id; App.programar(); };
  App.acciones.asignarMuelleOk = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('camion.asignarMuelle', { id: d.id, muelle: d.muelle }, { ok: 'Camión ' + d.id + ' asignado al muelle ' + d.muelle + '.' }); };

  /* panel de camión */
  App.paneles.camion = function (id, p) {
    const T = App.T();
    const c = CIM.api.mundo.fichaCamion(id, T);
    if (!c) return null;
    const editar = App.puede('operacion.editar') && !App.soloLectura();
    const tab = p.tab || 'resumen';
    let cuerpo;
    if (tab === 'resumen') cuerpo = html`
      <div class="bloque"><span class="lbl">Progreso de la descarga</span>
        <div class="fila entre"><span><b class="num" style="font-family:var(--f-display);font-size:26px;font-weight:800">${U.fmtN(c.recibidos)}</b> <span class="muted">/ ${U.fmtN(c.previstos)} paquetes</span></span><b class="num">${c.prog} %</b></div>
        ${medidor(c.prog, c.prog >= 100 ? 'ok' : 'info')}
        <div class="muted small">${c.ritmoActual ? 'Ritmo actual ' + U.fmtD(c.ritmoActual, 1) + ' paquetes/min · termina hacia las ' + U.hhmm(T + c.restante) : c.estado === 'EN_CAMINO' || c.estado === 'FUTURO' ? 'Llegada prevista a las ' + U.hhmm(c.eta) : c.estado === 'ESPERANDO' ? 'Esperando muelle desde hace ' + U.dur(c.espera) : c.estado === 'EN_MUELLE' ? 'Atracado; la descarga empieza a las ' + U.hhmm(c.inicio) : 'Descarga cerrada a las ' + U.hhmm(c.fin)}</div>
      </div>
      <div class="dos">
        <div class="caja"><span class="lbl">Origen</span><b>${c.origen}</b><span class="muted small">${c.transportistaTipo}</span></div>
        <div class="caja"><span class="lbl">Muelle</span><b>${c.muelle}</b><span class="muted small">${c.llegada ? 'Llegó a las ' + U.hhmm(c.llegada) : 'ETA ' + U.hhmm(c.eta)}</span></div>
      </div>
      <div class="bloque"><span class="lbl">Información</span>${kv([
        ['Transportista', c.transportista], ['Tipo de vehículo', c.tipo], ['Matrícula', html`<span class="mono">${c.matricula}</span>`], ['Conductor', c.conductor], ['Origen', c.origen],
        ['Hora prevista', U.hhmm(c.eta)], ['Hora real', c.llegada ? U.hhmm(c.llegada) + (c.retraso ? ' (+' + c.retraso + ' min)' : '') : '—'], ['Muelle asignado', c.muelle],
        ['Paquetes previstos', U.fmtN(c.previstos)], ['Recibidos', U.fmtN(c.recibidos)], ['Express', U.fmtN(c.express)], ['Peso', U.fmtN(c.peso) + ' kg'], ['Volumen', U.fmtD(c.volumen, 1) + ' m³'],
        ['Precinto', html`<span class="mono">${c.precinto}</span>`], ['Documentación', c.documentacion], ['Manifiesto', html`<span class="mono">${c.manifiesto}</span>`],
        ['Faltantes', c.faltantes === null ? 'al cerrar la descarga' : U.fmtN(c.faltantes)], ['Sobrantes', c.sobrantes === null ? 'al cerrar la descarga' : U.fmtN(c.sobrantes)], ['Dañados', U.fmtN(c.danados)]])}</div>
      <div class="bloque"><span class="lbl">Eventos</span>${timeline(c.eventos)}</div>
      ${c.incidencias.length ? html`<div class="bloque"><span class="lbl">Incidencias (${c.incidencias.length})</span>${c.incidencias.map((i) => html`<button class="sal-i" style="grid-template-columns:auto 1fr auto" data-a="abrir" data-tipo="incidencia" data-id="${i.id}"><span class="mono small">${i.id}</span><span>${i.tipoNombre}${i.paquete ? ' · ' + i.paquete : ''}</span>${est(i.resuelta ? 'ok' : 'warn', i.estado)}</button>`)}</div>` : ''}`;
    else if (tab === 'paquetes') {
      const l = App.q('/paquetes', { camion: c.id, size: 40, sort: 'ultima' });
      cuerpo = html`<div class="fila entre"><span class="muted small">${U.fmtN(l.total)} paquetes de este camión</span><button class="btn s" data-a="irPaquetes" data-filtro="${JSON.stringify({ camion: c.id })}">Abrir en la base de datos</button></div>
        ${tabla({ clave: 'id', panel: 'paquete', filas: l.items, cols: [{ t: 'Paquete', r: (x) => html`<span class="mono">${x.id}</span>` }, { t: 'Estado', r: (x) => CIM.ui.estPaq(x) }, { t: 'Destino', k: 'destino' }] })}`;
    }
    return {
      eyebrow: 'Camión de entrada · ' + (c.lh ? 'arrastre' : 'recogidas'), titulo: 'Camión ' + c.id + ' · ' + c.matricula,
      sub: html`${est(c.tono, c.estadoNombre)}<span class="muted small">${c.origen} · ${c.transportista}</span>`,
      acciones: html`${editar && (c.estado === 'EN_CAMINO' || c.estado === 'ESPERANDO' || c.estado === 'FUTURO') ? html`<button class="btn s" data-a="modal" data-tipo="asignarMuelle" data-datos="${JSON.stringify({ id: c.id, muelle: c.muelle })}">${ic('muelle', 's')}Cambiar muelle</button>` : ''}
        ${App.puede('incidencias.reportar') && !App.soloLectura() ? html`<button class="btn s" data-a="modal" data-tipo="incidencia" data-datos="${JSON.stringify({ camion: c.id, tipo: 'FAL', zona: 'RCP' })}">${ic('incidencia', 's')}Registrar incidencia</button>` : ''}`,
      tabs: [['resumen', 'Resumen'], ['paquetes', 'Paquetes']], cuerpo
    };
  };
  App.acciones.irPaquetes = (d) => { const f = JSON.parse(d.filtro || '{}'); App.V['paq-db'] = Object.assign({ fecha: 'todo', page: 0 }, f); App.ir('paq-db'); };

  /* =================================================================
     CLASIFICACIÓN / SORTING
     ================================================================= */
  V['op-clasificacion'] = {
    titulo: 'Clasificación', permiso: 'operacion.ver',
    render() {
      const v = App.v();
      const d = App.q('/clasificacion');
      const k = d.kpis;
      const vista = v.vista || 'destinos';
      const pv = d.plan.versiones;
      const planOv = (CIM.api.mundo.extra.plan || {});
      return html`
      ${cabecera({ eyebrow: 'Operación', titulo: 'Clasificación', sub: d.sorter + '. El plan de clasificación decide a qué salida va cada paquete según su destino.' })}
      ${d.parada ? html`<div class="card card-c" style="border-color:var(--bad);background:var(--bad-bg)"><b>${ic('alerta', 's')} ${d.parada.linea} parada desde las ${U.hhmm(d.parada.desde)}</b><span>${d.parada.causa}. Clasificación manual de emergencia activada; reanudación prevista a las ${U.hhmm(d.parada.hasta)}.</span></div>` : ''}
      <div class="kpis">
        ${mini('Procesados hoy', U.fmtN(k.procesados))}
        <div class="kpi"><span class="lbl">Velocidad</span><span class="v num">${U.fmtN(k.velocidad)}<small>/h</small></span><span class="d" style="width:100%">${medidor(100 * k.velocidad / Math.max(1, k.capacidad), 'info')}</span><span class="d">capacidad ${U.fmtN(k.capacidad)}/h</span></div>
        ${mini('Errores', U.fmtD(k.errores, 1) + ' %', 'incidencias en el turno / inducidos', k.errores > 1 ? 'bad' : '')}
        ${mini('Pendientes', U.fmtN(k.pendientes), 'en camiones, descarga e inducción')}
        ${mini('Lectura OK', U.fmtD(k.lectura, 1) + ' %', 'primera lectura del túnel')}
        ${mini('Recirculación', U.fmtD(k.recirculacion, 1) + ' %', 'vueltas extra en el sorter')}
      </div>
      <div class="filtros">${grupo('vista', [['destinos', 'Por destino'], ['rampas', 'Salidas del sorter'], ['plan', 'Plan de clasificación']], vista)}</div>
      ${vista === 'destinos' ? card({ titulo: 'Paquetes por destino', icono: 'ruta', sinPad: true, acciones: html`<span class="muted small">Así se ve si un destino se está acumulando</span>`,
        cuerpo: tabla({ clave: 'id', filas: d.destinos, claseFila: (x) => (x.tono === 'bad' ? 'bad' : x.tono === 'warn' ? 'warn' : ''), cols: [
          { t: 'Destino', r: (x) => html`<b>${x.nombre}</b><span class="sub">${x.tipo === 'reparto' ? x.rutas + ' rutas de reparto' : 'Arrastre a ' + x.nombre}</span>` },
          { t: 'Salidas', r: (x) => html`<span class="mono small">${x.salidas}</span>` },
          { t: 'Clasificados hoy', n: 1, r: (x) => U.fmtN(x.hoy) }, { t: 'Ritmo', n: 1, r: (x) => U.fmtN(x.ritmo) + '/h' }, { t: 'Esperando consolidar', n: 1, r: (x) => U.fmtN(x.enCola) },
          { t: 'Carriles de staging', w: '200px', r: (x) => html`<div class="fila">${medidor(x.ocupacion, x.tono)}<span class="num small nowrap">${x.ocupacion} %</span></div>` },
          { t: 'Estado', r: (x) => est(x.tono, x.estado) }] }) }) : ''}
      ${vista === 'rampas' ? card({ titulo: 'Salidas del sorter', icono: 'zona', acciones: html`<span class="muted small">Paquetes en jaulas abiertas en cada salida</span>`,
        cuerpo: html`<div class="muelles" style="grid-template-columns:repeat(auto-fill,minmax(132px,1fr))">${d.rampas.map((r) => html`<button class="${'muelle ' + (r.tono === 'warn' ? 'bad' : r.enRampa ? 'ok' : 'idle')}" data-a="abrir" data-tipo="ruta" data-id="${r.ruta}" data-k="${r.id}" title="${r.id + ' · ' + r.destino}">
          <span class="id">${r.id}<span class="dir">${r.ruta}</span></span><span class="info"><b>${U.fmtN(r.enRampa)}</b> paquetes</span><span class="info">${r.estado === 'Llena' ? 'Llena: cerrar jaula' : r.destino}</span></button>`)}</div>` }) : ''}
      ${vista === 'plan' ? html`
        ${card({ titulo: 'Versiones del plan', icono: 'mapa', sinPad: true, cuerpo: tabla({ clave: 'id', filas: pv, cols: [
          { t: 'Versión', r: (x) => html`<b>${x.nombre}</b>` }, { t: 'Fecha', r: (x) => U.fecha(x.fecha) }, { t: 'Autor', k: 'autor' },
          { t: 'Estado', r: (x) => est(x.estado === 'Activo' ? 'ok' : x.estado === 'Borrador' ? 'info' : x.estado === 'Programado' ? 'warn' : 'idle', x.estado) },
          { t: '', r: (x) => (x.estado === 'Borrador' && App.puede('operacion.editar') && !App.soloLectura() ? html`<button class="btn xs" data-a="planProgramar" data-version="${x.id}">Programar para mañana 04:00</button>` : x.estado === 'Programado' ? html`<span class="muted small">Se activa mañana a las 04:00</span>` : '') }] }) })}
        ${card({ titulo: 'Plan activo · ' + d.plan.activo, icono: 'lista', sinPad: true, acciones: html`<span class="muted small">Salida del sorter → ruta → carril de staging</span>`,
          cuerpo: tabla({ clave: 'salida', filas: d.plan.filas, alto: '520px', cols: [{ t: 'Salida', r: (x) => html`<b class="mono">${x.salida}</b>` }, { t: 'Ruta', r: (x) => html`<span class="mono">${x.ruta}</span>` }, { t: 'Destino', k: 'destino' }, { t: 'Tipo', k: 'tipo' }, { t: 'Códigos postales', cls: 'wrap', k: 'cps' }, { t: 'Carril', r: (x) => html`<span class="mono">${x.carril}</span>` }] }) })}` : ''}`;
    },
    acciones: {
      async planProgramar(d) { await App.cmd('plan.estado', { version: d.version, estado: 'Programado' }, { ok: 'Plan ' + d.version + ' programado: se activará mañana a las 04:00, entre olas.' }); }
    }
  };

  /* =================================================================
     STAGING
     ================================================================= */
  V['op-staging'] = {
    titulo: 'Staging', permiso: 'operacion.ver',
    render() {
      const v = App.v();
      const d = App.q('/staging');
      const f = v.f || '';
      let filas = d.filas;
      if (f === 'A') filas = filas.filter((x) => x.tipo === 'arrastre');
      if (f === 'B') filas = filas.filter((x) => x.tipo === 'reparto');
      if (f === 'problemas') filas = filas.filter((x) => x.tono !== 'ok');
      filas = filas.slice().sort((a, b) => (v.sort === 'carril' ? a.carril.localeCompare(b.carril) : b.ocupacion - a.ocupacion));
      App._listaPanel = { tipo: 'ruta', ids: filas.map((x) => x.ruta) };
      const sobre = d.filas.filter((x) => x.exceso > 0);
      const pA = Math.round(100 * d.zonaA.paquetes / Math.max(1, d.zonaA.capacidad)), pB = Math.round(100 * d.zonaB.paquetes / Math.max(1, d.zonaB.capacidad));
      return html`
      ${cabecera({ eyebrow: 'Operación', titulo: 'Staging', sub: 'Preparación de salidas: cada ruta tiene su carril. Las jaulas cerradas esperan aquí hasta que llega su vehículo.' })}
      <div class="grid g3">
        <div class="kpi"><span class="lbl">Zona A · red (arrastres)</span><span class="v num">${pA} %</span>${medidor(pA, pA > 90 ? 'bad' : pA > 75 ? 'warn' : 'ok')}<span class="d">${U.fmtN(d.zonaA.paquetes)} de ${U.fmtN(d.zonaA.capacidad)} paquetes</span></div>
        <div class="kpi"><span class="lbl">Zona B · reparto (furgonetas)</span><span class="v num">${pB} %</span>${medidor(pB, pB > 90 ? 'bad' : pB > 75 ? 'warn' : 'ok')}<span class="d">${U.fmtN(d.zonaB.paquetes)} de ${U.fmtN(d.zonaB.capacidad)} paquetes</span></div>
        <div class="${cls('kpi', sobre.length && 'alerta')}"><span class="lbl">Carriles sobre capacidad</span><span class="v num">${sobre.length}</span><span class="d">${sobre.length ? sobre.map((x) => x.ruta + ' +' + U.fmtN(x.exceso)).join(' · ') : 'Todos los carriles dentro de su capacidad'}</span></div>
      </div>
      ${sobre.map((x) => html`<div class="card card-c" style="border-color:var(--bad);background:var(--bad-bg);flex-direction:row;align-items:center;gap:12px;flex-wrap:wrap" data-k="${'sobre' + x.ruta}">${ic('alerta')}<span><b>${x.ruta} está ${U.fmtN(x.exceso)} paquetes por encima de capacidad</b> (carril ${x.carril}, ${U.fmtN(x.paquetes)} de ${U.fmtN(x.capacidad)}). ${x.salida ? 'Su próxima salida es ' + x.salida.codigo + ' a las ' + U.hhmm(x.salida.hora) + '.' : ''}</span><button class="btn s" data-a="abrir" data-tipo="ruta" data-id="${x.ruta}">Ver ruta</button></div>`)}
      <div class="filtros">${chips('f', [['', 'Todos', d.filas.length], ['A', 'Zona A · red'], ['B', 'Zona B · reparto'], ['problemas', 'Con problemas', d.filas.filter((x) => x.tono !== 'ok').length]], f)}
        <span style="flex:1"></span>${grupo('sort', [['', 'Más llenos primero'], ['carril', 'Por carril']], v.sort || '')}</div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'ruta', panel: 'ruta', filas, claseFila: (x) => (x.tono === 'bad' ? 'bad' : x.tono === 'warn' ? 'warn' : ''), cols: [
        { t: 'Carril', r: (x) => html`<b class="mono">${x.carril}</b>` }, { t: 'Ruta', r: (x) => html`<span class="mono">${x.ruta}</span>` }, { t: 'Destino', cls: 'wrap', k: 'destino' },
        { t: 'Paquetes', n: 1, r: (x) => U.fmtN(x.paquetes) }, { t: 'Capacidad', n: 1, r: (x) => U.fmtN(x.capacidad) },
        { t: 'Ocupación', w: '180px', r: (x) => html`<div class="fila">${medidor(x.ocupacion, x.tono)}<span class="num small nowrap">${x.ocupacion} %</span></div>` },
        { t: 'Jaulas', n: 1, r: (x) => U.fmtN(x.jaulas) },
        { t: 'Próxima salida', r: (x) => (x.salida ? html`<span class="mono">${U.hhmm(x.salida.hora)}</span> ${x.salida.codigo}` : '—') },
        { t: 'Estado', r: (x) => est(x.tono, x.estado + (x.exceso ? ' (+' + U.fmtN(x.exceso) + ')' : '')) }] }) })}`;
    }
  };

  /* panel de ruta */
  App.paneles.ruta = function (id) {
    const T = App.T();
    const m = CIM.api.mundo;
    const r = m.rutasLista(T).find((x) => x.id === id);
    if (!r) return null;
    const st = m.staging(T).filas.find((x) => x.ruta === id);
    const sal = m.salidasLista({}, T).items.filter((s) => s.ruta === id);
    const pr = r.proxima;
    return {
      eyebrow: (r.tipo === 'arrastre' ? 'Ruta de red · arrastre' : 'Ruta de reparto') + ' · salida ' + r.salidaSorter, titulo: 'Ruta ' + r.id,
      sub: html`<span class="muted">${r.destino}</span>${st ? est(st.tono, 'Carril ' + st.carril + ' · ' + st.ocupacion + ' %') : ''}`,
      acciones: html`<button class="btn s" data-a="irPaquetes" data-filtro="${JSON.stringify({ ruta: r.id, fecha: 'hoy' })}">${ic('paquete', 's')}Paquetes de la ruta</button>`,
      cuerpo: html`
        ${pr ? html`<div class="bloque"><span class="lbl">Próxima salida</span>
          <div class="fila entre"><b style="font-family:var(--f-display);font-size:20px">${pr.codigo} · ${U.hhmm(pr.hora)}</b>${est(tonoRiesgo(pr.riesgo), txtRiesgo(pr.riesgo))}</div>
          <div class="grid g3" style="gap:8px"><div class="caja"><span class="lbl">Asignados</span><b class="num">${U.fmtN(pr.asignados)}</b></div><div class="caja"><span class="lbl">Cargados</span><b class="num">${U.fmtN(pr.cargados)}</b></div><div class="caja"><span class="lbl">Pendientes</span><b class="num">${U.fmtN(pr.pendientes)}</b></div></div>
          ${medidor(100 * pr.cargados / Math.max(1, pr.asignados), 'info')}
          ${kv([['Destino', r.destino], ['Salida', U.hhmm(pr.hora)], ['Vehículo', pr.vehiculo], ['Conductor', pr.conductor], ['Capacidad', U.fmtN(r.cap) + ' paquetes (' + r.vehiculoTipo.toLowerCase() + ')']])}
          <div><button class="btn s" data-a="abrir" data-tipo="salida" data-id="${pr.id}">Abrir la salida</button></div></div>` : ''}
        ${st ? html`<div class="bloque"><span class="lbl">Carril de staging ${st.carril}</span>${medidor(st.ocupacion, st.tono)}<div class="muted small">${U.fmtN(st.paquetes)} de ${U.fmtN(st.capacidad)} paquetes · ${st.jaulas} jaulas o palés${st.exceso ? ' · ' + U.fmtN(st.exceso) + ' por encima de capacidad' : ''}</div></div>` : ''}
        <div class="bloque"><span class="lbl">Salidas de hoy (${sal.length})</span>${sal.length ? html`<div class="salidas-l" style="margin:0 calc(var(--pad) * -1)">${sal.map((s) => CIM.vistas.salidaItem(s, T))}</div>` : vacio('Sin salidas hoy.')}</div>
        <div class="bloque"><span class="lbl">Configuración</span>${kv([['Zona', r.zona], ['Salida del sorter', r.salidaSorter], ['Carril', r.carril], ['Salidas al día', r.salidasHoy + ' · ' + r.horas], ['Paquetes hoy', U.fmtN(r.paquetesHoy)]])}</div>`
    };
  };

  /* =================================================================
     SALIDAS
     ================================================================= */
  V['op-salidas'] = {
    titulo: 'Salidas', permiso: 'operacion.ver',
    render() {
      const v = App.v();
      const T = App.T();
      const todas = App.q('/salidas', {}).items;
      // de noche, cuando ya han salido todas las de hoy, se ven las próximas (las de madrugada son de mañana)
      const rango = v.rango !== undefined ? v.rango : todas.every((s) => s.real) ? 'proximas' : '';
      const d = App.q('/salidas', rango === 'proximas' ? { proximas: '1', n: '60', estado: v.estado || '', tipo: v.tipo || '', q: v.q || '' } : { estado: v.estado || '', tipo: v.tipo || '', q: v.q || '' });
      App._listaPanel = { tipo: 'salida', ids: d.items.map((s) => s.id) };
      const hechas = todas.filter((s) => s.real);
      const aTiempo = hechas.filter((s) => !s.retraso).length;
      const riesgo = todas.filter((s) => !s.real && s.riesgo && s.riesgo.prob >= 35);
      const prox = App.q('/salidas', { proximas: '1', n: '1' }).items[0];
      return html`
      ${cabecera({ eyebrow: 'Operación', titulo: 'Salidas', sub: 'Camiones y furgonetas que salen hoy. El programa calcula si cada salida llegará a su hora con el ritmo de carga real.', acciones: btnExp() })}
      <div class="kpis">
        ${mini('Salidas hoy', U.fmtN(todas.length), U.fmtN(todas.filter((s) => s.tipo === 'arrastre').length) + ' arrastres · ' + U.fmtN(todas.filter((s) => s.tipo === 'reparto').length) + ' furgonetas')}
        ${mini('Ya han salido', U.fmtN(hechas.length), U.fmtN(todas.length - hechas.length) + ' pendientes')}
        ${mini('A tiempo', hechas.length ? U.fmtD(100 * aTiempo / hechas.length, 1) + ' %' : '—', U.fmtN(hechas.length - aTiempo) + ' con retraso')}
        ${mini('En riesgo', U.fmtN(riesgo.length), riesgo.length ? riesgo.slice(0, 2).map((s) => s.codigo).join(', ') : 'ninguna', riesgo.some((s) => s.riesgo.nivel === 'alto') ? 'bad' : '')}
        ${mini('Próxima', prox ? U.hhmm(prox.hora) : '—', prox ? prox.codigo + ' · ' + prox.pct + ' % cargado' + (U.startOfDay(prox.hora) !== U.startOfDay(T) ? ' · mañana' : '') : '')}
        ${mini('Paquetes cargados', U.fmtN(U.sum(todas, (s) => s.cargados)), 'de ' + U.fmtN(U.sum(todas, (s) => s.previstos)) + ' asignados hoy')}
      </div>
      <div class="filtros">
        ${grupo('rango', [['', 'Hoy'], ['proximas', 'Próximas (también de madrugada)']], rango)}
        ${chips('estado', [['', 'Todas', rango ? undefined : todas.length], ['pendientes', 'Pendientes', rango ? undefined : todas.length - hechas.length], ['riesgo', 'En riesgo', rango ? undefined : riesgo.length], ['retrasadas', 'Con retraso', rango ? undefined : hechas.length - aTiempo]], v.estado || '')}
        ${grupo('tipo', [['', 'Todas'], ['arrastre', 'Arrastres'], ['reparto', 'Reparto']], v.tipo || '')}
        ${busq('q', v.q, 'Código, destino o matrícula…')}
      </div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'id', panel: 'salida', filas: d.items, claseFila: (s) => (s.real ? 'atenuada' : s.riesgo && s.riesgo.nivel === 'alto' ? 'bad' : s.riesgo && s.riesgo.nivel === 'medio' ? 'warn' : ''), cols: [
        { t: 'Hora', r: (s) => html`<b class="mono">${U.hhmm(s.hora)}</b>` },
        { t: 'Salida', cls: 'wrap', r: (s) => html`<b>${s.codigo}</b><span class="sub">${s.destino}</span>` },
        { t: 'Vehículo', r: (s) => html`<span class="mono">${s.vehiculo}</span><span class="sub">${s.vehiculoTipo}</span>` },
        { t: 'Muelle', k: 'muelle' },
        { t: 'Carga', w: '200px', r: (s) => html`<div class="fila">${medidor(s.pct, s.real ? 'ok' : tonoRiesgo(s.riesgo))}<span class="num small nowrap">${U.fmtN(s.cargados)}/${U.fmtN(s.previstos)}</span></div>` },
        { t: 'Ocupación', n: 1, r: (s) => s.ocupacion + ' %' },
        { t: 'Estado', r: (s) => (s.real ? est(s.retraso ? 'warn' : 'ok', s.retraso ? 'Salió +' + s.retraso.min + ' min' : 'Salió ' + U.hhmm(s.real)) : est(s.riesgo ? tonoRiesgo(s.riesgo) : s.tono, s.riesgo && s.riesgo.nivel !== 'bajo' ? txtRiesgo(s.riesgo) : s.estado)) },
        { t: 'Cuenta atrás', n: 1, r: (s) => (s.real ? '—' : html`<span class="${cls('mono', s.cuenta < 0 && 'rojo')}">${s.cuenta < 0 ? '−' + U.dur(-s.cuenta) : U.dur(s.cuenta)}</span>`) }] }) })}`;
    },
    acciones: {
      exportar() {
        const v = App.v();
        const d = App.q('/salidas', { estado: v.estado || '', tipo: v.tipo || '', q: v.q || '' });
        exportarCSV('salidas', [{ label: 'Hora', csv: (s) => U.hhmm(s.hora) }, { label: 'Salida', key: 'codigo' }, { label: 'Destino', key: 'destino' }, { label: 'Vehículo', key: 'vehiculo' }, { label: 'Muelle', key: 'muelle' },
          { label: 'Previstos', key: 'previstos' }, { label: 'Cargados', key: 'cargados' }, { label: 'Pendientes', key: 'pendientes' }, { label: 'Estado', key: 'estado' }, { label: 'Hora real', csv: (s) => (s.real ? U.hhmm(s.real) : '') },
          { label: 'Retraso (min)', csv: (s) => (s.retraso ? s.retraso.min : '') }, { label: 'Riesgo %', csv: (s) => (s.riesgo ? s.riesgo.prob : '') }], d.items);
      }
    }
  };

  /* panel de salida */
  App.paneles.salida = function (id, p) {
    const T = App.T();
    const s = CIM.api.mundo.fichaSalida(id, T);
    if (!s) return null;
    const editar = App.puede('operacion.editar') && !App.soloLectura();
    const tab = p.tab || 'resumen';
    const r = s.riesgo;
    let cuerpo;
    if (tab === 'resumen') {
      const veredicto = s.real ? null : r ? (r.necesario <= r.disponible ? { tono: r.nivel === 'bajo' ? 'ok' : 'warn', t: r.nivel === 'bajo' ? 'Llegará a tiempo' : 'Va justa' } : { tono: 'bad', t: 'No llegará a tiempo' }) : null;
      cuerpo = html`
        <div class="bloque"><span class="lbl">Carga</span>
          <div class="fila entre"><span><b class="num" style="font-family:var(--f-display);font-size:26px;font-weight:800">${U.fmtN(s.cargados)}</b> <span class="muted">/ ${U.fmtN(s.previstos)} paquetes</span></span><b class="num">${s.pct} %</b></div>
          ${medidor(s.pct, s.real ? 'ok' : tonoRiesgo(r))}
          ${s.real ? html`<div class="muted small">Salió a las ${U.hhmm(s.real)}${s.retraso ? ' con ' + s.retraso.min + ' min de retraso · ' + s.retraso.motivo : ', a su hora'}${s.enTierra ? ' · ' + s.enTierra + ' paquetes se quedaron en tierra' : ''}</div>` : ''}
        </div>
        ${!s.real && r ? html`<div class="bloque"><span class="lbl">¿Llegará a tiempo?</span><dl class="explica">
          <dt>Salida</dt><dd>${U.hhmm(s.hora)}</dd><dt>Hora actual</dt><dd>${U.hhmm(T)}</dd><dt>Paquetes pendientes</dt><dd>${U.fmtN(s.pendientes)}</dd>
          <dt>Velocidad actual</dt><dd>${U.fmtN(r.vel)} paquetes/min</dd><dt>Tiempo necesario</dt><dd>${U.fmtN(r.necesario)} min</dd><dt>Tiempo disponible</dt><dd>${U.fmtN(r.disponible)} min</dd></dl>
          ${veredicto ? html`<div class="veredicto">${est(veredicto.tono, veredicto.t)}<span class="muted small">Probabilidad de retraso: ${r.prob} %</span></div>` : ''}</div>` : ''}
        <div class="bloque"><span class="lbl">Datos de la salida</span>${kv([
          ['Vehículo', html`<span class="mono">${s.vehiculo}</span> · ${s.vehiculoTipo} · ${s.vehiculoInfo.empresa || ''}`], ['Conductor', s.conductor + ' · ' + s.conductorTel], ['Ruta', s.ruta], ['Destino', s.rutaNombre],
          ['Hora prevista', U.hhmm(s.hora)], ['Corte de carga', U.hhmm(s.corte)], ['Hora real', s.real ? U.hhmm(s.real) : '—'], ['Muelle', s.muelle], ['Capacidad', U.fmtN(s.cap) + ' paquetes · ' + U.fmtN(s.vehiculoInfo.pesoMax) + ' kg · ' + U.fmtN(s.vehiculoInfo.vol) + ' m³'],
          ['Paquetes previstos', U.fmtN(s.previstos)], ['Cargados', U.fmtN(s.cargados)], ['Faltan', U.fmtN(s.pendientes)], ['Peso', U.fmtN(s.peso) + ' kg cargados de ' + U.fmtN(s.pesoTotal) + ' kg'],
          ['Volumen', U.fmtD(s.volumen, 1) + ' m³' + (s.volOcupacion !== null ? ' (' + s.volOcupacion + ' % del vehículo)' : '')], ['Precinto', s.precinto ? html`<span class="mono">${s.precinto}</span>` : 'No lleva (reparto)'], ['Ola', s.ola]])}</div>
        ${s.incidencias.length ? html`<div class="bloque"><span class="lbl">Incidencias</span>${s.incidencias.map((i) => html`<button class="sal-i" style="grid-template-columns:auto 1fr auto" data-a="abrir" data-tipo="incidencia" data-id="${i.id}"><span class="mono small">${i.id}</span><span>${i.tipoNombre}</span>${est(i.resuelta ? 'ok' : 'bad', i.estado)}</button>`)}</div>` : ''}`;
    } else if (tab === 'secuencia') {
      cuerpo = html`<p class="muted small" style="margin:0">${s.tipo === 'reparto' ? 'Orden de carga inverso al reparto: las jaulas de las últimas paradas entran primero.' : 'Orden de carga de jaulas y palés en el vehículo.'}</p>
        ${tabla({ clave: 'id', panel: 'contenedor', filas: s.secuencia, cols: [{ t: '#', r: (x) => x.orden }, { t: 'Contenedor', r: (x) => html`<b class="mono">${x.id}</b><span class="sub">${x.tipo}${x.paradas ? ' · ' + x.paradas : ''}</span>` }, { t: 'Paquetes', n: 1, k: 'paquetes' }, { t: 'Estado', r: (x) => est(x.estado === 'Cargado' ? 'ok' : x.estado === 'En staging' ? 'info' : 'warn', x.estado) }, { t: 'Hora', r: (x) => (x.hora && x.estado === 'Cargado' ? U.hhmm(x.hora) : '—') }], vacio: 'Todavía no hay contenedores para esta salida.' })}`;
    } else if (tab === 'checklist') {
      cuerpo = html`<p class="muted small" style="margin:0">Antes de dar salida, el jefe de muelle confirma cada punto. Queda registrado quién y cuándo.</p>
        <div class="col">${s.checklist.map((c) => html`<label class="chk caja" style="flex-direction:row;padding:12px"><input type="checkbox" ${c.ok ? raw('checked') : ''} ${s.real || !editar ? raw('disabled') : ''} data-cambio="checkSalida" data-id="${s.id}" data-item="${c.id}"><span>${c.texto}</span></label>`)}</div>
        ${s.real ? '' : html`<div class="muted small">${s.checklist.filter((c) => c.ok).length} de ${s.checklist.length} puntos confirmados</div>`}`;
    } else if (tab === 'pendientes') {
      cuerpo = s.pendientesLista.length ? html`<p class="muted small" style="margin:0">${U.fmtN(s.pendientes)} paquetes asignados todavía sin cargar${s.pendientes > 40 ? ' (se muestran 40)' : ''}.</p>
        ${tabla({ clave: 'id', panel: 'paquete', filas: s.pendientesLista, cols: [{ t: 'Paquete', r: (x) => html`<span class="mono">${x.id}</span>${x.express ? html` <span class="etq exp">EXP</span>` : ''}` }, { t: 'Estado', k: 'estado' }, { t: 'Ubicación', cls: 'wrap', k: 'ubicacion' }] })}` : vacio('No queda nada pendiente: todo lo asignado está cargado.', 'check');
    }
    return {
      eyebrow: 'Salida · ' + (s.tipo === 'arrastre' ? 'arrastre a ' + s.destino : 'reparto ' + (s.ola ? 'ola de ' + s.ola : '')), titulo: s.codigo + ' · ' + U.hhmm(s.hora),
      sub: html`${s.real ? est(s.retraso ? 'warn' : 'ok', s.retraso ? 'Salió con ' + s.retraso.min + ' min de retraso' : 'Salió a su hora') : est(r ? tonoRiesgo(r) : s.tono, s.estado + (r && r.nivel !== 'bajo' ? ' · riesgo ' + r.prob + ' %' : ''))}<span class="muted small">${s.vehiculo} · ${s.muelle}</span>`,
      acciones: editar && !s.real ? html`<button class="btn s pri" data-a="darSalida" data-id="${s.id}">${ic('camion', 's')}Dar salida</button>${s.pendientes && s.otrasSalidas.length ? html`<button class="btn s" data-a="modal" data-tipo="reasignar" data-datos="${JSON.stringify({ id: s.id, destino: s.otrasSalidas[0].id, max: Math.min(s.pendientes, s.otrasSalidas[0].libre) })}">Mover pendientes a otra salida</button>` : ''}<button class="btn s" data-a="modal" data-tipo="incidencia" data-datos="${JSON.stringify({ salida: s.id, tipo: 'VEH', zona: 'EXP' })}">${ic('incidencia', 's')}Incidencia</button>` : '',
      tabs: [['resumen', 'Resumen'], ['secuencia', 'Secuencia de carga'], ['checklist', 'Checklist'], ['pendientes', 'Pendientes' + (s.pendientes ? ' (' + U.fmtN(s.pendientes) + ')' : '')]], cuerpo
    };
  };
  App.acciones.checkSalida = (d, el) => App.cmd('salida.checklist', { id: d.id, item: d.item, ok: el.checked });
  App.acciones.darSalida = (d) => {
    const s = CIM.api.mundo.fichaSalida(d.id, App.T());
    const faltan = s.checklist.filter((c) => !c.ok).length;
    App.modal('darSalida', { id: d.id, motivo: '', pendientes: s.pendientes, faltan, codigo: s.codigo, hora: s.hora });
  };
  App.modales.darSalida = (d) => ({
    titulo: 'Dar salida a ' + d.codigo, form: 'darSalidaOk',
    cuerpo: html`${d.pendientes ? html`<div class="est warn" style="height:auto;padding:10px 12px;white-space:normal">Quedan ${U.fmtN(d.pendientes)} paquetes sin cargar: se quedarán en tierra y pasarán automáticamente a la siguiente salida de la ruta.</div>` : html`<div class="est ok" style="height:auto;padding:10px 12px">Carga completa.</div>`}
      ${d.faltan ? html`<div class="muted small">Hay ${d.faltan} puntos de la checklist sin confirmar.</div>` : ''}
      ${App.T() - d.hora > 5 * U.MIN ? html`<label class="campo"><span>Motivo del retraso</span><select class="sel" data-m="motivo">${['', 'Carga tardía por volumen', 'Falta de personal en carga', 'Vehículo llegó tarde', 'Avería del vehículo', 'Incidencia en el muelle', 'Espera de paquetes express'].map((x) => html`<option value="${x}" ${d.motivo === x ? raw('selected') : ''}>${x || 'Elige un motivo…'}</option>`)}</select></label>` : ''}`,
    pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Confirmar salida</button>`
  });
  App.acciones.darSalidaOk = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('salida.darSalida', { id: d.id, motivo: d.motivo }, { ok: (r) => d.codigo + ' ha salido' + (r.tierra ? ': ' + U.fmtN(r.tierra) + ' paquetes se quedan en tierra y pasan a ' + (r.siguiente || 'la siguiente salida') + '.' : '.') }); };
  App.modales.reasignar = (d) => {
    const s = CIM.api.mundo.fichaSalida(d.id, App.T());
    return {
      titulo: 'Mover pendientes de ' + s.codigo, form: 'reasignarOk',
      cuerpo: html`<p class="muted" style="margin:0">Se mueven paquetes que todavía no están cargados a otra salida de la misma ruta. Cada paquete registra el cambio en su historial.</p>
        <label class="campo"><span>Salida de destino</span><select class="sel" data-m="destino">${s.otrasSalidas.map((o) => html`<option value="${o.id}" ${d.destino === o.id ? raw('selected') : ''}>${o.codigo} · ${U.hhmm(o.hora)} · ${U.fmtN(o.libre)} plazas libres</option>`)}</select></label>
        <label class="campo"><span>Cuántos paquetes</span><input class="inp" type="number" min="1" max="${s.pendientes}" data-m="max" value="${d.max}"></label>`,
      pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Mover paquetes</button>`
    };
  };
  App.acciones.reasignarOk = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('salida.reasignarPendientes', { id: d.id, destino: d.destino, max: +d.max }, { ok: (r) => r.n + ' paquetes movidos.' }); };

  /* panel de muelle */
  App.paneles.muelle = function (id) {
    const T = App.T();
    const m = CIM.api.mundo;
    const mu = m.muellesEntrada.concat(m.muellesSalida).find((x) => x.id === id);
    if (!mu) return null;
    const f = m.filaMuelle(mu, T);
    const plan = m.planMuelles({}, T).filas.find((x) => x.id === id);
    const bloques = plan ? plan.bloques.filter((b) => b.fin > T - 2 * U.HOUR).sort((a, b) => a.ini - b.ini).slice(0, 10) : [];
    const rm = m.ritmoMuelles(T).muelles.find((x) => x.id === id);
    const editar = App.puede('operacion.editar') && !App.soloLectura();
    return {
      eyebrow: 'Muelle de ' + (f.tipo === 'entrada' ? 'entrada (descarga)' : 'salida (carga)'), titulo: 'Muelle ' + f.id,
      sub: html`${est(f.tono, f.estado)}${f.motivo ? html`<span class="muted small">${f.motivo}</span>` : ''}`,
      acciones: editar ? html`${f.estado !== 'Bloqueado' ? html`<button class="btn s" data-a="modal" data-tipo="estadoMuelle" data-datos="${JSON.stringify({ id: f.id, estado: 'Bloqueado', motivo: '' })}">Bloquear</button>` : html`<button class="btn s pri" data-a="muelleDisponible" data-id="${f.id}">Marcar disponible</button>`}${f.estado !== 'Inactivo' && f.estado !== 'Bloqueado' ? html`<button class="btn s" data-a="modal" data-tipo="estadoMuelle" data-datos="${JSON.stringify({ id: f.id, estado: 'Inactivo', motivo: '' })}">Poner inactivo</button>` : ''}` : '',
      cuerpo: html`
        <div class="bloque"><span class="lbl">Ahora</span>
          ${f.camion ? html`<div class="caja"><span class="lbl">Camión</span><b><a href="#" data-a="abrir" data-tipo="camion" data-id="${f.camion}">${f.camion} · ${f.matricula}</a></b><span class="muted small">${f.origen} · ${U.fmtN(f.previstos)} paquetes</span>${f.prog !== null ? medidor(f.prog, 'info') : ''}</div>`
            : f.salida ? html`<div class="caja"><span class="lbl">Salida</span><b><a href="#" data-a="abrir" data-tipo="salida" data-id="${f.salida}">${f.codigo} · ${U.hhmm(f.hora)}</a></b><span class="muted small">Vehículo ${f.matricula}</span>${f.prog !== null ? medidor(f.prog, 'info') : ''}</div>`
            : html`<div class="caja"><b>${f.estado}</b><span class="muted small">${f.motivo || (f.fin ? 'Siguiente ocupación a las ' + U.hhmm(f.fin) : 'Sin ocupación prevista')}</span></div>`}</div>
        ${rm && rm.ritmo ? html`<div class="bloque"><span class="lbl">Eficiencia de descarga hoy</span>${kv([['Camiones descargados', rm.camiones], ['Ritmo', U.fmtD(rm.ritmo, 1) + ' paquetes/min'], ['Frente a la media', (rm.vsMedia > 0 ? '+' : '') + rm.vsMedia + ' %']])}${rm.vsMedia < -15 ? html`<div class="muted small">Más lento que la media incluso corrigiendo por tipo de camión: revisa la rampa niveladora o la cinta extensible.</div>` : ''}</div>` : ''}
        <div class="bloque"><span class="lbl">Ocupación prevista</span>${bloques.length ? html`<ol class="tl">${bloques.map((b) => html`<li><span class="h">${U.hhmm(b.ini)}</span><span class="${'p ' + (b.tipo === 'bloqueo' ? 'bad' : b.ini <= T && b.fin > T ? 'ok' : '')}"></span><div class="x"><b>${b.ref ? html`<a href="#" data-a="abrir" data-tipo="${b.ref.tipo}" data-id="${b.ref.id}">${b.etiqueta}</a>` : b.etiqueta}</b><div class="m"><span>${U.hhmm(b.ini)}–${U.hhmm(b.fin)}</span><span>${b.tipo === 'arrastre' ? 'Arrastre' : b.tipo === 'recogida' ? 'Recogidas' : b.tipo === 'salida' ? 'Carga' : 'Bloqueo'}</span></div></div></li>`)}</ol>` : vacio('Sin ocupación prevista.')}</div>`
    };
  };
  App.modales.estadoMuelle = (d) => ({
    titulo: (d.estado === 'Bloqueado' ? 'Bloquear' : 'Poner inactivo') + ' el muelle ' + d.id, form: 'estadoMuelleOk',
    cuerpo: html`<label class="campo"><span>Motivo</span><input class="inp" data-m="motivo" value="${d.motivo}" placeholder="${d.estado === 'Bloqueado' ? 'p. ej. Puerta seccional averiada' : 'p. ej. Sin personal de descarga'}"></label>
      <p class="muted small" style="margin:0">${d.estado === 'Bloqueado' ? 'Se avisa a mantenimiento, salta una alerta crítica y los camiones previstos se pueden reasignar a otros muelles.' : 'El muelle deja de recibir camiones nuevos hasta que se marque como disponible.'}</p>`,
    pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="${cls('btn', d.estado === 'Bloqueado' ? 'peligro' : 'pri')}">${d.estado === 'Bloqueado' ? 'Bloquear muelle' : 'Poner inactivo'}</button>`
  });
  App.acciones.estadoMuelleOk = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('muelle.estado', { id: d.id, estado: d.estado, motivo: d.motivo }, { ok: 'Muelle ' + d.id + ': ' + d.estado.toLowerCase() + '.' }); };
  App.acciones.muelleDisponible = (d) => App.cmd('muelle.estado', { id: d.id, estado: 'Disponible' }, { ok: 'Muelle ' + d.id + ' disponible.' });

  /* panel de zona (vista en vivo) */
  App.paneles.zona = function (id) {
    const T = App.T();
    const m = CIM.api.mundo;
    const vv = m.vivo(T);
    const z = vv.zonas.find((x) => x.id === id);
    if (!z) return null;
    const E = m.E;
    const estadoZona = { RCP: E.RECIBIDO, IND: E.INDUCIDO, CLS: E.CLASIFICADO, CON: E.EN_CONTENEDOR, EXP: E.CARGADO, INC: E.EN_INCIDENCIA, CUS: E.EN_CUSTODIA }[id];
    const pers = vv.personal.zonas.find((x) => x.id === ({ STA: 'CON', STB: 'CON', PAT: 'RCP' }[id] || id));
    let extra = '';
    if (id === 'PAT') { const pt = m.patio(T); extra = pt.length ? tabla({ clave: 'id', panel: 'camion', filas: pt, cols: [{ t: 'Camión', r: (c) => html`<span class="mono">${c.id}</span>` }, { t: 'Origen', k: 'origen' }, { t: 'Espera', r: (c) => est(c.tono, U.dur(c.espera)) }] }) : vacio('No hay camiones esperando.', 'check'); }
    else if (id === 'STA' || id === 'STB') { const l = vv.staging.filter((x) => x.tipo === (id === 'STA' ? 'arrastre' : 'reparto')).sort((a, b) => b.ocupacion - a.ocupacion).slice(0, 10); extra = tabla({ clave: 'ruta', panel: 'ruta', filas: l, cols: [{ t: 'Carril', r: (x) => html`<span class="mono">${x.carril}</span>` }, { t: 'Ruta', k: 'ruta' }, { t: 'Ocupación', w: '45%', r: (x) => medidor(x.ocupacion, x.tono) }] }); }
    else if (id === 'INC') { const l = m.incidenciasLista({ estado: 'abiertas' }, T).items.slice(0, 10); extra = l.length ? tabla({ clave: 'id', panel: 'incidencia', filas: l, cols: [{ t: 'ID', r: (x) => html`<span class="mono">${x.id}</span>` }, { t: 'Tipo', k: 'tipoNombre' }, { t: 'Prioridad', r: (x) => prio(x.prioridad) }] }) : vacio('Sin incidencias abiertas.', 'check'); }
    return {
      eyebrow: 'Zona del centro', titulo: z.nombre,
      sub: html`${est(z.tono, z.estado)}<span class="muted small">${z.detalle}</span>`,
      acciones: html`${estadoZona !== undefined ? html`<button class="btn s" data-a="irPaquetes" data-filtro="${JSON.stringify({ zona: String(estadoZona), fecha: 'todo' })}">${ic('paquete', 's')}Ver paquetes</button>` : ''}${App.puede('tareas.asignar') && !App.soloLectura() ? html`<button class="btn s" data-a="modal" data-tipo="tarea" data-datos="${JSON.stringify({ zona: ({ STA: 'STG', STB: 'STG' }[id] || id), titulo: '' })}">Crear tarea en esta zona</button>` : ''}`,
      cuerpo: html`<div class="grid g3" style="gap:8px">
          <div class="caja"><span class="lbl">${id === 'PAT' ? 'Camiones' : 'Paquetes'}</span><b class="num">${U.fmtN(z.paquetes)}</b></div>
          <div class="caja"><span class="lbl">Capacidad</span><b class="num">${U.fmtN(z.capacidad)}</b></div>
          <div class="caja"><span class="lbl">Ocupación</span><b class="num">${z.ocupacion} %</b></div></div>
        ${medidor(z.ocupacion, z.tono === 'idle' ? '' : z.tono)}
        ${pers ? html`<div class="bloque"><span class="lbl">Personal</span>${kv([['Presentes', pers.presentes + ' de ' + pers.plan + ' planificados'], ['Turno', vv.personal.turno.etiqueta]])}</div>` : ''}
        ${extra ? html`<div class="bloque"><span class="lbl">${id === 'PAT' ? 'Camiones en patio' : id === 'INC' ? 'Incidencias abiertas' : 'Carriles más llenos'}</span>${extra}</div>` : ''}
        <p class="muted small" style="margin:0">Estados: Normal (verde) por debajo del 80 % · Saturación por encima del 80 % · Bloqueado por encima del 100 % o con un equipo parado · Inactivo sin carga.</p>`
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
