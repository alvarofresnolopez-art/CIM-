/* =====================================================================
   24-vistas-personas.js — pestaña 3 de 3: «Personas».

   Disponibilidad y estado de cada persona del centro, ahora mismo:
     · Disponible     en turno, presente y sin tarea en curso
     · Ocupado        en turno, presente y con una tarea en curso
     · Ausente        le toca este turno y no ha fichado
     · Fuera de turno trabaja en otro turno
     · Baja / bloqueado  no está activo
   Arriba, la cobertura por zona: presentes frente a necesarios en la
   próxima hora. Solo estado y disponibilidad: no se muestra
   productividad individual (las métricas de personal son por zona).
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util;
  const { html, cls } = U;
  const { App, est, cabecera, card, chips, selV, busq, tabla } = CIM.ui;
  const V = App.vistas;

  document.head.insertAdjacentHTML('beforeend', `<style>
    .pe-kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    @media (max-width: 700px) { .pe-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .zonas-g { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
    .zona-t { display: flex; flex-direction: column; gap: 6px; padding: 12px; border: 1px solid var(--line, rgba(127,127,127,.25)); border-radius: 8px; min-width: 0; }
    .zona-t .cab { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .zona-t .nums { font: 600 20px var(--f-mono, monospace); font-variant-numeric: tabular-nums; }
    .zona-t .d { font-size: 12px; color: var(--tx-2, #666); }
    .ocup { height: 6px; border-radius: 3px; background: var(--bg-2, rgba(127,127,127,.15)); overflow: hidden; }
    .ocup i { display: block; height: 100%; background: var(--ok, #2e8b57); }
    .ocup i.warn { background: var(--warn, #d08a00); } .ocup i.bad { background: var(--bad, #c0392b); }
    .pe-filtros { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--line, rgba(127,127,127,.2)); }
    .hab { display: flex; flex-wrap: wrap; gap: 4px; }
    .hab span { font: 600 10px/1 var(--f-mono, monospace); padding: 4px 6px; border-radius: 4px; border: 1px solid var(--line, rgba(127,127,127,.3)); }
  </style>`);

  const ESTADOS = {
    DISPONIBLE: { t: 'Disponible', tono: 'ok', orden: 0 },
    OCUPADO: { t: 'Ocupado', tono: 'info', orden: 1 },
    AUSENTE: { t: 'Ausente', tono: 'bad', orden: 2 },
    FUERA: { t: 'Fuera de turno', tono: 'idle', orden: 3 },
    BAJA: { t: 'Baja o bloqueado', tono: 'warn', orden: 4 },
  };
  const HAB = [['carretilla', 'CARRETILLA'], ['adr', 'ADR'], ['av', 'ALTO VALOR']];

  // Tareas en curso por persona (se recalcula una vez por minuto).
  const cacheTareas = { k: -1, v: null };
  function tareasEnCurso(m, T) {
    const k = Math.floor(T / 60000);
    if (cacheTareas.k !== k) {
      const mapa = new Map();
      for (const t of m.tareas(T, { horas: 3 })) {
        if (t.estado !== 'En curso') continue;
        for (const r of t.responsables || []) if (!mapa.has(r)) mapa.set(r, t);
      }
      cacheTareas.k = k; cacheTareas.v = mapa;
    }
    return cacheTareas.v;
  }

  function disponibilidad(u, tarea) {
    if (u.estado !== 'Activo') return 'BAJA';
    if (!u.enTurno) return 'FUERA';
    if (!u.presente) return 'AUSENTE';
    return tarea ? 'OCUPADO' : 'DISPONIBLE';
  }

  function tileZona(z) {
    const falta = z.margen < 0;
    const justo = z.margen === 0;
    const tono = falta ? 'bad' : justo ? 'warn' : 'ok';
    const pct = Math.min(100, Math.round(100 * z.presentes / Math.max(1, z.necesarios)));
    return html`<div class="zona-t">
      <span class="cab"><b>${z.nombre}</b>${est(tono, falta ? 'Faltan ' + -z.margen : justo ? 'Justo' : 'Sobran ' + z.margen)}</span>
      <span class="nums">${z.presentes} <span class="muted" style="font-size:13px;font-weight:400">de ${z.necesarios} necesarios</span></span>
      <span class="ocup" aria-label="${pct} % cubierto"><i class="${tono}" style="width:${pct}%"></i></span>
      <span class="d">${z.demanda !== null ? U.fmtN(z.demanda) + ' paquetes previstos en la próxima hora' : z.plan + ' en plantilla este turno'}</span>
    </div>`;
  }

  V.personas = {
    titulo: 'Personas', permiso: 'personal.ver',
    render() {
      const m = CIM.api.mundo, T = App.T();
      const v = App.v();
      const tareas = tareasEnCurso(m, T);
      const tr = m.turnoEn(T);
      const todas = m.personal.map((p) => {
        const u = m.filaUsuario(p, T);
        const t = tareas.get(p.i) || null;
        return Object.assign(u, { tarea: t, disp: disponibilidad(u, t) });
      });
      const operativas = todas.filter((u) => ['OPERARIO', 'JEFE_EQUIPO', 'SUPERVISOR', 'MANTENIMIENTO', 'PORTERIA'].includes(u.rol));
      const n = (k) => operativas.filter((u) => u.disp === k).length;
      const enTurno = operativas.filter((u) => u.enTurno && u.estado === 'Activo');

      let filas = operativas;
      if (v.disp) filas = filas.filter((u) => u.disp === v.disp);
      if (v.zona) filas = filas.filter((u) => u.zona === v.zona);
      if (v.q) { const q = U.normaliza(v.q); filas = filas.filter((u) => U.normaliza(u.nombre + ' ' + u.apellidos + ' ' + u.emp + ' ' + u.dispositivo).includes(q)); }
      filas = filas.slice().sort((a, b) => ESTADOS[a.disp].orden - ESTADOS[b.disp].orden || a.zonaNombre.localeCompare(b.zonaNombre) || a.apellidos.localeCompare(b.apellidos));

      const zonas = m.cargaZonas(T);
      const zonasSel = [...new Map(operativas.map((u) => [u.zona, u.zonaNombre])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
      const kpi = (lbl, val, d, alerta) => html`<div class="${cls('kpi', alerta && 'alerta')}"><span class="lbl">${lbl}</span><span class="v num">${val}</span><span class="d">${d}</span></div>`;

      return html`
      ${cabecera({
        eyebrow: 'Pestaña 4 de 4', titulo: 'Personas',
        sub: 'Quién está disponible ahora, quién está ocupado y con qué, y si cada zona tiene la gente que necesita para la próxima hora. ' + tr.etiqueta + '.',
      })}
      <div class="kpis pe-kpis">
        ${kpi('Disponibles', U.fmtN(n('DISPONIBLE')), 'en turno y sin tarea')}
        ${kpi('Ocupados', U.fmtN(n('OCUPADO')), 'con una tarea en curso')}
        ${kpi('Ausentes', U.fmtN(n('AUSENTE')), 'de ' + U.fmtN(enTurno.length) + ' en el turno', n('AUSENTE') > 0)}
        ${kpi('Zonas sin cubrir', U.fmtN(zonas.filter((z) => z.margen < 0).length), 'de ' + zonas.length + ' zonas con gente', zonas.some((z) => z.margen < 0))}
      </div>
      ${card({ titulo: 'Cobertura por zona · próxima hora', icono: 'zona', cuerpo: html`<div class="zonas-g">${zonas.map(tileZona)}</div>` })}
      ${card({
        titulo: 'Disponibilidad de cada persona', icono: 'personal', sinPad: true,
        cuerpo: html`
          <div class="pe-filtros">${chips('disp', [['', 'Todas', operativas.length]].concat(Object.entries(ESTADOS).map(([k, e]) => [k, e.t, n(k)])), v.disp || '', { label: 'Filtrar por disponibilidad' })}</div>
          <div class="pe-filtros">
            ${busq('q', v.q, 'Buscar nombre, nº de empleado o terminal')}
            ${selV('zona', [['', 'Todas las zonas']].concat(zonasSel), v.zona || '', { label: 'Zona', w: 'min(100%, 240px)' })}
          </div>
          ${tabla({
            clave: 'i', filas, panel: 'usuario', ordenable: false,
            vacio: 'No hay personas con estos filtros.',
            cols: [
              { t: 'Persona', r: (u) => html`<b>${u.nombre} ${u.apellidos.split(' ')[0]}</b><div class="muted small">${u.rolNombre} · ${u.emp}${u.empresa !== 'Propia' ? ' · ' + u.empresa : ''}</div>` },
              { t: 'Estado', r: (u) => est(ESTADOS[u.disp].tono, ESTADOS[u.disp].t) },
              { t: 'Zona', r: (u) => u.zonaNombre },
              { t: 'Turno', r: (u) => html`${u.turnoNombre}${u.enTurno ? html` <span class="muted small">· ahora</span>` : ''}` },
              { t: 'Qué está haciendo', cls: 'wrap', r: (u) => (u.tarea ? html`<b>${u.tarea.titulo}</b><div class="muted small">${u.tarea.ubicacion || ''}${u.tarea.limite ? ' · hasta ' + U.hhmm(u.tarea.limite) : ''}</div>`
                : u.disp === 'DISPONIBLE' ? html`<span class="muted">Libre para asignar</span>` : html`<span class="muted">—</span>`) },
              { t: 'Puede llevar', r: (u) => { const h = u.habil || {}; const l = HAB.filter(([k]) => h[k]); return l.length ? html`<span class="hab">${l.map(([, t]) => html`<span>${t}</span>`)}</span>` : html`<span class="muted small">Básico</span>`; } },
              { t: 'Terminal', r: (u) => html`<span class="mono small">${u.dispositivo || '—'}</span>` },
            ],
          })}`,
      })}
      <p class="muted small">Solo se muestra disponibilidad y estado. El rendimiento se mide por zona, nunca por persona.</p>`;
    },
  };
})(window);
