/* =====================================================================
   26-vistas-camiones.js — pestaña «Camiones».

   Los camiones de entrada del día: de dónde vienen, cuándo llegan, a qué
   muelle van y cuántos paquetes traen. Cada camión tiene su cartera:
   al abrirla se ve la lista de sus paquetes (de 50 en 50), con el
   resumen de peso, volumen, urgentes y faltantes.
   Pulsar un paquete abre su ficha; «Ficha del camión» abre la del camión.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util;
  const { html, cls } = U;
  const { App, ic, est, estPaq, etqs, cabecera, card, chips, busq, tabla } = CIM.ui;
  const V = App.vistas;
  // Peso legible: con un decimal por debajo de 10 kg (0,4 kg en vez de 0 kg).
  const kg = (x) => (x < 10 ? String(Math.round(x * 10) / 10).replace('.', ',') : U.fmtN(x)) + ' kg';
  const POR_PAGINA = 50;

  document.head.insertAdjacentHTML('beforeend', `<style>
    .cm-kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    @media (max-width: 700px) { .cm-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .cm-filtros { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--line, rgba(127,127,127,.2)); }
    .cm-lista { display: flex; flex-direction: column; }
    .cm-fila { display: grid; grid-template-columns: minmax(150px, 1.3fr) minmax(120px, 1fr) minmax(110px, .8fr) minmax(170px, 1.2fr) auto;
      gap: 8px 16px; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--line, rgba(127,127,127,.2)); }
    .cm-fila.abierta { background: var(--bg-2, rgba(127,127,127,.06)); }
    .cm-fila .id { font: 700 15px var(--f-mono, monospace); }
    .cm-fila .d { font-size: 12px; color: var(--tx-2, #666); overflow-wrap: anywhere; }
    .cm-paq { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .cm-paq .n { font: 600 15px var(--f-mono, monospace); font-variant-numeric: tabular-nums; }
    .barra-p { height: 6px; border-radius: 3px; background: var(--bg-2, rgba(127,127,127,.15)); overflow: hidden; }
    .barra-p i { display: block; height: 100%; background: var(--acc, #e8920f); }
    .cm-cartera-btn { white-space: nowrap; }
    .cm-cartera { border-bottom: 1px solid var(--line, rgba(127,127,127,.2)); border-left: 3px solid var(--acc, #e8920f); background: var(--bg-1, transparent); }
    .cm-resumen { display: flex; flex-wrap: wrap; gap: 6px 20px; align-items: center; padding: 12px 16px; font-size: 13px; }
    .cm-resumen b { font-variant-numeric: tabular-nums; }
    .cm-pie { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; padding: 10px 16px; }
    @media (max-width: 820px) {
      .cm-fila { grid-template-columns: minmax(0, 1fr) auto; }
      .cm-fila > .cm-col-muelle, .cm-fila > .cm-col-hora { grid-column: 1 / -1; }
      .cm-fila > .cm-paq { grid-column: 1 / -1; }
    }
  </style>`);

  const GRUPOS = [
    ['', 'Todos'],
    ['FUTURO,EN_CAMINO', 'Por llegar'],
    ['ESPERANDO,EN_MUELLE,DESCARGANDO', 'En el centro'],
    ['DESCARGADO,SALIDO', 'Descargados'],
  ];

  // La cartera abierta se calcula como mucho cada 15 s (no en cada repintado).
  const cache = { k: '', v: null };
  function cartera(m, id, T) {
    const k = id + '|' + Math.floor(T / 15000);
    if (cache.k === k) return cache.v;
    const c = m.camiones.find((x) => x.id === id);
    if (!c) return null;
    const paquetes = c.pk.map((i) => m.paquetes[i]).filter((p) => m.estado(p, T) >= 0)
      .map((p) => m.filaPaquete(p, T)).sort((a, b) => (a.id < b.id ? -1 : 1));
    cache.k = k; cache.v = { ficha: m.fichaCamion(id, T), paquetes };
    return cache.v;
  }

  function hora(f) {
    if (f.llegada) return html`Llegó ${U.hhmm(f.llegada)}${f.retraso ? html` · ${est('warn', '+' + f.retraso + ' min')}` : ''}`;
    return html`Previsto ${U.hhmm(f.eta)}`;
  }

  function filaCamion(f, abierto) {
    const paqTxt = f.estado === 'FUTURO' || f.estado === 'EN_CAMINO' || f.estado === 'ESPERANDO' || f.estado === 'EN_MUELLE'
      ? html`<span class="n">${U.fmtN(f.previstos)}</span><span class="d">paquetes anunciados</span>`
      : html`<span class="n">${U.fmtN(f.recibidos)} <span class="muted" style="font-weight:400">/ ${U.fmtN(f.previstos)}</span></span>
        <span class="barra-p" aria-label="${f.prog} % descargado"><i style="width:${Math.min(100, f.prog)}%"></i></span><span class="d">${f.prog} % descargado</span>`;
    return html`<div class="${cls('cm-fila', abierto && 'abierta')}">
      <div style="min-width:0"><span class="id">${f.id}</span> ${est(f.tono, f.estadoNombre)}<div class="d">${f.origen} · ${f.transportista}</div></div>
      <div class="cm-col-hora d">${hora(f)}<div>${f.matricula}${f.sinPrealerta ? ' · sin prealerta' : ''}</div></div>
      <div class="cm-col-muelle"><span class="d">Muelle</span> <b class="mono">${f.muelle}</b></div>
      <div class="cm-paq">${paqTxt}</div>
      <button class="${cls('btn s cm-cartera-btn', abierto && 'pri')}" data-a="setv" data-campo="abierto" data-valor="${f.id}" data-toggle="1"
        aria-expanded="${abierto ? 'true' : 'false'}">${ic(abierto ? 'x' : 'paquete', 's')}${abierto ? 'Cerrar cartera' : 'Cartera · ' + U.fmtN(f.previstos)}</button>
    </div>`;
  }

  function vistaCartera(m, f, v, T) {
    const c = cartera(m, f.id, T);
    if (!c) return '';
    const fi = c.ficha;
    const [pid, pnum] = String(v.cpage || '').split('|');
    const total = c.paquetes.length;
    const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
    const pag = pid === f.id ? Math.min(paginas - 1, Math.max(0, +pnum || 0)) : 0;
    const items = c.paquetes.slice(pag * POR_PAGINA, (pag + 1) * POR_PAGINA);
    const dato = (t, val) => html`<span><span class="muted">${t}</span> <b>${val}</b></span>`;
    return html`<div class="cm-cartera" role="region" aria-label="Cartera del camión ${f.id}">
      <div class="cm-resumen">
        ${dato('Paquetes en la cartera', U.fmtN(total))}
        ${dato('Peso', U.fmtN(fi.peso) + ' kg')}
        ${dato('Volumen', String(fi.volumen).replace('.', ',') + ' m³')}
        ${fi.express ? dato('Urgentes', U.fmtN(fi.express)) : ''}
        ${fi.faltantes ? dato('Faltantes', U.fmtN(fi.faltantes)) : ''}
        ${fi.sobrantes ? dato('Sobrantes', U.fmtN(fi.sobrantes)) : ''}
        ${fi.danados ? dato('Dañados', U.fmtN(fi.danados)) : ''}
        <span class="muted">${fi.documentacion}</span>
        <button class="btn s" data-a="abrir" data-tipo="camion" data-id="${f.id}" style="margin-left:auto">${ic('camion', 's')}Ficha del camión</button>
      </div>
      ${total ? tabla({
        clave: 'id', filas: items, panel: 'paquete', ordenable: false,
        cols: [
          { t: 'Código', r: (p) => html`<span class="mono">${p.id}</span>${p.bulto ? html` <span class="muted small">${p.bulto}</span>` : ''}` },
          { t: 'Estado', r: (p) => estPaq(p) },
          { t: 'Dónde está', cls: 'wrap', r: (p) => p.ubicacion },
          { t: 'Destino', cls: 'wrap', r: (p) => p.destino },
          { t: 'Peso', n: true, r: (p) => html`<span class="num">${kg(p.peso)}</span>` },
          { t: 'Manipular', r: (p) => etqs(p.manip, p.express) },
        ],
      }) : html`<div class="cm-resumen muted">Todavía no hay paquetes registrados para este camión. Aparecerán al recibir su prealerta.</div>`}
      ${paginas > 1 ? html`<div class="cm-pie">
        <span class="muted small">Paquetes ${U.fmtN(pag * POR_PAGINA + 1)}–${U.fmtN(Math.min(total, (pag + 1) * POR_PAGINA))} de ${U.fmtN(total)}</span>
        <span class="fila">
          <button class="btn s" data-a="setv" data-campo="cpage" data-valor="${f.id}|${pag - 1}" ${pag === 0 ? U.raw('disabled') : ''}>Anteriores</button>
          <button class="btn s" data-a="setv" data-campo="cpage" data-valor="${f.id}|${pag + 1}" ${pag >= paginas - 1 ? U.raw('disabled') : ''}>Siguientes</button>
        </span>
      </div>` : ''}
    </div>`;
  }

  V.camiones = {
    titulo: 'Camiones', permiso: 'paquetes.ver',
    render() {
      const m = CIM.api.mundo, T = App.T();
      const v = App.v();
      const ent = m.entradas({}, T);
      const todos = ent.items;
      let filas = v.estado ? todos.filter((f) => v.estado.split(',').includes(f.estado)) : todos;
      if (v.q) { const q = U.normaliza(v.q); filas = filas.filter((f) => U.normaliza(f.id + ' ' + f.matricula + ' ' + f.origen + ' ' + f.transportista + ' ' + f.muelle).includes(q)); }
      const cuenta = (g) => (g ? todos.filter((f) => g.split(',').includes(f.estado)).length : todos.length);
      const suma = (l, k) => l.reduce((s, f) => s + (f[k] || 0), 0);
      const porLlegar = todos.filter((f) => f.estado === 'FUTURO' || f.estado === 'EN_CAMINO');
      const kpi = (lbl, val, d, alerta) => html`<div class="${cls('kpi', alerta && 'alerta')}"><span class="lbl">${lbl}</span><span class="v num">${val}</span><span class="d">${d}</span></div>`;

      return html`
      ${cabecera({
        eyebrow: 'Pestaña 3 de 5', titulo: 'Camiones',
        sub: 'Los camiones que llegan hoy, de dónde vienen y cuántos paquetes traen. Abre la cartera de un camión para ver todos sus paquetes.',
      })}
      <div class="kpis cm-kpis">
        ${kpi('Camiones hoy', U.fmtN(todos.length), cuenta('ESPERANDO') + ' esperando muelle', cuenta('ESPERANDO') > 2)}
        ${kpi('Por llegar', U.fmtN(porLlegar.length), U.fmtN(suma(porLlegar, 'previstos')) + ' paquetes anunciados')}
        ${kpi('Descargando', U.fmtN(cuenta('DESCARGANDO')), U.fmtN(cuenta('EN_MUELLE')) + ' más atracados en muelle')}
        ${kpi('Paquetes del día', U.fmtN(suma(todos, 'previstos')), U.fmtN(suma(todos, 'recibidos')) + ' ya descargados')}
      </div>
      ${card({
        titulo: 'Camiones de entrada', icono: 'camion', sinPad: true,
        cuerpo: html`
          <div class="cm-filtros">${chips('estado', GRUPOS.map(([g, t]) => [g, t, cuenta(g)]), v.estado || '', { label: 'Filtrar por estado' })}</div>
          <div class="cm-filtros">${busq('q', v.q, 'Buscar camión, matrícula, origen, transportista o muelle')}</div>
          <div class="cm-lista">
            ${filas.length ? filas.map((f) => html`${filaCamion(f, v.abierto === f.id)}${v.abierto === f.id ? vistaCartera(m, f, v, T) : ''}`)
              : html`<div class="cm-resumen muted">No hay camiones con estos filtros.</div>`}
          </div>`,
      })}`;
    },
  };
})(window);
