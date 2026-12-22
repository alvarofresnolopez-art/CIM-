/* =====================================================================
   23-vistas-paquetes-muelles.js — pestaña 2 de 3: «Paquetes».

   Arriba, los muelles de entrada: qué camión hay en cada uno, de dónde
   viene, cuánto lleva descargado y quién espera en el patio.
   Debajo, los paquetes de hoy con el muelle y el camión por el que
   llegaron, dónde están ahora, a dónde van y cómo hay que manipularlos.
   Pulsar un muelle filtra los paquetes de su camión; pulsar un paquete
   abre su ficha completa.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util;
  const D = CIM.datos;
  const { html, cls } = U;
  const { App, ic, est, estPaq, etqs, cabecera, card, chips, selV, busq, tabla, paginador } = CIM.ui;
  const V = App.vistas;
  // Peso legible: con un decimal por debajo de 10 kg (0,4 kg en vez de 0 kg).
  const kg = (x) => (x < 10 ? String(Math.round(x * 10) / 10).replace('.', ',') : U.fmtN(x)) + ' kg';
  const P = CIM.motor.Mundo.prototype;

  // Cada fila de paquete lleva también su camión y su muelle de llegada.
  const filaBase = P.filaPaquete;
  P.filaPaquete = function (p, T) {
    const f = filaBase.call(this, p, T);
    const c = this.camiones[p.cam];
    f.camion = c ? c.id : '';
    f.muelle = c && this.muellesEntrada[c.muelle] ? this.muellesEntrada[c.muelle].id : '';
    return f;
  };

  document.head.insertAdjacentHTML('beforeend', `<style>
    .pq-kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    @media (max-width: 700px) { .pq-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .muelles-g { display: grid; gap: 10px; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); }
    .muelle-t { all: unset; box-sizing: border-box; cursor: pointer; display: flex; flex-direction: column; gap: 6px; padding: 12px;
      border: 1px solid var(--line, rgba(127,127,127,.25)); border-radius: 8px; min-width: 0; }
    .muelle-t:hover { border-color: var(--acc, #e8920f); }
    .muelle-t:focus-visible { outline: 2px solid var(--acc, #e8920f); outline-offset: 2px; }
    .muelle-t.sel { border-color: var(--acc, #e8920f); box-shadow: 0 0 0 1px var(--acc, #e8920f) inset; }
    .muelle-t .cab { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .muelle-t .id { font: 700 16px var(--f-mono, monospace); }
    .muelle-t .d { font-size: 12px; color: var(--tx-2, #666); overflow-wrap: anywhere; }
    .barra-p { height: 6px; border-radius: 3px; background: var(--bg-2, rgba(127,127,127,.15)); overflow: hidden; }
    .barra-p i { display: block; height: 100%; background: var(--acc, #e8920f); }
    .patio-l { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 12px; font-size: 13px; }
    .pq-filtros { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--line, rgba(127,127,127,.2)); }
  </style>`);

  const GRUPOS = [
    ['', 'Todos'],
    ['EN_PATIO', 'En patio'],
    ['RECIBIDO', 'En muelle'],
    ['INDUCIDO,CLASIFICADO,EN_CONTENEDOR,EN_STAGING', 'En proceso'],
    ['CARGADO,SALIDO', 'Cargados'],
    ['EN_INCIDENCIA,EN_CUSTODIA,NO_LOCALIZADO', 'Incidencias'],
  ];

  // Las consultas recorren todos los paquetes: se guardan 15 s para no repetirlas en cada repintado.
  const cache = { k: '', v: null };
  function consultar(m, q, T) {
    const k = Math.floor(T / 15000) + '|' + JSON.stringify(q);
    if (cache.k !== k) cache.v = { lista: m.consultaPaquetes(q, T), todos: m.consultaPaquetes(Object.assign({}, q, { estado: '', size: 1, page: 0 }), T) };
    cache.k = k;
    return cache.v;
  }

  function tileMuelle(mu, filtroCamion) {
    const ocupado = !!mu.camion;
    return html`<button type="button" class="${cls('muelle-t', ocupado && filtroCamion === mu.camion && 'sel')}"
      ${ocupado ? U.raw('data-a="setv" data-campo="camion" data-valor="' + U.esc(mu.camion) + '" data-toggle="1"') : U.raw('data-a="abrir" data-tipo="muelle" data-id="' + U.esc(mu.id) + '"')}
      title="${ocupado ? 'Ver los paquetes del camión ' + mu.camion : 'Ver el muelle ' + mu.id}">
      <span class="cab"><span class="id">${mu.id}</span>${est(mu.tono, mu.estado)}</span>
      ${ocupado ? html`<span><b>${mu.camion}</b> <span class="muted">${mu.origen || ''}</span></span>
        <span class="d">${U.fmtN(mu.previstos || 0)} paquetes previstos${mu.matricula ? ' · ' + mu.matricula : ''}</span>
        ${mu.prog !== null ? html`<span class="barra-p" aria-label="Descargado ${mu.prog} %"><i style="width:${mu.prog}%"></i></span><span class="d">${mu.prog} % descargado</span>` : ''}`
        : html`<span class="d">${mu.motivo || 'Libre para el siguiente camión'}</span>`}
    </button>`;
  }

  V.paquetes = {
    titulo: 'Paquetes', permiso: 'paquetes.ver',
    render() {
      const m = CIM.api.mundo, T = App.T();
      const v = App.v();
      const ent = m.entradas({}, T);
      const muelles = ent.muelles.filter((x) => x.tipo !== 'salida');
      const camionesHoy = ent.items.filter((c) => c.estado !== 'FUTURO');
      const q = { fecha: 'hoy', estado: v.estado || '', camion: v.camion || '', q: v.q || '', sort: v.sort || 'ultima', dir: v.dir || 'desc', page: v.page || 0, size: 50 };
      const { lista, todos } = consultar(m, q, T);
      const cuenta = (g) => (g ? g.split(',').reduce((s, e) => s + (todos.porEstado[e] || 0), 0) : todos.total);
      const desc = ent.porEstado.DESCARGANDO || 0;
      const kpi = (lbl, val, d, alerta) => html`<div class="${cls('kpi', alerta && 'alerta')}"><span class="lbl">${lbl}</span><span class="v num">${val}</span><span class="d">${d}</span></div>`;
      const camSel = v.camion ? camionesHoy.find((c) => c.id === v.camion) : null;

      return html`
      ${cabecera({
        eyebrow: 'Pestaña 4 de 5', titulo: 'Paquetes y muelles',
        sub: 'Por qué muelle ha entrado cada paquete, en qué camión, dónde está ahora y a dónde va. Pulsa un muelle para ver solo los paquetes de su camión.',
      })}
      <div class="kpis pq-kpis">
        ${kpi('Paquetes hoy', U.fmtN(todos.total), 'en el centro o ya procesados')}
        ${kpi('En muelle o patio', U.fmtN(cuenta('EN_PATIO,RECIBIDO')), 'pendientes de inducción')}
        ${kpi('Camiones descargando', U.fmtN(desc), U.fmtN(ent.patio.length) + ' esperando en el patio', ent.patio.length > 2)}
        ${kpi('Con incidencia', U.fmtN(cuenta('EN_INCIDENCIA,EN_CUSTODIA,NO_LOCALIZADO')), 'necesitan revisión', cuenta('EN_INCIDENCIA,EN_CUSTODIA,NO_LOCALIZADO') > 0)}
      </div>
      ${card({
        titulo: 'Muelles de entrada', icono: 'muelle',
        cuerpo: html`<div class="muelles-g">${muelles.map((mu) => tileMuelle(mu, v.camion))}</div>
          ${ent.patio.length ? html`<div class="patio-l"><span class="muted">Esperando muelle en el patio:</span>${ent.patio.slice(0, 6).map((c) => html`<a href="#" data-a="abrir" data-tipo="camion" data-id="${c.id}"><b>${c.id}</b> ${c.origen} · ${Math.round(c.espera / 60000)} min</a>`)}${ent.patio.length > 6 ? html`<span class="muted">y ${ent.patio.length - 6} más</span>` : ''}</div>` : ''}`,
      })}
      ${card({
        titulo: camSel ? 'Paquetes del camión ' + camSel.id + ' · muelle ' + camSel.muelle : 'Paquetes de hoy', icono: 'paquete', sinPad: true,
        cuerpo: html`
          <div class="pq-filtros">
            ${chips('estado', GRUPOS.map(([g, t]) => [g, t, cuenta(g)]), v.estado || '', { label: 'Filtrar por estado' })}
          </div>
          <div class="pq-filtros">
            ${busq('q', v.q, 'Buscar código, seguimiento, CP o cliente')}
            ${selV('camion', [['', 'Todos los camiones y muelles']].concat(camionesHoy.map((c) => [c.id, c.id + ' · ' + c.muelle + ' · ' + c.origen + ' · ' + c.estadoNombre])), v.camion || '', { label: 'Camión y muelle', w: 'min(100%, 360px)' })}
          </div>
          ${tabla({
            clave: 'id', filas: lista.items, panel: 'paquete',
            vacio: 'No hay paquetes con estos filtros.',
            cols: [
              { t: 'Código', ord: 'id', r: (f) => html`<span class="mono">${f.id}</span>${f.bulto ? html` <span class="muted small">${f.bulto}</span>` : ''}` },
              { t: 'Estado', ord: 'estado', r: (f) => estPaq(f) },
              { t: 'Muelle', r: (f) => html`<b class="mono">${f.muelle}</b>` },
              { t: 'Camión', r: (f) => html`<span class="mono">${f.camion}</span> <span class="muted small">${f.origen}</span>` },
              { t: 'Dónde está ahora', cls: 'wrap', r: (f) => f.ubicacion },
              { t: 'Destino', ord: 'ruta', cls: 'wrap', r: (f) => html`${f.destino}<div class="muted small">${f.salida ? 'Salida ' + f.salida + ' · corte ' + U.hhmm(f.corte) : 'Sin salida asignada'}</div>` },
              { t: 'Peso', ord: 'peso', n: true, r: (f) => html`<span class="num">${kg(f.peso)}</span>` },
              { t: 'Manipular', r: (f) => etqs(f.manip, f.express) },
            ],
          })}
          ${paginador(lista.total, lista.page, lista.size)}`,
      })}`;
    },
  };
})(window);
