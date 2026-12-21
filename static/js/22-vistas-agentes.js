/* =====================================================================
   22-vistas-agentes.js — pestaña 1 de 3: «Agentes IA».

   Todo lo de la IA en una pantalla:
     1. Flujo de los agentes, con lo que está haciendo cada uno ahora.
        · En directo: asistente -> revisor -> supervisor
        · Plan del día: lector -> previsor -> planificador <-> revisor -> supervisor
     2. Recomendaciones que han pasado el revisor (con «Aplicar»).
     3. Plan diario de muelles y mozos (sube el fichero SEUR o usa el ejemplo).
     4. Historial de decisiones del revisor y estado de Ollama.
   Datos: CIM.revisor (21-revisor-ia.js) y POST api/v1/agentes/plan-diario.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util;
  const { html, cls } = U;
  const { App, ic, est, cabecera, card, chips, tabla } = CIM.ui;
  const V = App.vistas;

  document.head.insertAdjacentHTML('beforeend', `<style>
    .ag-kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    @media (max-width: 700px) { .ag-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .ag-dos { display: grid; gap: var(--gap); grid-template-columns: minmax(0, 1fr) 300px; align-items: start; }
    .ag-mitad { display: grid; gap: var(--gap); grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; }
    @media (max-width: 1000px) { .ag-dos, .ag-mitad { grid-template-columns: minmax(0, 1fr); } }

    .flujo-carril { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 12px; align-items: center; }
    .flujo-carril + .flujo-carril { margin-top: 14px; padding-top: 14px; border-top: 1px dashed var(--line, rgba(127,127,127,.25)); }
    .flujo-nombre { font: 600 11px/1.3 var(--f-mono, monospace); text-transform: uppercase; letter-spacing: .06em; color: var(--tx-3, #888); }
    .flujo-pasos { display: flex; align-items: stretch; gap: 0; min-width: 0; }
    .flujo-nodo { flex: 1 1 0; min-width: 0; border: 1px solid var(--line, rgba(127,127,127,.25)); border-radius: 8px; padding: 10px 12px;
      display: flex; flex-direction: column; gap: 4px; background: var(--bg-1, transparent); }
    .flujo-nodo .n { font-weight: 600; display: flex; align-items: center; gap: 6px; }
    .flujo-nodo .d { font-size: 12px; color: var(--tx-2, #666); overflow-wrap: anywhere; }
    .flujo-nodo.ia { border-color: var(--acc, #e8920f); }
    .flujo-nodo.trabajando { box-shadow: 0 0 0 2px var(--acc, #e8920f) inset; }
    .flujo-flecha { flex: 0 0 22px; display: grid; place-items: center; color: var(--tx-3, #888); font-size: 16px; }
    .punto { width: 8px; height: 8px; border-radius: 50%; background: var(--tx-3, #999); flex: none; }
    .punto.ok { background: var(--ok, #2e8b57); } .punto.warn { background: var(--warn, #d08a00); }
    .punto.bad { background: var(--bad, #c0392b); } .punto.trab { background: var(--acc, #e8920f); }
    @media (prefers-reduced-motion: no-preference) { .punto.trab { animation: latido 1s ease-in-out infinite; } }
    @keyframes latido { 50% { transform: scale(1.6); opacity: .45; } }
    @media (max-width: 900px) {
      .flujo-carril { grid-template-columns: minmax(0, 1fr); }
      .flujo-pasos { flex-direction: column; }
      .flujo-flecha { flex-basis: 18px; transform: rotate(90deg); }
    }

    .rec-l { display: flex; flex-direction: column; gap: 10px; }
    .rec-i { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; align-items: start; padding-bottom: 10px; border-bottom: 1px solid var(--line, rgba(127,127,127,.2)); }
    .rec-i:last-child { border-bottom: 0; padding-bottom: 0; }
    .rec-i .k { font: 600 11px var(--f-mono, monospace); text-transform: uppercase; letter-spacing: .06em; color: var(--tx-3, #888); }

    .gantt { overflow-x: auto; }
    .gantt-in { min-width: 560px; display: flex; flex-direction: column; gap: 8px; }
    .gantt-fila { display: grid; grid-template-columns: 48px 1fr; gap: 8px; align-items: center; }
    .gantt-pista { position: relative; height: 34px; background: var(--bg-2, rgba(127,127,127,.08)); border-radius: 6px; }
    .gantt-barra { position: absolute; z-index: 1; top: 3px; bottom: 3px; border-radius: 4px; background: var(--acc, #e8920f); color: #1d1a16;
      font: 600 11px/28px var(--f-mono, monospace); padding: 0 6px; overflow: hidden; white-space: nowrap; }
    .gantt-barra.espera { z-index: 2; pointer-events: none; background: transparent; border: 1.5px dashed var(--bad, #c0392b); }
    .gantt-eje { position: relative; height: 18px; margin: 0 14px 0 56px; font: 400 11px var(--f-mono, monospace); color: var(--tx-3, #888); }
    .gantt-eje span { position: absolute; transform: translateX(-50%); }
    .pl-cuello { color: var(--bad, #c0392b); font-weight: 700; }
    .ag-pasos { margin: 0; padding-left: 1.2em; display: flex; flex-direction: column; gap: 6px; }
  </style>`);

  const DECISION = {
    APROBADA: { t: 'Aprobada', tono: 'ok' },
    DEVUELTA: { t: 'Descartada', tono: 'bad' },
    ESCALAR: { t: 'Para decidir', tono: 'warn' },
    SIN_REVISOR: { t: 'Sin revisar', tono: 'neutral' },
  };
  const ESTADO_PLAN = {
    LISTO_PARA_SUPERVISOR: ['ok', 'Listo para aprobar'],
    NECESITA_DECISION: ['warn', 'Necesita una decisión'],
    NO_VALIDO: ['bad', 'Plan no válido'],
  };
  const VEREDICTO_PLAN = { APROBADO: ['ok', 'Aprobado'], ESCALAR: ['warn', 'Escalado'], DEVUELTO: ['bad', 'Devuelto'] };

  // Señal que corta una petición si tarda más de ms (para no quedarse esperando para siempre).
  const corteEn = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };

  /* ---------- estado de Ollama (se consulta como mucho cada 30 s) ---------- */
  const estadoIA = { datos: null, t: 0, pidiendo: false };
  async function consultarEstado() {
    if (estadoIA.pidiendo || Date.now() - estadoIA.t < 30000) return;
    estadoIA.pidiendo = true;
    try {
      const r = await fetch('api/v1/agentes/estado', { headers: { Accept: 'application/json' }, signal: corteEn(8000) });
      estadoIA.datos = r.ok ? await r.json() : { conectado: false, detalle: 'El servidor no tiene la ruta de agentes (HTTP ' + r.status + ').' };
    } catch (e) {
      estadoIA.datos = { conectado: false, detalle: 'No se puede conectar con el servidor de CIM.' };
    } finally {
      estadoIA.t = Date.now(); estadoIA.pidiendo = false; App.programar();
    }
  }

  /* ---------- plan diario ----------
     El último plan del día se guarda en el servidor (almacen.db) y en este
     navegador: al recargar o volver a abrir la aplicación sigue ahí. */
  const plan = { cargando: false, resultado: null, error: '', fichero: '', para: '' };
  const LS = CIM.LS;
  const ambito = () => CIM.api.centro + ':' + CIM.api.dia;
  const qsCentro = () => '&centro=' + encodeURIComponent(CIM.api.centro) + '&dia=' + encodeURIComponent(CIM.api.dia);

  async function recuperarPlan() {
    const para = ambito();
    if (plan.para === para) return;
    plan.para = para; plan.resultado = null; plan.error = '';
    const local = LS.get('cim:plan:' + para);
    if (local && local.resultado) { plan.resultado = local.resultado; plan.fichero = local.fichero || ''; }
    if (CIM.api.modo === 'servidor') {
      try {
        const r = await fetch('api/v1/agentes/plan-diario/ultimo?' + qsCentro().slice(1), { signal: corteEn(8000) });
        const d = r.ok ? await r.json() : null;
        if (d && d.plan && plan.para === para && !plan.cargando) { plan.resultado = d.plan; plan.fichero = d.plan.fichero || plan.fichero; }
      } catch (e) { /* sin servidor: se queda el guardado en este navegador */ }
    }
    App.programar();
  }

  async function crearPlan(fichero) {
    plan.cargando = true; plan.error = ''; plan.fichero = fichero ? fichero.name : 'ejemplo_seur.txt';
    App.programar();
    try {
      const fd = new FormData();
      if (fichero) fd.append('fichero', fichero);
      // Con la IA activada un plan puede tardar varios minutos: se espera hasta 10.
      const r = await fetch('api/v1/agentes/plan-diario?usar_ia=true' + (fichero ? '' : '&ejemplo=true') + qsCentro(), { method: 'POST', body: fd, signal: corteEn(600000) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.detail || ('El servidor respondió con error ' + r.status));
      plan.resultado = d;
      plan.fichero = d.fichero || plan.fichero;
      LS.set('cim:plan:' + ambito(), { fichero: plan.fichero, resultado: d });
    } catch (e) {
      plan.error = e && e.name === 'AbortError' ? 'Los agentes han tardado más de 10 minutos. Comprueba que Ollama está abierto y vuelve a intentarlo.'
        : e instanceof TypeError ? 'No se puede conectar con el servidor de CIM. Arráncalo con: python -m uvicorn main:app' : e.message;
    } finally {
      plan.cargando = false; App.programar();
    }
  }
  document.addEventListener('change', (ev) => {
    if (ev.target && ev.target.id === 'plan-fichero' && ev.target.files[0]) crearPlan(ev.target.files[0]);
  });
  App.acciones.planEjemplo = () => crearPlan(null);
  App.acciones.planSubir = () => { const i = document.getElementById('plan-fichero'); if (i) i.click(); };

  /* ---------- 1. flujo de los agentes ---------- */
  function nodo(nombre, detalle, punto, esIA, trabajando) {
    return html`<div class="${cls('flujo-nodo', esIA && 'ia', trabajando && 'trabajando')}">
      <span class="n"><span class="${cls('punto', punto)}"></span>${nombre}</span><span class="d">${detalle}</span></div>`;
  }
  const flecha = (t) => html`<span class="flujo-flecha" aria-hidden="true">${t || '→'}</span>`;

  function flujo(ia) {
    const enCurso = CIM.revisor.enRevision();
    const hist = CIM.revisor.historial;
    const ult = hist[0];
    const aprob = ia.recomendaciones.filter((r) => r.revision === 'APROBADA').length;
    const avisos = ia.predicciones.filter((p) => p.nivel !== 'ok').length;

    const vivo = html`<div class="flujo-carril"><span class="flujo-nombre">En directo<br>cada minuto</span><div class="flujo-pasos">
      ${nodo('Asistente', ((k) => k + (k === 1 ? ' recomendación' : ' recomendaciones'))(ia.recomendaciones.length + (ia.recomendacionesDevueltas || []).length) + ' · ' + avisos + (avisos === 1 ? ' aviso previsto' : ' avisos previstos'), 'ok', false)}
      ${flecha()}
      ${nodo('Revisor', enCurso.length ? 'Revisando ' + enCurso.length + '…' : ult ? 'Última: ' + DECISION[ult.veredicto].t.toLowerCase() + ' a las ' + U.hhmm(ult.t) : 'Esperando recomendaciones', enCurso.length ? 'trab' : ult ? DECISION[ult.veredicto].tono : '', true, enCurso.length > 0)}
      ${flecha()}
      ${nodo('Supervisor', aprob ? aprob + ' lista' + (aprob > 1 ? 's' : '') + ' para aplicar' : 'Nada pendiente', aprob ? 'warn' : 'ok', false)}
    </div></div>`;

    const r = plan.resultado, c = plan.cargando;
    let d;
    if (c) d = { lec: 'Leyendo ' + plan.fichero + '…', pre: 'Trabajando…', pla: 'Trabajando…', rev: 'Trabajando…', sup: 'Esperando el plan', p: ['trab', 'trab', 'trab', 'trab', ''] };
    else if (r) {
      const ver = VEREDICTO_PLAN[r.revision.veredicto] || ['', r.revision.veredicto];
      const est0 = ESTADO_PLAN[r.estado] || ['', r.estado];
      const intentos = r.pasos.filter((p) => p.startsWith('Planificador')).length;
      d = {
        lec: U.fmtN(r.lectura.resumen.envios_validos) + ' envíos leídos · ' + r.lectura.resumen.lineas_con_error + ' con error',
        pre: r.prevision.totales.camiones + ' camiones · ' + U.fmtN(r.prevision.totales.bultos_estimados) + ' bultos',
        pla: r.plan.muelles.length + ' descargas en ' + new Set(r.plan.muelles.map((m) => m.muelle)).size + ' muelles · ' + intentos + (intentos > 1 ? ' intentos' : ' intento'),
        rev: ver[1] + (r.revision.problemas.length ? ' · ' + r.revision.problemas.length + (r.revision.problemas.length > 1 ? ' problemas' : ' problema') : ''),
        sup: est0[1], p: ['ok', 'ok', 'ok', ver[0], est0[0]],
      };
    } else d = { lec: 'Esperando el fichero SEUR', pre: 'En espera', pla: 'En espera', rev: 'En espera', sup: 'Sin plan para hoy', p: ['', '', '', '', ''] };

    const diario = html`<div class="flujo-carril"><span class="flujo-nombre">Plan del día<br>una vez al día</span><div class="flujo-pasos">
      ${nodo('Lector', d.lec, d.p[0], false, c)}${flecha()}
      ${nodo('Previsor', d.pre, d.p[1], false, c)}${flecha()}
      ${nodo('Planificador', d.pla, d.p[2], false, c)}${flecha('⇄')}
      ${nodo('Revisor', d.rev, d.p[3], false, c)}${flecha()}
      ${nodo('Supervisor', d.sup, d.p[4], false)}
    </div></div>`;

    return card({
      titulo: 'Flujo de los agentes', icono: 'ia',
      cuerpo: html`${vivo}${diario}<div class="muted small" style="margin-top:12px">El borde naranja marca dónde decide la IA (Ollama). El resto de pasos son cálculos con código, siempre iguales con los mismos datos.</div>`,
    });
  }

  /* ---------- 2. recomendaciones ---------- */
  // Quita la nota que añade 21-revisor-ia.js al motivo: aquí el estado ya va en la etiqueta.
  const limpiar = (t) => String(t || '').replace(/ · (✓ Revisada por IA\.|⚠ .*|Revisando con IA…|Sin revisar.*)$/, '');
  function recomendaciones(ia) {
    const puedeAplicar = App.puede('tareas.asignar') && !App.soloLectura();
    const pred = ia.predicciones.filter((p) => p.nivel !== 'ok');
    const filaRec = (r) => {
      const pct = r.confianzaRevisor == null ? '' : ' · ' + Math.round(r.confianzaRevisor * 100) + ' %';
      const nota = r.revision === 'APROBADA' ? est('ok', 'Revisada' + pct)
        : r.revision === 'ESCALAR' ? est('warn', 'Para decidir' + pct)
        : r.revision === 'PENDIENTE' ? est('neutral', 'Revisando…') : est('neutral', 'Sin revisar');
      return html`<div class="rec-i">
        <div class="col" style="gap:2px;min-width:0"><span class="k">Recomendación</span><b>${r.texto}</b><span class="muted small">${limpiar(r.motivo)}</span></div>
        <div class="col" style="gap:6px;align-items:flex-end">${nota}
          ${r.tareaPuesta ? html`<button class="btn s" data-a="abrir" data-tipo="tarea" data-id="${r.tareaPuesta}">${ic('check', 's')}Tarea puesta por el revisor</button>`
            : puedeAplicar && r.revision !== 'PENDIENTE' ? html`<button class="btn s pri" data-a="aplicarRec" data-id="${r.id}">${ic('check', 's')}Aplicar</button>` : ''}</div>
      </div>`;
    };
    return card({
      titulo: 'Recomendaciones para el supervisor', icono: 'ia',
      cuerpo: html`<div class="rec-l">
        ${pred.map((p) => html`<div class="rec-i"><div class="col" style="gap:2px;min-width:0"><span class="k">Predicción</span><b>${p.texto}</b><span class="muted small">${p.detalle || ''}</span></div>${est('warn', 'Aviso')}</div>`)}
        ${ia.recomendaciones.length ? ia.recomendaciones.map(filaRec)
          : html`<div class="muted">Ahora mismo no hay recomendaciones: el reparto de personal cubre la carga prevista.</div>`}
        ${(ia.anomalias || []).slice(0, 2).map((a) => html`<div class="rec-i"><div class="col" style="gap:2px;min-width:0"><span class="k">Anomalía</span><b>${a.texto}</b><span class="muted small">${a.detalle || ''}</span></div>${est('info', 'Revisar')}</div>`)}
        ${(ia.recomendacionesDevueltas || []).length ? html`<div class="muted small">${ia.recomendacionesDevueltas.length} recomendación${ia.recomendacionesDevueltas.length > 1 ? 'es descartadas' : ' descartada'} por el revisor: la${ia.recomendacionesDevueltas.length > 1 ? 's' : ''} tienes abajo, en «Decisiones del revisor».</div>` : ''}
      </div>`,
    });
  }

  /* ---------- 3. plan diario ---------- */
  const aMin = (h) => { const [a, b] = h.split(':'); return +a * 60 + +b; };
  function gantt(muelles) {
    if (!muelles.length) return html`<div class="muted">No hay descargas en el plan.</div>`;
    const ini = Math.floor(Math.min(...muelles.map((m) => aMin(m.llegada_estimada))) / 60) * 60;
    const fin = Math.ceil(Math.max(...muelles.map((m) => aMin(m.fin))) / 60) * 60;
    const pct = (m) => ((m - ini) / (fin - ini)) * 100;
    const ids = [...new Set(muelles.map((m) => m.muelle))].sort();
    const horas = []; for (let h = ini; h <= fin; h += 60) horas.push(h);
    return html`<div class="gantt"><div class="gantt-in">
      ${ids.map((id) => html`<div class="gantt-fila"><b class="mono">${id}</b><div class="gantt-pista">
        ${muelles.filter((m) => m.muelle === id).map((m) => html`
          ${m.espera_min ? html`<div class="gantt-barra espera" title="${m.camion} espera ${m.espera_min} min" style="left:${pct(aMin(m.llegada_estimada))}%;width:${pct(aMin(m.inicio)) - pct(aMin(m.llegada_estimada))}%"></div>` : ''}
          <div class="gantt-barra" title="${m.camion} ${m.origen} · ${m.inicio}-${m.fin} · ${m.bultos} bultos · ${m.mozos} mozos" style="left:${pct(aMin(m.inicio))}%;width:${pct(aMin(m.fin)) - pct(aMin(m.inicio))}%">${m.camion}</div>`)}
      </div></div>`)}
      <div class="gantt-eje">${horas.map((h) => html`<span style="left:${pct(h)}%">${String(h / 60).padStart(2, '0')}h</span>`)}</div>
    </div></div>
    <div class="muted small" style="margin-top:6px">Cada barra es una descarga. El recuadro discontinuo rojo es el tiempo que el camión espera a que quede libre el muelle.</div>`;
  }

  function planDiario() {
    const botones = html`<div class="fila wrap">
      <input type="file" id="plan-fichero" accept=".txt,.dat,.csv,text/plain" hidden>
      <button class="btn s" data-a="planSubir" ${plan.cargando ? U.raw('disabled') : ''}>${ic('nube', 's')}Subir fichero SEUR</button>
      <button class="btn s pri" data-a="planEjemplo" ${plan.cargando ? U.raw('disabled') : ''}>${ic('check', 's')}Probar con el ejemplo</button>
    </div>`;
    const r = plan.resultado;
    let cuerpo;
    if (plan.cargando) cuerpo = html`<div class="fila">${ic('reloj', 's')}<span>Los agentes están trabajando con <b>${plan.fichero}</b>. Con la IA activada puede tardar un minuto.</span></div>`;
    else if (plan.error) cuerpo = html`<div class="fila">${est('bad', 'Error')}<span>${plan.error}</span></div>`;
    else if (!r) cuerpo = html`<div class="col"><b>Todavía no hay plan para hoy.</b><span class="muted">Sube el fichero que el cliente envía a SEUR, o pulsa «Probar con el ejemplo» para ver un día de 2.500 envíos y 8 camiones.</span></div>`;
    if (cuerpo) return card({ titulo: 'Plan diario de muelles y mozos', icono: 'calendario', acciones: botones, cuerpo });

    const [tono, txt] = ESTADO_PLAN[r.estado] || ['neutral', r.estado];
    const t = r.prevision.totales;
    const dot = r.plan.dotacion.filter((x) => x.asignados);
    const celda = (e) => html`<span class="${cls('num', e.asignados < e.necesarios && 'pl-cuello')}" title="${e.bultos} bultos · necesarios ${e.necesarios}">${e.asignados}${e.asignados < e.necesarios ? '*' : ''}</span>`;
    return html`${card({
      titulo: 'Plan diario de muelles y mozos', icono: 'calendario', acciones: botones,
      cuerpo: html`<div class="col">
        <div class="fila wrap">${est(tono, txt)}<span class="muted small">${plan.fichero} · ${t.camiones} camiones · ${U.fmtN(t.bultos_estimados)} bultos · ${U.fmtN(t.peso_kg)} kg</span></div>
        <div>${r.plan.explicacion.explicacion}</div>
        ${r.plan.explicacion.sugerencias.length ? html`<ul class="ag-pasos">${r.plan.explicacion.sugerencias.map((s) => html`<li>${s}</li>`)}</ul>` : ''}
        ${r.revision.problemas.map((p) => html`<div class="fila">${est(r.revision.errores_del_plan.includes(p) ? 'bad' : 'warn', 'Revisor')}<span>${p}</span></div>`)}
        <div class="muted small">${r.prevision.comentario}</div>
        ${r.prevision.avisos.map((a) => html`<div class="muted small fila">${ic('incidencia', 's')}<span>${a}</span></div>`)}
        ${gantt(r.plan.muelles)}
      </div>`,
    })}
    <div class="ag-mitad">
      ${card({ titulo: 'Descargas', icono: 'muelle', sinPad: true, cuerpo: tabla({
        clave: 'camion', filas: r.plan.muelles, ordenable: false, cols: [
          { t: 'Muelle', w: '64px', r: (m) => html`<b class="mono">${m.muelle}</b>` },
          { t: 'Camión', r: (m) => html`<b>${m.camion}</b> <span class="muted">${m.origen}</span>` },
          { t: 'Horario', r: (m) => html`<span class="num">${m.inicio}–${m.fin}</span>${m.espera_min ? html` ${est('warn', 'espera ' + m.espera_min + ' min')}` : ''}` },
          { t: 'Bultos', r: (m) => html`<span class="num">${U.fmtN(m.bultos)}</span>` },
          { t: 'Mozos', r: (m) => html`<span class="num">${m.mozos}</span>` },
        ] }) })}
      ${card({ titulo: 'Mozos por zona y hora', icono: 'personal', sinPad: true, cuerpo: html`${tabla({
        clave: 'franja', filas: dot, ordenable: false, cols: [
          { t: 'Hora', r: (x) => html`<span class="num">${x.franja}</span>` },
          { t: 'Desc.', r: (x) => celda(x.etapas.descarga) },
          { t: 'Ind.', r: (x) => celda(x.etapas.induccion) },
          { t: 'Clas.', r: (x) => celda(x.etapas.clasificacion) },
          { t: 'Carga', r: (x) => celda(x.etapas.carga) },
          { t: 'Usados', r: (x) => html`<span class="num">${x.asignados} / ${x.disponibles}</span>` },
        ] })}<div class="card-c muted small">* en rojo: menos mozos de los necesarios (cuello de botella).</div>` })}
    </div>`;
  }

  /* ---------- 4. decisiones del revisor ---------- */
  function decisiones() {
    const v = App.v();
    const todas = CIM.revisor.historial;
    const n = (k) => todas.filter((h) => h.veredicto === k).length;
    const filtro = v.decision || '';
    const filas = filtro ? todas.filter((h) => h.veredicto === filtro) : todas;
    const d = estadoIA.datos;
    let conexion, detalle;
    if (!d) { conexion = est('neutral', 'Comprobando…'); detalle = ''; }
    else if (!d.conectado) { conexion = est('bad', 'Sin conexión'); detalle = d.detalle + ' Abre Ollama en el ordenador del servidor.'; }
    else if (!d.modelo_descargado) { conexion = est('warn', 'Falta el modelo'); detalle = d.detalle; }
    else { conexion = est('ok', 'Conectado'); detalle = 'Los agentes están listos.'; }
    if (d && d.jev) detalle += ' ' + d.jev.detalle;

    return html`<div class="ag-dos">
      ${card({
        titulo: 'Decisiones del revisor', icono: 'lista', sinPad: true,
        acciones: chips('decision', [['', 'Todas', todas.length], ['APROBADA', 'Aprobadas', n('APROBADA')], ['DEVUELTA', 'Descartadas', n('DEVUELTA')], ['ESCALAR', 'Para decidir', n('ESCALAR')]], filtro, { label: 'Filtrar por decisión' }),
        cuerpo: tabla({
          clave: 'id', filas, ordenable: false,
          vacio: todas.length ? 'No hay decisiones de este tipo.' : 'Todavía no hay decisiones. El revisor actúa en cuanto el asistente propone una recomendación.',
          cols: [
            { t: 'Hora', w: '64px', r: (h) => html`<span class="num">${U.hhmm(h.t)}</span>` },
            { t: 'Recomendación', cls: 'wrap', r: (h) => html`<b>${h.recomendacion.texto}</b><div class="muted small">${h.recomendacion.motivo || ''}</div>` },
            { t: 'Decisión', w: '120px', r: (h) => html`${est(DECISION[h.veredicto] ? DECISION[h.veredicto].tono : 'neutral', DECISION[h.veredicto] ? DECISION[h.veredicto].t : h.veredicto)}${h.confianza == null ? '' : html`<div class="muted small">Jev · ${Math.round(h.confianza * 100)} %</div>`}` },
            { t: 'Motivo del revisor', cls: 'wrap', r: (h) => html`${h.motivo || ''}${h.predicciones.length ? html`<div class="muted small">Previsto: ${h.predicciones.join(' · ')}</div>` : ''}` },
          ],
        }),
      })}
      ${card({
        titulo: 'Estado de la IA', icono: 'ia',
        cuerpo: html`<div class="col">
          <div class="fila entre"><span>Ollama</span>${conexion}</div>
          <div class="fila entre"><span>Modelo</span><b class="mono">${d && d.modelo ? d.modelo : '—'}</b></div>
          ${detalle ? html`<div class="muted small">${detalle}</div>` : ''}
          <button class="btn s" data-a="revisorDeNuevo">${ic('check', 's')}Revisar de nuevo</button>
          <div class="muted small">Las decisiones se guardan mientras la aplicación está abierta.</div>
        </div>`,
      })}
    </div>`;
  }

  /* ---------- la pestaña ---------- */
  V.ia = {
    titulo: 'Agentes IA', permiso: 'ia.usar',
    render() {
      const m = CIM.api.mundo, T = App.ahora();
      const ia = m.ia(T);          // pasa por el revisor (21-revisor-ia.js)
      consultarEstado();
      recuperarPlan();
      const hist = CIM.revisor.historial;
      const n = (k) => hist.filter((h) => h.veredicto === k).length;
      const kpi = (lbl, v, d, alerta) => html`<div class="${cls('kpi', alerta && 'alerta')}"><span class="lbl">${lbl}</span><span class="v num">${v}</span><span class="d">${d}</span></div>`;
      return html`
      ${cabecera({
        eyebrow: 'Pestaña 1 de 4', titulo: 'Agentes IA',
        sub: 'Los agentes trabajan aquí: el asistente propone, el revisor comprueba que nada empeore un problema previsto y, si la aprueba, pone la tarea al mozo. Si duda, decides tú. Debajo, el plan del día de muelles y mozos.',
      })}
      <div class="kpis ag-kpis">
        ${kpi('Para aplicar', U.fmtN(ia.recomendaciones.filter((r) => r.revision === 'APROBADA').length), 'recomendaciones revisadas')}
        ${kpi('Aprobadas', U.fmtN(n('APROBADA')), 'desde que abriste la app')}
        ${kpi('Descartadas', U.fmtN(n('DEVUELTA')), 'empeoraban un problema', n('DEVUELTA') > 0)}
        ${kpi('Problemas del plan', plan.resultado ? U.fmtN(plan.resultado.revision.problemas.length) : '—', plan.resultado ? (ESTADO_PLAN[plan.resultado.estado] || ['', plan.resultado.estado])[1] : 'todavía no hay plan', plan.resultado && plan.resultado.revision.problemas.length > 0)}
      </div>
      ${flujo(ia)}
      ${recomendaciones(ia)}
      ${planDiario()}
      ${decisiones()}`;
    },
  };

  App.acciones.revisorDeNuevo = function () {
    CIM.revisor.revisarDeNuevo();
    estadoIA.t = 0;
    App.aviso('Las recomendaciones actuales se están revisando otra vez.');
    App.programar();
  };
})(window);
