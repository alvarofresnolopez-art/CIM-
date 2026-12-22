/* =====================================================================
   27-vista-general.js — pestaña «General»: el panel del centro.

   · Hoy: cómo va el día ahora mismo (indicadores, recibidos por hora
     frente al plan, próximas salidas, etapas, incidencias y alertas).
   · 7, 14 o 30 días: días completos hasta ayer, comparados con los
     mismos días justo anteriores. Solo para quien puede ver la analítica
     e histórico; el resto de roles ve únicamente «Hoy».

   Usa los datos que ya calcula el programa: no guarda ni inventa nada.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos;
  const { html, cls } = U;
  const { App, delta, vacio, cabecera, card, grupo, tabla, barras, hbars, leyenda, medidor } = CIM.ui;

  const PERIODOS = [['hoy', 'Hoy'], ['7', '7 días'], ['14', '14 días'], ['30', '30 días']];
  const etqDia = (f) => f.slice(8) + '/' + f.slice(5, 7);
  const diaLargo = (f) => U.fecha(U.fromDayKey(f) + 12 * U.HOUR);
  const pct = (n) => (n === null ? '—' : U.fmtD(n, 1) + ' %');
  const plural = (n, uno, varios) => U.fmtN(n) + ' ' + (n === 1 ? uno : varios);
  const kpi = (lbl, valor, detalle, alerta) => html`<div class="${cls('kpi', alerta && 'alerta')}"><span class="lbl">${lbl}</span><span class="v num">${valor}</span><span class="d">${detalle}</span></div>`;

  /* ---------------- hoy ---------------- */
  function hoy(T) {
    const d = App.q('/inicio');
    const k = d.kpis;
    const salidas = App.q('/salidas').items.filter((s) => s.real);
    const conRetraso = salidas.filter((s) => s.retraso).length;
    const aTiempo = salidas.length ? 100 * (salidas.length - conRetraso) / salidas.length : null;
    const incidencias = App.q('/incidencias', { desde: U.startOfDay(T), size: 5000 }).items;
    const porTipo = U.groupCount(incidencias, (i) => D.TIPO_INC[i.tipo].nombre);
    const tipos = [...porTipo].sort((a, b) => b[1] - a[1]).slice(0, 8);
    const horas = d.horas.map((h) => ({
      x: U.p2(h.h), v: h.real, v2: h.plan, hl: h.parcial,
      tip: U.p2(h.h) + ':00 · recibidos ' + (h.real === null ? '—' : U.fmtN(h.real)) + ' · plan ' + U.fmtN(h.plan),
    }));
    return html`
    <div class="kpis">
      ${kpi('Recibidos hoy', U.fmtN(k.recibidos.dia), 'de ' + U.fmtN(k.recibidos.previstoDia) + ' previstos')}
      ${kpi('Clasificados · última hora', U.fmtN(k.ritmo.n), html`<span style="width:100%">${medidor(k.ritmo.pct, k.ritmo.pct >= 85 ? 'ok' : k.ritmo.pct >= 60 ? 'warn' : 'bad')}</span><span>${k.ritmo.pct} % del objetivo (${U.fmtN(k.ritmo.objetivo)})</span>`)}
      ${kpi('Pendientes en el centro', U.fmtN(k.pendientes.n), html`${delta(k.pendientes.delta, { invertido: true })}<span>en la última hora</span>`)}
      ${kpi('Salidas a tiempo hoy', pct(aTiempo), salidas.length ? plural(conRetraso, 'con retraso', 'con retraso') + ' de ' + U.fmtN(salidas.length) : 'todavía no ha salido ninguna')}
      ${kpi('Incidencias abiertas', U.fmtN(k.incidencias.abiertas), plural(k.incidencias.criticas, 'crítica', 'críticas') + ' · ' + U.fmtN(k.incidencias.hoy) + ' registradas hoy', k.incidencias.criticas > 0)}
      ${kpi('Alertas activas', U.fmtN(k.alertas.total), plural(k.alertas.criticas, 'crítica', 'críticas'), k.alertas.criticas > 0)}
    </div>
    <div class="grid g-21">
      ${card({ titulo: 'Paquetes recibidos por hora', icono: 'analitica', acciones: leyenda([['Recibidos', 'var(--chart-1)'], ['Hora en curso', 'var(--accent)'], ['Plan', 'var(--accent)', true]]),
        cuerpo: barras(horas, { h: 260, titulo: 'Paquetes recibidos por hora frente al plan', maxEtiquetas: 12, frac: 0.64 }) })}
      ${card({ titulo: 'Próximas salidas', icono: 'ruta', sinPad: true,
        cuerpo: d.proximasSalidas.length ? html`<div class="salidas-l">${d.proximasSalidas.slice(0, 4).map((s) => CIM.vistas.salidaItem(s, T))}</div>` : vacio('No hay salidas en las próximas horas.') })}
    </div>
    <div class="grid g2">
      ${card({ titulo: 'Paquetes en cada etapa ahora', icono: 'operacion', cuerpo: hbars(d.flujo.etapas.filter((e) => e.id !== 'SALIDO').map((e) => ({ t: e.nombre, v: e.n, hl: e.id === d.flujo.cuello, tip: e.nombre + ': ' + plural(e.n, 'paquete', 'paquetes') + (e.id === d.flujo.cuello ? ' · cuello de botella' : '') }))) })}
      ${card({ titulo: 'Incidencias de hoy por tipo', icono: 'incidencia', cuerpo: tipos.length ? hbars(tipos.map(([t, v]) => ({ t, v }))) : vacio('Sin incidencias hoy.', 'check') })}
    </div>
    ${card({ titulo: 'Alertas activas', icono: 'campana', sinPad: true, acciones: html`<button class="btn s fantasma" data-a="ir" data-ruta="alertas">Ver todas</button>`,
      cuerpo: d.alertas.length ? html`<div class="al-l">${d.alertas.slice(0, 5).map((a) => CIM.ui.itemAlerta(a))}</div>` : vacio('Sin alertas activas.', 'check') })}`;
  }

  /* ---------------- 7, 14 o 30 días ---------------- */
  function resumen(dias) {
    const s = (campo) => U.sum(dias, (x) => x[campo]);
    const paquetes = s('paquetes'), salidas = s('salidas'), retrasos = s('retrasos');
    return { paquetes, camiones: s('camiones'), incidencias: s('incidencias'), danados: s('danados'), retrasos,
      porMil: paquetes ? 1000 * s('incidencias') / paquetes : 0, aTiempo: salidas ? 100 * (salidas - retrasos) / salidas : null };
  }
  function periodo(T, n) {
    const clave = (k) => U.dayKey(U.addDays(U.startOfDay(T), -k) + 12 * U.HOUR);
    const todos = App.q('/historico/dias', { desde: clave(2 * n), hasta: clave(1) }).slice().sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
    const dias = todos.filter((x) => x.fecha >= clave(n));
    const a = resumen(dias), b = resumen(todos.filter((x) => x.fecha < clave(n)));
    const variacion = (campo, invertido) => html`${delta(b[campo] ? Math.round(1000 * (a[campo] / b[campo] - 1)) / 10 : null, { dec: 1, suf: ' %', invertido })}<span>frente a los ${n} días anteriores</span>`;
    const serie = (campo, texto) => dias.map((x) => ({ x: etqDia(x.fecha), v: x[campo], tip: diaLargo(x.fecha) + ' · ' + U.fmtN(x[campo]) + ' ' + texto + (x.hito ? ' · ' + x.hito : '') }));

    const cols = [
      { t: 'Día', ord: 'fecha', r: (x) => diaLargo(x.fecha) },
      { t: 'Paquetes', ord: 'paquetes', n: 1, r: (x) => U.fmtN(x.paquetes) },
      { t: 'Camiones', ord: 'camiones', n: 1, r: (x) => U.fmtN(x.camiones) },
      { t: 'Incidencias', ord: 'incidencias', n: 1, r: (x) => U.fmtN(x.incidencias) },
      { t: 'Dañados', ord: 'danados', n: 1, r: (x) => U.fmtN(x.danados) },
      { t: 'Salidas con retraso', ord: 'retrasos', n: 1, r: (x) => U.fmtN(x.retrasos) },
      { t: 'Salidas a tiempo', ord: 'aTiempo', n: 1, r: (x) => pct(x.aTiempo) },
    ];
    const v = App.v();
    const campo = cols.some((c) => c.ord === v.sort) ? v.sort : 'fecha';
    const sentido = v.sort === campo && v.dir === 'asc' ? 1 : -1;
    const filas = dias.slice().sort((x, y) => sentido * (x[campo] < y[campo] ? -1 : x[campo] > y[campo] ? 1 : 0));

    return html`
    <div class="kpis">
      ${kpi('Paquetes', U.fmtN(a.paquetes), variacion('paquetes'))}
      ${kpi('Media diaria', U.fmtN(Math.round(a.paquetes / Math.max(1, dias.length))), 'paquetes por día')}
      ${kpi('Camiones recibidos', U.fmtN(a.camiones), variacion('camiones'))}
      ${kpi('Incidencias por 1.000 paq.', U.fmtD(a.porMil, 1), variacion('porMil', true))}
      ${kpi('Salidas a tiempo', pct(a.aTiempo), a.aTiempo === null || b.aTiempo === null ? '' : html`${delta(Math.round(10 * (a.aTiempo - b.aTiempo)) / 10, { dec: 1, suf: ' puntos' })}<span>frente a los ${n} días anteriores</span>`)}
      ${kpi('Paquetes dañados', U.fmtN(a.danados), variacion('danados', true))}
    </div>
    ${card({ titulo: 'Paquetes por día', icono: 'calendario', cuerpo: barras(serie('paquetes', 'paquetes'), { h: 240, titulo: 'Paquetes por día', maxEtiquetas: 15, frac: 1 }) })}
    <div class="grid g2">
      ${card({ titulo: 'Incidencias por día', icono: 'incidencia', cuerpo: barras(serie('incidencias', 'incidencias'), { h: 200, titulo: 'Incidencias por día', maxEtiquetas: 10 }) })}
      ${card({ titulo: 'Salidas con retraso por día', icono: 'ruta', cuerpo: barras(serie('retrasos', 'salidas con retraso'), { h: 200, titulo: 'Salidas con retraso por día', maxEtiquetas: 10, entero: true }) })}
    </div>
    ${card({ titulo: 'Detalle por día', icono: 'lista', sinPad: true, cuerpo: tabla({ clave: 'fecha', filas, cols }) })}`;
  }

  App.vistas.general = {
    titulo: 'General', permiso: 'inicio.ver',
    render() {
      const T = App.T();
      const historico = App.puede('analitica.ver');
      const elegido = App.v().periodo;
      const p = historico && PERIODOS.some(([id]) => id === elegido) ? elegido : 'hoy';
      const m = CIM.api.mundo;
      return html`
      ${cabecera({
        eyebrow: 'Pestaña 1 de 5 · ' + m.cfg.nombre, titulo: 'General',
        sub: p === 'hoy' ? 'Cómo va el centro hoy, ' + U.fechaLarga(T) + ', hasta las ' + U.hhmm(T) + '.' : 'Los últimos ' + p + ' días completos, hasta ayer.',
        acciones: historico ? grupo('periodo', PERIODOS, p) : '',
      })}
      ${p === 'hoy' ? hoy(T) : periodo(T, +p)}`;
    },
  };
})(window);
