/* =====================================================================
   07-consultas.js — consultas de operación (lo que piden las pantallas).
   Todas aceptan un instante T: con T en el pasado, la pantalla muestra
   el centro tal como estaba (viaje en el tiempo).
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos, M = CIM.motor;
  const { MIN, HOUR, DAY } = U;
  const ST = M.ST;
  const P = M.Mundo.prototype;

  /* ---------------- utilidades de paquete ---------------- */
  P.buscarPaquete = function (code) {
    if (!code) return null;
    const c = String(code).trim().toUpperCase();
    let m = c.match(/^PK-?(\d{6,8})$/);
    if (m) { const i = +m[1] - this.baseNum; return i >= 0 && i < this.paquetes.length ? this.paquetes[i] : null; }
    if (/^[A-Z]{2}\d{10}$/.test(c)) {
      if (!this._trkMap || this._trkMap.n !== this.paquetes.length) {
        const map = new Map();
        for (const p of this.paquetes) map.set(this.trk(p), p.i);
        this._trkMap = { n: this.paquetes.length, map };
      }
      const i = this._trkMap.map.get(c);
      return i !== undefined ? this.paquetes[i] : null;
    }
    m = c.match(/^ENV-(\d+)$/);
    if (m) { const env = +m[1]; return this.paquetes.find((p) => p.env === env) || null; }
    return null;
  };

  P.nombreActor = function (i, corto) {
    if (i === undefined || i === null || i < 0) return '';
    const p = this.personal[i];
    if (!p) return '';
    return corto ? p.nombre.split(' ')[0] + ' ' + p.apellidos[0] + '.' : p.nombre + ' ' + p.apellidos.split(' ')[0];
  };

  P.ubicacion = function (p, T) {
    const E = this.E;
    const s = this.estado(p, T);
    const c = this.camiones[p.cam];
    const r = this.rutas[p.ruta];
    switch (s) {
      case E.PREALERTADO: return 'En camino · camión ' + c.id;
      case E.EN_PATIO: return 'Patio · camión ' + c.id + (T >= c.tMuelle ? ' en ' + this.muellesEntrada[c.muelle].id : '');
      case E.RECIBIDO: return 'Muelle ' + this.muellesEntrada[c.muelle].id + ' · cola de inducción';
      case E.INDUCIDO: return 'Inducción · línea ' + (1 + (p.i % this.cfg.lineasInduccion));
      case E.CLASIFICADO: return 'Sorter · salida ' + r.salidaSorter;
      case E.EN_CONTENEDOR: return (p.saca >= 0 && (!this.conts[p.saca].tClose || this.conts[p.saca].tClose > T) ? 'Saca ' + this.conts[p.saca].id : p.cont >= 0 ? 'Jaula ' + this.conts[p.cont].id : 'Mano') + ' · salida ' + r.salidaSorter;
      case E.EN_STAGING: return 'Staging · carril ' + r.carril;
      case E.CARGADO: { const sl = this.salidas[p.sal]; const v = this.vehiculos[sl.vehiculo]; return 'Vehículo ' + (v ? v.matricula : '') + ' · ' + (sl.tipo === 'arrastre' ? this.muellesSalida[sl.muelle].id : 'playa ' + sl.posicion); }
      case E.SALIDO: return r.tipo === 'arrastre' ? 'En ruta a ' + r.nombre : 'En reparto · ' + r.id;
      case E.EN_INCIDENCIA: return 'Zona de incidencias';
      case E.EN_CUSTODIA: return 'Custodia · ' + p.cus.ubic;
      case E.NO_LOCALIZADO: return (p.st & ST.FALT) ? 'No llegó en el camión ' + c.id : 'Desconocida · última en ' + this._ultimaZona(p, T);
      default: return '—';
    }
  };
  P._ultimaZona = function (p, T) {
    if (p.tCon && p.tCon <= T) return 'consolidación';
    if (p.tInd && p.tInd <= T) return 'inducción';
    return 'descarga';
  };

  P.ultimaLectura = function (p, T) {
    let t = 0;
    for (const k of ['tRec', 'tInd', 'tCls', 'tCon', 'tStg', 'tCar', 'tSal']) if (p[k] && p[k] <= T && p[k] > t) t = p[k];
    if (p.man) for (const m of p.man) if (m.t <= T && m.t > t) t = m.t;
    return t;
  };

  P.manipulacion = function (p) {
    return D.MANIP_INFO.filter((m) => p.fl & m.bit).map((m) => m.id);
  };

  /* Fila de paquete para tablas */
  P.filaPaquete = function (p, T) {
    const s = this.estado(p, T);
    const e = D.ESTADOS[s] || { id: 'DESCONOCIDO', nombre: '—', tono: 'idle' };
    const sl = p.sal >= 0 ? this.salidas[p.sal] : null;
    const r = this.rutas[p.ruta];
    const ult = this.ultimaLectura(p, T);
    let inc = false;
    if (p.exc) for (const x of p.exc) if (x.t <= T) inc = true;
    return {
      id: this.idPaq(p), trk: this.trk(p), estado: e.id, estadoNombre: e.nombre, tono: e.tono, servicio: D.SERVICIOS[p.srv].corto, servicioId: D.SERVICIOS[p.srv].id,
      express: !!D.SERVICIOS[p.srv].express, cliente: D.CLIENTES[p.cli].nombre, origen: this.camiones[p.cam].origenNombre, destino: r.nombre, cp: this.cp(p),
      ruta: r.id, salida: sl ? sl.codigo : '', salidaHora: sl ? sl.tProg : 0, corte: sl ? sl.tCorte : 0, ubicacion: this.ubicacion(p, T), ultima: ult,
      manip: this.manipulacion(p), incidencia: inc, peso: p.peso, bulto: p.bt > 1 ? p.bn + '/' + p.bt : '', tierra: !!(p.st & ST.TIERRA), desp: !!(p.st & ST.DESP)
    };
  };

  /* Eventos de un paquete hasta T, del más reciente al más antiguo */
  P.eventosPaquete = function (p, T) {
    const EV = D.EVENTOS;
    const c = this.camiones[p.cam];
    const r = this.rutas[p.ruta];
    const sl = p.sal >= 0 ? this.salidas[p.sal] : null;
    const out = [];
    const add = (t, ev, o) => { if (t && t <= T) out.push(Object.assign({ t, codigo: ev.codigo, nombre: ev.nombre }, o)); };
    const disp = (a) => (a >= 0 ? this.personal[a].dispositivo : '');
    add(this.tPre(p), EV.PREALERT, { lugar: (p.st & ST.SOB) ? 'Sin prealerta: registro provisional' : 'Manifiesto ' + c.manifiesto, tono: 'info' });
    if (!(p.st & ST.FALT)) add(c.tLleg, EV.ARRIVE, { nombre: 'Llegada del camión ' + c.id + ' a patio', lugar: 'Portería · ' + c.matricula, tono: 'info' });
    else add(c.tFin, EV.EXCEPTION, { nombre: 'Faltante: no ha llegado en el camión ' + c.id, lugar: 'Muelle ' + this.muellesEntrada[c.muelle].id, tono: 'bad' });
    let a = this.actor(p.i, 2, p.tRec);
    add(p.tRec, EV.RECEIVE, { lugar: 'Muelle ' + this.muellesEntrada[c.muelle].id, actor: this.nombreActor(a, true), dispositivo: disp(a) });
    a = this.actor(p.i, 3, p.tInd);
    const dm = this.dims(p);
    add(p.tInd, EV.SCAN, { nombre: 'Inducido · ' + U.fmtD(this.pesoMedido(p)) + ' kg · ' + dm.l + '×' + dm.a + '×' + dm.h + ' cm', lugar: (p.fl & 8) ? 'Flujo manual de voluminosos' : 'Línea de inducción ' + (1 + (p.i % this.cfg.lineasInduccion)), actor: this.nombreActor(a, true), dispositivo: (p.fl & 8) ? disp(a) : 'Túnel de lectura' });
    if (p.exc) for (const e of p.exc) {
      const inc = this.incidencias[e.inc];
      const ti = D.TIPO_INC[e.tipo];
      add(e.t, EV.EXCEPTION, { nombre: 'Incidencia abierta: ' + ti.nombre.toLowerCase(), lugar: inc.id, actor: this.nombreActor(inc.reporta, true), tono: 'bad', ref: { tipo: 'incidencia', id: inc.id } });
      const tr = this._tResInc(inc) || e.tRes;
      if (tr) add(tr, e.tipo === 'ETQ' ? EV.RELABEL : EV.RESOLVED, { nombre: e.tipo === 'ETQ' ? 'Reetiquetado: etiqueta nueva vinculada a la original' : 'Incidencia resuelta' + (inc.ov && inc.ov.solucion ? ': ' + inc.ov.solucion.toLowerCase() : ''), lugar: inc.id, actor: this.nombreActor(inc.ov && inc.ov.resuelta ? -1 : inc.asignado, true) || (inc.ov && inc.ov.resuelta ? inc.ov.resuelta.u : ''), tono: 'ok' });
    }
    if (p.cus) {
      add(p.cus.tIn, EV.HELD, { nombre: 'Retenido en custodia · ' + p.cus.motivo, lugar: p.cus.ubic, tono: 'warn' });
      if (p.cus.tOut) add(p.cus.tOut, EV.RELEASED, { lugar: p.cus.ubic, tono: 'ok' });
    }
    a = this.actor(p.i, 4, p.tCls);
    add(p.tCls, EV.SORT, { nombre: 'Clasificado → salida ' + r.salidaSorter + ' · ' + r.nombre, lugar: 'Sorter', dispositivo: 'WCS' });
    if (sl) add(p.tCls ? Math.max(p.tCls, p.tRdy) + 1000 : 0, EV.ASSIGN, { nombre: 'Asignado a ' + sl.codigo + ' · salida ' + U.hhmm(sl.tProg) + ((p.st & ST.DESP) ? ' (la salida anterior estaba llena)' : ''), lugar: 'Ruta ' + r.id });
    a = this.actor(p.i, 5, p.tCon);
    if (p.tCon) {
      const cont = p.saca >= 0 ? this.conts[p.saca] : p.cont >= 0 ? this.conts[p.cont] : null;
      add(p.tCon, EV.CONTAINER, { nombre: cont ? 'Consolidado en ' + (cont.tipo === 'S' ? 'saca ' : cont.tipo === 'P' ? 'palé ' : 'jaula ') + cont.id : 'Consolidado a mano (sin contenedor)', lugar: 'Salida ' + r.salidaSorter, actor: this.nombreActor(a, true), dispositivo: disp(a), ref: cont ? { tipo: 'contenedor', id: cont.id } : null });
    }
    a = this.actor(p.i, 6, p.tStg);
    add(p.tStg, EV.MOVE, { nombre: 'Movido a zona de ruta · carril ' + r.carril, lugar: 'Staging', actor: this.nombreActor(a, true) });
    if (p.st & ST.TIERRA) {
      const orig = this.salidas.find((s) => s.conts.includes(p.cont) && s.i !== p.sal);
      if (orig) add(orig.tProg + 8 * MIN, EV.REROUTED, { nombre: 'Se queda en tierra: pasa a la siguiente salida de ' + r.id, lugar: 'Staging', tono: 'warn' });
    }
    a = this.actor(p.i, 7, p.tCar);
    if (sl) {
      const v = this.vehiculos[sl.vehiculo];
      add(p.tCar, EV.LOAD, { nombre: 'Cargado en vehículo ' + (v ? v.matricula : ''), lugar: sl.tipo === 'arrastre' ? 'Muelle ' + this.muellesSalida[sl.muelle].id : 'Playa ' + sl.posicion, actor: this.nombreActor(a, true), dispositivo: disp(a), tono: 'ok' });
      add(p.tSal, EV.DISPATCH, { nombre: 'Salida del vehículo · ' + sl.codigo, lugar: sl.precinto ? 'Precinto ' + sl.precinto : 'Ruta ' + r.id, tono: 'ok' });
    }
    if (p.man) for (const m of p.man) if (m.t <= T) out.push(Object.assign({ codigo: D.EVENTOS[m.ev] ? D.EVENTOS[m.ev].codigo : 'ManualAction' }, m));
    out.sort((x, y) => y.t - x.t);
    return out;
  };

  /* Ficha completa del paquete */
  P.fichaPaquete = function (id, T, opts = {}) {
    const p = typeof id === 'number' ? this.paquetes[id] : this.buscarPaquete(id);
    if (!p) return null;
    const fila = this.filaPaquete(p, T);
    const c = this.camiones[p.cam];
    const r = this.rutas[p.ruta];
    const sl = p.sal >= 0 ? this.salidas[p.sal] : null;
    const v = sl ? this.vehiculos[sl.vehiculo] : null;
    const dm = this.dims(p);
    const vol = Math.round(dm.l * dm.a * dm.h / 5000 * 10) / 10;
    // cadena de contenedores (paquete → saca → jaula → vehículo)
    const cadena = [];
    if (p.saca >= 0) cadena.push({ tipo: 'Saca', id: this.conts[p.saca].id });
    if (p.cont >= 0) cadena.push({ tipo: this.conts[p.cont].tipo === 'P' ? 'Palé' : 'Jaula', id: this.conts[p.cont].id });
    if (sl && v && p.tCar && p.tCar <= T) cadena.push({ tipo: 'Vehículo', id: v.matricula, salida: sl.codigo });
    const incs = this.incidencias.filter((i) => i.paquete === p.i && i.t <= T).map((i) => this.filaIncidencia(i, T));
    const dest = this.destinatario(p);
    const audit = (this.extra.auditoria || []).filter((a) => a.elemento === fila.id);
    return Object.assign(fila, {
      envio: this.envio(p), bultos: p.bt, bulto: p.bn, referencia: 'REF-' + (U.hash32('ref' + p.env) % 9000000 + 1000000),
      servicioNombre: D.SERVICIOS[p.srv].nombre, prioridad: D.SERVICIOS[p.srv].prioridad, entregaPrometida: this._promesa(p),
      reembolso: this.importe(p), valorDeclarado: (p.fl & 4) ? Math.round(400 + U.hrand('vd' + p.i) * 2600) : null,
      destinatario: opts.datosPersonales ? dest : { nombre: dest.nombre[0] + '*** ' + dest.apellido[0] + '***', direccion: '*** (oculto)', telefono: '*** *** ' + dest.telefono.slice(-3), oculto: true },
      destinoCentro: r.tipo === 'arrastre' ? r.nombre + ' (centro de destino)' : D.CENTROS[this.centroId].nombre + ' (reparto local)',
      pesoDeclarado: p.peso, pesoMedido: this.pesoMedido(p), dims: dm, pesoVolumetrico: vol, embalaje: (p.fl & 8) ? 'Bulto voluminoso' : p.peso < 1.2 ? 'Sobre o bolsa' : 'Caja de cartón',
      camion: { id: c.id, origen: c.origenNombre, muelle: this.muellesEntrada[c.muelle].id, llegada: c.tLleg },
      salidaInfo: sl ? { id: sl.id, codigo: sl.codigo, hora: sl.tProg, corte: sl.tCorte, vehiculo: v ? v.matricula : '', muelle: sl.tipo === 'arrastre' ? this.muellesSalida[sl.muelle].id : 'Playa ' + sl.posicion, riesgo: this.salidaEstado(sl, T).riesgo } : null,
      cadena, historial: this.eventosPaquete(p, T), incidencias: incs, custodia: p.cus ? { ubic: p.cus.ubic, motivo: p.cus.motivo, desde: p.cus.tIn, limite: p.cus.limite, hasta: p.cus.tOut } : null,
      auditoria: audit, fotos: incs.reduce((a, i) => a + i.fotos, 0)
    });
  };
  P._promesa = function (p) {
    const s = D.SERVICIOS[p.srv];
    const c = this.camiones[p.cam];
    const base = U.startOfDay(c.tLleg) + DAY;
    if (s.id === 'EXP') return base + 10 * HOUR;
    if (s.id === 'E14') return base + 14 * HOUR;
    if (s.id === 'ECO') return base + DAY + 20 * HOUR;
    if (s.id === 'INT') return base + 3 * DAY + 20 * HOUR;
    return base + 20 * HOUR;
  };
  const CALLES = ['Carrer de Mallorca', 'Avinguda Diagonal', 'Carrer de Sants', 'Carrer de Pujades', 'Calle Mayor', 'Avenida de la Constitución', 'Calle del Sol', 'Rambla Nova', 'Carrer Gran', 'Paseo de la Estación', 'Calle de la Industria', 'Carrer del Comerç'];
  P.destinatario = function (p) {
    const h = U.hash32('dst' + p.env);
    return { nombre: D.NOMBRES[h % D.NOMBRES.length], apellido: D.APELLIDOS[(h >>> 7) % D.APELLIDOS.length], direccion: CALLES[(h >>> 3) % CALLES.length] + ', ' + (1 + (h % 180)) + ' · ' + this.cp(p),
      telefono: '6' + String(10000000 + (h % 89999999)).slice(0, 2) + ' ' + String(h % 1000).padStart(3, '0') + ' ' + String((h >>> 10) % 1000).padStart(3, '0') };
  };

  /* ---------------- búsqueda de paquetes (base de datos) ---------------- */
  P.consultaPaquetes = function (q, T) {
    const E = this.E;
    const dia = U.startOfDay(T);
    let desde = this.anchor, hasta = T;
    if (q.fecha === 'hoy') { desde = dia; } else if (q.fecha === 'ayer') { desde = U.addDays(dia, -1); hasta = Math.min(T, dia); }
    const texto = q.q ? U.normaliza(q.q) : null;
    const estados = q.estado ? String(q.estado).split(',') : null;
    const out = [];
    const manip = q.manip ? D.MANIP_INFO.find((m) => m.id === q.manip) : null;
    for (const p of this.paquetes) {
      const s = this.estado(p, T);
      if (s < 0) continue;
      // fecha: actividad (recepción o prealerta) en el rango, o todavía dentro del centro
      const tAct = p.tRec || this.tPre(p);
      const dentro = s >= E.EN_PATIO && s !== E.SALIDO;
      if (q.fecha && q.fecha !== 'todo' && !(tAct >= desde && tAct <= hasta) && !(q.fecha === 'hoy' && dentro)) continue;
      if (estados && !estados.includes(D.ESTADOS[s].id)) continue;
      if (q.servicio && D.SERVICIOS[p.srv].id !== q.servicio) continue;
      if (q.cliente && D.CLIENTES[p.cli].id !== q.cliente) continue;
      if (q.ruta && this.rutas[p.ruta].id !== q.ruta) continue;
      if (q.destino && this.rutas[p.ruta].dest !== q.destino && !(q.destino === 'LOCAL' && this.rutas[p.ruta].tipo === 'reparto')) continue;
      if (q.salida && (p.sal < 0 || this.salidas[p.sal].id !== q.salida)) continue;
      if (q.camion && this.camiones[p.cam].id !== q.camion) continue;
      if (manip && !(p.fl & manip.bit)) continue;
      if (q.incidencia === '1' && !p.exc) continue;
      if (q.tierra === '1' && !(p.st & (ST.TIERRA | ST.DESP))) continue;
      if (q.pesoMin && p.peso < +q.pesoMin) continue;
      if (q.pesoMax && p.peso > +q.pesoMax) continue;
      if (q.zona) { if (s !== +q.zona) continue; }
      if (texto) {
        const id = this.idPaq(p).toLowerCase();
        if (!(id.includes(texto) || this.trk(p).toLowerCase().includes(texto) || this.cp(p).startsWith(texto) || U.normaliza(D.CLIENTES[p.cli].nombre).includes(texto) || this.envio(p).toLowerCase().includes(texto))) continue;
      }
      out.push(p);
    }
    // orden
    const dir = q.dir === 'asc' ? 1 : -1;
    const key = {
      id: (p) => p.i, estado: (p) => this.estado(p, T), ultima: (p) => this.ultimaLectura(p, T), servicio: (p) => p.srv, cliente: (p) => D.CLIENTES[p.cli].nombre,
      cp: (p) => this.cp(p), ruta: (p) => this.rutas[p.ruta].id, corte: (p) => (p.sal >= 0 ? this.salidas[p.sal].tCorte : 9e15), peso: (p) => p.peso
    }[q.sort || 'ultima'] || ((p) => this.ultimaLectura(p, T));
    const cache = new Map();
    const k = (p) => { let v = cache.get(p.i); if (v === undefined) { v = key(p); cache.set(p.i, v); } return v; };
    out.sort((a, b) => { const x = k(a), y = k(b); return x === y ? b.i - a.i : (x < y ? -1 : 1) * dir; });
    const size = Math.min(+q.size || 50, 500);
    const page = Math.max(0, +q.page || 0);
    const items = out.slice(page * size, page * size + size).map((p) => this.filaPaquete(p, T));
    // recuento por estado (para los filtros rápidos)
    const porEstado = {};
    if (q.facetas !== '0') for (const p of out) { const s = D.ESTADOS[this.estado(p, T)].id; porEstado[s] = (porEstado[s] || 0) + 1; }
    return { total: out.length, page, size, items, porEstado, todos: q.todos === '1' ? out.map((p) => this.idPaq(p)) : undefined };
  };

  P.consultaMasiva = function (codigos, T) {
    const res = [];
    for (const raw of codigos.slice(0, 1000)) {
      const c = String(raw).trim();
      if (!c) continue;
      const p = this.buscarPaquete(c);
      res.push(p ? Object.assign({ codigo: c, encontrado: true }, this.filaPaquete(p, T)) : { codigo: c, encontrado: false });
    }
    return { total: res.length, encontrados: res.filter((r) => r.encontrado).length, items: res };
  };

  /* ---------------- camiones de entrada ---------------- */
  P.estadoCamion = function (c, T) {
    if (T < c.tPre) return null;
    if (T < c.tLleg) return { id: 'EN_CAMINO', nombre: 'En camino', tono: 'idle' };
    if (T < c.tMuelle) return { id: 'ESPERANDO', nombre: 'Esperando muelle', tono: T - c.tLleg > this.umbrales().esperaPatio * MIN ? 'bad' : 'warn' };
    if (T < c.tIni) return { id: 'EN_MUELLE', nombre: 'En muelle', tono: 'info' };
    if (T < c.tFin) return { id: 'DESCARGANDO', nombre: 'Descargando', tono: 'ok' };
    if (T < c.tOut) return { id: 'DESCARGADO', nombre: 'Descargado', tono: 'ok' };
    return { id: 'SALIDO', nombre: 'Salido', tono: 'idle' };
  };
  P.filaCamion = function (c, T) {
    const e = this.estadoCamion(c, T);
    const rec = T >= c.tFin ? c.recibidos : T > c.tIni ? Math.round(c.recibidos * (T - c.tIni) / (c.tFin - c.tIni)) : 0;
    return {
      id: c.id, matricula: c.matricula, transportista: c.transportista, origen: c.origenNombre, lh: c.lh, tipo: c.tipo, eta: c.tETA, llegada: T >= c.tLleg ? c.tLleg : 0,
      muelle: this.muellesEntrada[c.muelle].id, estado: e ? e.id : 'FUTURO', estadoNombre: e ? e.nombre : 'Prealertado', tono: e ? e.tono : 'idle', previstos: c.previstos, recibidos: rec,
      prog: c.previstos ? Math.round(100 * rec / c.previstos) : 0, espera: T >= c.tLleg ? Math.min(T, c.tMuelle) - c.tLleg : 0, inicio: c.tIni, fin: c.tFin, sinPrealerta: c.sinPrealerta,
      retraso: c.tLleg - c.tETA > 15 * MIN ? Math.round((c.tLleg - c.tETA) / MIN) : 0
    };
  };
  P.entradas = function (q, T) {
    const dia = q.dia ? U.fromDayKey(q.dia) : U.startOfDay(T);
    const fin = dia + DAY;
    let l = this.camiones.filter((c) => (c.tLleg >= dia && c.tLleg < fin && c.tPre <= T) || (c.tLleg < dia && c.tOut > dia && c.tOut > T - HOUR && c.tLleg <= T));
    if (q.muelle) l = l.filter((c) => this.muellesEntrada[c.muelle].id === q.muelle);
    let filas = l.map((c) => this.filaCamion(c, T));
    if (q.estado) filas = filas.filter((f) => q.estado.split(',').includes(f.estado));
    if (q.q) { const t = U.normaliza(q.q); filas = filas.filter((f) => U.normaliza(f.id + ' ' + f.matricula + ' ' + f.origen + ' ' + f.transportista).includes(t)); }
    const orden = { DESCARGANDO: 0, EN_MUELLE: 1, ESPERANDO: 2, EN_CAMINO: 3, FUTURO: 4, DESCARGADO: 5, SALIDO: 6 };
    filas.sort((a, b) => orden[a.estado] - orden[b.estado] || (a.eta - b.eta));
    const cont = {};
    for (const f of l.map((c) => this.filaCamion(c, T))) cont[f.estado] = (cont[f.estado] || 0) + 1;
    return { items: filas, porEstado: cont, patio: this.patio(T), muelles: this.muellesEntrada.map((m) => this.filaMuelle(m, T)) };
  };
  P.patio = function (T) {
    return this._camionesCerca(T).filter((c) => T >= c.tLleg && T < c.tMuelle).sort((a, b) => a.tLleg - b.tLleg).map((c) => this.filaCamion(c, T));
  };
  P.filaMuelle = function (m, T) {
    const e = this.muelleEstado(m, T);
    const o = { id: m.id, tipo: m.tipo, estado: e.estado, tono: e.tono, prog: e.prog !== undefined ? Math.round(e.prog * 100) : null, desde: e.desde || 0, fin: e.fin || 0, motivo: e.motivo || '' };
    if (e.camion !== undefined) { const c = this.camiones[e.camion]; o.camion = c.id; o.matricula = c.matricula; o.origen = c.origenNombre; o.previstos = c.previstos; }
    if (e.salida !== undefined) { const s = this.salidas[e.salida]; o.salida = s.id; o.codigo = s.codigo; o.matricula = (this.vehiculos[s.vehiculo] || {}).matricula; o.hora = s.tProg; }
    if (e.estado === 'Bloqueado' && !o.motivo) o.motivo = this._motivoBloqueo(m, T);
    return o;
  };
  P.fichaCamion = function (id, T) {
    const c = this.camiones.find((x) => x.id === String(id));
    if (!c) return null;
    const f = this.filaCamion(c, T);
    const pk = c.pk.map((i) => this.paquetes[i]);
    const peso = Math.round(U.sum(pk, (p) => p.peso));
    const vol = Math.round(U.sum(pk, (p) => { const d = this.dims(p); return d.l * d.a * d.h; }) / 1e6 * 10) / 10;
    const danados = this.incidencias.filter((i) => i.tipo === 'DAN' && i.paquete >= 0 && this.paquetes[i.paquete].cam === c.i && i.t <= T).length;
    const exp = pk.filter((p) => D.SERVICIOS[p.srv].express).length;
    const ev = [];
    ev.push({ t: c.tPre, nombre: c.sinPrealerta ? 'Llega sin prealerta' : 'Prealerta recibida · manifiesto ' + c.manifiesto, tono: c.sinPrealerta ? 'warn' : 'info' });
    ev.push({ t: c.tLleg, nombre: 'Llegada a portería · precinto ' + c.precinto + ' verificado', tono: 'info' });
    ev.push({ t: c.tMuelle, nombre: 'Asignado y atracado en ' + f.muelle, tono: 'info' });
    ev.push({ t: c.tIni, nombre: 'Descarga iniciada', tono: 'ok' });
    ev.push({ t: c.tFin, nombre: 'Descarga cerrada · ' + U.fmtN(c.recibidos) + ' recibidos' + (c.faltantes ? ', ' + c.faltantes + ' faltantes' : '') + (c.sobrantes ? ', ' + c.sobrantes + ' sobrantes' : ''), tono: c.faltantes ? 'warn' : 'ok' });
    ev.push({ t: c.tOut, nombre: 'Salida del recinto', tono: 'idle' });
    const incs = this.incidencias.filter((i) => (i.camion === c.i || (i.paquete >= 0 && this.paquetes[i.paquete].cam === c.i)) && i.t <= T).map((i) => this.filaIncidencia(i, T));
    return Object.assign(f, {
      conductor: c.conductor, transportistaTipo: c.lh ? 'Arrastre entre centros' : 'Recogidas (primera milla)', peso, volumen: vol, precinto: c.precinto, manifiesto: c.manifiesto,
      documentacion: c.sinPrealerta ? 'Pendiente: sin manifiesto electrónico' : 'CMR y manifiesto electrónico', faltantes: T >= c.tFin ? c.faltantes : null, sobrantes: T >= c.tFin ? c.sobrantes : null,
      danados, express: exp, eventos: ev.filter((e) => e.t <= T).sort((a, b) => b.t - a.t), incidencias: incs, tMuelle: c.tMuelle, tOut: c.tOut, ritmo: Math.round(c.ritmo * 10) / 10,
      ritmoActual: T > c.tIni && T < c.tFin ? Math.round(c.ritmo * 10) / 10 : null, restante: T < c.tFin ? Math.max(0, c.tFin - Math.max(T, c.tIni)) : 0
    });
  };

  /* ---------------- clasificación ---------------- */
  P.clasificacion = function (T) {
    const E = this.E;
    const dia = U.startOfDay(T);
    const tr = this.turnoEn(T);
    const proc = this.hitos('tCls', dia, T);
    const ultHora = this.hitos('tCls', T - HOUR, T);
    const indTurno = this.hitos('tInd', tr.ini, T);
    const x = this.idx(), k1 = x.sec(T), k0 = x.sec(tr.ini);
    const SH = CIM.estado.SH, ub = CIM.estado.ub;
    const errTurno = ub(x.exc, (k1 + 1) * SH - 1) - ub(x.exc, (k0 + 1) * SH - 1);
    const pendientes = this.enEstado(E.EN_PATIO, T) + this.enEstado(E.RECIBIDO, T) + this.enEstado(E.INDUCIDO, T);
    const cap = this._capInd(T) * 60;
    // por destino (red) y reparto local agregado
    const por = new Map();
    const desde = T - 3 * HOUR;
    for (const r of this.rutas) {
      const k = r.tipo === 'arrastre' ? r.dest : 'LOCAL';
      if (!por.has(k)) por.set(k, { id: k, nombre: r.tipo === 'arrastre' ? r.nombre : 'Reparto ' + this.cfg.ciudad.split(' ')[0], tipo: r.tipo, salidas: [], hoy: 0, ritmo: 0, enCola: 0, carril: 0, cap: 0, rutas: 0 });
      const o = por.get(k);
      o.salidas.push(r.salidaSorter); o.carril += this.carril(r, T); o.cap += r.capCarril; o.rutas++;
    }
    for (const p of this.paquetes) {
      if (!p.tCls || p.tCls > T || p.tCls < dia) continue;
      const r = this.rutas[p.ruta];
      const o = por.get(r.tipo === 'arrastre' ? r.dest : 'LOCAL');
      o.hoy++;
      if (p.tCls >= desde) o.ritmo++;
    }
    for (const p of this.paquetes) {
      const s = this.estado(p, T);
      if (s !== E.CLASIFICADO && s !== E.EN_CONTENEDOR) continue;
      const r = this.rutas[p.ruta];
      por.get(r.tipo === 'arrastre' ? r.dest : 'LOCAL').enCola++;
    }
    const destinos = [...por.values()].map((o) => {
      const occ = o.cap ? o.carril / o.cap : 0;
      const tono = occ > 1 ? 'bad' : occ > 0.85 ? 'warn' : 'ok';
      return Object.assign(o, { ritmo: Math.round(o.ritmo / 3), ocupacion: Math.round(occ * 100), tono, estado: tono === 'bad' ? 'Acumulando' : tono === 'warn' ? 'Atención' : 'Normal', salidas: o.salidas.length > 3 ? o.salidas.slice(0, 2).join(', ') + ' +' + (o.salidas.length - 2) : o.salidas.join(', ') });
    }).sort((a, b) => b.hoy - a.hoy);
    // salidas del sorter: estado de cada rampa
    const rampas = this.rutas.map((r) => {
      let enRampa = 0;
      for (const si of r.salidas) {
        const st = this.salidas[si];
        if (st.tCorte < T - 3 * HOUR || st.tCorte > T + 30 * HOUR) continue;
        for (const ci of st.conts) { const c = this.conts[ci]; if (c.tOpen <= T && (!c.tClose || c.tClose > T) && c.padre < 0) enRampa += c.n; }
      }
      const llena = enRampa > (r.tipo === 'arrastre' ? 300 : 200);
      return { id: r.salidaSorter, ruta: r.id, destino: r.nombre, enRampa, estado: llena ? 'Llena' : 'OK', tono: llena ? 'warn' : 'ok' };
    });
    const parada = this.paradas.find((p) => p.tipo === 'CIN' && T >= p.t0 && T < p.t1);
    const plan = this.planClasificacion();
    return {
      kpis: { procesados: proc, velocidad: ultHora, capacidad: Math.round(cap), errores: indTurno ? Math.round(1000 * errTurno / indTurno) / 10 : 0, pendientes,
        lectura: indTurno ? Math.round(1000 * (1 - errTurno * 0.6 / indTurno - 0.002)) / 10 : 99.6, recirculacion: 1.5 },
      destinos, rampas, parada: parada ? { linea: parada.linea, causa: parada.causa, desde: parada.t0, hasta: parada.t1 } : null, sorter: this.cfg.sorterTipo, plan
    };
  };
  P.planClasificacion = function () {
    const ov = this.extra.plan || {};
    const filas = this.rutas.map((r) => ({ salida: r.salidaSorter, ruta: r.id, destino: r.nombre, tipo: r.tipo === 'arrastre' ? 'Primaria (red)' : 'Secundaria (reparto)', cps: r.tipo === 'reparto' ? r.cps.join(', ') : D.NODOS[r.dest].cp + 'xxx', carril: r.carril }));
    filas.push({ salida: 'S99', ruta: '—', destino: 'Rechazo / no leídos', tipo: 'Rechazo', cps: '—', carril: 'INC' });
    filas.push({ salida: 'S98', ruta: '—', destino: 'Desbordamiento', tipo: 'Desbordamiento', cps: '—', carril: 'D-01' });
    const vers = [
      { id: 'v4', nombre: 'Plan ' + U.MESES[U.lp(this.dia0).m - 1] + ' · v4', estado: ov.v4 || 'Borrador', fecha: this.dia0 - 2 * DAY, autor: 'Planificación' },
      { id: 'v3', nombre: 'Plan ' + U.MESES[U.lp(this.dia0).m - 1] + ' · v3', estado: 'Activo', fecha: this.dia0 - 9 * DAY, autor: 'Planificación' },
      { id: 'v2', nombre: 'Plan temporada · v2', estado: 'Archivado', fecha: this.dia0 - 40 * DAY, autor: 'Planificación' },
      { id: 'v1', nombre: 'Plan inicial · v1', estado: 'Archivado', fecha: this.dia0 - 120 * DAY, autor: 'Implantación' }
    ];
    return { activo: 'v3', versiones: vers, filas };
  };

  /* ---------------- staging ---------------- */
  P.staging = function (T) {
    const filas = this.rutas.map((r) => {
      const n = this.carril(r, T);
      const prox = r.salidas.map((i) => this.salidas[i]).find((s) => !(s.tSal && s.tSal <= T) && s.tProg > T - HOUR);
      const occ = n / r.capCarril;
      const tono = occ > 1 ? 'bad' : occ > 0.9 ? 'warn' : 'ok';
      return { ruta: r.id, carril: r.carril, destino: r.nombre, tipo: r.tipo, paquetes: n, capacidad: r.capCarril, ocupacion: Math.round(occ * 100), tono,
        estado: tono === 'bad' ? 'Sobre capacidad' : tono === 'warn' ? 'Casi lleno' : 'Normal', exceso: Math.max(0, n - r.capCarril),
        jaulas: this._jaulasEnCarril(r, T), salida: prox ? { id: prox.id, codigo: prox.codigo, hora: prox.tProg } : null };
    });
    const zonaA = filas.filter((f) => f.tipo === 'arrastre'), zonaB = filas.filter((f) => f.tipo === 'reparto');
    const tot = (l) => ({ paquetes: U.sum(l, (f) => f.paquetes), capacidad: U.sum(l, (f) => f.capacidad) });
    return { filas, zonaA: tot(zonaA), zonaB: tot(zonaB), sobre: filas.filter((f) => f.tono === 'bad').length };
  };
  P._jaulasEnCarril = function (r, T) {
    let n = 0;
    for (const si of r.salidas) for (const ci of this.salidas[si].conts) { const c = this.conts[ci]; if (c.padre < 0 && c.tStg && c.tStg <= T && (!c.tCar || c.tCar > T)) n++; }
    return n;
  };

  /* ---------------- salidas ---------------- */
  P.filaSalida = function (s, T) {
    const e = this.salidaEstado(s, T);
    const v = this.vehiculos[s.vehiculo];
    const r = this.rutas[s.ruta];
    return {
      id: s.id, codigo: s.codigo, ruta: r.id, destino: r.nombre, tipo: s.tipo, ola: s.ola, hora: s.tProg, corte: s.tCorte, real: s.tSal && s.tSal <= T ? s.tSal : 0,
      vehiculo: v ? v.matricula : '', vehiculoTipo: v ? v.tipo : '', conductor: s.conductor, muelle: s.tipo === 'arrastre' ? this.muellesSalida[s.muelle].id : 'Playa ' + s.posicion,
      cap: s.cap, previstos: e.prev, cargados: e.carg, pendientes: e.pend, pct: e.pct, ocupacion: Math.round(100 * e.prev / s.cap), estado: e.estado, tono: e.tono, riesgo: e.riesgo,
      retraso: s.tSal && s.tSal <= T && s.retraso ? s.retraso : null, cuenta: s.tProg - T
    };
  };
  P.salidasLista = function (q, T) {
    const dia = q.dia ? U.fromDayKey(q.dia) : U.startOfDay(T);
    let l = this.salidas.filter((s) => s.tProg >= dia && s.tProg < dia + DAY);
    if (q.proximas === '1') l = this.salidas.filter((s) => s.tProg > T - 20 * MIN && !(s.tSal && s.tSal <= T - 2 * MIN)).sort((a, b) => a.tProg - b.tProg).slice(0, +q.n || 8);
    if (q.tipo) l = l.filter((s) => s.tipo === q.tipo);
    let filas = l.map((s) => this.filaSalida(s, T));
    if (q.estado === 'pendientes') filas = filas.filter((f) => !f.real);
    if (q.estado === 'riesgo') filas = filas.filter((f) => f.riesgo && f.riesgo.prob >= 35);
    if (q.estado === 'retrasadas') filas = filas.filter((f) => f.retraso);
    if (q.q) { const t = U.normaliza(q.q); filas = filas.filter((f) => U.normaliza(f.codigo + ' ' + f.destino + ' ' + f.vehiculo).includes(t)); }
    filas.sort((a, b) => a.hora - b.hora);
    return { items: filas, total: filas.length };
  };
  P.fichaSalida = function (id, T) {
    const s = this.salidas.find((x) => x.id === id || x.codigo === id);
    if (!s) return null;
    const f = this.filaSalida(s, T);
    const r = this.rutas[s.ruta];
    const pk = s.pk.filter((pi) => this.paquetes[pi].sal === s.i).map((pi) => this.paquetes[pi]);
    const carg = pk.filter((p) => p.tCar && p.tCar <= T);
    const peso = Math.round(U.sum(carg, (p) => p.peso));
    const pesoTotal = Math.round(U.sum(pk, (p) => p.peso));
    const volT = U.sum(pk, (p) => { const d = this.dims(p); return d.l * d.a * d.h; }) / 1e6;
    const v = this.vehiculos[s.vehiculo] || {};
    const conts = s.conts.map((ci) => this.conts[ci]).filter((c) => c.sal === s.i && c.padre < 0).sort((a, b) => (a.tCar || 9e15) - (b.tCar || 9e15));
    const secuencia = conts.map((c, k) => ({ orden: k + 1, id: c.id, tipo: c.tipo === 'P' ? 'Palé' : 'Jaula', paquetes: c.n, estado: c.tCar && c.tCar <= T ? 'Cargado' : c.tStg && c.tStg <= T ? 'En staging' : c.tClose && c.tClose <= T ? 'Cerrado' : 'Abierto', hora: c.tCar,
      paradas: s.tipo === 'reparto' ? 'Paradas ' + (conts.length - k - 1) * 20 + 1 + '–' + (conts.length - k) * 20 : null }));
    const pendientes = pk.filter((p) => !(p.tCar && p.tCar <= T)).slice(0, 40).map((p) => ({ id: this.idPaq(p), estado: D.ESTADOS[this.estado(p, T)].nombre, ubicacion: this.ubicacion(p, T), express: !!D.SERVICIOS[p.srv].express }));
    const ov = this.extra.checklist[s.id] || {};
    const hecha = s.tSal && s.tSal <= T;
    const checklist = [
      { id: 'doc', texto: 'Documentación del vehículo y del conductor', ok: hecha || !!ov.doc },
      { id: 'carga', texto: 'Carga completa o pendientes justificados', ok: hecha || f.pendientes === 0 || !!ov.carga },
      { id: 'secuencia', texto: s.tipo === 'reparto' ? 'Cargado en orden inverso al reparto' : 'Jaulas sujetas con barras', ok: hecha || !!ov.secuencia },
      { id: 'precinto', texto: s.precinto ? 'Precinto ' + s.precinto + ' colocado y fotografiado' : 'Puertas cerradas', ok: hecha || !!ov.precinto },
      { id: 'conductor', texto: 'Conformidad del conductor', ok: hecha || !!ov.conductor }
    ];
    const incs = this.incidencias.filter((i) => i.salida === s.i && i.t <= T).map((i) => this.filaIncidencia(i, T));
    const otras = r.salidas.map((i) => this.salidas[i]).filter((x) => x.i !== s.i && x.tProg > T && x.tProg < T + 30 * HOUR).slice(0, 3).map((x) => ({ id: x.id, codigo: x.codigo, hora: x.tProg, libre: x.cap - this.salidaCuenta(x, T).prev }));
    return Object.assign(f, {
      rutaNombre: r.nombre, conductorTel: '6' + (U.hash32(s.id) % 89 + 10) + ' ' + (U.hash32(s.id + 'a') % 900 + 100) + ' ' + (U.hash32(s.id + 'b') % 900 + 100),
      vehiculoInfo: { matricula: v.matricula, tipo: v.tipo, empresa: v.empresa, cap: v.cap, pesoMax: v.pesoMax, vol: v.vol },
      peso, pesoTotal, volumen: Math.round(volT * 10) / 10, volOcupacion: v.vol ? Math.round(100 * volT / v.vol) : null, precinto: s.precinto,
      secuencia, pendientesLista: pendientes, checklist, incidencias: incs, otrasSalidas: otras, enTierra: pk.filter((p) => p.st & ST.TIERRA).length
    });
  };

  /* ---------------- operación en vivo (plano) ---------------- */
  P.vivo = function (T) {
    const E = this.E;
    const n = (s) => this.enEstado(s, T);
    const esc = this.cfg.escala * this._factorHoy(U.startOfDay(T));
    const st = this.staging(T);
    const pt = this.personalTurno(T);
    const pers = {};
    for (const z of pt.zonas) pers[z.id] = z;
    const parada = this.paradas.find((p) => p.tipo === 'CIN' && T >= p.t0 && T < p.t1);
    const zona = (id, nombre, cant, cap, extra) => {
      const occ = cap ? cant / cap : 0;
      let estado = occ > 1 ? 'Bloqueado' : occ > 0.8 ? 'Saturación' : cant === 0 ? 'Inactivo' : 'Normal';
      if (extra && extra.estado) estado = extra.estado;
      const tono = { Normal: 'ok', 'Saturación': 'warn', Bloqueado: 'bad', Inactivo: 'idle' }[estado];
      return Object.assign({ id, nombre, paquetes: cant, capacidad: cap, ocupacion: Math.round(occ * 100), estado, tono, personal: pers[id] ? pers[id].presentes + '/' + pers[id].plan : null }, extra || {});
    };
    const patio = this.patio(T);
    const zonas = [
      zona('PAT', 'Patio', patio.length, Math.round(8 * this.cfg.escala) + 2, { camiones: patio.length, detalle: patio.length + ' camiones esperando muelle' }),
      zona('RCP', 'Recepción', n(E.RECIBIDO), Math.round(900 * esc), { detalle: 'Cola hacia inducción' }),
      zona('IND', 'Inducción', n(E.INDUCIDO), Math.round(160 * esc), parada ? { estado: 'Bloqueado', detalle: parada.linea + ' parada' } : { detalle: this.cfg.lineasInduccion + ' líneas · ' + Math.round(this._capInd(T) * 60) + ' paquetes/h' }),
      zona('CLS', 'Clasificación', n(E.CLASIFICADO), Math.round(420 * esc), parada ? { estado: 'Bloqueado', detalle: 'Clasificación manual de emergencia' } : { detalle: this.rutas.length + ' salidas activas' }),
      zona('CON', 'Consolidación', n(E.EN_CONTENEDOR), Math.round(9000 * esc), { detalle: 'Jaulas y sacas abiertas' }),
      zona('STA', 'Staging · zona A (red)', st.zonaA.paquetes, st.zonaA.capacidad, { detalle: 'Carriles de arrastre' }),
      zona('STB', 'Staging · zona B (reparto)', st.zonaB.paquetes, st.zonaB.capacidad, { detalle: 'Carriles de furgonetas' }),
      zona('EXP', 'Expedición', n(E.CARGADO), Math.round(14000 * esc), { detalle: 'Cargados en vehículos sin salir' }),
      zona('INC', 'Incidencias', n(E.EN_INCIDENCIA), 60, { detalle: 'Paquetes en tratamiento' }),
      zona('CUS', 'Custodia', n(E.EN_CUSTODIA), 900, { detalle: 'Retenidos con ubicación' }),
      zona('AV', 'Alto valor', this._cuentaFlag(4, T), Math.round(260 * esc), { detalle: 'Jaula de seguridad · acceso restringido' }),
      zona('ADR', 'Mercancía peligrosa', this._cuentaFlag(2, T), Math.round(180 * esc), { detalle: 'Solo personal habilitado ADR' })
    ];
    const muelles = this.muellesEntrada.concat(this.muellesSalida).map((m) => this.filaMuelle(m, T));
    return { zonas, muelles, staging: st.filas, flujo: this.flujo(T), personal: pt, parada: parada ? { linea: parada.linea, causa: parada.causa } : null };
  };
  P._cuentaFlag = function (bit, T) {
    const E = this.E;
    let n = 0;
    for (const p of this.paquetes) {
      if (!(p.fl & bit)) continue;
      const s = this.estado(p, T);
      if (s >= E.RECIBIDO && s <= E.EN_CONTENEDOR) n++; // en staging ya van dentro de jaulas precintadas
    }
    return n;
  };

  /* ---------------- contenedores ---------------- */
  P.estadoCont = function (c, T) {
    if (c.tOpen > T) return null;
    if (c.padre >= 0) { const j = this.conts[c.padre]; if (c.tClose && c.tClose <= T) { const ej = this.estadoCont(j, T); return { id: 'EN_JAULA', nombre: 'Dentro de ' + j.id, tono: ej ? ej.tono : 'idle' }; } }
    const s = this.salidas[c.sal];
    if (c.tCar && c.tCar <= T && s.tSal && s.tSal <= T) return { id: 'SALIDO', nombre: 'Salido', tono: 'idle' };
    if (c.tCar && c.tCar <= T) return { id: 'CARGADO', nombre: 'Cargado', tono: 'ok' };
    if (c.tStg && c.tStg <= T) return { id: 'STAGING', nombre: 'En staging', tono: 'info' };
    if (c.tClose && c.tClose <= T) return { id: 'CERRADO', nombre: 'Cerrado', tono: 'info' };
    return { id: 'ABIERTO', nombre: 'Abierto', tono: 'warn' };
  };
  P.filaCont = function (c, T) {
    const e = this.estadoCont(c, T);
    const s = this.salidas[c.sal];
    const r = this.rutas[c.ruta];
    const v = this.vehiculos[s.vehiculo];
    let n = 0;
    if (!c.tClose || c.tClose > T) { for (const pi of c.pk) if (this.paquetes[pi].tCon <= T) n++; for (const h of c.hijos) if (this.conts[h].tClose && this.conts[h].tClose <= T) n += this.conts[h].n; }
    else n = c.n;
    return { id: c.id, tipo: { J: 'Jaula', S: 'Saca', P: 'Palé' }[c.tipo], sscc: c.sscc, ruta: r.id, destino: r.nombre, salida: s.codigo, salidaId: s.id, hora: s.tProg, estado: e ? e.id : 'FUTURO', estadoNombre: e ? e.nombre : '—', tono: e ? e.tono : 'idle',
      paquetes: n, sacas: c.hijos.length, abierto: c.tOpen, cerrado: c.tClose && c.tClose <= T ? c.tClose : 0, ubicacion: e && e.id === 'CARGADO' ? 'Vehículo ' + (v ? v.matricula : '') : e && e.id === 'STAGING' ? 'Carril ' + r.carril : e && e.id === 'EN_JAULA' ? this.conts[c.padre].id : e && e.id === 'SALIDO' ? 'En ruta' : 'Salida ' + r.salidaSorter,
      padre: c.padre >= 0 ? this.conts[c.padre].id : null, quedo: !!c.quedo, peso: Math.round(U.sum(c.pk, (pi) => this.paquetes[pi].peso) + U.sum(c.hijos, (h) => U.sum(this.conts[h].pk, (pi) => this.paquetes[pi].peso)) + (c.tipo === 'J' ? 38 : c.tipo === 'P' ? 22 : 0.4)) };
  };
  P.contenedores = function (q, T) {
    let l = this.conts.filter((c) => c.tOpen <= T && c.tOpen > T - (q.horas ? +q.horas : 18) * HOUR);
    if (q.tipo) l = l.filter((c) => c.tipo === q.tipo);
    if (q.q) { const t = q.q.toUpperCase(); l = l.filter((c) => c.id.includes(t) || c.sscc.includes(t) || this.rutas[c.ruta].id.includes(t)); }
    let filas = l.map((c) => this.filaCont(c, T));
    if (q.estado) filas = filas.filter((f) => f.estado === q.estado);
    filas.sort((a, b) => b.abierto - a.abierto);
    const porEstado = {};
    for (const f of filas) porEstado[f.estado] = (porEstado[f.estado] || 0) + 1;
    const size = +q.size || 60, page = +q.page || 0;
    const balance = { jaulasEnCentro: l.filter((c) => c.tipo === 'J' && !(c.tCar && c.tCar <= T)).length, jaulasSalidas: l.filter((c) => c.tipo === 'J' && c.tCar && c.tCar <= T).length };
    return { total: filas.length, items: filas.slice(page * size, page * size + size), porEstado, balance };
  };
  P.fichaCont = function (id, T) {
    const c = this.conts.find((x) => x.id === id || x.sscc === id);
    if (!c) return null;
    const f = this.filaCont(c, T);
    const s = this.salidas[c.sal];
    const v = this.vehiculos[s.vehiculo];
    // árbol: vehículo → jaula → sacas → paquetes
    const nodo = (x) => ({
      id: x.id, tipo: { J: 'Jaula', S: 'Saca', P: 'Palé' }[x.tipo], n: x.n,
      hijos: x.hijos.filter((h) => this.conts[h].tOpen <= T).map((h) => nodo(this.conts[h])),
      paquetes: x.pk.filter((pi) => this.paquetes[pi].tCon <= T).slice(0, 60).map((pi) => { const p = this.paquetes[pi]; return { id: this.idPaq(p), peso: p.peso, express: !!D.SERVICIOS[p.srv].express, manip: this.manipulacion(p) }; }),
      masPaquetes: Math.max(0, x.pk.filter((pi) => this.paquetes[pi].tCon <= T).length - 60)
    });
    const raiz = c.padre >= 0 ? this.conts[c.padre] : c;
    const cargado = raiz.tCar && raiz.tCar <= T;
    const arbol = { id: cargado && v ? v.matricula : s.codigo, tipo: cargado ? 'Vehículo' : 'Salida', salida: s.codigo, hijos: [nodo(raiz)] };
    const ev = [{ t: c.tOpen, nombre: 'Abierto en la salida ' + this.rutas[c.ruta].salidaSorter + ' · SSCC ' + c.sscc }];
    if (c.tClose && c.tClose <= T) ev.push({ t: c.tClose, nombre: c.padre >= 0 ? 'Cerrado y metido en ' + this.conts[c.padre].id : 'Cerrado · etiqueta SSCC impresa' });
    if (c.tStg && c.tStg <= T) ev.push({ t: c.tStg, nombre: 'Movido a carril ' + this.rutas[c.ruta].carril });
    if (c.quedo) ev.push({ t: c.tStg + MIN, nombre: 'Se queda en tierra: pasa a ' + s.codigo, tono: 'warn' });
    if (c.tCar && c.tCar <= T) ev.push({ t: c.tCar, nombre: 'Cargado en ' + (v ? v.matricula : '') });
    if (s.tSal && s.tSal <= T && c.tCar) ev.push({ t: s.tSal, nombre: 'Salida del vehículo · ' + s.codigo });
    return Object.assign(f, { arbol, eventos: ev.sort((a, b) => b.t - a.t), vehiculo: v ? v.matricula : '' });
  };

  /* ---------------- rutas y vehículos ---------------- */
  P.rutasLista = function (T) {
    return this.rutas.map((r) => {
      const hoy = U.startOfDay(T);
      const sal = r.salidas.map((i) => this.salidas[i]).filter((s) => s.tProg >= hoy && s.tProg < hoy + DAY);
      const prox = r.salidas.map((i) => this.salidas[i]).find((s) => !(s.tSal && s.tSal <= T) && s.tProg > T - 30 * MIN);
      const pe = prox ? this.salidaEstado(prox, T) : null;
      const v = prox ? this.vehiculos[prox.vehiculo] : null;
      return { id: r.id, tipo: r.tipo, destino: r.nombre, zona: r.tipo === 'reparto' ? r.cps.slice(0, 4).join(', ') + (r.cps.length > 4 ? '…' : '') : 'Red · ' + D.NODOS[r.dest].cp + 'xxx',
        salidasHoy: sal.length, horas: sal.map((s) => U.hhmm(s.tProg)).join(' · '), vehiculoTipo: r.vehiculoTipo, cap: r.cap, carril: r.carril, salidaSorter: r.salidaSorter,
        proxima: prox ? { id: prox.id, codigo: prox.codigo, hora: prox.tProg, vehiculo: v ? v.matricula : '', asignados: pe.prev, cargados: pe.carg, pendientes: pe.pend, riesgo: pe.riesgo, conductor: prox.conductor } : null,
        paquetesHoy: U.sum(sal, (s) => this.salidaCuenta(s, T).prev) };
    });
  };
  P.estadoVehiculo = function (v, T) {
    const ov = this.extra.vehiculosOv[v.i];
    if (ov && ov.estado && T >= ov.t) return { id: ov.estado, tono: { Disponible: 'ok', Averiado: 'bad', 'Fuera de servicio': 'idle' }[ov.estado] || 'info', motivo: ov.motivo };
    if (v.taller) return { id: 'Fuera de servicio', tono: 'idle', motivo: 'Mantenimiento programado' };
    const sal = v.propio ? this.rutas[v.ruta] ? this.rutas[v.ruta].salidas.map((i) => this.salidas[i]) : [] : [this.salidas[v.salida]];
    for (const s of sal) {
      if (!s) continue;
      if (s.averia && T >= s.tProg - 35 * MIN && T < s.tProg + s.averia.min * MIN) return { id: 'Averiado', tono: 'bad', motivo: s.averia.causa, salida: s };
      const ini = s.tipo === 'arrastre' ? s.tDock : s.tProg - 50 * MIN;
      if (T >= ini && !(s.tSal && T >= s.tSal)) return { id: 'Cargando', tono: 'warn', salida: s };
      const vuelta = s.tSal ? s.tSal + (s.tipo === 'arrastre' ? 30 * HOUR : s.ola === 'mañana' ? 5.5 * HOUR : 4 * HOUR) : 0;
      if (s.tSal && T >= s.tSal && T < vuelta) return { id: 'En ruta', tono: 'info', salida: s };
    }
    return { id: v.propio ? 'Disponible' : 'Esperando carga', tono: 'ok' };
  };
  P.vehiculosLista = function (q, T) {
    const dia = U.startOfDay(T);
    let l = this.vehiculos.filter((v) => v.propio || (this.salidas[v.salida] && Math.abs(this.salidas[v.salida].tProg - T) < 20 * HOUR));
    const filas = l.map((v) => {
      const e = this.estadoVehiculo(v, T);
      const sal = v.propio ? (this.rutas[v.ruta] ? this.rutas[v.ruta].salidas.map((i) => this.salidas[i]) : []) : [this.salidas[v.salida]];
      const ult = sal.filter((s) => s && s.tSal && s.tSal <= T).sort((a, b) => b.tSal - a.tSal)[0];
      return { id: v.matricula, i: v.i, matricula: v.matricula, tipo: v.tipo, cap: v.cap, pesoMax: v.pesoMax, vol: v.vol, empresa: v.empresa, propio: v.propio, estado: e.id, tono: e.tono, motivo: e.motivo || '',
        conductor: v.conductor, ruta: v.ruta >= 0 ? this.rutas[v.ruta].id : '—', rutaActual: e.salida ? e.salida.codigo : '', ultimaSalida: ult ? ult.tSal : 0 };
    });
    let out = filas;
    if (q.estado) out = out.filter((f) => f.estado === q.estado);
    if (q.tipo) out = out.filter((f) => f.tipo === q.tipo);
    if (q.q) { const t = U.normaliza(q.q); out = out.filter((f) => U.normaliza(f.matricula + ' ' + f.conductor + ' ' + f.ruta + ' ' + f.empresa).includes(t)); }
    const porEstado = {};
    for (const f of filas) porEstado[f.estado] = (porEstado[f.estado] || 0) + 1;
    return { items: out, total: out.length, porEstado };
  };

  /* Viajes de camiones (arrastres de entrada y de salida) */
  P.viajes = function (q, T) {
    const dia = q.dia ? U.fromDayKey(q.dia) : U.startOfDay(T);
    const ent = this.camiones.filter((c) => c.lh && c.tLleg >= dia && c.tLleg < dia + DAY && c.tPre <= T).map((c) => {
      const f = this.filaCamion(c, T);
      return { sentido: 'Entrada', id: c.id, matricula: c.matricula, transportista: c.transportista, origenDestino: c.origenNombre, hora: c.tETA, real: f.llegada, estado: f.estadoNombre, tono: f.tono, paquetes: c.previstos, muelle: f.muelle, precinto: c.precinto, ref: { tipo: 'camion', id: c.id } };
    });
    const sal = this.salidas.filter((s) => s.tipo === 'arrastre' && s.tProg >= dia && s.tProg < dia + DAY).map((s) => {
      const f = this.filaSalida(s, T);
      return { sentido: 'Salida', id: s.codigo, matricula: f.vehiculo, transportista: (this.vehiculos[s.vehiculo] || {}).empresa, origenDestino: f.destino, hora: s.tProg, real: f.real, estado: f.estado, tono: f.tono, paquetes: f.previstos, muelle: f.muelle, precinto: s.precinto, ref: { tipo: 'salida', id: s.id } };
    });
    let l = ent.concat(sal);
    if (q.sentido) l = l.filter((x) => x.sentido === q.sentido);
    l.sort((a, b) => a.hora - b.hora);
    return { items: l, total: l.length };
  };

  /* Plan de muelles (diagrama de Gantt de un día) */
  P.planMuelles = function (q, T) {
    const dia = q.dia ? U.fromDayKey(q.dia) : U.startOfDay(T);
    const fin = dia + DAY;
    const filas = this.muellesEntrada.map((m) => ({ id: m.id, tipo: 'entrada', bloques: [] })).concat(this.muellesSalida.map((m) => ({ id: m.id, tipo: 'salida', bloques: [] })));
    for (const c of this.camiones) {
      if (c.tOut < dia || c.tMuelle > fin) continue;
      filas[c.muelle].bloques.push({ ini: c.tMuelle, fin: c.tOut, etiqueta: c.id + ' · ' + c.origenNombre, tipo: c.lh ? 'arrastre' : 'recogida', ref: { tipo: 'camion', id: c.id }, previsto: c.tMuelle > T });
    }
    for (const s of this.salidas) {
      if (s.tipo !== 'arrastre') continue;
      const ff = s.tSal || s.tProg + 10 * MIN;
      if (ff < dia || s.tDock > fin) continue;
      filas[this.muellesEntrada.length + s.muelle].bloques.push({ ini: s.tDock, fin: ff, etiqueta: s.codigo, tipo: 'salida', ref: { tipo: 'salida', id: s.id }, previsto: s.tDock > T });
    }
    for (const m of this.muellesEntrada) for (const [b0, b1] of m.bloqueos) if (b1 > dia && b0 < fin) filas[m.i].bloques.push({ ini: b0, fin: b1, etiqueta: 'Bloqueado', tipo: 'bloqueo' });
    return { dia, filas, ahora: T };
  };

  /* ---------------- búsqueda global ---------------- */
  P.buscar = function (q, T) {
    const t = String(q || '').trim();
    if (!t) return { grupos: [] };
    const nq = U.normaliza(t);
    const g = [];
    const push = (tipo, items) => { if (items.length) g.push({ tipo, items: items.slice(0, 6) }); };
    const p = this.buscarPaquete(t.replace(/\s/g, ''));
    if (p) push('Paquetes', [{ tipo: 'paquete', id: this.idPaq(p), titulo: this.idPaq(p), sub: this.trk(p) + ' · ' + this.filaPaquete(p, T).estadoNombre + ' · ' + this.ubicacion(p, T) }]);
    else if (/^\d{3,}$/.test(t) && t.length >= 5) {
      const l = [];
      for (const x of this.paquetes) { if (String(this.baseNum + x.i).includes(t)) { l.push(x); if (l.length > 5) break; } }
      push('Paquetes', l.map((x) => ({ tipo: 'paquete', id: this.idPaq(x), titulo: this.idPaq(x), sub: this.filaPaquete(x, T).estadoNombre })));
    }
    const cam = this.camiones.filter((c) => c.tPre <= T && (c.id === t.replace(/^cami[oó]n\s*/i, '') || U.normaliza(c.matricula).replace(/\s/g, '').includes(nq.replace(/\s/g, ''))));
    push('Camiones', cam.slice(-6).reverse().map((c) => ({ tipo: 'camion', id: c.id, titulo: 'Camión ' + c.id + ' · ' + c.matricula, sub: c.origenNombre + ' · ' + this.filaCamion(c, T).estadoNombre })));
    const sal = this.salidas.filter((s) => s.tProg > T - DAY && s.tProg < T + DAY && (U.normaliza(s.codigo).includes(nq.replace(/^ruta\s*/, '')) || U.normaliza((this.vehiculos[s.vehiculo] || {}).matricula || '').replace(/\s/g, '').includes(nq.replace(/\s/g, ''))));
    push('Salidas y rutas', sal.slice(0, 6).map((s) => ({ tipo: 'salida', id: s.id, titulo: s.codigo + ' · ' + U.hhmm(s.tProg), sub: this.rutas[s.ruta].nombre + ' · ' + this.salidaEstado(s, T).estado })));
    const ct = /^[jsp]-?\d+/i.test(t) || /^0\d{17}$/.test(t) ? this.conts.filter((c) => c.tOpen <= T && (c.id === t.toUpperCase().replace(/^([JSP])(\d)/, '$1-$2') || c.sscc === t)) : [];
    push('Contenedores', ct.map((c) => ({ tipo: 'contenedor', id: c.id, titulo: { J: 'Jaula ', S: 'Saca ', P: 'Palé ' }[c.tipo] + c.id, sub: this.rutas[c.ruta].id + ' · ' + this.filaCont(c, T).estadoNombre })));
    const mm = nq.match(/^(muelle\s*)?m?(\d{1,2})$/);
    if (mm && (mm[1] || /^m\d/.test(nq))) { const id = 'M' + U.p2(+mm[2]); const m = this.muellesEntrada.concat(this.muellesSalida).find((x) => x.id === id); if (m) push('Muelles', [{ tipo: 'muelle', id, titulo: 'Muelle ' + id, sub: (m.tipo === 'entrada' ? 'Entrada' : 'Salida') + ' · ' + this.muelleEstado(m, T).estado }]); }
    const pers = nq.length >= 3 ? this.personal.filter((x) => U.normaliza(x.nombre + ' ' + x.apellidos + ' ' + x.usuario + ' ' + x.emp).includes(nq.replace(/^operari[oa]\s*/, ''))) : [];
    push('Personal', pers.map((x) => ({ tipo: 'usuario', id: x.emp, titulo: x.nombre + ' ' + x.apellidos, sub: D.ROL[x.rol].nombre + ' · turno ' + D.TURNOS.find((tt) => tt.id === x.turno).nombre.toLowerCase() + ' · ' + (CIM.ia.ZONA_NOMBRE[x.zona] || x.zona) })));
    const inc = /^inc-?\d+/i.test(t) ? this.incidencias.filter((i) => i.id === t.toUpperCase().replace(/^INC(\d)/, 'INC-$1') && i.t <= T) : [];
    push('Incidencias', inc.map((i) => ({ tipo: 'incidencia', id: i.id, titulo: i.id + ' · ' + D.TIPO_INC[i.tipo].nombre, sub: this.filaIncidencia(i, T).estado })));
    const rutas = this.rutas.filter((r) => U.normaliza(r.id + ' ' + r.nombre).includes(nq.replace(/^ruta\s*/, '')) && nq.length >= 2);
    if (!sal.length) push('Rutas', rutas.map((r) => ({ tipo: 'ruta', id: r.id, titulo: 'Ruta ' + r.id, sub: r.nombre })));
    return { grupos: g };
  };

  /* ---------------- eventos recientes (registro en vivo) ---------------- */
  const HITO_EV = [['tRec', 'RECEIVE', 2], ['tInd', 'SCAN', 3], ['tCls', 'SORT', 4], ['tCon', 'CONTAINER', 5], ['tStg', 'MOVE', 6], ['tCar', 'LOAD', 7], ['tSal', 'DISPATCH', 8]];
  P.eventos = function (T, n = 30) {
    const x = this.idx();
    const SH = CIM.estado.SH, ub = CIM.estado.ub;
    const lim = (x.sec(T) + 1) * SH - 1;
    const pos = HITO_EV.map(([h]) => ub(x.hit[h], lim) - 1);
    const out = [];
    while (out.length < n) {
      let best = -1, bk = -1;
      for (let k = 0; k < HITO_EV.length; k++) { const a = x.hit[HITO_EV[k][0]]; if (pos[k] >= 0 && a[pos[k]] > bk) { bk = a[pos[k]]; best = k; } }
      if (best < 0) break;
      pos[best]--;
      const i = bk % SH;
      const p = this.paquetes[i];
      const [h, ev, etapa] = HITO_EV[best];
      const t = p[h];
      const r = this.rutas[p.ruta];
      const sl = p.sal >= 0 ? this.salidas[p.sal] : null;
      const c = this.camiones[p.cam];
      const a = etapa <= 7 ? this.actor(p.i, etapa, t) : -1;
      const lugar = { RECEIVE: 'Muelle ' + this.muellesEntrada[c.muelle].id, SCAN: 'Línea ' + (1 + (p.i % this.cfg.lineasInduccion)), SORT: 'Salida ' + r.salidaSorter + ' · ' + r.dest,
        CONTAINER: p.cont >= 0 ? this.conts[p.cont].id : '', MOVE: 'Carril ' + r.carril, LOAD: sl ? (this.vehiculos[sl.vehiculo] || {}).matricula : '', DISPATCH: sl ? sl.codigo : '' }[ev];
      out.push({ t, codigo: D.EVENTOS[ev].codigo, corto: { RECEIVE: 'RECEIVED', SCAN: 'SCAN', SORT: 'SORTED', CONTAINER: 'CONTAINER', MOVE: 'MOVED', LOAD: 'LOADED', DISPATCH: 'DISPATCHED' }[ev], paquete: this.idPaq(p), lugar, actor: a >= 0 ? this.personal[a].emp : '' });
    }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
