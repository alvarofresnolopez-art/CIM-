/* =====================================================================
   18-vistas-analitica.js — Analítica: operación, rendimiento, calidad,
   histórico (comparación anual, día de la semana, franja horaria) e
   informes (parte diario y programados).
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos;
  const { html, raw, cls } = U;
  const { App, ic, est, delta, medidor, kv, vacio, cabecera, card, chips, grupo, selV, tabla, barras, lineas, hbars, leyenda, exportarCSV } = CIM.ui;
  const V = App.vistas;
  const mini = (...a) => CIM.vistas.mini(...a);
  const etqDia = (f) => f.slice(8) + '/' + f.slice(5, 7);
  const preguntar = (q) => (App.puede('ia.usar') ? html`<button class="chip" data-a="preguntarIA" data-q="${q}">${ic('ia', 's')} ${q}</button>` : '');
  App.acciones.preguntarIA = (d) => { App.S.chatQ = d.q; App.abrir('asistente', 'chat'); setTimeout(() => App.acciones.chatEnviar(), 50); };

  const subnav = (activa) => html`<div class="filtros">${grupo('_', [['an-operacion', 'Operación'], ['an-rendimiento', 'Rendimiento'], ['an-calidad', 'Calidad'], ['an-historico', 'Histórico'], ['an-informes', 'Informes']], activa, 'irSub')}</div>`;
  App.acciones.irSub = (d) => App.ir(d.valor);

  /* =================================================================
     OPERACIÓN
     ================================================================= */
  V['an-operacion'] = {
    titulo: 'Analítica de operación', permiso: 'analitica.ver',
    render() {
      const d = App.q('/analitica', { seccion: 'operacion' });
      const hoy = d.dias[d.dias.length - 1];
      const ant = d.dias.slice(0, -1);
      const mediaDia = Math.round(U.sum(ant, (x) => x.paquetes) / Math.max(1, ant.length));
      const horasHechas = d.horas.filter((h) => !h.parcial && (h.entradas || h.clasificados));
      const pico = d.horas.reduce((a, h) => (h.clasificados > a.clasificados ? h : a), d.horas[0]);
      const tr = d.turnos;
      return html`
      ${cabecera({ eyebrow: 'Analítica', titulo: 'Operación', sub: 'Volumen y tiempos: paquetes por hora, día y turno; tiempo de descarga, de clasificación y hasta la carga.' })}
      ${subnav('an-operacion')}
      <div class="kpis">
        ${mini('Paquetes hoy', U.fmtN(hoy.paquetes), 'clasificados hasta ahora')}
        ${mini('Media diaria (30 días)', U.fmtN(mediaDia))}
        ${mini('Hora punta de hoy', U.p2(pico.h) + ':00', U.fmtN(pico.clasificados) + ' paquetes')}
        ${mini('Descarga por camión', d.tiempos.descarga + ' min', U.fmtN(d.tiempos.porCamion) + ' camiones hoy')}
        ${mini('Tiempo de clasificación', d.tiempos.clasificacion >= 120 ? U.fmtD(d.tiempos.clasificacion / 60, 1) + ' min' : d.tiempos.clasificacion + ' s', 'de la inducción a la jaula de su ruta')}
        ${mini('Tiempo hasta carga', U.dur(d.tiempos.hastaCarga * U.MIN), 'de la descarga a la carga')}
      </div>
      ${card({ titulo: 'Paquetes por hora (hoy)', icono: 'analitica', acciones: leyenda([['Clasificados', 'var(--chart-1)'], ['Hora en curso', 'var(--accent)'], ['Plan de recepción', 'var(--accent)', true]]),
        cuerpo: barras(d.horas.map((h) => ({ x: U.p2(h.h), v: h.clasificados || (h.parcial ? 0 : null), v2: h.plan, hl: h.parcial, tip: U.p2(h.h) + ':00 · ' + U.fmtN(h.clasificados) + ' clasificados · ' + U.fmtN(h.entradas) + ' recibidos · ' + U.fmtN(h.salidas) + ' salidos · plan ' + U.fmtN(h.plan) })), { h: 220, titulo: 'Paquetes por hora', maxEtiquetas: 24, frac: 1 }) })}
      <div class="grid g-21">
        ${card({ titulo: 'Paquetes por día (30 días)', icono: 'calendario', acciones: leyenda([['Días anteriores', 'var(--chart-1)'], ['Hoy (en curso)', 'var(--accent)']]),
          cuerpo: barras(d.dias.map((x) => ({ x: etqDia(x.fecha), v: x.paquetes, hl: !!x.parcial, tip: U.fecha(U.fromDayKey(x.fecha) + 12 * U.HOUR) + ' · ' + U.fmtN(x.paquetes) + ' paquetes' + (x.hito ? ' · ' + x.hito : '') })), { h: 200, titulo: 'Paquetes por día', maxEtiquetas: 10, frac: 0.64 }) })}
        ${card({ titulo: 'Paquetes por turno (hoy)', icono: 'reloj', cuerpo: html`${hbars(tr.map((t) => ({ t: t.turno + (t.parcial ? ' (en curso)' : ''), v: t.paquetes, hl: t.parcial })))}<p class="muted small" style="margin:0">El turno de noche cuenta desde las 22:00 de ayer.</p>` })}
      </div>
      ${card({ titulo: 'Flujo del día por hora', icono: 'operacion', acciones: leyenda([['Recibidos', 'var(--chart-1)'], ['Salidos', 'var(--accent)']]),
        cuerpo: lineas([{ nombre: 'Recibidos', valores: d.horas.map((h) => (h.h <= U.lp(App.T()).hh ? h.entradas : null)), clase: 'b' }, { nombre: 'Salidos', valores: d.horas.map((h) => (h.h <= U.lp(App.T()).hh ? h.salidas : null)) }], d.horas.map((h) => U.p2(h.h)), { h: 200, titulo: 'Recibidos y salidos por hora', frac: 1, maxEtiquetas: 24 }) })}
      <div class="fila wrap">${preguntar('¿Cuánto tardamos desde la llegada hasta la carga?')}${preguntar('¿Qué día de la semana tenemos más volumen?')}</div>`;
    }
  };

  /* =================================================================
     RENDIMIENTO
     ================================================================= */
  V['an-rendimiento'] = {
    titulo: 'Rendimiento', permiso: 'analitica.ver',
    render() {
      const d = App.q('/analitica', { seccion: 'rendimiento' });
      const rm = d.ritmoMuelles;
      const peor = rm.muelles.filter((m) => m.vsMedia !== null).sort((a, b) => a.vsMedia - b.vsMedia)[0];
      const dias = d.dias;
      return html`
      ${cabecera({ eyebrow: 'Analítica', titulo: 'Rendimiento', sub: 'Recursos y servicio: utilización de muelles, vehículos y zonas; productividad por turno; salidas a tiempo y cumplimiento del SLA.' })}
      ${subnav('an-rendimiento')}
      <div class="kpis">
        ${mini('Ocupación de arrastres', d.vehiculos.arrastre + ' %', 'paquetes cargados / capacidad')}
        ${mini('Ocupación de furgonetas', d.vehiculos.reparto + ' %', U.fmtN(d.vehiculos.salidas) + ' salidas hoy')}
        ${mini('Staging zona A', d.zonas.zonaA + ' %', 'ahora')}
        ${mini('Staging zona B', d.zonas.zonaB + ' %', 'ahora')}
        ${mini('Salidas a tiempo (hoy)', U.fmtD(dias[dias.length - 1].aTiempo, 1) + ' %', 'media 14 días ' + U.fmtD(U.sum(dias.slice(0, -1), (x) => x.aTiempo) / Math.max(1, dias.length - 1), 1) + ' %')}
        ${mini('Muelle menos eficiente', peor ? peor.id : '—', peor ? peor.vsMedia + ' % frente a la media' : '', peor && peor.vsMedia < -15 ? 'bad' : '')}
      </div>
      <div class="grid g2">
        ${card({ titulo: 'Utilización de muelles (hoy)', icono: 'muelle', cuerpo: hbars(d.muelles.map((m) => ({ t: m.id + ' · ' + m.tipo, v: m.uso, etq: m.uso + ' %', hl: m.uso >= 80 }))) })}
        ${card({ titulo: 'Eficiencia de descarga por muelle', icono: 'camion', acciones: html`<span class="muted small">Paquetes/min corregidos por tipo de camión</span>`,
          cuerpo: html`${hbars(rm.muelles.filter((m) => m.ritmo).map((m) => ({ t: m.id + ' · ' + m.camiones + ' camiones', v: Math.round(m.ritmo * 10) / 10, etq: U.fmtD(m.ritmo, 1) + ' · ' + (m.vsMedia > 0 ? '+' : '') + m.vsMedia + ' %', hl: peor && m.id === peor.id })))}<p class="muted small" style="margin:0">Media del centro: ${U.fmtD(rm.media, 1)} paquetes/min. Una diferencia persistente suele ser de equipamiento (rampa, cinta extensible), no de las personas.</p>` })}
      </div>
      <div class="grid g2">
        ${card({ titulo: 'Salidas a tiempo y SLA (14 días)', icono: 'ruta', acciones: leyenda([['Salidas a tiempo %', 'var(--accent)'], ['Cumplimiento SLA %', 'var(--chart-1)']]),
          cuerpo: lineas([{ nombre: 'Salidas a tiempo %', valores: dias.map((x) => x.aTiempo) }, { nombre: 'SLA %', valores: dias.map((x) => (x.sla !== undefined ? x.sla : null)), clase: 'b' }], dias.map((x) => etqDia(x.fecha)), { h: 200, titulo: 'Puntualidad' }) })}
        ${card({ titulo: 'Productividad por día (7 días)', icono: 'personal', acciones: html`<span class="muted small">Paquetes/h por persona</span>`,
          cuerpo: barras(d.turnos.map((t, i) => ({ x: etqDia(t.fecha), v: t.productividad, hl: i === d.turnos.length - 1, tip: U.fecha(U.fromDayKey(t.fecha) + 12 * U.HOUR) + ' · ' + (t.productividad || '—') + ' paquetes/h por persona' })), { h: 200, titulo: 'Productividad' }) })}
      </div>
      <div class="fila wrap">${preguntar('¿Qué muelle es menos eficiente?')}${preguntar('¿Por qué ayer tuvimos tantos retrasos?')}</div>`;
    }
  };

  /* =================================================================
     CALIDAD
     ================================================================= */
  V['an-calidad'] = {
    titulo: 'Calidad', permiso: 'analitica.ver',
    render() {
      const d = App.q('/analitica', { seccion: 'calidad' });
      const t = d.tasas;
      const dias = d.dias;
      const media = (k) => U.sum(dias.slice(0, -1), (x) => x[k]) / Math.max(1, dias.length - 1);
      return html`
      ${cabecera({ eyebrow: 'Analítica', titulo: 'Calidad', sub: 'Errores de clasificación, paquetes sin escaneo, perdidos, dañados e incidencias: cuántos y su tendencia.' })}
      ${subnav('an-calidad')}
      <div class="kpis">
        ${mini('Incidencias / recibidos', U.fmtD(t.incidencias, 2) + ' %', U.fmtN(t.recibidos) + ' recibidos hoy')}
        ${mini('Dañados', U.fmtD(t.danados, 3) + ' %', 'media ' + U.fmtD(media('danados'), 0) + ' al día')}
        ${mini('Etiqueta ilegible', U.fmtD(t.sinLectura, 3) + ' %', 'sin lectura automática')}
        ${mini('Errores de clasificación', U.fmtD(t.errores, 3) + ' %', 'media ' + U.fmtD(media('erroresClas'), 0) + ' al día')}
        ${mini('Perdidos (30 días)', U.fmtN(U.sum(dias, (x) => x.perdidos)), 'paquetes no localizados')}
        ${mini('Sin escaneo (30 días)', U.fmtN(U.sum(dias, (x) => x.sinEscaneo)), 'detectados en barridos')}
      </div>
      <div class="grid g2">
        ${card({ titulo: 'Incidencias por día (30 días)', icono: 'incidencia', cuerpo: barras(dias.map((x) => ({ x: etqDia(x.fecha), v: x.incidencias, hl: !!x.parcial, tip: U.fecha(U.fromDayKey(x.fecha) + 12 * U.HOUR) + ' · ' + x.incidencias + ' incidencias' })), { h: 200, titulo: 'Incidencias por día', maxEtiquetas: 10 }) })}
        ${card({ titulo: 'Incidencias de hoy por tipo', icono: 'lista', cuerpo: d.porTipo.length ? hbars(d.porTipo.map(([k, n], i) => ({ t: k, v: n, hl: i === 0 }))) : vacio('Sin incidencias hoy.', 'check') })}
      </div>
      ${card({ titulo: 'Dañados, perdidos y errores de clasificación (30 días)', icono: 'analitica', acciones: leyenda([['Dañados', 'var(--accent)'], ['Errores de clasificación', 'var(--chart-1)']]),
        cuerpo: lineas([{ nombre: 'Dañados', valores: dias.map((x) => (x.parcial ? null : x.danados)) }, { nombre: 'Errores de clasificación', valores: dias.map((x) => (x.parcial ? null : x.erroresClas)), clase: 'b' }], dias.map((x) => etqDia(x.fecha)), { h: 200, titulo: 'Calidad por día', frac: 1 }) })}
      <div class="fila wrap">${preguntar('¿En qué franja horaria se producen más incidencias?')}</div>`;
    }
  };

  /* =================================================================
     HISTÓRICO (comparación)
     ================================================================= */
  V['an-historico'] = {
    titulo: 'Histórico', permiso: 'analitica.ver',
    render() {
      const d = App.q('/analitica', { seccion: 'historico' });
      const y = d.anio, y0 = y - 1;
      const maxM = Math.max(1, ...d.meses.map((m) => Math.max(m[y] || 0, m[y0] || 0)));
      const maxS = Math.max(...d.semana.map((s) => s.media));
      const orden = [1, 2, 3, 4, 5, 6, 0];
      const hm = d.heatmap;
      const maxH = Math.max(1, ...hm.flat());
      let pico = [0, 0];
      hm.forEach((fila, w) => fila.forEach((v, h) => { if (v > hm[pico[0]][pico[1]]) pico = [w, h]; }));
      const mesActual = U.lp(App.T()).m - 1;
      const comp = d.meses[mesActual];
      const rm = d.muelles.muelles.filter((m) => m.vsMedia !== null).sort((a, b) => a.vsMedia - b.vsMedia);
      return html`
      ${cabecera({ eyebrow: 'Analítica', titulo: 'Histórico', sub: 'Comparación con el año anterior y las preguntas de dirección: qué día de la semana hay más volumen, qué muelle es menos eficiente, en qué franja hay más incidencias.' })}
      ${subnav('an-historico')}
      <div class="grid g3">
        <div class="kpi"><span class="lbl">Paquetes procesados en ${y} (hasta ayer)</span><span class="v num">${U.fmtCompact(d.ytd)}</span><span class="d">${delta(d.crecimiento, { dec: 1, suf: ' %' })}<span>frente a ${U.fmtCompact(d.ytdPrev)} en el mismo periodo de ${y0}</span></span></div>
        <div class="kpi"><span class="lbl">${U.MESES[mesActual].replace(/^./, (c) => c.toUpperCase())} ${y} frente a ${y0}</span><span class="v num">${U.fmtCompact(comp[y] || 0)}</span><span class="d">${comp[y0] ? html`<span>${U.fmtCompact(comp[y0])} en ${U.MESES[mesActual]} de ${y0} completo</span>` : ''}</span></div>
        <div class="kpi"><span class="lbl">Día con más volumen</span><span class="v num" style="text-transform:capitalize">${d.semana.find((s) => s.media === maxS).dia}</span><span class="d">${U.fmtN(maxS)} paquetes de media (8 semanas)</span></div>
      </div>
      ${card({ titulo: 'Paquetes procesados por mes', icono: 'calendario', acciones: leyenda([[String(y0), 'var(--chart-1)'], [String(y), 'var(--accent)']]),
        cuerpo: html`<div class="comparacion">${d.meses.map((m, i) => html`<div class="cmp-f" data-tip="${m.mes + ' · ' + y0 + ': ' + (m[y0] ? U.fmtN(m[y0]) : '—') + ' · ' + y + ': ' + (m[y] ? U.fmtN(m[y]) : '—') + (m[y] && m[y0] && i < mesActual ? ' · ' + U.fmtSigned(100 * (m[y] / m[y0] - 1), 1, ' %') : '')}">
          <span class="m">${m.mes}</span><span class="bs"><span class="b a"><i style="${'width:' + (100 * (m[y0] || 0) / maxM).toFixed(1) + '%'}"></i></span><span class="b"><i style="${'width:' + (100 * (m[y] || 0) / maxM).toFixed(1) + '%'}"></i></span></span>
          <span class="num small">${m[y] ? U.fmtCompact(m[y]) : ''}${m[y] && m[y0] && i < mesActual ? html` <span class="${m[y] >= m[y0] ? 'delta up' : 'delta down'}">${U.fmtSigned(100 * (m[y] / m[y0] - 1), 0, ' %')}</span>` : i === mesActual ? html` <span class="muted">en curso</span>` : ''}</span></div>`)}</div>` })}
      <div class="grid g2">
        ${card({ titulo: '¿Qué día de la semana tenemos más volumen?', icono: 'analitica', cuerpo: barras(orden.map((w) => d.semana[w]).map((s) => ({ x: s.dia.slice(0, 3), v: s.media, hl: s.media === maxS, tip: s.dia + ' · ' + U.fmtN(s.media) + ' paquetes de media' })), { h: 200, titulo: 'Volumen medio por día de la semana' }) })}
        ${card({ titulo: '¿Qué muelle es menos eficiente?', icono: 'muelle', cuerpo: html`${hbars(rm.map((m, i) => ({ t: m.id, v: Math.round(m.ritmo * 10) / 10, etq: (m.vsMedia > 0 ? '+' : '') + m.vsMedia + ' %', hl: i === 0 })))}${rm[0] ? html`<p class="muted small" style="margin:0">${rm[0].id} descarga un ${Math.abs(rm[0].vsMedia)} % ${rm[0].vsMedia < 0 ? 'más lento' : 'más rápido'} que la media, corrigiendo por el tipo de camión.</p>` : ''}` })}
      </div>
      ${card({ titulo: '¿En qué franja horaria se producen más incidencias?', icono: 'reloj', acciones: html`<span class="muted small">Últimas 4 semanas · más oscuro = más incidencias</span>`,
        cuerpo: html`<div class="scroll-x"><div class="calor" style="grid-template-columns:44px repeat(24,minmax(18px,1fr));min-width:640px">
          <span></span>${Array.from({ length: 24 }, (_, h) => html`<span class="calor-h">${h % 3 === 0 ? U.p2(h) : ''}</span>`)}
          ${orden.map((w) => html`<span class="calor-d">${U.DIAS_C[w]}</span>${hm[w].map((v, h) => html`<span class="c" style="${'background:color-mix(in srgb, var(--accent) ' + Math.round(8 + 92 * v / maxH) + '%, var(--surface-2))'}" data-tip="${U.DIAS[w] + ' ' + U.p2(h) + ':00 · ' + v + ' incidencias'}"></span>`)}`)}
        </div></div>
        <p class="muted small" style="margin:0">La franja con más incidencias es el ${U.DIAS[pico[0]]} de ${U.p2(pico[1])}:00 a ${U.p2((pico[1] + 1) % 24)}:00, coincidiendo con la llegada de los arrastres de la noche.</p>` })}
      ${card({ titulo: 'Días destacados', icono: 'informe', sinPad: true, cuerpo: d.hitos.length ? tabla({ clave: 'fecha', filas: d.hitos, cols: [{ t: 'Fecha', r: (h) => html`<a href="#" data-a="verDiaHist" data-fecha="${h.fecha}">${U.fechaLarga(U.fromDayKey(h.fecha) + 12 * U.HOUR)}</a>` }, { t: 'Qué pasó', cls: 'wrap', k: 'texto' }] }) : vacio('Sin días destacados en este centro.') })}
      <div class="fila wrap">${preguntar('¿Qué ocurrió el 12 de febrero?')}${preguntar('¿Cuántos paquetes procesamos el 8 de septiembre?')}</div>`;
    }
  };
  App.acciones.verDiaHist = (d) => { App.V['paq-historial'] = Object.assign(App.v('paq-historial'), { dia: d.fecha, desde: U.dayKey(U.fromDayKey(d.fecha) - 10 * U.DAY + 12 * U.HOUR), hasta: U.dayKey(U.fromDayKey(d.fecha) + 10 * U.DAY + 12 * U.HOUR) > U.dayKey(App.T()) ? U.dayKey(App.T()) : U.dayKey(U.fromDayKey(d.fecha) + 10 * U.DAY + 12 * U.HOUR) }); App.ir('paq-historial'); };

  /* =================================================================
     INFORMES
     ================================================================= */
  V['an-informes'] = {
    titulo: 'Informes', permiso: 'analitica.ver',
    render() {
      const v = App.v();
      const T = App.T();
      const fecha = v.fecha || U.dayKey(T);
      const d = App.q('/informes/diario', { fecha });
      const x = d.dia, ay = d.ayer, se = d.semana;
      const fila = (t, k, fmt, inv) => {
        const a = x[k], b = ay[k], c = se[k];
        const dd = (o) => (o && a !== undefined && a !== null && o ? Math.round(1000 * (a / o - 1)) / 10 : null);
        return html`<tr><td>${t}</td><td class="n"><b>${fmt ? fmt(a) : U.fmtN(a)}</b></td><td class="n">${fmt ? fmt(b) : U.fmtN(b)}</td><td class="n">${x.parcial ? '—' : delta(dd(b), { dec: 1, suf: ' %', invertido: inv })}</td><td class="n">${fmt ? fmt(c) : U.fmtN(c)}</td><td class="n">${x.parcial ? '—' : delta(dd(c), { dec: 1, suf: ' %', invertido: inv })}</td></tr>`;
      };
      const pct = (n) => (n === null || n === undefined ? '—' : U.fmtD(n, 1) + ' %');
      return html`
      ${cabecera({ eyebrow: 'Analítica', titulo: 'Informes', sub: 'El parte diario que recibe dirección, comparado con ayer y con la semana anterior, y los informes que se envían solos.' })}
      ${subnav('an-informes')}
      <div class="grid g-21">
        <section class="card informe">
          <div class="card-cab"><h2>${ic('informe', 's')}Informe diario</h2><div class="fila wrap"><input class="inp s" type="date" data-v="fecha" value="${fecha}" max="${U.dayKey(T)}" aria-label="Fecha">${App.puede('informes.exportar') ? html`<button class="btn s" data-a="informeCSV">${ic('descarga', 's')}CSV</button><button class="btn s" data-a="informeCopiar">${ic('copiar', 's')}Copiar texto</button>` : ''}</div></div>
          <div class="card-c">
            <div class="inf-cab"><div><div class="eyebrow">Centro</div><b>${d.centro.toUpperCase()}</b></div><div style="text-align:right"><div class="eyebrow">Fecha</div><b>${U.fechaLarga(d.fecha + 12 * U.HOUR)}</b>${x.parcial ? html`<div class="muted small">Datos hasta las ${U.hhmm(T)}</div>` : ''}</div></div>
            <div class="grid g3" style="gap:10px">
              <div class="caja"><span class="lbl">Paquetes</span><b class="num">${U.fmtN(x.paquetes)}</b></div>
              <div class="caja"><span class="lbl">Entrada</span><b class="num">${U.fmtN(x.entrada)}</b></div>
              <div class="caja"><span class="lbl">Salida</span><b class="num">${U.fmtN(x.salida)}</b></div>
              <div class="caja"><span class="lbl">Incidencias</span><b class="num">${U.fmtN(x.incidencias)}</b></div>
              <div class="caja"><span class="lbl">Retrasos</span><b class="num">${U.fmtN(x.retrasos)}</b></div>
              <div class="caja"><span class="lbl">SLA</span><b class="num">${pct(x.sla !== undefined ? x.sla : x.aTiempo)}</b></div>
            </div>
            <table class="t compacta"><thead><tr><th>Indicador</th><th class="n">${x.parcial ? 'Hoy (parcial)' : 'Día'}</th><th class="n">Ayer</th><th class="n">vs ayer</th><th class="n">Semana anterior</th><th class="n">vs semana</th></tr></thead><tbody>
              ${fila('Paquetes procesados', 'paquetes')}${fila('Entrada', 'entrada')}${fila('Salida', 'salida')}${fila('Camiones recibidos', 'camiones')}
              ${fila('Incidencias', 'incidencias', null, true)}${fila('Dañados', 'danados', null, true)}${fila('Perdidos', 'perdidos', null, true)}${fila('Salidas con retraso', 'retrasos', null, true)}${fila('Salidas a tiempo', 'aTiempo', pct)}
              ${fila('Tiempo de proceso, descarga → jaula (min)', 'tMedio', null, true)}</tbody></table>
            ${x.hito ? html`<div class="est info" style="height:auto;padding:8px 10px;white-space:normal">${x.hito}</div>` : ''}
          </div>
        </section>
        ${card({ titulo: 'Informes programados', icono: 'calendario', sinPad: true, acciones: App.puede('informes.exportar') && !App.soloLectura() ? html`<button class="btn s" data-a="modal" data-tipo="informeProg" data-datos="${JSON.stringify({ nombre: '', frecuencia: 'diario', dia: 'lunes', hora: '07:00', para: '', formato: 'PDF' })}">${ic('mas', 's')}Programar</button>` : '',
          cuerpo: html`<div class="salidas-l">${d.programados.map((p) => html`<div class="sal-i" style="grid-template-columns:minmax(0,1fr) auto;cursor:default" data-k="${p.id}"><span><b>${p.nombre}</b><span class="muted small" style="display:block">${p.cuando} · ${p.para} · ${p.formato}</span></span>
            ${App.puede('informes.exportar') && !App.soloLectura() ? html`<button class="${cls('interruptor', p.activo && 'on')}" data-a="informeActivo" data-id="${p.id}" data-activo="${p.activo ? '1' : ''}" aria-label="${p.activo ? 'Desactivar' : 'Activar'}" aria-pressed="${p.activo ? 'true' : 'false'}"></button>` : est(p.activo ? 'ok' : 'idle', p.activo ? 'Activo' : 'Pausado')}</div>`)}</div>` })}
      </div>`;
    },
    acciones: {
      informeCSV() {
        const v = App.v();
        const d = App.q('/informes/diario', { fecha: v.fecha || U.dayKey(App.T()) });
        const k = [['Paquetes', 'paquetes'], ['Entrada', 'entrada'], ['Salida', 'salida'], ['Camiones', 'camiones'], ['Incidencias', 'incidencias'], ['Dañados', 'danados'], ['Perdidos', 'perdidos'], ['Salidas con retraso', 'retrasos'], ['Salidas a tiempo %', 'aTiempo'], ['Tiempo de proceso (min)', 'tMedio']];
        exportarCSV('informe_diario_' + d.dia.fecha, [{ label: 'Indicador', csv: (r) => r[0] }, { label: d.dia.fecha, csv: (r) => d.dia[r[1]] }, { label: d.ayer.fecha, csv: (r) => d.ayer[r[1]] }, { label: d.semana.fecha, csv: (r) => d.semana[r[1]] }], k);
      },
      informeCopiar() {
        const v = App.v();
        const d = App.q('/informes/diario', { fecha: v.fecha || U.dayKey(App.T()) });
        const x = d.dia;
        const t = 'Informe diario\n' + d.centro.toUpperCase() + ' · ' + U.fecha(d.fecha + 12 * U.HOUR) + '\n\nPaquetes: ' + U.fmtN(x.paquetes) + '\nEntrada: ' + U.fmtN(x.entrada) + '\nSalida: ' + U.fmtN(x.salida) + '\nIncidencias: ' + U.fmtN(x.incidencias) + '\nRetrasos: ' + U.fmtN(x.retrasos) + '\nSLA: ' + U.fmtD(x.sla !== undefined ? x.sla : x.aTiempo, 1) + ' %';
        App.acciones.copiar({ texto: t });
      }
    }
  };
  App.acciones.informeActivo = (d) => App.cmd('informe.programar', { id: d.id, cambios: { activo: !d.activo } }, { ok: d.activo ? 'Informe pausado.' : 'Informe activado.' });
  App.modales.informeProg = (d) => ({
    titulo: 'Programar un informe', form: 'informeProgOk',
    cuerpo: html`<div class="form-g">
      <label class="campo todo"><span>Informe</span><select class="sel" data-m="nombre"><option value="">Elige…</option>${['Paquetes procesados', 'Parte diario del centro', 'Salidas con retraso', 'Incidencias abiertas', 'Discrepancias de descarga', 'Productividad por zona'].map((x) => html`<option ${d.nombre === x ? raw('selected') : ''}>${x}</option>`)}</select></label>
      <label class="campo"><span>Frecuencia</span><select class="sel" data-m="frecuencia" data-vivo>${[['diario', 'Cada día'], ['semanal', 'Cada semana']].map(([k, t]) => html`<option value="${k}" ${d.frecuencia === k ? raw('selected') : ''}>${t}</option>`)}</select></label>
      ${d.frecuencia === 'semanal' ? html`<label class="campo"><span>Día</span><select class="sel" data-m="dia">${['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'].map((x) => html`<option ${d.dia === x ? raw('selected') : ''}>${x}</option>`)}</select></label>` : ''}
      <label class="campo"><span>Hora</span><input class="inp" type="time" data-m="hora" value="${d.hora}"></label>
      <label class="campo"><span>Formato</span><select class="sel" data-m="formato">${['PDF', 'Excel', 'CSV'].map((x) => html`<option ${d.formato === x ? raw('selected') : ''}>${x}</option>`)}</select></label>
      <label class="campo todo"><span>Para</span><input class="inp" data-m="para" value="${d.para}" placeholder="p. ej. Dirección del centro, operaciones@empresa.demo"></label></div>`,
    pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Programar</button>`
  });
  App.acciones.informeProgOk = async () => {
    const d = App.S.modal.datos;
    if (!d.nombre) { App.aviso('Elige el informe.', 'bad'); return; }
    App.cerrarModal();
    const cuando = (d.frecuencia === 'semanal' ? 'Cada ' + d.dia : 'Cada día') + ' a las ' + d.hora;
    await App.cmd('informe.programar', { nombre: d.nombre, cuando, para: d.para || 'Mí', formato: d.formato }, { ok: '«' + d.nombre + '» se enviará ' + cuando.toLowerCase() + '.' });
  };
})(typeof window !== 'undefined' ? window : globalThis);
