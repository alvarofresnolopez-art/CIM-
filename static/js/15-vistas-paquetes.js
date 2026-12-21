/* =====================================================================
   15-vistas-paquetes.js — Paquetes: búsqueda (individual y masiva), base
   de datos con filtros y acciones masivas, contenedores, historial con
   «reproducir jornada»; paneles de paquete y contenedor.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos;
  const { html, raw, cls } = U;
  const { App, ic, est, estPaq, prio, etqs, medidor, kv, vacio, cabecera, card, chips, grupo, selV, busq, tabla, paginador, timeline, barras, lineas, leyenda, exportarCSV } = CIM.ui;
  const V = App.vistas;
  const LS = CIM.LS;

  /* =================================================================
     BUSCAR
     ================================================================= */
  V['paq-buscar'] = {
    titulo: 'Buscar paquetes', permiso: 'paquetes.ver',
    render() {
      const v = App.v();
      const T = App.T();
      const modo = v.modo || 'uno';
      const m = CIM.api.mundo;
      let res = null;
      if (modo === 'uno' && v.codigo && v.codigo.trim().length >= 3) res = m.buscar(v.codigo.trim(), T);
      const recientes = App.S.recientes || [];
      const ejemplo = m.idPaq(m.paquetes[Math.min(m.paquetes.length - 1, 2400)]);
      const ejTrk = m.trk(m.paquetes[Math.min(m.paquetes.length - 1, 5100)]);
      return html`
      ${cabecera({ eyebrow: 'Paquetes', titulo: 'Buscar', sub: 'Escribe o escanea cualquier código: paquete, número de seguimiento, envío, camión, matrícula, jaula, ruta, muelle o persona. Con el lector conectado, basta con disparar en cualquier pantalla.' })}
      <div class="filtros">${grupo('modo', [['uno', 'Un código'], ['masiva', 'Búsqueda masiva']], modo)}</div>
      ${modo === 'uno' ? html`
        <div class="card card-c">
          <form data-form="buscarUno" class="fila">
            <label class="busq" style="flex:1;max-width:none">${ic('escaner', 's')}<input class="inp" id="busca-uno" data-v="codigo" value="${v.codigo || ''}" placeholder="${'p. ej. ' + ejemplo + ' · ' + ejTrk + ' · camión ' + m.camiones[0].id + ' · J-0412 · muelle 7'}" autocomplete="off" style="height:46px;font-size:17px;font-family:var(--f-mono)"></label>
            <button class="btn pri l" type="submit">Buscar</button>
          </form>
          <div class="fila wrap small"><span class="muted">Prueba:</span>${[ejemplo, ejTrk, 'camión ' + m.camiones[2].id, 'BCN-MAD', 'muelle 7', 'INC-' + (m.incidencias[0] ? m.incidencias[0].id.split('-')[1] : '4000')].map((x) => html`<button class="chip" data-a="buscarEj" data-q="${x}">${x}</button>`)}</div>
        </div>
        ${res ? (res.grupos.length ? html`<div class="col">${res.grupos.map((g) => card({ titulo: g.tipo, sinPad: true, cuerpo: html`<div class="salidas-l">${g.items.map((it) => html`<button class="sal-i" style="grid-template-columns:28px minmax(0,1fr) auto" data-a="abrirBusqueda" data-tipo="${it.tipo}" data-id="${it.id}">${ic({ paquete: 'paquete', camion: 'camion', salida: 'ruta', contenedor: 'contenedor', muelle: 'muelle', usuario: 'usuario', incidencia: 'incidencia', ruta: 'ruta' }[it.tipo] || 'flecha', 's')}<span><b>${it.titulo}</b><span class="muted small" style="display:block">${it.sub}</span></span>${ic('chev', 's')}</button>`)}</div>` }))}</div>`
          : card({ cuerpo: vacio('No hay nada con «' + v.codigo + '». Si el paquete existe pero no tiene datos, regístralo como incidencia «Paquete sin datos».', 'buscar') })) : ''}
        ${recientes.length ? card({ titulo: 'Abiertos recientemente', icono: 'reloj', cuerpo: html`<div class="fila wrap">${recientes.map((r) => html`<button class="chip" data-a="abrir" data-tipo="paquete" data-id="${r}">${r}</button>`)}</div>` }) : ''}`
      : vistaMasiva(v, T)}`;
    },
    acciones: {
      buscarUno() {
        const v = App.v();
        const r = CIM.api.mundo.buscar((v.codigo || '').trim(), App.T());
        const g = r.grupos;
        if (g.length === 1 && g[0].items.length === 1) { const it = g[0].items[0]; App.acciones.abrirBusqueda({ tipo: it.tipo, id: it.id }); }
        App.programar();
      },
      buscarEj(d) { App.setV({ codigo: d.q }); },
      masivaBuscar() {
        const v = App.v();
        const codigos = String(v.texto || '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
        v.resultado = CIM.api.post('/paquetes/masivo', { codigos });
        App.programar();
      },
      masivaEjemplo() {
        const m = CIM.api.mundo;
        const l = [];
        for (let k = 0; k < 12; k++) l.push(m.idPaq(m.paquetes[(k * 3301 + 917) % m.paquetes.length]));
        l.splice(4, 0, 'PK-0000001');
        l.push(m.trk(m.paquetes[7777 % m.paquetes.length]));
        App.setV({ texto: l.join('\n'), resultado: null });
      },
      masivaExportar() {
        const r = App.v().resultado;
        if (!r) return;
        exportarCSV('busqueda_masiva', [{ label: 'Código buscado', key: 'codigo' }, { label: 'Encontrado', csv: (x) => (x.encontrado ? 'Sí' : 'No') }, { label: 'Paquete', key: 'id' }, { label: 'Estado', key: 'estadoNombre' },
          { label: 'Ubicación', key: 'ubicacion' }, { label: 'Destino', key: 'destino' }, { label: 'Salida', key: 'salida' }, { label: 'Último evento', csv: (x) => (x.ultima ? U.fechaHora(x.ultima) : '') }], r.items);
      }
    }
  };
  function vistaMasiva(v, T) {
    const r = v.resultado;
    return html`<div class="grid g-12">
      ${card({ titulo: 'Pega los códigos', icono: 'lista', cuerpo: html`<textarea class="inp" rows="14" data-v="texto" placeholder="Un código por línea (o separados por comas): paquetes, números de seguimiento o envíos. Hasta 1.000." style="font-family:var(--f-mono);height:auto;padding:10px">${v.texto || ''}</textarea>
        <div class="fila wrap"><button class="btn pri" data-a="masivaBuscar">${ic('buscar', 's')}Buscar ${U.fmtN(String(v.texto || '').split(/[\s,;]+/).filter(Boolean).length)} códigos</button><button class="btn fantasma" data-a="masivaEjemplo">Cargar un ejemplo</button></div>
        <p class="muted small" style="margin:0">Útil para reclamaciones de un cliente, listas de un transportista o un inventario de custodia.</p>` })}
      ${card({ titulo: r ? r.encontrados + ' de ' + r.total + ' encontrados' : 'Resultados', icono: 'paquete', sinPad: true, acciones: r && App.puede('informes.exportar') ? html`<button class="btn s" data-a="masivaExportar">${ic('descarga', 's')}Exportar CSV</button>` : '',
        cuerpo: r ? tabla({ clave: 'codigo', filas: r.items, alto: '560px', claseFila: (x) => (x.encontrado ? '' : 'bad'), cols: [
          { t: 'Código', r: (x) => (x.encontrado ? html`<a href="#" class="mono" data-a="abrir" data-tipo="paquete" data-id="${x.id}">${x.codigo}</a>` : html`<span class="mono">${x.codigo}</span>`) },
          { t: 'Estado', r: (x) => (x.encontrado ? estPaq(x) : est('bad', 'No encontrado')) }, { t: 'Ubicación', cls: 'wrap', r: (x) => x.ubicacion || '—' }, { t: 'Salida', r: (x) => x.salida || '—' }] })
          : vacio('Pega una lista de códigos y pulsa «Buscar».', 'buscar') })}
    </div>`;
  }
  App.acciones.abrirBusqueda = (d) => {
    if (d.tipo === 'ruta') { App.abrir('ruta', d.id); return; }
    App.abrir(d.tipo, d.id);
  };

  /* =================================================================
     BASE DE DATOS DE PAQUETES
     ================================================================= */
  const COLS_PAQ = [
    ['id', 'ID'], ['estado', 'Estado'], ['servicio', 'Servicio'], ['cliente', 'Cliente'], ['origen', 'Origen'], ['destino', 'Destino'], ['cp', 'CP'], ['ruta', 'Ruta'],
    ['salida', 'Salida'], ['ubicacion', 'Ubicación'], ['ultima', 'Último evento'], ['peso', 'Peso'], ['manip', 'Manipulación'], ['trk', 'Seguimiento']
  ];
  const COLS_DEF = ['id', 'estado', 'servicio', 'cliente', 'destino', 'ruta', 'salida', 'ubicacion', 'ultima'];
  function filtrosPaq(v) {
    return { fecha: v.fecha === undefined ? 'hoy' : v.fecha, estado: v.estado || '', servicio: v.servicio || '', cliente: v.cliente || '', destino: v.destino || '', ruta: v.ruta || '', camion: v.camion || '', salida: v.salida || '',
      manip: v.manip || '', incidencia: v.incidencia ? '1' : '', tierra: v.tierra ? '1' : '', pesoMin: v.pesoMin || '', pesoMax: v.pesoMax || '', zona: v.zona || '', q: v.q || '', sort: v.sort || 'ultima', dir: v.dir || 'desc' };
  }
  V['paq-db'] = {
    titulo: 'Base de datos de paquetes', permiso: 'paquetes.ver',
    render() {
      const v = App.v();
      const m = CIM.api.mundo;
      const f = filtrosPaq(v);
      const d = App.q('/paquetes', Object.assign({}, f, { page: v.page || 0, size: 50 }));
      App._listaPanel = { tipo: 'paquete', ids: d.items.map((p) => p.id) };
      const cols = v.cols || COLS_DEF;
      const sel = v.sel || {};
      const nSel = Object.keys(sel).length;
      const editar = App.puede('paquetes.editar') && !App.soloLectura();
      const guardados = LS.get('cim:filtros') || [];
      const nodos = [...new Set(m.rutas.filter((r) => r.tipo === 'arrastre').map((r) => r.dest))];
      const extras = ['ruta', 'camion', 'salida', 'zona'].filter((k) => f[k]);
      const def = {
        id: { t: 'ID', ord: 'id', r: (p) => html`<b class="mono">${p.id}</b>` },
        estado: { t: 'Estado', ord: 'estado', r: (p) => html`${estPaq(p)}${p.tierra ? html` <span class="etq" title="Se quedó en tierra y pasó a otra salida">TIERRA</span>` : ''}` },
        servicio: { t: 'Servicio', ord: 'servicio', r: (p) => html`${p.servicio}${p.express ? html` <span class="etq exp">EXP</span>` : ''}` },
        cliente: { t: 'Cliente', ord: 'cliente', k: 'cliente' },
        origen: { t: 'Origen', k: 'origen' },
        destino: { t: 'Destino', k: 'destino' },
        cp: { t: 'CP', ord: 'cp', r: (p) => html`<span class="mono">${p.cp}</span>` },
        ruta: { t: 'Ruta', ord: 'ruta', r: (p) => html`<span class="mono">${p.ruta}</span>` },
        salida: { t: 'Salida', ord: 'corte', r: (p) => (p.salida ? html`${p.salida}<span class="sub">${U.hhmm(p.salidaHora)}</span>` : '—') },
        ubicacion: { t: 'Ubicación', cls: 'wrap', k: 'ubicacion' },
        ultima: { t: 'Último evento', ord: 'ultima', r: (p) => (p.ultima ? html`<span class="mono">${U.startOfDay(p.ultima) === U.startOfDay(App.T()) ? U.hhmm(p.ultima) : U.fechaCorta(p.ultima) + ' ' + U.hhmm(p.ultima)}</span>` : '—') },
        peso: { t: 'Peso', ord: 'peso', n: 1, r: (p) => U.fmtD(p.peso, 1) + ' kg' },
        manip: { t: 'Manipulación', r: (p) => etqs(p.manip) },
        trk: { t: 'Seguimiento', r: (p) => html`<span class="mono">${p.trk}</span>` }
      };
      const estadosChip = D.ESTADOS.filter((e) => d.porEstado[e.id]).map((e) => [e.id, e.nombre, d.porEstado[e.id]]);
      return html`
      ${cabecera({ eyebrow: 'Paquetes', titulo: 'Base de datos', sub: 'Todos los paquetes con su estado y su último evento. Filtra, ordena por cualquier columna, selecciona varios y actúa sobre todos a la vez.',
        acciones: html`<div style="position:relative"><button class="btn" data-a="menu" data-cual="colsPaq">${ic('lista', 's')}Columnas</button>${App.S.menu === 'colsPaq' ? html`<div class="menu" style="right:0;min-width:220px">${COLS_PAQ.map(([k, t]) => html`<label class="menu-item chk" data-a="noop"><input type="checkbox" ${cols.includes(k) ? raw('checked') : ''} data-cambio="colPaq" data-col="${k}">${t}</label>`)}<div class="menu-sep"></div><button class="menu-item" data-a="colsDef">Restablecer columnas</button></div>` : ''}</div>
          <div style="position:relative"><button class="btn" data-a="menu" data-cual="filtrosG">${ic('filtro', 's')}Filtros guardados${guardados.length ? ' (' + guardados.length + ')' : ''}</button>${App.S.menu === 'filtrosG' ? html`<div class="menu" style="right:0;min-width:260px">${guardados.length ? guardados.map((g, i) => html`<div class="fila"><button class="menu-item" style="flex:1" data-a="filtroCargar" data-i="${i}">${g.nombre}</button><button class="btn icono xs fantasma" data-a="filtroBorrar" data-i="${i}" aria-label="Borrar">${ic('x', 's')}</button></div>`) : html`<div class="menu-titulo muted small">Aún no hay filtros guardados.</div>`}<div class="menu-sep"></div><button class="menu-item" data-a="modal" data-tipo="guardarFiltro">${ic('mas', 's')}Guardar el filtro actual…</button></div>` : ''}</div>
          ${App.puede('informes.exportar') ? html`<button class="btn" data-a="exportar">${ic('descarga', 's')}Exportar</button>` : ''}` })}
      <div class="card card-c" style="gap:10px">
        <div class="filtros">
          ${grupo('fecha', [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['todo', 'Todo lo disponible']], f.fecha)}
          ${busq('q', v.q, 'ID, seguimiento, envío, CP o cliente…')}
          ${selV('servicio', [['', 'Todos los servicios']].concat(D.SERVICIOS.map((s) => [s.id, s.nombre])), f.servicio, { s: 1, label: 'Servicio' })}
          ${selV('cliente', [['', 'Todos los clientes']].concat(D.CLIENTES.map((c) => [c.id, c.nombre])), f.cliente, { s: 1, label: 'Cliente' })}
          ${selV('destino', [['', 'Todos los destinos'], ['LOCAL', 'Reparto local']].concat(nodos.map((n) => [n, D.NODOS[n].nombre])), f.destino, { s: 1, label: 'Destino' })}
          ${selV('manip', [['', 'Cualquier manipulación']].concat(D.MANIP_INFO.map((x) => [x.id, x.nombre])), f.manip, { s: 1, label: 'Manipulación' })}
          <label class="chk small"><input type="checkbox" data-v="incidencia" ${v.incidencia ? raw('checked') : ''}>Con incidencia</label>
          <label class="chk small"><input type="checkbox" data-v="tierra" ${v.tierra ? raw('checked') : ''}>Se quedó en tierra</label>
          <span class="fila small"><span class="muted">Peso</span><input class="inp s" type="number" min="0" step="0.5" data-v="pesoMin" value="${v.pesoMin || ''}" placeholder="mín." style="width:70px"><input class="inp s" type="number" min="0" step="0.5" data-v="pesoMax" value="${v.pesoMax || ''}" placeholder="máx." style="width:70px"><span class="muted">kg</span></span>
        </div>
        ${extras.length ? html`<div class="fila wrap small"><span class="muted">También filtrando por:</span>${extras.map((k) => html`<button class="chip activo" data-a="quitarFiltro" data-campo="${k}">${{ ruta: 'Ruta ', camion: 'Camión ', salida: 'Salida ', zona: 'Estado ' }[k]}${k === 'zona' ? D.ESTADOS[+f.zona].nombre : f[k]} ✕</button>`)}</div>` : ''}
        ${chips('estado', [['', 'Todos', d.total]].concat(estadosChip), f.estado, { label: 'Estado' })}
      </div>
      ${nSel ? html`<div class="card card-c" style="flex-direction:row;align-items:center;gap:10px;flex-wrap:wrap;border-color:var(--accent);position:sticky;top:0;z-index:5"><b>${U.fmtN(nSel)} seleccionados</b>
        ${editar ? html`<button class="btn s" data-a="masivo" data-accion="reencaminar">Reencaminar…</button><button class="btn s" data-a="masivo" data-accion="retener">Retener en custodia</button><button class="btn s" data-a="masivo" data-accion="reetiquetar">Reetiquetar</button>` : ''}
        ${App.puede('informes.exportar') ? html`<button class="btn s" data-a="exportarSel">${ic('descarga', 's')}Exportar selección</button>` : ''}
        ${d.total > nSel && d.total <= 2000 ? html`<button class="btn s fantasma" data-a="selTodos">Seleccionar los ${U.fmtN(d.total)} resultados</button>` : ''}
        <span style="flex:1"></span><button class="btn s fantasma" data-a="selNada">Quitar selección</button></div>` : ''}
      ${card({ sinPad: true, cuerpo: html`${tabla({ clave: 'id', panel: 'paquete', seleccion: true, filas: d.items, cols: cols.filter((k) => def[k]).map((k) => def[k]), claseFila: (p) => (p.tono === 'bad' ? 'bad' : p.tono === 'warn' ? 'warn' : '') })}${paginador(d.total, d.page, d.size)}` })}`;
    },
    acciones: {
      quitarFiltro(d) { const v = App.v(); v[d.campo] = ''; v.page = 0; App.programar(); },
      colsDef() { App.v().cols = COLS_DEF.slice(); App.set({ menu: null }); },
      selNada() { App.v().sel = {}; App.programar(); },
      selTodos() {
        const v = App.v();
        const d = App.q('/paquetes', Object.assign({}, filtrosPaq(v), { todos: '1', size: 1, facetas: '0' }));
        v.sel = {};
        for (const id of d.todos.slice(0, 2000)) v.sel[id] = true;
        App.programar();
      },
      masivo(d) {
        const ids = Object.keys(App.v().sel || {});
        if (!ids.length) return;
        App.modal('masivo', { accion: d.accion, ids, ruta: '', motivo: '' });
      },
      exportar() {
        const v = App.v();
        const r = App.q('/paquetes', Object.assign({}, filtrosPaq(v), { todos: '1', size: 1, facetas: '0' }));
        exportarFilas(r.todos.slice(0, 5000), 'paquetes');
      },
      exportarSel() { exportarFilas(Object.keys(App.v().sel || {}), 'paquetes_seleccion'); },
      filtroCargar(d) { const g = (LS.get('cim:filtros') || [])[+d.i]; if (!g) return; App.V['paq-db'] = Object.assign({ page: 0 }, g.filtros); App.set({ menu: null }); App.aviso('Filtro «' + g.nombre + '» aplicado.'); },
      filtroBorrar(d) { const l = LS.get('cim:filtros') || []; l.splice(+d.i, 1); LS.set('cim:filtros', l); App.programar(); }
    }
  };
  function exportarFilas(ids, nombre) {
    const m = CIM.api.mundo, T = App.T();
    const filas = ids.map((id) => m.buscarPaquete(id)).filter(Boolean).map((p) => m.filaPaquete(p, T));
    exportarCSV(nombre, [{ label: 'Paquete', key: 'id' }, { label: 'Seguimiento', key: 'trk' }, { label: 'Estado', key: 'estadoNombre' }, { label: 'Servicio', key: 'servicio' }, { label: 'Cliente', key: 'cliente' },
      { label: 'Origen', key: 'origen' }, { label: 'Destino', key: 'destino' }, { label: 'CP', key: 'cp' }, { label: 'Ruta', key: 'ruta' }, { label: 'Salida', key: 'salida' }, { label: 'Ubicación', key: 'ubicacion' },
      { label: 'Último evento', csv: (p) => (p.ultima ? U.fechaHora(p.ultima) : '') }, { label: 'Peso (kg)', csv: (p) => U.fmtD(p.peso, 1) }], filas);
  }
  App.acciones.colPaq = (d, el) => {
    const v = App.v('paq-db');
    const cols = (v.cols || COLS_DEF).slice();
    const i = cols.indexOf(d.col);
    if (el.checked && i < 0) { const orden = COLS_PAQ.map((c) => c[0]); cols.push(d.col); cols.sort((a, b) => orden.indexOf(a) - orden.indexOf(b)); }
    if (!el.checked && i >= 0 && cols.length > 2) cols.splice(i, 1);
    v.cols = cols;
    App.programar();
  };
  App.modales.guardarFiltro = (d) => ({
    titulo: 'Guardar el filtro actual', form: 'guardarFiltroOk',
    cuerpo: html`<label class="campo"><span>Nombre</span><input class="inp" data-m="nombre" value="${d.nombre || ''}" placeholder="p. ej. Express de hoy con incidencia"></label><p class="muted small" style="margin:0">Se guarda en este navegador con todos los filtros, el orden y las columnas.</p>`,
    pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Guardar</button>`
  });
  App.acciones.guardarFiltroOk = () => {
    const nombre = (App.S.modal.datos.nombre || '').trim() || 'Filtro ' + U.hhmm(Date.now());
    const v = App.v('paq-db');
    const filtros = {};
    for (const k of ['fecha', 'estado', 'servicio', 'cliente', 'destino', 'ruta', 'camion', 'salida', 'manip', 'incidencia', 'tierra', 'pesoMin', 'pesoMax', 'zona', 'q', 'sort', 'dir', 'cols']) if (v[k] !== undefined && v[k] !== '') filtros[k] = v[k];
    const l = LS.get('cim:filtros') || [];
    l.push({ nombre, filtros });
    LS.set('cim:filtros', l);
    App.cerrarModal();
    App.aviso('Filtro «' + nombre + '» guardado.');
  };
  App.modales.masivo = (d) => {
    const m = CIM.api.mundo;
    const titulo = { reencaminar: 'Reencaminar', retener: 'Retener en custodia', reetiquetar: 'Reetiquetar' }[d.accion] + ' ' + U.fmtN(d.ids.length) + ' paquetes';
    return {
      titulo, form: 'masivoOk',
      cuerpo: html`${d.accion === 'reencaminar' ? html`<label class="campo"><span>Nueva ruta</span><select class="sel" data-m="ruta"><option value="">Mantener su ruta y buscar la siguiente salida con sitio</option>${m.rutas.map((r) => html`<option value="${r.id}" ${d.ruta === r.id ? raw('selected') : ''}>${r.id} · ${r.nombre}</option>`)}</select></label>` : ''}
        ${d.accion !== 'reetiquetar' ? html`<label class="campo"><span>Motivo</span><input class="inp" data-m="motivo" value="${d.motivo}" placeholder="${d.accion === 'retener' ? 'p. ej. Reclamación del cliente' : 'p. ej. Salida anterior completa'}"></label>` : ''}
        <p class="muted small" style="margin:0">Cada paquete guarda en su historial qué se hizo, quién y cuándo. El historial original no se borra nunca.</p>`,
      pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Aplicar a ${U.fmtN(d.ids.length)}</button>`
    };
  };
  App.acciones.masivoOk = async () => {
    const d = App.S.modal.datos;
    App.cerrarModal();
    const r = await App.cmd('paquete.masivo', { accion: d.accion, ids: d.ids, datos: { ruta: d.ruta || undefined, motivo: d.motivo || undefined } });
    if (r && r.ok) { App.aviso(U.fmtN(r.n) + ' paquetes actualizados.'); App.v('paq-db').sel = {}; }
  };

  /* panel de paquete (ficha individual) */
  App.paneles.paquete = function (id, p) {
    const T = App.T();
    const m = CIM.api.mundo;
    const dp = (App.S.dp || {})[id];
    const f = App.q('/paquetes/' + encodeURIComponent(id), { dp: dp ? '1' : '' });
    if (!f) return null;
    const rec = App.S.recientes || (App.S.recientes = []);
    if (rec[0] !== f.id) { App.S.recientes = [f.id].concat(rec.filter((x) => x !== f.id)).slice(0, 8); }
    const editar = App.puede('paquetes.editar') && !App.soloLectura() && !['SALIDO', 'ANULADO'].includes(f.estado);
    const tab = p.tab || 'resumen';
    const s = f.salidaInfo;
    let cuerpo;
    if (tab === 'resumen') cuerpo = html`
      <div class="dos">
        <div class="caja"><span class="lbl">Origen</span><b>${f.origen}</b><span class="muted small">${f.camion ? 'Camión ' + f.camion.id + ' · llegó ' + U.hhmm(f.camion.llegada) : ''}</span></div>
        <div class="caja"><span class="lbl">Destino</span><b>${f.destino}</b><span class="muted small">CP ${f.cp} · ${f.destinoCentro}</span></div>
        <div class="caja"><span class="lbl">Ruta</span><b>${f.ruta}</b><span class="muted small">${f.salida ? 'Salida ' + f.salida + ' · ' + U.hhmm(f.salidaHora) : 'Sin salida asignada'}</span></div>
        <div class="caja"><span class="lbl">Vehículo</span><b>${s && s.vehiculo ? s.vehiculo : '—'}</b><span class="muted small">${s ? s.muelle : ''}${s && s.riesgo && s.riesgo.nivel !== 'bajo' ? ' · riesgo ' + s.riesgo.prob + ' %' : ''}</span></div>
      </div>
      <div class="bloque"><span class="lbl">Dónde está ahora</span><div class="fila wrap">${estPaq(f)}<b>${f.ubicacion}</b></div>
        ${f.cadena.length ? html`<div class="fila wrap small"><span class="muted">Dentro de:</span>${f.cadena.map((c, i) => html`${i ? ' › ' : ''}<a href="#" data-a="abrir" data-tipo="contenedor" data-id="${c.id}">${c.tipo} ${c.id}</a>`)}</div>` : ''}
        ${f.custodia ? html`<div class="est warn" style="height:auto;padding:8px 10px;white-space:normal">En custodia: ${f.custodia.motivo} · ${f.custodia.ubic} · límite ${U.fechaHora(f.custodia.limite)}</div>` : ''}</div>
      <div class="bloque"><span class="lbl">Datos del envío</span>${kv([
        ['Seguimiento', html`<span class="mono">${f.trk}</span> <button class="btn icono xs fantasma" data-a="copiar" data-texto="${f.trk}" aria-label="Copiar">${ic('copiar', 's')}</button>`], ['Envío', html`<span class="mono">${f.envio}</span>${f.bultos > 1 ? ' · bulto ' + f.bulto + ' de ' + f.bultos : ''}`], ['Referencia del cliente', f.referencia],
        ['Cliente', f.cliente], ['Servicio', f.servicioNombre], ['Prioridad', prio(f.prioridad)], ['Entrega prometida', U.fechaHora(f.entregaPrometida)],
        ['Peso', U.fmtD(f.pesoMedido, 1) + ' kg medido' + (Math.abs(f.pesoMedido - f.pesoDeclarado) > 0.2 ? ' · ' + U.fmtD(f.pesoDeclarado, 1) + ' kg declarado' : '')], ['Dimensiones', f.dims.l + ' × ' + f.dims.a + ' × ' + f.dims.h + ' cm'],
        ['Peso volumétrico', U.fmtD(f.pesoVolumetrico, 1) + ' kg'], ['Embalaje', f.embalaje], ['Manipulación', f.manip.length ? etqs(f.manip) : 'Normal'],
        ['Reembolso', f.reembolso ? U.fmtD(f.reembolso, 2) + ' €' : null], ['Valor declarado', f.valorDeclarado ? U.fmtN(f.valorDeclarado) + ' €' : null]])}</div>
      <div class="bloque"><span class="lbl">Destinatario</span>${kv([['Nombre', f.destinatario.nombre], ['Dirección', f.destinatario.direccion], ['Teléfono', f.destinatario.telefono]])}
        ${f.destinatario.oculto ? (App.puede('paquetes.datos_personales') ? html`<div><button class="btn s" data-a="modal" data-tipo="datosPersonales" data-datos="${JSON.stringify({ id: f.id, motivo: '' })}">${ic('candado', 's')}Ver datos personales</button></div>` : html`<div class="muted small">${ic('candado', 's')} Datos personales ocultos para tu perfil.</div>`) : html`<div class="muted small">Consulta registrada en la auditoría.</div>`}</div>
      ${f.incidencias.length ? html`<div class="bloque"><span class="lbl">Incidencias</span>${f.incidencias.map((i) => html`<button class="sal-i" style="grid-template-columns:auto 1fr auto" data-a="abrir" data-tipo="incidencia" data-id="${i.id}"><span class="mono small">${i.id}</span><span>${i.tipoNombre}</span>${est(i.resuelta ? 'ok' : 'bad', i.estado)}</button>`)}</div>` : html`<div class="bloque"><span class="lbl">Incidencias</span><span class="muted">Ninguna</span></div>`}
      <div class="bloque"><span class="lbl">Últimos eventos</span>${timeline(f.historial.slice(0, 5))}${f.historial.length > 5 ? html`<div><button class="btn s fantasma" data-a="tabPanel" data-tab="historial">Ver el historial completo (${f.historial.length})</button></div>` : ''}</div>`;
    else if (tab === 'historial') cuerpo = html`<p class="muted small" style="margin:0">Cada escaneo y cada cambio quedan registrados una vez y no se pueden borrar: las correcciones se añaden como eventos nuevos.</p>${timeline(f.historial, { fecha: true })}`;
    else if (tab === 'auditoria') cuerpo = f.auditoria.length ? tabla({ clave: 'id', filas: f.auditoria, cols: [{ t: 'Cuándo', r: (a) => U.fechaHora(a.t) }, { t: 'Quién', k: 'usuario' }, { t: 'Acción', k: 'accion' }, { t: 'Cambio', cls: 'wrap', r: (a) => (a.anterior ? a.anterior + ' → ' : '') + (a.nuevo || '') }] }) : vacio('Nadie ha modificado este paquete.', 'escudo');
    return {
      eyebrow: 'Paquete' + (f.express ? ' · express' : ''), titulo: f.id,
      sub: html`${estPaq(f)}${f.express ? html`<span class="etq exp">EXPRESS</span>` : ''}${etqs(f.manip)}<span class="muted small mono">${f.trk}</span>`,
      acciones: html`${editar ? html`<button class="btn s" data-a="modal" data-tipo="reencaminar" data-datos="${JSON.stringify({ id: f.id, ruta: '', motivo: '' })}">${ic('ruta', 's')}Reencaminar</button>
        ${f.custodia && !f.custodia.tOut ? html`<button class="btn s" data-a="paqLiberar" data-id="${f.id}">Liberar de custodia</button>` : html`<button class="btn s" data-a="modal" data-tipo="retener" data-datos="${JSON.stringify({ id: f.id, motivo: '' })}">Retener</button>`}
        <button class="btn s" data-a="paqReetiquetar" data-id="${f.id}">${ic('imprimir', 's')}Reetiquetar</button>` : ''}
        ${App.puede('incidencias.reportar') && !App.soloLectura() ? html`<button class="btn s" data-a="modal" data-tipo="incidencia" data-datos="${JSON.stringify({ paquete: f.id, tipo: 'DAN', zona: 'INC' })}">${ic('incidencia', 's')}Incidencia</button>` : ''}`,
      tabs: [['resumen', 'Resumen'], ['historial', 'Historial (' + f.historial.length + ')'], ['auditoria', 'Cambios']], cuerpo
    };
  };
  App.modales.datosPersonales = (d) => ({
    titulo: 'Ver datos personales', form: 'datosPersonalesOk',
    cuerpo: html`<p style="margin:0">Los datos del destinatario están protegidos. Indica el motivo: la consulta queda registrada en la auditoría con tu nombre.</p>
      <label class="campo"><span>Motivo</span><select class="sel" data-m="motivo">${['', 'Reclamación del cliente', 'Dirección incompleta o errónea', 'Contacto para entrega', 'Investigación de incidencia'].map((x) => html`<option value="${x}" ${d.motivo === x ? raw('selected') : ''}>${x || 'Elige un motivo…'}</option>`)}</select></label>`,
    pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri" ${d.motivo ? '' : raw('disabled')}>Ver datos</button>`
  });
  App.acciones.datosPersonalesOk = async () => {
    const d = App.S.modal.datos;
    if (!d.motivo) return;
    App.cerrarModal();
    const r = await App.cmd('paquete.datosPersonales', { id: d.id, motivo: d.motivo });
    if (r && r.ok) { App.S.dp = App.S.dp || {}; App.S.dp[d.id] = true; App.programar(); }
  };
  App.modales.reencaminar = (d) => {
    const m = CIM.api.mundo;
    return {
      titulo: 'Reencaminar ' + d.id, form: 'reencaminarOk',
      cuerpo: html`<label class="campo"><span>Ruta</span><select class="sel" data-m="ruta"><option value="">La misma ruta, en la siguiente salida con sitio</option>${m.rutas.map((r) => html`<option value="${r.id}" ${d.ruta === r.id ? raw('selected') : ''}>${r.id} · ${r.nombre}</option>`)}</select></label>
        <label class="campo"><span>Motivo</span><input class="inp" data-m="motivo" value="${d.motivo}" placeholder="p. ej. Código postal corregido por el cliente"></label>
        <p class="muted small" style="margin:0">El paquete vuelve a clasificación con su nueva ruta. Queda en su historial: «Carlos López cambió la ruta de R-18 a R-21».</p>`,
      pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Reencaminar</button>`
    };
  };
  App.acciones.reencaminarOk = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('paquete.reencaminar', { id: d.id, ruta: d.ruta || undefined, motivo: d.motivo }, { ok: (r) => d.id + (r.salida ? ' irá en ' + r.salida + '.' : ' queda pendiente de salida.') }); };
  App.modales.retener = (d) => ({
    titulo: 'Retener ' + d.id + ' en custodia', form: 'retenerOk',
    cuerpo: html`<label class="campo"><span>Motivo</span><input class="inp" data-m="motivo" value="${d.motivo}" placeholder="p. ej. Pendiente de confirmar dirección"></label><p class="muted small" style="margin:0">Se le asigna una estantería de custodia y un límite de 72 horas.</p>`,
    pie: html`<button type="button" class="btn" data-a="cerrarModal">Cancelar</button><button type="submit" class="btn pri">Retener</button>`
  });
  App.acciones.retenerOk = async () => { const d = App.S.modal.datos; App.cerrarModal(); await App.cmd('paquete.retener', { id: d.id, motivo: d.motivo }, { ok: d.id + ' retenido en custodia.' }); };
  App.acciones.paqLiberar = (d) => App.cmd('paquete.liberar', { id: d.id }, { ok: d.id + ' vuelve al flujo.' });
  App.acciones.paqReetiquetar = (d) => App.cmd('paquete.reetiquetar', { id: d.id }, { ok: 'Etiqueta nueva impresa y vinculada a la original.' });

  /* =================================================================
     CONTENEDORES
     ================================================================= */
  V['paq-contenedores'] = {
    titulo: 'Contenedores', permiso: 'paquetes.ver',
    render() {
      const v = App.v();
      const d = App.q('/contenedores', { tipo: v.tipo || '', estado: v.estado || '', q: v.q || '', page: v.page || 0, size: 60 });
      App._listaPanel = { tipo: 'contenedor', ids: d.items.map((c) => c.id) };
      const pe = d.porEstado;
      return html`
      ${cabecera({ eyebrow: 'Paquetes', titulo: 'Contenedores', sub: 'Paquete → saca → jaula o palé → vehículo. El sistema conoce cada relación padre-hijo: qué contiene una jaula y en qué vehículo va cada paquete.' })}
      <div class="kpis">
        ${CIM.vistas.mini('Abiertos', U.fmtN(pe.ABIERTO || 0), 'en las salidas del sorter')}
        ${CIM.vistas.mini('Cerrados', U.fmtN(pe.CERRADO || 0), 'esperando ir a staging')}
        ${CIM.vistas.mini('En staging', U.fmtN(pe.STAGING || 0), 'en su carril')}
        ${CIM.vistas.mini('Cargados', U.fmtN(pe.CARGADO || 0), 'en vehículos sin salir')}
        ${CIM.vistas.mini('Salidos', U.fmtN(pe.SALIDO || 0), 'últimas 18 horas')}
        ${CIM.vistas.mini('Jaulas en el centro', U.fmtN(d.balance.jaulasEnCentro), U.fmtN(d.balance.jaulasSalidas) + ' han salido en vehículos')}
      </div>
      <div class="filtros">
        ${grupo('tipo', [['', 'Todos'], ['J', 'Jaulas'], ['S', 'Sacas'], ['P', 'Palés']], v.tipo || '')}
        ${chips('estado', [['', 'Todos'], ['ABIERTO', 'Abiertos'], ['CERRADO', 'Cerrados'], ['STAGING', 'En staging'], ['CARGADO', 'Cargados'], ['SALIDO', 'Salidos'], ['EN_JAULA', 'Dentro de otro']], v.estado || '')}
        ${busq('q', v.q, 'J-0412, SSCC o ruta…')}
      </div>
      ${card({ sinPad: true, cuerpo: html`${tabla({ clave: 'id', panel: 'contenedor', filas: d.items, cols: [
        { t: 'Contenedor', r: (c) => html`<b class="mono">${c.id}</b><span class="sub">${c.tipo}</span>` }, { t: 'SSCC', r: (c) => html`<span class="mono small">${c.sscc}</span>` },
        { t: 'Ruta', r: (c) => html`<span class="mono">${c.ruta}</span><span class="sub">${c.destino}</span>` }, { t: 'Salida', r: (c) => html`${c.salida}<span class="sub">${U.hhmm(c.hora)}</span>` },
        { t: 'Paquetes', n: 1, r: (c) => U.fmtN(c.paquetes) }, { t: 'Sacas', n: 1, r: (c) => (c.sacas ? U.fmtN(c.sacas) : '—') }, { t: 'Peso', n: 1, r: (c) => U.fmtN(c.peso) + ' kg' },
        { t: 'Estado', r: (c) => html`${est(c.tono, c.estadoNombre)}${c.quedo ? html` <span class="etq">TIERRA</span>` : ''}` }, { t: 'Ubicación', k: 'ubicacion' }, { t: 'Abierto', r: (c) => U.hhmm(c.abierto) }] })}${paginador(d.total, v.page || 0, 60)}` })}`;
    }
  };
  function arbolHTML(n) {
    const icono = { 'Vehículo': 'camion', Salida: 'ruta', Jaula: 'contenedor', 'Palé': 'contenedor', Saca: 'paquete' }[n.tipo] || 'paquete';
    return html`<li><span class="nodo">${ic(icono, 's')}<b>${n.tipo} ${n.tipo === 'Jaula' || n.tipo === 'Saca' || n.tipo === 'Palé' ? html`<a href="#" data-a="abrir" data-tipo="contenedor" data-id="${n.id}">${n.id}</a>` : n.id}</b>${n.n !== undefined ? html`<span class="muted small">${U.fmtN(n.n)} paquetes</span>` : ''}</span>
      ${(n.hijos && n.hijos.length) || (n.paquetes && n.paquetes.length) ? html`<ul>${(n.hijos || []).map(arbolHTML)}${(n.paquetes || []).map((p) => html`<li><span class="nodo">${ic('paquete', 's')}<a href="#" class="mono" data-a="abrir" data-tipo="paquete" data-id="${p.id}">${p.id}</a><span class="muted small">${U.fmtD(p.peso, 1)} kg</span>${p.express ? html`<span class="etq exp">EXP</span>` : ''}${etqs(p.manip)}</span></li>`)}${n.masPaquetes ? html`<li class="muted small">… y ${U.fmtN(n.masPaquetes)} paquetes más</li>` : ''}</ul>` : ''}</li>`;
  }
  App.paneles.contenedor = function (id) {
    const T = App.T();
    const c = App.q('/contenedores/' + encodeURIComponent(id));
    if (!c) return null;
    return {
      eyebrow: c.tipo + ' · SSCC ' + c.sscc, titulo: c.tipo + ' ' + c.id,
      sub: html`${est(c.tono, c.estadoNombre)}<span class="muted small">${c.ruta} · ${c.destino}</span>`,
      acciones: html`<button class="btn s" data-a="abrir" data-tipo="salida" data-id="${c.salidaId}">${ic('ruta', 's')}Salida ${c.salida}</button>`,
      cuerpo: html`<div class="grid g3" style="gap:8px"><div class="caja"><span class="lbl">Paquetes</span><b class="num">${U.fmtN(c.paquetes)}</b></div><div class="caja"><span class="lbl">Peso</span><b class="num">${U.fmtN(c.peso)} kg</b></div><div class="caja"><span class="lbl">Ubicación</span><b>${c.ubicacion}</b></div></div>
        <div class="bloque"><span class="lbl">Contenido</span><ul class="arbol">${arbolHTML(c.arbol)}</ul></div>
        <div class="bloque"><span class="lbl">Datos</span>${kv([['Ruta', c.ruta + ' · ' + c.destino], ['Salida', c.salida + ' · ' + U.hhmm(c.hora)], ['Vehículo', c.vehiculo], ['Abierto', U.fechaHora(c.abierto)], ['Cerrado', c.cerrado ? U.fechaHora(c.cerrado) : 'Sigue abierto'], ['Dentro de', c.padre]])}</div>
        <div class="bloque"><span class="lbl">Eventos</span>${timeline(c.eventos)}</div>`
    };
  };

  /* =================================================================
     HISTORIAL — viajar al pasado y reproducir jornada
     ================================================================= */
  V['paq-historial'] = {
    titulo: 'Historial', permiso: 'operacion.ver',
    render() {
      const v = App.v();
      const T = App.T();
      const hoy = U.dayKey(T);
      const desde = v.desde || U.dayKey(U.addDays(U.startOfDay(T), -30) + 12 * U.HOUR), hasta = v.hasta || hoy;
      const dias = App.q('/historico/dias', { desde, hasta });
      const R = App.S.repro;
      const sel = v.dia || hoy;
      const det = App.q('/historico/dia/' + sel);
      const max = Math.max(1, ...det.horas.map((h) => h.enCentro || 0));
      const h = R && R.fecha === sel ? R.h : null;
      const hx = h !== null ? det.horas[h] : null;
      return html`
      ${cabecera({ eyebrow: 'Paquetes', titulo: 'Historial', sub: 'Registro histórico completo del centro: elige un día para ver qué pasó y reproducir cómo evolucionó el almacén hora a hora.' })}
      <div class="card card-c" style="flex-direction:row;flex-wrap:wrap;gap:12px;align-items:flex-end">
        <label class="campo"><span>Desde</span><input class="inp" type="date" data-v="desde" value="${desde}" max="${hoy}" min="2025-01-01"></label>
        <label class="campo"><span>Hasta</span><input class="inp" type="date" data-v="hasta" value="${hasta}" max="${hoy}" min="2025-01-01"></label>
        <label class="campo"><span>Centro</span><select class="sel" disabled><option>${CIM.api.mundo.cfg.nombre}</option></select></label>
        <div class="fila wrap">${[['7', '7 días'], ['30', '30 días'], ['90', '90 días'], ['365', '1 año']].map(([n, t]) => html`<button class="btn s" data-a="histRango" data-n="${n}">${t}</button>`)}</div>
      </div>
      ${card({ titulo: 'Paquetes procesados por día', icono: 'analitica', acciones: leyenda([['Paquetes', 'var(--chart-1)'], ['Día seleccionado', 'var(--accent)']]),
        cuerpo: html`${barras(dias.map((d) => ({ x: d.fecha.slice(8) + '/' + d.fecha.slice(5, 7), v: d.paquetes, hl: d.fecha === sel, tip: U.fecha(U.fromDayKey(d.fecha) + 12 * U.HOUR) + ' · ' + U.fmtN(d.paquetes) + ' paquetes · ' + d.retrasos + ' salidas con retraso' + (d.hito ? ' · ' + d.hito : '') })), { h: 200, titulo: 'Paquetes por día', maxEtiquetas: 15, frac: 1 })}
          <div class="muted small">Toca un día de la tabla para ver su detalle y reproducirlo.</div>` })}
      <div class="grid g-12">
        ${card({ titulo: 'Días', icono: 'calendario', sinPad: true, cuerpo: tabla({ clave: 'fecha', filas: dias.slice().reverse(), alto: '520px', claseFila: (d) => (d.fecha === sel ? 'sel' : ''), cols: [
          { t: 'Día', r: (d) => html`<a href="#" data-a="histDia" data-fecha="${d.fecha}"><b>${U.DIAS_C[U.lp(U.fromDayKey(d.fecha) + 12 * U.HOUR).dow]} ${d.fecha.slice(8)}/${d.fecha.slice(5, 7)}</b></a>${d.hito ? html` <span class="etq" title="${d.hito}">!</span>` : ''}` },
          { t: 'Paquetes', n: 1, r: (d) => U.fmtN(d.paquetes) }, { t: 'Retrasos', n: 1, r: (d) => U.fmtN(d.retrasos) }, { t: 'Incid.', n: 1, r: (d) => U.fmtN(d.incidencias) }] }) })}
        ${card({ titulo: 'Reproducir jornada · ' + U.fechaLarga(U.fromDayKey(sel) + 12 * U.HOUR), icono: 'play',
          acciones: html`${R && R.play ? html`<button class="btn s" data-a="reproPausa">${ic('pausa', 's')}Pausa</button>` : html`<button class="btn s pri" data-a="reproPlay" data-fecha="${sel}">${ic('play', 's')}Reproducir</button>`}`,
          cuerpo: html`
            ${det.dia.hito ? html`<div class="est info" style="height:auto;padding:8px 10px;white-space:normal">${det.dia.hito}</div>` : ''}
            <div class="grid g4" style="gap:8px">
              <div class="caja"><span class="lbl">Paquetes</span><b class="num">${U.fmtN(det.dia.paquetes)}</b></div>
              <div class="caja"><span class="lbl">Salidas con retraso</span><b class="num">${U.fmtN(det.dia.retrasos)} de ${U.fmtN(det.dia.salidas)}</b></div>
              <div class="caja"><span class="lbl">Incidencias</span><b class="num">${U.fmtN(det.dia.incidencias)}</b></div>
              <div class="caja"><span class="lbl">Tiempo de proceso</span><b class="num">${det.dia.tMedio ? U.fmtN(det.dia.tMedio) + ' min' : '—'}</b></div>
            </div>
            <div class="lbl">Paquetes dentro del centro, hora a hora</div>
            <div class="repro">${det.horas.map((x, i) => html`<button class="${cls('repro-f', h !== null && i === h && 'on', h !== null && i > h && 'fut')}" data-a="reproHora" data-fecha="${sel}" data-h="${i}" title="${U.p2(x.h) + ':00 · ' + U.fmtN(x.enCentro) + ' paquetes en el centro'}">
              <span class="mono">${U.p2(x.h)}:00</span><span class="b"><i style="${'width:' + (100 * (x.enCentro || 0) / max).toFixed(1) + '%'}"></i></span><span class="num small">${U.fmtN(x.enCentro)}</span></button>`)}</div>
            ${hx ? html`<div class="caja" style="gap:6px"><b>${U.p2(hx.h)}:00 – ${U.p2(hx.h + 1)}:00</b><div class="fila wrap small" style="gap:14px"><span>Entradas <b class="num">${U.fmtN(hx.entradas)}</b></span><span>Clasificados <b class="num">${U.fmtN(hx.clasificados)}</b></span><span>Salidas <b class="num">${U.fmtN(hx.salidas)}</b></span><span>En el centro <b class="num">${U.fmtN(hx.enCentro)}</b></span><span>Cola de inducción <b class="num">${U.fmtN(hx.colaInduccion)}</b></span><span>Incidencias <b class="num">${U.fmtN(hx.incidencias)}</b></span></div>
              ${det.real && U.fromDayKey(sel) + (hx.h + 1) * U.HOUR <= CIM.api.ahora() && U.fromDayKey(sel) + hx.h * U.HOUR >= CIM.api.mundo.anchor + 6 * U.HOUR ? html`<div><button class="btn s" data-a="reproVer" data-t="${U.fromDayKey(sel) + hx.h * U.HOUR + 30 * U.MIN}">${ic('viaje', 's')}Ver el centro a las ${U.p2(hx.h)}:30</button></div>` : ''}</div>` : html`<div class="muted small">Pulsa «Reproducir» o toca una hora. ${det.real ? 'En los días que el sistema tiene completos puedes abrir el centro tal como estaba a esa hora.' : ''}</div>`}` })}
      </div>`;
    },
    acciones: {
      histRango(d) { const T = App.T(); App.setV({ desde: U.dayKey(U.addDays(U.startOfDay(T), -(+d.n)) + 12 * U.HOUR), hasta: U.dayKey(T) }); },
      histDia(d) { App.setV({ dia: d.fecha }); if (App.S.repro && App.S.repro.fecha !== d.fecha) App.acciones.reproPausa(); }
    }
  };
  App.acciones.reproHora = (d) => { App.acciones.reproPausa(); App.S.repro = { fecha: d.fecha, h: +d.h, play: false }; App.programar(); };
  App.acciones.reproPlay = (d) => {
    const R = App.S.repro && App.S.repro.fecha === d.fecha && App.S.repro.h < 23 ? App.S.repro : { fecha: d.fecha, h: -1 };
    R.play = true;
    App.S.repro = R;
    clearInterval(App._reproTimer);
    const paso = () => { const r = App.S.repro; if (!r || !r.play) return; r.h++; if (r.h >= 23) { r.h = 23; r.play = false; clearInterval(App._reproTimer); } App.programar(); };
    paso();
    App._reproTimer = setInterval(paso, 650);
  };
  App.acciones.reproPausa = () => { clearInterval(App._reproTimer); if (App.S.repro) App.S.repro.play = false; App.programar(); };
  App.acciones.reproVer = (d) => { App.acciones.reproPausa(); App.S.t = +d.t; App.ir('op-vivo'); App.aviso('Viaje en el tiempo: el centro tal como estaba a las ' + U.hhmm(+d.t) + '.'); };
})(typeof window !== 'undefined' ? window : globalThis);
