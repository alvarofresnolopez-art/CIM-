/* =====================================================================
   13-vistas-inicio.js — Inicio (torre de control), vista en vivo,
   pantalla de planta, vista de red, centro de alertas y asistente.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos;
  const { html, raw, cls } = U;
  const { App, ic, est, prio, etqs, delta, medidor, kv, vacio, cabecera, card, chips, grupo, tabla, timeline, barras, lineas, spark, hbars, leyenda } = CIM.ui;
  const V = (App.vistas);
  CIM.vistas = CIM.vistas || {};

  const saludo = (T) => { const h = U.lp(T).hh; return h >= 6 && h < 14 ? 'Buenos días' : h >= 14 && h < 21 ? 'Buenas tardes' : 'Buenas noches'; };
  const tonoRiesgo = (r) => (!r ? 'ok' : r.nivel === 'alto' ? 'bad' : r.nivel === 'medio' ? 'warn' : 'ok');
  const txtRiesgo = (r) => (!r ? 'OK' : r.nivel === 'alto' ? 'Riesgo ' + r.prob + ' %' : r.nivel === 'medio' ? 'Atención ' + r.prob + ' %' : 'A tiempo');

  /* ---------- piezas compartidas ---------- */
  function flujoHTML(fl, opts = {}) {
    const max = Math.max(1, ...fl.etapas.filter((e) => e.id !== 'SALIDO').map((e) => e.n));
    return html`<div class="flujo" role="list" aria-label="Paquetes en cada etapa">${fl.etapas.map((e) => {
      const cuello = fl.cuello === e.id;
      const fin = e.id === 'SALIDO';
      return html`<button class="${cls('etapa', cuello && 'cuello', fin && 'final')}" role="listitem" data-a="ir" data-ruta="${{ EN_PATIO: 'op-entradas', RECIBIDO: 'op-vivo', INDUCIDO: 'op-clasificacion', CLASIFICADO: 'op-clasificacion', EN_CONTENEDOR: 'paq-contenedores', EN_STAGING: 'op-staging', CARGADO: 'op-salidas', SALIDO: 'op-salidas' }[e.id]}" title="${e.sub}">
        ${cuello ? html`<span class="tag">Cuello de botella</span>` : ''}
        <span class="nom">${e.nombre}</span><span class="v num">${U.fmtN(e.n)}</span>
        <span class="sub">${fin ? 'salidos hoy' : e.espera !== null && e.espera !== undefined ? 'espera ' + U.fmtD(e.espera, 1) + ' min' + (e.normal ? ' · normal ' + U.fmtD(e.normal, 1) : '') : e.sub}</span>
        ${fin ? '' : html`<span class="bar"><i style="${'width:' + Math.max(2, 100 * e.n / max) + '%'}"></i></span>`}
      </button>`;
    })}</div>`;
  }
  function muellesHTML(muelles, filtro) {
    return html`<div class="muelles">${muelles.filter((m) => !filtro || m.tipo === filtro).map((m) => html`<button class="${'muelle ' + m.tono}" data-a="abrir" data-tipo="muelle" data-id="${m.id}" data-k="${m.id}" title="${m.id + ' · ' + m.estado}">
      <span class="id">${m.id}<span class="dir">${m.tipo === 'entrada' ? 'Entrada' : 'Salida'}</span></span>
      <span class="info"><b>${m.estado}</b>${m.prog !== null && m.prog !== undefined && m.estado !== 'Libre' ? ' · ' + m.prog + ' %' : ''}</span>
      <span class="info">${m.camion ? 'Camión ' + m.camion + ' · ' + m.origen : m.codigo ? m.codigo : m.estado === 'Bloqueado' ? m.motivo : '—'}</span>
    </button>`)}</div>`;
  }
  function salidaItem(s, T) {
    const r = s.riesgo;
    const cuenta = s.hora - T;
    return html`<button class="sal-i" data-a="abrir" data-tipo="salida" data-id="${s.id}" data-k="${s.id}">
      <span class="hora">${U.hhmm(s.hora)}</span>
      <span style="min-width:0"><span class="cod"><span>${s.codigo}</span>${s.tipo === 'reparto' ? html`<span class="etq">FURGO</span>` : ''}</span><span class="muted small" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${s.destino} · ${s.vehiculo} · ${U.fmtN(s.cargados)}/${U.fmtN(s.previstos)}</span>
        <span style="display:block;margin-top:5px;max-width:240px">${medidor(s.pct, s.real ? 'ok' : tonoRiesgo(r))}</span></span>
      <span class="der">${s.real ? est(s.retraso ? 'warn' : 'ok', s.retraso ? 'Salió +' + s.retraso.min + ' min' : 'Salida') : est(tonoRiesgo(r), txtRiesgo(r))}<span class="${cls('cuenta', cuenta < 0 && 'bad')}">${s.real ? U.hhmm(s.real) : cuenta < 0 ? 'retraso ' + U.dur(-cuenta) : 'en ' + U.dur(cuenta)}</span></span>
    </button>`;
  }
  CIM.vistas.salidaItem = salidaItem;
  CIM.vistas.flujoHTML = flujoHTML;
  CIM.vistas.muellesHTML = muellesHTML;

  function iaCaja(ia, opts = {}) {
    const pred = ia.predicciones[0];
    const rec = ia.recomendaciones[0];
    const ret = ia.retrasos[0];
    const anom = ia.anomalias[0];
    const tercero = ret ? { k: 'Predicción de retraso', x: ret.texto, m: 'Quedan ' + U.fmtN(ret.pend) + ' paquetes por cargar. Salida a las ' + U.hhmm(ret.hora) + '.', ref: { tipo: 'salida', id: ret.salida } }
      : anom ? { k: 'Anomalía detectada', x: anom.texto, m: anom.detalle } : null;
    return html`<section class="ia-caja" aria-label="Asistente de operaciones">
      <div class="cab"><span class="t">${ic('ia')}Asistente de operaciones</span><span class="fila"><span class="ia-badge">IA · ACTUALIZADO ${U.hhmm(App.T())}</span>${App.puede('ia.usar') ? html`<button class="btn s" style="background:transparent;color:var(--on-dark-text);border-color:rgba(255,255,255,.22)" data-a="abrir" data-tipo="asistente" data-id="chat">Preguntar</button>` : ''}</span></div>
      <p class="ia-frase" style="margin:0">${ia.resumen}</p>
      <div class="ia-items">
        <div class="ia-it"><span class="k">Predicción</span><span class="x">${pred.texto}</span><span class="m">${pred.detalle}${pred.confianza ? ' Confianza: ' + pred.confianza + ' %.' : ''}</span></div>
        ${rec ? html`<div class="ia-it"><span class="k">Recomendación</span><span class="x">${rec.texto}</span><span class="m">${rec.motivo}</span>
          ${App.puede('tareas.asignar') && !App.soloLectura() ? html`<button class="btn s pri" data-a="aplicarRec" data-id="${rec.id}">${ic('check', 's')}Aplicar: crear tarea</button>` : ''}</div>`
          : html`<div class="ia-it"><span class="k">Recomendación</span><span class="x">El reparto de personal cubre la carga de la próxima hora.</span><span class="m">Se revisa cada minuto con las prealertas y el ritmo real.</span></div>`}
        ${tercero ? html`<div class="ia-it"><span class="k">${tercero.k}</span><span class="x">${tercero.x}</span><span class="m">${tercero.m}</span>${tercero.ref ? html`<button class="btn s" data-a="abrir" data-tipo="${tercero.ref.tipo}" data-id="${tercero.ref.id}">Ver salida</button>` : ''}</div>`
          : html`<div class="ia-it"><span class="k">Riesgos</span><span class="x">Sin salidas en riesgo en las próximas 3 horas.</span><span class="m">Probabilidad calculada con pendientes, ritmo de carga y hora de corte.</span></div>`}
      </div>
      ${opts.pie !== false ? html`<div class="ia-pie">Las recomendaciones se basan en las prealertas, el ritmo real y la productividad estándar de cada zona. Las métricas de personal son por zona, nunca individuales.</div>` : ''}
    </section>`;
  }
  CIM.vistas.iaCaja = iaCaja;

  /* =================================================================
     INICIO — torre de control del turno
     ================================================================= */
  V.inicio = {
    titulo: 'Inicio', permiso: 'inicio.ver',
    render() {
      const T = App.T();
      const d = App.q('/inicio');
      const k = d.kpis;
      const u = App.S.usuario;
      const tr = d.turno;
      const pt = d.personal;
      App._listaPanel = null;
      const horasDatos = d.horas.map((h) => ({ x: U.p2(h.h), v: h.real, v2: h.plan, hl: h.parcial, tip: U.p2(h.h) + ':00 · recibidos ' + (h.real === null ? '—' : U.fmtN(h.real)) + ' · plan ' + U.fmtN(h.plan) }));
      return html`
      ${cabecera({ eyebrow: html`Control operativo <span class="sep">·</span> ${d.centro.nombre}`, titulo: saludo(T) + ', ' + u.nombre,
        sub: U.fechaLarga(T).replace(/^./, (c) => c.toUpperCase()) + ' · ' + tr.etiqueta + ' · ' + pt.presentes + ' de ' + pt.total + ' operarios presentes',
        acciones: html`${App.S.t ? '' : html`<button class="btn" data-a="viajeEntrar">${ic('viaje', 's')}Viaje en el tiempo</button>`}<button class="btn" data-a="ir" data-ruta="planta">${ic('pantalla', 's')}Modo pantalla de planta</button>` })}
      <div class="kpis">
        <button class="kpi" data-a="ir" data-ruta="op-entradas"><span class="lbl">Recibidos · turno</span><span class="v num">${U.fmtN(k.recibidos.turno)}</span>
          <span class="d">${delta(k.recibidos.delta, { suf: ' %' })}<span>vs plan · ${U.fmtN(k.recibidos.dia)} hoy</span></span><span class="spark">${spark(k.recibidos.serie)}</span></button>
        <button class="kpi" data-a="ir" data-ruta="op-clasificacion"><span class="lbl">Clasificados · turno</span><span class="v num">${U.fmtN(k.clasificados.turno)}</span>
          <span class="d"><span>Lectura OK ${U.fmtD(k.clasificados.lectura, 1)} %</span></span><span class="spark">${spark(k.clasificados.serie)}</span></button>
        <button class="kpi" data-a="ir" data-ruta="op-salidas"><span class="lbl">Cargados · turno</span><span class="v num">${U.fmtN(k.cargados.turno)}</span>
          <span class="d"><span>${U.fmtN(k.cargados.salidos)} salidos hoy</span></span><span class="spark">${spark(k.cargados.serie)}</span></button>
        <button class="kpi" data-a="irFiltro" data-ruta="paq-db" data-filtro="pendientes"><span class="lbl">Pendientes en el centro</span><span class="v num">${U.fmtN(k.pendientes.n)}</span>
          <span class="d">${delta(k.pendientes.delta, { invertido: true })}<span>en la última hora</span></span></button>
        <button class="${cls('kpi', k.incidencias.criticas && 'alerta')}" data-a="ir" data-ruta="inc-abiertas"><span class="lbl">Incidencias abiertas</span><span class="v num">${U.fmtN(k.incidencias.abiertas)}${k.incidencias.criticas ? html`<small>${k.incidencias.criticas} críticas</small>` : ''}</span>
          <span class="d"><span>${U.fmtN(k.incidencias.hoy)} registradas hoy</span></span></button>
        <button class="kpi" data-a="ir" data-ruta="an-operacion"><span class="lbl">Paquetes / hora</span><span class="v num">${U.fmtN(k.ritmo.n)}<small>obj. ${U.fmtN(k.ritmo.objetivo)}</small></span>
          <span class="d" style="width:100%">${medidor(k.ritmo.pct, k.ritmo.pct >= 85 ? 'ok' : k.ritmo.pct >= 60 ? 'warn' : 'bad', 100)}</span><span class="d">${k.ritmo.pct} % del objetivo</span></button>
      </div>
      ${iaCaja(d.ia)}
      ${card({ titulo: 'Operación en tiempo real', icono: 'operacion', acciones: html`<span class="muted small">Paquetes en cada etapa ahora mismo${d.flujo.incidencia ? ' · ' + d.flujo.incidencia + ' en incidencias' : ''}${d.flujo.custodia ? ' · ' + U.fmtN(d.flujo.custodia) + ' en custodia' : ''}</span>`,
        cuerpo: html`${flujoHTML(d.flujo)}${d.flujo.cuello ? html`<div class="fila wrap small"><span class="est bad">Atasco en ${CIM.alertas.nombreCuello(d.flujo.cuello)}</span><span class="muted">La espera actual triplica lo normal cuando la cola supera la capacidad de inducción. Toca una etapa para ver su detalle.</span></div>` : ''}` })}
      <div class="grid g-21">
        ${card({ titulo: 'Ritmo por hora: real frente a plan', icono: 'analitica', acciones: leyenda([['Recibidos', 'var(--chart-1)'], ['Hora en curso', 'var(--accent)'], ['Plan', 'var(--accent)', true]]),
          cuerpo: barras(horasDatos, { h: 210, titulo: 'Paquetes recibidos por hora frente al plan', maxEtiquetas: 12, frac: 0.64 }) })}
        ${card({ titulo: 'Personal del turno por zona', icono: 'personal', acciones: html`<button class="btn s fantasma" data-a="ir" data-ruta="ta-plan">Planificación</button>`,
          cuerpo: html`<div class="col" style="gap:10px">${d.carga.filter((z) => z.demanda !== null).map((z) => html`<div>
            <div class="fila entre small"><b>${CIM.ia.ZONA_NOMBRE[z.id]}</b><span class="num">${z.presentes} presentes · ${z.necesarios} necesarios</span></div>
            ${medidor(Math.min(100, 100 * z.necesarios / Math.max(1, z.presentes)), z.margen < 0 ? 'bad' : z.margen === 0 ? 'warn' : 'ok')}
            <div class="muted small">${U.fmtN(z.demanda)} paquetes previstos en la próxima hora${z.margen < 0 ? ' · faltan ' + -z.margen : z.margen > 1 ? ' · margen de ' + z.margen : ''}</div></div>`)}</div>` })}
      </div>
      <div class="grid g3">
        ${card({ titulo: 'Estado de muelles', icono: 'muelle', acciones: html`<button class="btn s fantasma" data-a="ir" data-ruta="op-vivo">Plano</button>`, cuerpo: muellesHTML(d.muelles) })}
        ${card({ titulo: 'Próximas salidas', icono: 'ruta', sinPad: true, acciones: html`<button class="btn s fantasma" data-a="ir" data-ruta="op-salidas">Todas</button>`,
          cuerpo: d.proximasSalidas.length ? html`<div class="salidas-l">${d.proximasSalidas.map((s) => salidaItem(s, T))}</div>` : vacio('No hay salidas en las próximas horas.') })}
        ${card({ titulo: 'Alertas activas', icono: 'campana', sinPad: true, acciones: html`<button class="btn s fantasma" data-a="ir" data-ruta="alertas">Centro de alertas</button>`,
          cuerpo: d.alertas.length ? html`<div class="al-l">${d.alertas.map((a) => CIM.ui.itemAlerta(a))}</div>` : vacio('Sin alertas activas. El turno va bien.', 'check') })}
      </div>
      ${card({ titulo: 'Eventos en tiempo real', icono: 'lista', sinPad: true, acciones: html`<span class="muted small">Cada escaneo queda registrado una vez y para siempre</span>`,
        cuerpo: tabla({ clave: 'k', filas: d.eventos.map((e, i) => Object.assign({ k: e.paquete + e.codigo + e.t }, e)), cols: [
          { t: 'Hora', w: '90px', r: (e) => html`<span class="mono">${U.hhmmss(e.t)}</span>` },
          { t: 'Paquete', r: (e) => html`<a href="#" class="mono" data-a="abrir" data-tipo="paquete" data-id="${e.paquete}">${e.paquete}</a>` },
          { t: 'Evento', r: (e) => html`<span class="etq">${e.corto}</span>` },
          { t: 'Dónde', k: 'lugar' },
          { t: 'Operario', r: (e) => html`<span class="mono muted">${e.actor || 'Automático'}</span>` }] }) })}`;
    }
  };

  /* aplicar una recomendación de la IA: crea la tarea y la asigna al personal disponible */
  async function aplicarRecomendacion(rec, quien) {
    quien = quien || 'IA';
    const m = CIM.api.mundo, T = App.ahora();
    const t = rec.tarea;
    const origen = t.desde || t.zona;
    const ocupados = new Set();
    for (const x of m.tareas(T, { horas: 2 })) if (x.estado === 'En curso') for (const r of x.responsables || []) ocupados.add(r);
    const cand = m.personal.filter((p) => p.rol === 'OPERARIO' && m.filaUsuario(p, T).presente && m._zonaActual(p, T) === origen)
      .sort((a, b) => ocupados.has(a.i) - ocupados.has(b.i) || a.i - b.i).slice(0, t.operarios || 1);
    const r = await App.cmd('tarea.crear', { titulo: t.titulo, tipo: 'IA', zona: t.zona, prioridad: t.prioridad, origen: quien, revisor: rec.claveRevisor || '', operarios: t.operarios, responsables: cand.map((p) => p.i) });
    if (!r || !r.ok) return;
    // si la recomendación es mover personal, se aplica la reubicación (queda en la auditoría)
    if (t.desde && t.desde !== t.zona) for (const p of cand) await CIM.api.cmd('usuario.editar', { i: p.i, cambios: { zona: t.zona } }, App.usuarioCmd());
    App.aviso((quien === 'Revisor' ? 'El revisor ha puesto la tarea «' + t.titulo + '» a ' : 'Tarea creada y asignada a ') + (cand.length ? cand.map((p) => p.nombre + ' ' + p.apellidos.split(' ')[0][0] + '.').join(', ') : 'nadie todavía (no hay personal libre en la zona)') + '.', null, { a: 'abrir', tipo: 'tarea', id: r.id, t: 'Ver tarea' });
    App.programar();
  }
  CIM.vistas.aplicarRecomendacion = aplicarRecomendacion;
  App.acciones.aplicarRec = function (d) {
    const ia = CIM.api.mundo.ia(App.ahora());
    const rec = ia.recomendaciones.find((r) => r.id === d.id);
    if (rec) return aplicarRecomendacion(rec);
  };
  App.acciones.irFiltro = function (d) {
    if (d.filtro === 'pendientes') { App.V['paq-db'] = Object.assign(App.v('paq-db'), { estado: 'EN_PATIO,RECIBIDO,INDUCIDO,CLASIFICADO,EN_CONTENEDOR,EN_STAGING,EN_INCIDENCIA', fecha: 'hoy', page: 0 }); }
    App.ir(d.ruta);
  };

  /* =================================================================
     VISTA EN VIVO — plano del centro
     ================================================================= */
  V['op-vivo'] = {
    titulo: 'Vista en vivo', permiso: 'operacion.ver',
    render() {
      const d = App.q('/operacion/vivo');
      const z = {};
      d.zonas.forEach((x) => (z[x.id] = x));
      const zona = (id, span, extra) => {
        const x = z[id];
        return html`<button class="${'zona ' + x.tono}" style="${'grid-column: span ' + span}" data-a="abrir" data-tipo="zona" data-id="${id}" data-k="${id}">
          <span class="zn"><span>${x.nombre}</span>${est(x.tono, x.estado)}</span>
          <span class="zv num">${U.fmtN(x.paquetes)}${x.id === 'PAT' ? html`<small class="muted" style="font-size:12px;font-family:var(--f-body);font-weight:500"> camiones</small>` : ''}</span>
          ${x.capacidad && x.id !== 'PAT' ? medidor(x.ocupacion, x.tono === 'ok' ? 'ok' : x.tono === 'idle' ? '' : x.tono, null, 'fino') : ''}
          <span class="zd">${x.detalle}${x.capacidad && x.id !== 'PAT' ? ' · ' + x.ocupacion + ' %' : ''}${x.personal ? ' · ' + x.personal + ' personas' : ''}</span>
          ${extra || ''}
        </button>`;
      };
      const mEnt = d.muelles.filter((m) => m.tipo === 'entrada'), mSal = d.muelles.filter((m) => m.tipo === 'salida');
      const mini = (m) => html`<button class="${'mini-m ' + m.tono}" data-a="abrir" data-tipo="muelle" data-id="${m.id}" data-k="${m.id}" title="${m.id + ' · ' + m.estado + (m.camion ? ' · camión ' + m.camion : m.codigo ? ' · ' + m.codigo : '')}"><b>${m.id}</b>${m.estado}${m.prog !== null && m.estado !== 'Libre' ? ' ' + m.prog + '%' : ''}</button>`;
      return html`
      ${cabecera({ eyebrow: 'Operación', titulo: 'Vista en vivo', sub: 'El centro dibujado como la nave: cada zona muestra su carga, su estado y las personas que trabajan en ella. Toca una zona o un muelle para ver el detalle.',
        acciones: html`<div class="leyenda"><span><i style="background:var(--ok)"></i>Normal</span><span><i style="background:var(--warn)"></i>Saturación</span><span><i style="background:var(--bad)"></i>Bloqueado</span><span><i style="background:var(--line-2)"></i>Inactivo</span></div>` })}
      ${d.parada ? html`<div class="card card-c" style="border-color:var(--bad);background:var(--bad-bg)"><b>${ic('alerta', 's')} Sorter parado: ${d.parada.linea}</b><span>${d.parada.causa}. Clasificación manual de emergencia activada.</span></div>` : ''}
      <div class="plano" role="region" aria-label="Plano del centro">
        <div class="fila-m" style="${'grid-template-columns: 90px repeat(' + mEnt.length + ', minmax(0,1fr))'}"><span class="lbl" style="align-self:center">Muelles de entrada</span>${mEnt.map(mini)}</div>
        ${zona('PAT', 3)}${zona('RCP', 5)}${zona('INC', 2)}${zona('CUS', 2)}
        ${zona('IND', 3)}${zona('CLS', 5)}${zona('AV', 2)}${zona('ADR', 2)}
        ${zona('CON', 12)}
        ${zona('STA', 6)}${zona('STB', 6)}
        ${zona('EXP', 12)}
        <div class="fila-m" style="${'grid-template-columns: 90px repeat(' + mSal.length + ', minmax(0,1fr))'}"><span class="lbl" style="align-self:center">Muelles de salida</span>${mSal.map(mini)}</div>
      </div>
      ${card({ titulo: 'Flujo del paquete', icono: 'operacion', cuerpo: flujoHTML(d.flujo) })}
      <div class="grid g2">
        ${card({ titulo: 'Staging: carriles más llenos', icono: 'zona', sinPad: true, acciones: html`<button class="btn s fantasma" data-a="ir" data-ruta="op-staging">Todos los carriles</button>`,
          cuerpo: tabla({ clave: 'ruta', panel: 'ruta', filas: d.staging.slice().sort((a, b) => b.ocupacion - a.ocupacion).slice(0, 8), cols: [
            { t: 'Carril', r: (f) => html`<b class="mono">${f.carril}</b>` }, { t: 'Ruta', k: 'ruta' }, { t: 'Paquetes', n: 1, r: (f) => U.fmtN(f.paquetes) + ' / ' + U.fmtN(f.capacidad) },
            { t: 'Ocupación', w: '30%', r: (f) => medidor(f.ocupacion, f.tono) }, { t: 'Estado', r: (f) => est(f.tono, f.estado) }] }) })}
        ${card({ titulo: 'Personal presente por zona', icono: 'personal', cuerpo: html`<div class="col">${d.personal.zonas.map((zz) => html`<div class="fila entre"><span>${zz.nombre}</span><span class="fila" style="width:55%">${medidor(100 * zz.presentes / Math.max(1, zz.plan), zz.presentes < zz.plan ? 'warn' : 'ok')}<span class="num small nowrap">${zz.presentes}/${zz.plan}</span></span></div>`)}</div>` })}
      </div>`;
    }
  };

  /* =================================================================
     PANTALLA DE PLANTA — televisores, rotación automática
     ================================================================= */
  CIM.vistas.planta = function () {
    const T = App.ahora();
    const d = CIM.api.q('/inicio', {});
    const paso = Math.floor(Date.now() / 20000) % 4;
    const P = App.S.plantaFija !== undefined && App.S.plantaFija !== null ? App.S.plantaFija : paso;
    let cuerpo;
    if (P === 0) cuerpo = html`<h2>Indicadores del turno</h2><div class="planta-kpis">
      <div class="planta-k"><div class="v num">${U.fmtN(d.kpis.recibidos.turno)}</div><div class="n">Recibidos</div></div>
      <div class="planta-k"><div class="v num">${U.fmtN(d.kpis.clasificados.turno)}</div><div class="n">Clasificados</div></div>
      <div class="planta-k"><div class="v num">${U.fmtN(d.kpis.cargados.turno)}</div><div class="n">Cargados</div></div>
      <div class="planta-k"><div class="v num">${U.fmtN(d.kpis.ritmo.n)}</div><div class="n">Paquetes por hora · objetivo ${U.fmtN(d.kpis.ritmo.objetivo)}</div>${medidor(d.kpis.ritmo.pct, 'acc')}</div>
    </div><div style="margin-top:6px">${flujoHTML(d.flujo)}</div>`;
    else if (P === 1) cuerpo = html`<h2>Próximas salidas</h2><div class="planta-sal">${d.proximasSalidas.slice(0, 6).map((s) => html`<div class="planta-s"><span class="h">${U.hhmm(s.hora)}</span><div><b>${s.codigo}</b> · ${s.destino}<div style="margin-top:10px">${medidor(s.pct, s.riesgo && s.riesgo.nivel === 'alto' ? 'bad' : 'acc')}</div></div><span class="c">${s.real ? 'SALIDA' : s.hora - T < 0 ? '+' + Math.round((T - s.hora) / 60000) + ' min' : Math.round((s.hora - T) / 60000) + ' min'}</span></div>`)}</div>`;
    else if (P === 2) cuerpo = html`<h2>Estado de muelles</h2><div style="font-size:15px">${muellesHTML(d.muelles)}</div>`;
    else cuerpo = html`<h2>Alertas activas</h2>${d.alertas.length ? html`<div class="col" style="gap:12px">${d.alertas.slice(0, 6).map((a) => html`<div class="planta-k" style="display:flex;gap:18px;align-items:center;font-size:24px"><span class="${'icono-sev ' + a.sev}" style="width:46px;height:46px">${ic('alerta', 'l')}</span><span><b>${a.titulo}</b><div class="n" style="font-size:16px">${a.sevNombre} · desde las ${U.hhmm(a.t)}</div></span></div>`)}</div>` : html`<div class="planta-k" style="font-size:30px">Sin alertas activas. ¡Buen turno, equipo!</div>`}`;
    return html`<div class="planta" role="region" aria-label="Pantalla de planta">
      <div class="planta-cab"><div class="marca" style="font-size:26px;padding:0"><span class="marca-sq" style="width:30px;height:30px"></span><span>${CIM.api.mundo.cfg.nombre}</span></div>
        <div class="fila" style="gap:20px"><span class="r">${U.hhmm(T)}</span><button class="btn" data-a="plantaSalir" style="background:transparent;color:#F1EDE6;border-color:#48423D">${ic('x', 's')}Salir</button></div></div>
      <div style="flex:1;display:flex;flex-direction:column;gap:18px">${cuerpo}</div>
      <div class="planta-puntos">${[0, 1, 2, 3].map((i) => html`<i class="${i === P ? 'on' : ''}"></i>`)}</div>
      <div style="text-align:center;color:#6B645C;font-size:14px">Rotación automática cada 20 s · objetivos de equipo, sin datos personales</div>
    </div>`;
  };
  App.vistas.planta = { titulo: 'Pantalla de planta', permiso: 'inicio.ver', render: () => '' };
  App.acciones.plantaSalir = () => App.ir(D.ROL[App.S.usuario.rol].inicio === 'pda' ? 'ta-mias' : 'inicio');

  /* =================================================================
     VISTA DE RED — todos los centros
     ================================================================= */
  V.red = {
    titulo: 'Vista de red', permiso: 'inicio.ver',
    render() {
      const d = App.q('/red');
      return html`${cabecera({ eyebrow: 'Dirección de red', titulo: 'Todos los centros', sub: 'Cada centro con su semáforo. El centro abierto se muestra en tiempo real; el resto, con su resumen de la jornada.' })}
      <div class="grid g2">${d.centros.map((c) => html`<div class="card card-c" data-k="${c.id}">
        <div class="fila entre"><span class="lbl">${c.tipo} · ${D.CENTROS[c.id].codigo}</span>${est(c.tono, c.tono === 'bad' ? 'Alertas críticas' : c.tono === 'warn' ? 'Atención' : 'Normal')}</div>
        <h2 style="font-size:20px;font-weight:800">${c.nombre}</h2><div class="muted small">${c.ciudad}${c.activo ? ' · centro abierto' : ''}</div>
        <div class="grid g4" style="gap:10px">
          <div class="caja"><span class="lbl">Recibidos</span><b class="num">${U.fmtN(c.recibidos)}</b></div>
          <div class="caja"><span class="lbl">En proceso</span><b class="num">${U.fmtN(c.pendientes)}</b></div>
          <div class="caja"><span class="lbl">Incidencias</span><b class="num">${U.fmtN(c.incidencias)}</b></div>
          <div class="caja"><span class="lbl">Salidas a tiempo</span><b class="num">${U.fmtD(c.aTiempo, 1)} %</b></div>
        </div>
        <div>${medidor(100 * c.recibidos / Math.max(1, c.previsto), 'info')}<div class="muted small" style="margin-top:4px">${Math.round(100 * c.recibidos / Math.max(1, c.previsto))} % del volumen previsto del día (${U.fmtN(c.previsto)})</div></div>
        ${!c.activo && App.S.usuario.centros.includes(c.id) ? html`<div><button class="btn s" data-a="elegirCentro" data-centro="${c.id}">Abrir este centro</button></div>` : ''}
      </div>`)}</div>`;
    }
  };

  /* =================================================================
     CENTRO DE ALERTAS
     ================================================================= */
  V.alertas = {
    titulo: 'Centro de alertas', permiso: 'inicio.ver',
    render() {
      const v = App.v();
      const est0 = v.estado || 'activas';
      const d = App.q('/alertas', { estado: est0, sev: v.sev || '' });
      App._listaPanel = { tipo: 'alerta', ids: d.items.map((a) => a.id) };
      return html`${cabecera({ eyebrow: 'Alertas', titulo: 'Centro de alertas', sub: 'El programa no solo muestra datos: avisa. Cada alerta explica por qué salta, qué hacer y queda en el historial con quién la vio y quién la resolvió.' })}
      <div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <div class="kpi"><span class="lbl">Activas</span><span class="v num">${d.resumen.activas}</span></div>
        <div class="${cls('kpi', d.resumen.criticas && 'alerta')}"><span class="lbl">Críticas</span><span class="v num">${d.resumen.criticas}</span></div>
        <div class="kpi"><span class="lbl">Sin ver</span><span class="v num">${d.resumen.nuevas}</span></div>
      </div>
      <div class="filtros">${chips('estado', [['activas', 'Activas'], ['historial', 'Historial'], ['todas', 'Todas']], est0)}<span class="tb-sep" style="background:var(--line)"></span>
        ${chips('sev', [['', 'Todas'], ['critica', 'Críticas'], ['importante', 'Importantes'], ['aviso', 'Avisos']], v.sev || '')}</div>
      ${card({ sinPad: true, cuerpo: tabla({ clave: 'id', panel: 'alerta', filas: d.items, claseFila: (a) => (a.activa && a.sev === 'critica' ? 'bad' : a.activa && a.sev !== 'info' ? 'warn' : !a.activa ? 'atenuada' : ''), cols: [
        { t: 'Gravedad', r: (a) => html`<span class="${'sev ' + a.sev}">${a.sevNombre}</span>` },
        { t: 'Alerta', cls: 'wrap', r: (a) => html`<b>${a.titulo}</b><span class="sub">${a.accion || ''}</span>` },
        { t: 'Apareció', r: (a) => U.hhmm(a.t) + (U.startOfDay(a.t) !== U.startOfDay(App.T()) ? ' · ' + U.fechaCorta(a.t) : '') },
        { t: 'Estado', r: (a) => est(a.estado === 'Resuelta' ? 'ok' : a.estado === 'Vista' ? 'info' : 'warn', a.estado) },
        { t: 'Vista por', r: (a) => (a.vista ? a.vista.u + ' · ' + U.hhmm(a.vista.t) : '—') },
        { t: 'Resuelta por', r: (a) => (a.resuelta ? (a.resuelta.auto ? 'Sistema (condición superada)' : a.resuelta.u) + ' · ' + U.hhmm(a.resuelta.t) : '—') },
        { t: 'Duración', n: 1, r: (a) => U.dur(a.duracion) }] }) })}`;
    }
  };

  /* panel de alerta */
  App.paneles.alerta = function (id) {
    const T = App.T();
    const a = CIM.api.mundo.alertasEn(T).find((x) => x.id === id);
    if (!a) return null;
    const ref = a.ref || {};
    const verRef = ref.tipo === 'vista' ? html`<button class="btn s" data-a="ir" data-ruta="${ref.id}">Ir a la pantalla</button>` : ref.tipo ? html`<button class="btn s" data-a="abrir" data-tipo="${ref.tipo}" data-id="${ref.id}">Ver ${({ salida: 'salida', muelle: 'muelle', ruta: 'ruta', camion: 'camión', incidencia: 'incidencia', zona: 'zona' })[ref.tipo] || 'detalle'}</button>` : '';
    const puede = App.puede('alertas.gestionar') && !App.soloLectura();
    const riesgo = a.tipo === 'salida';
    let veredicto = '';
    if (riesgo) {
      const nec = (a.detalle.find((x) => x[0] === 'Tiempo necesario') || [])[1], disp = (a.detalle.find((x) => x[0] === 'Tiempo disponible') || [])[1];
      veredicto = html`<div class="veredicto">${a.sev === 'critica' ? html`${est('bad', 'No llegará a tiempo')}` : html`${est('warn', 'Puede retrasarse')}`}<span class="muted small">Necesita ${nec}, tiene ${disp}.</span></div>`;
    }
    return {
      eyebrow: html`<span class="${'sev ' + a.sev}">${a.sevNombre}</span>`, titulo: a.titulo,
      sub: html`${est(a.activa ? (a.sev === 'critica' ? 'bad' : 'warn') : 'ok', a.activa ? 'Activa' : 'Resuelta')}<span class="muted small">Desde las ${U.hhmm(a.t)} · ${U.dur(a.duracion)}</span>`,
      acciones: html`${verRef}${puede && a.activa && a.estado === 'Nueva' ? html`<button class="btn s" data-a="alertaVer" data-id="${a.id}">${ic('check', 's')}Marcar como vista</button>` : ''}${puede && a.activa ? html`<button class="btn s pri" data-a="alertaResolver" data-id="${a.id}">Resolver</button>` : ''}${puede && a.activa && App.puede('tareas.asignar') ? html`<button class="btn s" data-a="modal" data-tipo="tarea" data-datos="${JSON.stringify({ titulo: a.accion || a.titulo, prioridad: a.sev === 'critica' ? 'Crítica' : 'Alta', instrucciones: a.titulo })}">Crear tarea</button>` : ''}`,
      cuerpo: html`
        <div class="bloque"><span class="lbl">Por qué salta</span><dl class="explica">${a.detalle.map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>${veredicto}</div>
        ${a.accion ? html`<div class="bloque"><span class="lbl">Qué hacer</span><p style="margin:0">${a.accion}</p></div>` : ''}
        <div class="bloque"><span class="lbl">Historial</span>${kv([['Apareció', U.fechaHora(a.t)], ['Vista por', a.vista ? a.vista.u + ' · ' + U.hhmm(a.vista.t) : 'Nadie todavía'], ['Resuelta por', a.resuelta ? (a.resuelta.auto ? 'Sistema: la condición dejó de cumplirse' : a.resuelta.u) + ' · ' + U.hhmm(a.resuelta.t) : '—'], ['Duración', U.dur(a.duracion)], ['Nota', a.resuelta && a.resuelta.nota]])}</div>
        <p class="muted small" style="margin:0">Regla: ${({ salida: 'salida con riesgo de no llegar a su hora', muelle: 'muelle bloqueado', staging: 'carril de staging por encima de capacidad', patio: 'camión esperando muelle', equipo: 'parada del sorter', incidencia: 'incidencia crítica sin resolver', planificacion: 'paquetes desplazados por salidas llenas', flujo: 'tiempo de espera muy por encima de lo normal', vehiculo: 'vehículo cerca de su capacidad o averiado', integracion: 'integración sin mensajes', anomalia: 'anomalía detectada por el asistente' })[a.tipo] || a.tipo}. Los umbrales se configuran en Administración › Reglas.</p>`
    };
  };
  App.acciones.alertaVer = (d) => App.cmd('alerta.ver', { id: d.id });
  App.acciones.alertaResolver = (d) => App.modal('resolverAlerta', { id: d.id, nota: '' });
  App.modales.resolverAlerta = (d) => ({
    titulo: 'Resolver alerta', form: 'resolverAlertaOk',
    cuerpo: html`<label class="campo"><span>Qué se ha hecho</span><textarea class="inp" rows="3" data-m="nota" placeholder="p. ej. Reforzada la carga con 2 operarios; la salida sale a su hora">${d.nota}</textarea></label><p class="muted small" style="margin:0">Si la condición sigue cumpliéndose, la alerta queda resuelta y no vuelve a avisar hasta que se repita.</p>`,
    pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Resolver</button>`
  });
  App.acciones.resolverAlertaOk = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('alerta.resolver', { id: d.id, nota: d.nota }, { ok: 'Alerta resuelta.' }); };

  /* =================================================================
     ASISTENTE (chat) — usa Claude cuando el visor lo permite
     ================================================================= */
  App.paneles.asistente = function () {
    const S = App.S;
    const chat = S.chat || (S.chat = []);
    const sugs = ['¿Por qué ayer tuvimos tantos retrasos?', '¿Qué muelle es menos eficiente?', '¿En qué franja horaria se producen más incidencias?', '¿Qué día de la semana tenemos más volumen?', '¿Qué salidas pueden retrasarse ahora?', '¿Cuánto tardamos desde la llegada hasta la carga?'];
    return {
      eyebrow: 'Inteligencia operativa', titulo: 'Asistente de operaciones',
      sub: html`<span class="muted small">${App._claudeOk ? 'Responde Claude con los datos del centro (usa tu cuenta; la primera vez pide permiso).' : 'Analiza los datos del centro: volumen, personal, incidencias, tiempos, vehículos y muelles.'}</span>`,
      cuerpo: html`<div class="chat" id="chat">
        ${chat.length ? chat.map((m) => (m.rol === 'yo' ? html`<div class="msg yo">${m.texto}</div>` : html`<div class="msg ia">${md(m.texto)}${m.puntos && m.puntos.length ? html`<ul>${m.puntos.map((p) => html`<li>${md(p)}</li>`)}</ul>` : ''}${m.recomendacion ? html`<div class="rec">Recomendación: ${m.recomendacion}</div>` : ''}${m.nota ? html`<div class="fuentes">${m.nota}</div>` : ''}${m.fuentes && m.fuentes.length ? html`<div class="fuentes">Fuentes: ${m.fuentes.join(' · ')}${m.modo ? ' · ' + m.modo : ''}</div>` : ''}${m.ref ? html`<div style="margin-top:6px"><button class="btn xs" data-a="abrir" data-tipo="${m.ref.tipo}" data-id="${m.ref.id}">Abrir</button></div>` : ''}</div>`))
          : html`<div class="msg ia">Hola, ${S.usuario.nombre}. Pregúntame lo que quieras sobre la operación: por qué hubo retrasos, qué zona va justa de personal, qué ocurrió un día concreto o dónde está un paquete.</div>`}
        ${S.chatPensando ? html`<div class="msg ia muted">${S.chatParcial ? md(S.chatParcial) : 'Analizando volumen, personal, incidencias y tiempos…'}</div>` : ''}
      </div>
      <div class="sugerencias">${sugs.map((q) => html`<button data-a="chatSug" data-q="${q}">${q}</button>`)}</div>
      <form data-form="chatEnviar" class="fila" style="position:sticky;bottom:-30px;background:var(--surface);padding:8px 0 4px">
        <input class="inp" id="chat-q" data-g="chatQ" value="${S.chatQ || ''}" placeholder="Escribe tu pregunta…" autocomplete="off" aria-label="Pregunta">
        ${S.chatPensando ? html`<button type="button" class="btn" data-a="chatParar">Parar</button>` : html`<button type="submit" class="btn pri">${ic('flecha', 's')}</button>`}
      </form>`
    };
  };
  function md(t) { return raw(U.esc(t || '').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')); }
  App.acciones.chatSug = (d) => { App.S.chatQ = d.q; App.acciones.chatEnviar(); };
  App.acciones.chatParar = () => { if (App._chatCtl) App._chatCtl.abort(); };
  App.acciones.chatEnviar = async function () {
    const q = (App.S.chatQ || '').trim();
    if (!q || App.S.chatPensando) return;
    App.S.chat.push({ rol: 'yo', texto: q });
    App.S.chatQ = '';
    App.set({ chatPensando: true, chatParcial: '' });
    const desplazar = () => setTimeout(() => { const p = document.querySelector('.panel-cuerpo'); if (p) p.scrollTop = p.scrollHeight; }, 30);
    desplazar();
    let resp = null;
    const sample = await obtenerSample();
    if (sample) {
      try { resp = await preguntarClaude(sample, q); } catch (e) { if (e && e.code === 'cancelled') { App.set({ chatPensando: false }); return; } if (e && ['not_granted', 'sampling_disabled', 'capability_disabled', 'tools_unavailable'].includes(e.code)) App._claudeNo = true; resp = null; }
    }
    if (!resp) {
      const r = CIM.api.post('/ia/preguntar', { pregunta: q });
      resp = Object.assign({ modo: 'análisis local' }, r);
    }
    App.S.chat.push(Object.assign({ rol: 'ia' }, resp));
    App.set({ chatPensando: false, chatParcial: '' });
    desplazar();
  };
  async function obtenerSample() {
    if (App._claudeNo) return null;
    try {
      if (!root.claude || !root.claude.use) return null;
      const s = await Promise.race([root.claude.use('sample'), new Promise((r) => setTimeout(() => r(null), 2500))]);
      App._claudeOk = !!s;
      return s;
    } catch (e) { return null; }
  }
  async function preguntarClaude(sample, q) {
    const m = CIM.api.mundo;
    const T = App.ahora();
    const ini = m.inicio(T);
    const contexto = {
      centro: m.cfg.nombre, ahora: U.fechaHora(T), turno: ini.turno.etiqueta,
      kpis: { recibidosTurno: ini.kpis.recibidos.turno, recibidosHoy: ini.kpis.recibidos.dia, previsionDia: ini.kpis.recibidos.previstoDia, clasificadosTurno: ini.kpis.clasificados.turno, cargadosTurno: ini.kpis.cargados.turno, pendientes: ini.kpis.pendientes.n, incidenciasAbiertas: ini.kpis.incidencias.abiertas, paquetesHora: ini.kpis.ritmo.n, objetivoHora: ini.kpis.ritmo.objetivo },
      flujo: ini.flujo.etapas.map((e) => ({ etapa: e.nombre, paquetes: e.n, esperaMin: e.espera, normalMin: e.normal })), cuello: ini.flujo.cuello,
      proximasSalidas: ini.proximasSalidas.map((s) => ({ codigo: s.codigo, hora: U.hhmm(s.hora), cargados: s.cargados, previstos: s.previstos, riesgo: s.riesgo && s.riesgo.prob })),
      alertasActivas: ini.alertas.map((a) => a.titulo), resumenIA: ini.ia.resumen
    };
    const tools = [
      { name: 'consultar_dia', description: 'Estadísticas de un día del centro (volumen, retrasos, incidencias, paradas del sorter, ausencias, tiempos). Fecha en formato AAAA-MM-DD. Devuelve también la media de los mismos días de semana anteriores.',
        inputSchema: { type: 'object', properties: { fecha: { type: 'string', description: 'AAAA-MM-DD' } }, required: ['fecha'] },
        execute: (i) => { const d0 = U.fromDayKey(String(i.fecha)); const x = m.datosDia(d0, T); const ref = []; for (let k = 1; k <= 4; k++) ref.push(CIM.historico.dia(m.centroId, U.dayKey(d0 - k * 7 * U.DAY + 12 * U.HOUR))); return { dia: x, mediaMismoDiaSemana: { paquetes: Math.round(U.sum(ref, (r) => r.paquetes) / 4), retrasos: U.sum(ref, (r) => r.retrasos) / 4, incidencias: Math.round(U.sum(ref, (r) => r.incidencias) / 4), ausencias: U.sum(ref, (r) => r.ausencias) / 4 } }; } },
      { name: 'consultar_rango', description: 'Volumen, retrasos e incidencias por día entre dos fechas (máx. 120 días). Úsalo para tendencias, comparativas o «qué día…».',
        inputSchema: { type: 'object', properties: { desde: { type: 'string' }, hasta: { type: 'string' } }, required: ['desde', 'hasta'] },
        execute: (i) => CIM.historico.rango(m.centroId, String(i.desde), String(i.hasta)).slice(0, 120).map((d) => ({ fecha: d.fecha, paquetes: d.paquetes, retrasos: d.retrasos, incidencias: d.incidencias, sla: d.sla, hito: d.hito })) },
      { name: 'consultar_salidas', description: 'Salidas de hoy con hora, ruta, carga, pendientes, riesgo de retraso (probabilidad %) y retraso real si ya salieron.',
        execute: () => m.salidasLista({}, T).items.map((s) => ({ codigo: s.codigo, hora: U.hhmm(s.hora), destino: s.destino, previstos: s.previstos, cargados: s.cargados, riesgo: s.riesgo ? s.riesgo.prob : null, salio: s.real ? U.hhmm(s.real) : null, retrasoMin: s.retraso ? s.retraso.min : 0, motivo: s.retraso ? s.retraso.motivo : null })).slice(0, 120) },
      { name: 'consultar_incidencias', description: 'Incidencias de hoy por tipo, zona, origen y tiempo medio de resolución; y las abiertas ahora.',
        execute: () => { const a = m.incidenciasAnalisis({ dias: 1 }, T); const ab = m.incidenciasLista({ estado: 'abiertas' }, T); return { analisis: a, abiertas: ab.items.slice(0, 25).map((x) => ({ id: x.id, tipo: x.tipoNombre, prioridad: x.prioridad, minutos: Math.round(x.edad / 60000), zona: x.zonaNombre })) }; } },
      { name: 'consultar_muelles', description: 'Estado actual de cada muelle y eficiencia de descarga de hoy por muelle (corregida por tipo de vehículo).',
        execute: () => ({ estado: m.muellesEntrada.concat(m.muellesSalida).map((x) => m.filaMuelle(x, T)).map((x) => ({ id: x.id, tipo: x.tipo, estado: x.estado, camion: x.camion, salida: x.codigo })), eficiencia: m.ritmoMuelles(T).muelles.map((x) => ({ id: x.id, camiones: x.camiones, paquetesMin: x.ritmo && Math.round(x.ritmo * 10) / 10, vsMediaPct: x.vsMedia })) }) },
      { name: 'consultar_personal', description: 'Personal presente por zona en el turno actual frente a los necesarios para la próxima hora (datos por zona, nunca individuales).',
        execute: () => m.cargaZonas(T).map((z) => ({ zona: CIM.ia.ZONA_NOMBRE[z.id], presentes: z.presentes, planificados: z.plan, necesarios: z.necesarios, demandaProximaHora: z.demanda })) },
      { name: 'buscar_paquete', description: 'Estado, ubicación y últimos eventos de un paquete por su código (PK-…, número de seguimiento o ENV-…).',
        inputSchema: { type: 'object', properties: { codigo: { type: 'string' } }, required: ['codigo'] },
        execute: (i) => { const f = m.fichaPaquete(String(i.codigo), T); if (!f) throw new Error('No existe ese paquete'); return { id: f.id, estado: f.estadoNombre, ubicacion: f.ubicacion, salida: f.salida, servicio: f.servicioNombre, eventos: f.historial.slice(0, 8).map((e) => U.hhmm(e.t) + ' ' + e.nombre) }; } }
    ];
    const historia = App.S.chat.slice(-7, -1).map((x) => ({ role: x.rol === 'yo' ? 'user' : 'assistant', content: x.rol === 'yo' ? x.texto : (x.texto + (x.puntos ? '\n- ' + x.puntos.join('\n- ') : '')) }));
    const instr = 'Eres el asistente de operaciones de un centro logístico de paquetería (simulación de demostración del programa de gestión). Responde SIEMPRE en español de España, en 2-5 frases o una lista corta, con cifras concretas sacadas de los datos (usa las herramientas cuando necesites más datos). No inventes datos: si algo no está, dilo. Termina, si procede, con UNA recomendación accionable precedida de «Recomendación:». Las métricas de personal son por zona; no evalúes a personas concretas. Formato: texto plano con **negritas** para la cifra clave; listas con guiones.\n\nEstado actual del centro (JSON):\n' + JSON.stringify(contexto);
    const turnos = [{ role: 'user', content: instr }].concat(historia.length ? historia : []).concat([{ role: 'user', content: q }]);
    // la lista debe empezar y acabar con turno de usuario
    const ctl = new AbortController();
    App._chatCtl = ctl;
    const lim = await sample.limits().catch(() => null);
    const opts = { signal: ctl.signal, cache: lim && lim.tools ? undefined : false, onText: ({ text }) => { App.S.chatParcial = text; App.programar(); } };
    if (lim && lim.tools) opts.tools = tools.slice(0, lim.tools.maxCount || tools.length); else opts.cache = false;
    if (opts.cache === undefined) delete opts.cache;
    const r = await sample(turnos, opts);
    let texto = r.text.trim();
    let rec = null;
    const mm = texto.match(/\n?\s*\**Recomendaci[oó]n:?\**:?\s*(.+)$/is);
    if (mm) { rec = mm[1].trim(); texto = texto.slice(0, mm.index).trim(); }
    const lineas = texto.split('\n');
    const puntos = lineas.filter((l) => /^\s*[-•*]\s+/.test(l)).map((l) => l.replace(/^\s*[-•*]\s+/, ''));
    const resto = lineas.filter((l) => !/^\s*[-•*]\s+/.test(l)).join('\n').trim();
    return { texto: resto || texto, puntos, recomendacion: rec, fuentes: ['Datos del centro'], modo: 'respuesta de Claude' + (r.truncated ? ' (recortada)' : '') };
  }
})(typeof window !== 'undefined' ? window : globalThis);
