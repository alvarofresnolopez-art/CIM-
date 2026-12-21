/* =====================================================================
   08-consultas2.js — inicio, tareas, incidencias, alertas, personal,
   analítica, configuración, auditoría, terminal y red de centros.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos, M = CIM.motor, H = CIM.historico;
  const { MIN, HOUR, DAY } = U;
  const ST = M.ST;
  const P = M.Mundo.prototype;
  const ZN = () => CIM.ia.ZONA_NOMBRE;

  /* ---------------- inicio (torre de control) ---------------- */
  P.inicio = function (T) {
    const E = this.E;
    const dia = U.startOfDay(T);
    const tr = this.turnoEn(T);
    const serie = (h) => { const out = []; for (let k = 11; k >= 0; k--) { const b = Math.floor(T / HOUR) * HOUR - k * HOUR; out.push(this.hitos(h, b, Math.min(b + HOUR, T))); } return out; };
    const recT = this.hitos('tRec', tr.ini, T), recD = this.hitos('tRec', dia, T);
    const planT = Math.round(this.previstoRecepcion(tr.ini, T));
    const clsT = this.hitos('tCls', tr.ini, T), clsD = this.hitos('tCls', dia, T);
    const carT = this.hitos('tCar', tr.ini, T), carD = this.hitos('tCar', dia, T);
    const pend = [E.EN_PATIO, E.RECIBIDO, E.INDUCIDO, E.CLASIFICADO, E.EN_CONTENEDOR, E.EN_STAGING, E.EN_INCIDENCIA].reduce((a, s) => a + this.enEstado(s, T), 0);
    const pendHace = [E.EN_PATIO, E.RECIBIDO, E.INDUCIDO, E.CLASIFICADO, E.EN_CONTENEDOR, E.EN_STAGING, E.EN_INCIDENCIA].reduce((a, s) => a + this.enEstado(s, T - HOUR), 0);
    const incAb = this._incAbiertas(T).filter((i) => !i.auto);
    const ritmo = this.hitos('tCls', T - HOUR, T);
    const obj = Math.round(this._capInd(T) * 60 * 0.85);
    const al = this.alertasEn(T).filter((a) => a.activa);
    const cls = this.clasificacion(T);
    const prevDia = Math.round(this.previstoRecepcion(dia, dia + DAY) / 10) * 10;
    // ritmo por hora del día: real frente a plan
    const horas = [];
    for (let h = 0; h < 24; h++) {
      const a = dia + h * HOUR;
      const plan = Math.round(this.previstoRecepcion(a, a + HOUR));
      horas.push({ h, plan, real: a <= T ? this.hitos('tRec', a, Math.min(a + HOUR, T)) : null, clasificados: a <= T ? this.hitos('tCls', a, Math.min(a + HOUR, T)) : null, parcial: a + HOUR > T && a <= T });
    }
    return {
      t: T, turno: tr, centro: { id: this.centroId, nombre: this.cfg.nombre, ciudad: this.cfg.ciudad },
      kpis: {
        recibidos: { turno: recT, dia: recD, plan: planT, delta: planT ? Math.round(100 * (recT / planT - 1)) : 0, serie: serie('tRec'), previstoDia: prevDia },
        clasificados: { turno: clsT, dia: clsD, serie: serie('tCls'), lectura: cls.kpis.lectura },
        cargados: { turno: carT, dia: carD, serie: serie('tCar'), salidos: this.hitos('tSal', dia, T) },
        pendientes: { n: pend, hace1h: pendHace, delta: pend - pendHace },
        incidencias: { abiertas: incAb.length, criticas: incAb.filter((i) => i.prioridad === 'Crítica').length, hoy: this.incidencias.filter((i) => i.t >= dia && i.t <= T && !i.auto).length },
        ritmo: { n: ritmo, objetivo: obj, pct: obj ? Math.round(100 * ritmo / obj) : 0, serie: serie('tCls') },
        alertas: { criticas: al.filter((a) => a.sev === 'critica').length, total: al.length }
      },
      flujo: this.flujo(T), horas, proximasSalidas: this.salidasLista({ proximas: '1', n: 7 }, T).items,
      muelles: this.muellesEntrada.concat(this.muellesSalida).map((m) => this.filaMuelle(m, T)), alertas: al.slice(0, 8),
      ia: this.ia(T), personal: this.personalTurno(T), carga: this.cargaZonas(T), eventos: this.eventos(T, 12)
    };
  };

  /* ---------------- tareas ---------------- */
  const SLA_INC = { 'Crítica': 15, Alta: 30, Media: 60, Baja: 120 };
  P.tareas = function (T, opts = {}) {
    const desde = T - (opts.horas || 10) * HOUR, hasta = T + 3 * HOUR;
    const out = [];
    const act = (seed, etapa, t) => this.actor(seed, etapa, t);
    const ov = this.extra.tareasOv;
    const estadoTiempo = (ini, fin) => (T < ini ? 'Pendiente' : T < fin ? 'En curso' : 'Completada');
    // descargas
    for (const c of this._camionesRango(desde, hasta)) {
      if (c.tPre > T) continue;
      const r1 = act(c.i * 13 + 1, 2, c.tIni), r2 = act(c.i * 13 + 5, 2, c.tIni);
      out.push({ id: 'T-D-' + c.id, tipo: 'Descarga', titulo: 'Descargar camión ' + c.id + ' (' + c.origenNombre + ')', zona: 'RCP', ubicacion: 'Muelle ' + this.muellesEntrada[c.muelle].id,
        prioridad: (c.tMuelle - c.tLleg > 20 * MIN) ? 'Alta' : c.lh ? 'Media' : 'Baja', estado: estadoTiempo(c.tIni, c.tFin), creada: c.tLleg, inicio: c.tIni, limite: c.tFin, estimado: Math.round((c.tFin - c.tIni) / MIN),
        responsables: [r1, r2].filter((x) => x >= 0), instrucciones: 'Comprobar el precinto ' + c.precinto + ' contra el manifiesto, descargar y escanear ' + U.fmtN(c.previstos) + ' paquetes. Separar los dañados con foto.',
        evidencia: 'Foto del precinto', dependencia: 'Camión atracado en el muelle', origen: 'Sistema', ref: { tipo: 'camion', id: c.id } });
    }
    // movimientos de jaulas a staging
    for (const c of this.conts) {
      if (c.padre >= 0 || !c.tClose || c.tClose < desde || c.tClose > T) continue;
      const r = this.rutas[c.ruta];
      const s = this.salidas[c.sal];
      out.push({ id: 'T-J-' + c.id, tipo: 'Movimiento', titulo: 'Mover ' + (c.tipo === 'P' ? 'palé ' : 'jaula ') + c.id + ' a carril ' + r.carril, zona: 'CON', ubicacion: 'Salida ' + r.salidaSorter,
        prioridad: s.tProg - T < HOUR ? 'Alta' : 'Media', estado: estadoTiempo(c.tClose + 90000, c.tStg), creada: c.tClose, inicio: c.tClose + 90000, limite: c.tStg + 5 * MIN, estimado: 6,
        responsables: [act(c.i * 7 + 2, 5, c.tClose)].filter((x) => x >= 0), instrucciones: 'Llevar ' + (c.tipo === 'P' ? 'el palé' : 'la jaula') + ' (' + c.n + ' paquetes) al carril ' + r.carril + ' de ' + r.id + ' y escanear la etiqueta SSCC al dejarla.',
        evidencia: 'Escaneo SSCC', dependencia: 'Contenedor cerrado', origen: 'Sistema', ref: { tipo: 'contenedor', id: c.id } });
    }
    // cargas
    for (const s of this._salidasCerca(T)) {
      const ini = s.tipo === 'arrastre' ? s.tDock : s.tProg - 45 * MIN;
      const fin = s.tSal || s.tProg;
      if (fin < desde || ini > hasta) continue;
      const e = this.salidaEstado(s, T);
      const v = this.vehiculos[s.vehiculo];
      out.push({ id: 'T-C-' + s.id, tipo: 'Carga', titulo: 'Cargar ' + (v ? v.matricula : '') + ' · ' + s.codigo, zona: 'EXP', ubicacion: s.tipo === 'arrastre' ? 'Muelle ' + this.muellesSalida[s.muelle].id : 'Playa ' + s.posicion,
        prioridad: e.riesgo && e.riesgo.prob >= 60 ? 'Crítica' : e.riesgo && e.riesgo.prob >= 35 ? 'Alta' : 'Media', estado: estadoTiempo(ini, fin), creada: ini - 30 * MIN, inicio: ini, limite: s.tProg,
        estimado: Math.round((s.tipo === 'arrastre' ? 50 : 30)), responsables: [act(s.i * 11 + 3, 7, ini), act(s.i * 11 + 9, 7, ini)].filter((x) => x >= 0),
        instrucciones: s.tipo === 'reparto' ? 'Cargar en orden inverso al reparto (las últimas paradas primero) y confirmar con el conductor.' : 'Cargar las jaulas en orden, sujetarlas con barras y colocar el precinto ' + s.precinto + '.',
        evidencia: s.precinto ? 'Foto del precinto' : 'Firma del conductor', dependencia: 'Vehículo en muelle', origen: 'Sistema', ref: { tipo: 'salida', id: s.id } });
    }
    // incidencias
    for (const inc of this.incidencias) {
      if (inc.auto || inc.t > T || inc.t < desde) continue;
      const fi = this.filaIncidencia(inc, T);
      out.push({ id: 'T-I-' + inc.id, tipo: 'Incidencia', titulo: 'Resolver ' + fi.tipoNombre.toLowerCase() + (fi.paquete ? ' · ' + fi.paquete : fi.camion ? ' · camión ' + fi.camion : ''), zona: inc.zona, ubicacion: ZN()[inc.zona] || inc.zona,
        prioridad: inc.prioridad, estado: fi.resuelta ? 'Completada' : T - inc.t < 3 * MIN ? 'Pendiente' : 'En curso', creada: inc.t, inicio: inc.t + 3 * MIN, limite: inc.t + SLA_INC[inc.prioridad] * MIN,
        estimado: SLA_INC[inc.prioridad], responsables: inc.asignado >= 0 ? [inc.asignado] : [], instrucciones: D.TIPO_INC[inc.tipo].pasos.join(' → '),
        evidencia: inc.fotos ? 'Foto obligatoria' : '', dependencia: '', origen: 'Sistema', ref: { tipo: 'incidencia', id: inc.id } });
    }
    // tareas periódicas del turno
    for (let ini = this.turnoEn(desde).ini; ini <= hasta; ini += 8 * HOUR) {
      const tr = this.turnoEn(ini + MIN);
      const sup = act(ini / 1000 | 0, 9, ini + 2 * HOUR);
      out.push({ id: 'T-R-' + ini, tipo: 'Control', titulo: 'Recuento de custodia · ' + tr.nombre.toLowerCase(), zona: 'CUS', ubicacion: 'Custodia', prioridad: 'Media', estado: estadoTiempo(ini + 2 * HOUR, ini + 2.5 * HOUR),
        creada: ini, inicio: ini + 2 * HOUR, limite: ini + 2.5 * HOUR, estimado: 30, responsables: [sup].filter((x) => x >= 0), instrucciones: 'Contar los paquetes de cada estantería y comparar con el sistema. Avisar de cualquier diferencia.', evidencia: 'Recuento firmado', dependencia: '', origen: 'Sistema', ref: { tipo: 'vista', id: 'paq-db' } });
      out.push({ id: 'T-B-' + ini, tipo: 'Control', titulo: 'Barrido de fin de turno · consolidación', zona: 'CON', ubicacion: 'Salidas del sorter', prioridad: 'Media', estado: estadoTiempo(ini + 7.3 * HOUR, ini + 7.8 * HOUR),
        creada: ini, inicio: ini + 7.3 * HOUR, limite: ini + 7.8 * HOUR, estimado: 25, responsables: [act(ini / 1000 + 7 | 0, 5, ini + 7 * HOUR)].filter((x) => x >= 0), instrucciones: 'Localizar los paquetes escaneados sin estado final (ni cargados ni ubicados) antes del relevo.', evidencia: 'Lista de barrido', dependencia: '', origen: 'Sistema' });
    }
    // tareas creadas a mano o propuestas por la IA
    for (const t of this.extra.tareas) if (t.creada <= T) out.push(Object.assign({}, t, { estado: t.estado }));
    // cambios hechos por usuarios
    for (const t of out) {
      const o = ov[t.id];
      if (!o) continue;
      if (o.estado && o.t <= T) { t.estado = o.estado; t.bloqueoPor = o.estado === 'Bloqueada' ? o.u : ''; }
      if (o.responsables) t.responsables = o.responsables;
      if (o.prioridad) t.prioridad = o.prioridad;
      if (o.notas) t.notas = o.notas;
    }
    for (const t of out) {
      t.responsablesNombres = (t.responsables || []).map((i) => this.nombreActor(i, true));
      t.vencida = t.estado !== 'Completada' && t.estado !== 'Cancelada' && t.limite && t.limite < T;
    }
    return out;
  };
  P._camionesRango = function (a, b) { return this.camiones.filter((c) => c.tFin >= a && c.tMuelle <= b); };
  P.tareasLista = function (q, T) {
    let l = this.tareas(T);
    if (q.usuario !== undefined && q.usuario !== '') { const u = +q.usuario; l = l.filter((t) => (t.responsables || []).includes(u)); }
    if (q.estado === 'abiertas') l = l.filter((t) => t.estado !== 'Completada' && t.estado !== 'Cancelada');
    else if (q.estado) l = l.filter((t) => t.estado === q.estado);
    if (q.tipo) l = l.filter((t) => t.tipo === q.tipo);
    if (q.origen) l = l.filter((t) => t.origen === q.origen);
    if (q.zona) l = l.filter((t) => t.zona === q.zona);
    if (q.q) { const n = U.normaliza(q.q); l = l.filter((t) => U.normaliza(t.titulo + ' ' + t.ubicacion + ' ' + (t.responsablesNombres || []).join(' ')).includes(n)); }
    const po = { 'Crítica': 0, Alta: 1, Media: 2, Baja: 3 }, eo = { 'En curso': 0, Pendiente: 1, Bloqueada: 2, Completada: 3, Cancelada: 4 };
    l.sort((a, b) => eo[a.estado] - eo[b.estado] || po[a.prioridad] - po[b.prioridad] || (a.limite || 0) - (b.limite || 0));
    const todas = this.tareas(T);
    const resumen = { pendientes: todas.filter((t) => t.estado === 'Pendiente').length, enCurso: todas.filter((t) => t.estado === 'En curso').length,
      vencidas: todas.filter((t) => t.vencida).length, completadasTurno: todas.filter((t) => t.estado === 'Completada' && t.limite >= this.turnoEn(T).ini).length, ia: todas.filter((t) => t.origen === 'IA').length };
    const size = +q.size || 80;
    return { total: l.length, items: l.slice(0, size), resumen };
  };
  /* Planificación: personas necesarias por zona y hora frente a presentes */
  P.planPersonal = function (T) {
    const dia = U.startOfDay(T);
    const zonas = ['RCP', 'IND', 'CLS', 'CON', 'EXP'];
    const filas = zonas.map((z) => ({ zona: z, nombre: ZN()[z], horas: [] }));
    for (let h = 0; h < 24; h++) {
      const a = dia + h * HOUR;
      const tr = this.turnoEn(a + MIN);
      for (const f of filas) {
        const dem = this.hitos(CIM.ia.PROD_STD[f.zona] ? { RCP: 'tRec', IND: 'tInd', CLS: 'tCls', CON: 'tCon', EXP: 'tCar' }[f.zona] : 'tRec', a, a + HOUR);
        const nec = Math.max(1, Math.ceil(dem / CIM.ia.PROD_STD[f.zona]));
        const pres = this.personal.filter((p) => p.rol === 'OPERARIO' && p.turno === tr.id && this._zonaActual(p, a) === f.zona && this.presente(p, U.startOfDay(tr.ini + HOUR))).length;
        f.horas.push({ h, necesarios: nec, presentes: pres, demanda: dem });
      }
    }
    return { dia, filas, ahora: U.lp(T).hh };
  };

  /* ---------------- incidencias ---------------- */
  const CAUSAS = {
    ETQ: ['Etiqueta mojada en el transporte', 'Reetiquetado y vinculado a la etiqueta original'], SIN: ['El cliente no envió los datos del envío', 'Datos completados por atención al cliente'],
    DAN: ['Golpe durante el transporte desde el origen', 'Reembalado; contenido revisado sin daños'], PES: ['Peso declarado por el cliente inferior al real', 'Diferencia registrada para facturación'],
    DES: ['Código postal mal asignado en origen', 'Reencaminado a su destino correcto'], SOB: ['Paquete no incluido en la prealerta', 'Datos recibidos del centro de origen'],
    FAL: ['Paquetes no cargados en el centro de origen', 'Discrepancia comunicada al centro de origen'], DUP: ['Etiqueta impresa dos veces por el cliente', 'Duplicado reetiquetado'],
    PER: ['Sin escaneo desde la consolidación', 'Localizado en el barrido de la zona'], CLA: ['Paquete desviado a una salida contigua', 'Reclasificado a su salida'],
    ADR: ['Baterías de litio sin declarar', 'Aislado en zona ADR y declarado por el remitente'], VEH: ['Avería mecánica', 'Vehículo de sustitución y trasvase'],
    MUE: ['Avería en el muelle', 'Reparado por mantenimiento'], CIN: ['Atasco en la cinta', 'Desatascado y línea reiniciada'], RET: ['Tráfico en la autopista', 'Muelle replanificado'],
    SAT: ['Pico de volumen', 'Carril de desbordamiento abierto']
  };
  P.filaIncidencia = function (inc, T) {
    const ov = inc.ov || {};
    const tRes = this._tResInc(inc);
    const resuelta = !!(tRes && tRes <= T);
    let estado;
    if (ov.estado && ov.estadoT <= T && !resuelta) estado = ov.estado;
    else if (resuelta) estado = ov.cerrada ? 'Cerrada' : 'Resuelta';
    else if (T - inc.t < 4 * MIN) estado = 'Abierta';
    else estado = ['PER', 'FAL', 'SIN', 'ADR'].includes(inc.tipo) ? 'Investigando' : 'En curso';
    const p = inc.paquete >= 0 ? this.paquetes[inc.paquete] : null;
    const ca = CAUSAS[inc.tipo] || ['', ''];
    return {
      id: inc.id, tipo: inc.tipo, tipoNombre: D.TIPO_INC[inc.tipo].nombre, prioridad: ov.prioridad || inc.prioridad, estado, resuelta, t: inc.t, tRes: resuelta ? tRes : 0, edad: (resuelta ? tRes : T) - inc.t,
      paquete: p ? this.idPaq(p) : null, camion: inc.camion >= 0 ? this.camiones[inc.camion].id : p ? this.camiones[p.cam].id : null, salida: inc.salida >= 0 ? this.salidas[inc.salida].codigo : null,
      salidaId: inc.salida >= 0 ? this.salidas[inc.salida].id : null, zona: inc.zona, zonaNombre: ZN()[inc.zona] || inc.zona, reporta: this.nombreActor(inc.reporta) || 'Sistema',
      asignado: ov.asignado || this.nombreActor(inc.asignado) || 'Equipo de incidencias', descripcion: inc.desc, causa: resuelta ? (ov.causa || inc.causa || ca[0]) : (ov.causa || ''),
      solucion: resuelta ? (ov.solucion || inc.solucion || ca[1]) : '', fotos: inc.fotos + (ov.fotos || 0), auto: inc.auto, vencida: !resuelta && T - inc.t > SLA_INC[inc.prioridad] * MIN,
      origen: p ? this.camiones[p.cam].origenNombre : inc.camion >= 0 ? this.camiones[inc.camion].origenNombre : null, cliente: p ? D.CLIENTES[p.cli].nombre : null
    };
  };
  P.fichaIncidencia = function (id, T) {
    const inc = this.incidencias.find((x) => x.id === id);
    if (!inc || inc.t > T) return null;
    const f = this.filaIncidencia(inc, T);
    const ti = D.TIPO_INC[inc.tipo];
    const tRes = f.tRes || 0;
    const acciones = [{ t: inc.t, texto: 'Incidencia registrada', u: f.reporta }];
    const pasos = ti.pasos;
    const fin = tRes || T;
    pasos.forEach((paso, k) => {
      const t = inc.t + (fin - inc.t) * (k + 1) / (pasos.length + (tRes ? 0 : 1.5));
      if (t <= T && !(inc.ov && inc.ov.manual)) acciones.push({ t, texto: paso, u: f.asignado, paso: k });
    });
    for (const a of (inc.ov && inc.ov.acciones) || []) if (a.t <= T) acciones.push(a);
    if (tRes && tRes <= T) acciones.push({ t: tRes, texto: 'Resuelta: ' + f.solucion.toLowerCase(), u: (inc.ov && inc.ov.resuelta && inc.ov.resuelta.u) || f.asignado, fin: true });
    acciones.sort((a, b) => a.t - b.t);
    const hechos = new Set(acciones.filter((a) => a.paso !== undefined).map((a) => a.paso));
    return Object.assign(f, {
      pasos: pasos.map((p, k) => ({ texto: p, hecho: f.resuelta || hechos.has(k) || ((inc.ov && inc.ov.pasos) || []).includes(k) })), acciones,
      que: inc.desc, cuando: inc.t, donde: f.zonaNombre + (f.camion ? ' · camión ' + f.camion : ''), quien: f.reporta,
      relacionadas: this.incidencias.filter((x) => x !== inc && x.tipo === inc.tipo && x.t > inc.t - 6 * HOUR && x.t <= T).length
    });
  };
  P.incidenciasLista = function (q, T) {
    const desde = q.desde ? +q.desde : U.startOfDay(T) - (q.dias ? +q.dias : 1) * DAY;
    let l = this.incidencias.filter((i) => i.t <= T && i.t >= desde && (q.auto === '1' || !i.auto));
    let filas = l.map((i) => this.filaIncidencia(i, T));
    if (q.estado === 'abiertas') filas = filas.filter((f) => !f.resuelta);
    else if (q.estado === 'cerradas') filas = filas.filter((f) => f.resuelta);
    if (q.tipo) filas = filas.filter((f) => f.tipo === q.tipo);
    if (q.prioridad) filas = filas.filter((f) => f.prioridad === q.prioridad);
    if (q.q) { const n = U.normaliza(q.q); filas = filas.filter((f) => U.normaliza(f.id + ' ' + f.tipoNombre + ' ' + (f.paquete || '') + ' ' + (f.camion || '') + ' ' + f.descripcion).includes(n)); }
    const po = { 'Crítica': 0, Alta: 1, Media: 2, Baja: 3 };
    if (q.estado === 'abiertas') filas.sort((a, b) => po[a.prioridad] - po[b.prioridad] || a.t - b.t);
    else filas.sort((a, b) => b.t - a.t);
    const abiertas = l.map((i) => this.filaIncidencia(i, T)).filter((f) => !f.resuelta);
    const porTipo = {};
    for (const f of abiertas) porTipo[f.tipo] = (porTipo[f.tipo] || 0) + 1;
    return { total: filas.length, items: filas.slice(0, +q.size || 200), resumen: { abiertas: abiertas.length, criticas: abiertas.filter((f) => f.prioridad === 'Crítica').length, vencidas: abiertas.filter((f) => f.vencida).length, porTipo } };
  };
  P.incidenciasAnalisis = function (q, T) {
    const dias = +q.dias || 7;
    const desde = Math.max(this.anchor, U.startOfDay(T) - (dias - 1) * DAY);
    const l = this.incidencias.filter((i) => i.t >= desde && i.t <= T && !i.auto).map((i) => this.filaIncidencia(i, T));
    const por = (f) => { const m = {}; for (const x of l) { const k = f(x); if (k) m[k] = (m[k] || 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const res = {};
    for (const x of l.filter((x) => x.resuelta)) { (res[x.tipo] || (res[x.tipo] = [])).push(x.edad / MIN); }
    const tiempos = Object.entries(res).map(([t, v]) => [D.TIPO_INC[t].nombre, Math.round(U.sum(v) / v.length)]).sort((a, b) => b[1] - a[1]);
    const porHora = new Array(24).fill(0);
    for (const x of l) porHora[U.lp(x.t).hh]++;
    // tendencia de los últimos 14 días (histórico + hoy)
    const tend = [];
    for (let k = 13; k >= 1; k--) { const d = U.addDays(U.startOfDay(T), -k); tend.push({ fecha: U.dayKey(d + 12 * HOUR), n: H.dia(this.centroId, U.dayKey(d + 12 * HOUR)).incidencias }); }
    tend.push({ fecha: U.dayKey(T), n: this.incidencias.filter((i) => i.t >= U.startOfDay(T) && i.t <= T && !i.auto).length, parcial: true });
    return { total: l.length, desde, porTipo: por((x) => x.tipoNombre), porZona: por((x) => x.zonaNombre), porOrigen: por((x) => x.origen).slice(0, 8), porCliente: por((x) => x.cliente).slice(0, 8), tiempos, porHora, tendencia: tend };
  };
  P.alertasLista = function (q, T) {
    let l = this.alertasEn(T);
    if (q.estado === 'activas') l = l.filter((a) => a.activa);
    else if (q.estado === 'historial') l = l.filter((a) => !a.activa);
    if (q.sev) l = l.filter((a) => a.sev === q.sev);
    const act = this.alertasEn(T).filter((a) => a.activa);
    return { total: l.length, items: l.slice(0, +q.size || 150), resumen: { activas: act.length, criticas: act.filter((a) => a.sev === 'critica').length, nuevas: act.filter((a) => a.estado === 'Nueva').length } };
  };

  /* ---------------- personal ---------------- */
  P.filaUsuario = function (p, T) {
    const ov = this.extra.usuariosOv[p.i] || {};
    const x = Object.assign({}, p, ov);
    const tr = this.turnoEn(T);
    const enTurno = x.turno === tr.id;
    const dia = U.startOfDay(tr.ini + HOUR);
    const pres = enTurno && this.presente(x, dia);
    const ultimo = x.demo ? T - 60000 : pres ? tr.ini + (3 + U.hrand('acc' + p.i + dia) * 12) * MIN : this._ultimoTurno(x, T);
    return { i: p.i, emp: x.emp, nombre: x.nombre, apellidos: x.apellidos, usuario: x.usuario, email: x.email, telefono: x.telefono, rol: x.rol, rolNombre: D.ROL[x.rol] ? D.ROL[x.rol].nombre : x.rol,
      centros: x.centros, zona: this._zonaActual(x, T), zonaNombre: ZN()[this._zonaActual(x, T)] || x.zona, turno: x.turno, turnoNombre: (D.TURNOS.find((t) => t.id === x.turno) || {}).nombre || '—', estado: x.estado,
      empresa: x.empresa, alta: x.alta, ultimoAcceso: ultimo, enTurno, presente: pres, habil: x.habil, tarjeta: x.tarjeta, dispositivo: x.dispositivo, fin: x.fin || null, creado: !!x.creado };
  };
  P._ultimoTurno = function (x, T) {
    const t = D.TURNOS.find((tt) => tt.id === x.turno) || D.TURNOS[0];
    let d = U.startOfDay(T) + t.ini * HOUR;
    if (d > T) d -= DAY;
    return d + (3 + U.hrand('ult' + x.i) * 10) * MIN;
  };
  P.usuariosLista = function (q, T) {
    let l = this.personal.map((p) => this.filaUsuario(p, T));
    if (q.rol) l = l.filter((u) => u.rol === q.rol);
    if (q.turno) l = l.filter((u) => u.turno === q.turno);
    if (q.estado) l = l.filter((u) => u.estado === q.estado);
    if (q.zona) l = l.filter((u) => u.zona === q.zona);
    if (q.q) { const n = U.normaliza(q.q); l = l.filter((u) => U.normaliza(u.nombre + ' ' + u.apellidos + ' ' + u.usuario + ' ' + u.emp + ' ' + u.email).includes(n)); }
    l.sort((a, b) => (a.rol === 'OPERARIO') - (b.rol === 'OPERARIO') || a.apellidos.localeCompare(b.apellidos));
    const todos = this.personal.map((p) => this.filaUsuario(p, T));
    return { total: l.length, items: l, resumen: { total: todos.length, activos: todos.filter((u) => u.estado === 'Activo').length, enTurno: todos.filter((u) => u.presente).length, ett: todos.filter((u) => u.empresa === 'ETT').length } };
  };
  P.turnos = function (T) {
    const dia = U.startOfDay(T);
    const out = [];
    for (const t of D.TURNOS) {
      let ini = dia + t.ini * HOUR;
      if (t.id === 'N') ini = U.lp(T).hh < 6 ? dia - 2 * HOUR : dia + 22 * HOUR;
      const fin = ini + 8 * HOUR;
      const estado = T < ini ? 'Previsto' : T < fin ? 'En curso' : 'Terminado';
      const gente = this.personal.filter((p) => p.turno === t.id && p.rol === 'OPERARIO');
      const pres = gente.filter((p) => this.presente(p, U.startOfDay(ini + HOUR)));
      const zonas = {};
      for (const p of gente) { const z = p.zona; zonas[z] = zonas[z] || { plan: 0, pres: 0 }; zonas[z].plan++; if (this.presente(p, U.startOfDay(ini + HOUR))) zonas[z].pres++; }
      const hasta = Math.min(T, fin);
      const proc = T > ini ? this.hitos('tCls', ini, hasta) : 0;
      const prev = Math.round(this.previstoRecepcion(ini, fin));
      const horas = Math.max(0.25, (hasta - ini) / HOUR);
      const jefe = this.personal.find((p) => p.rol === 'SUPERVISOR' && p.turno === t.id);
      out.push({ id: t.id, nombre: t.nombre, ini, fin, horario: U.p2(t.ini) + ':00 → ' + U.p2(t.fin) + ':00', estado, plan: gente.length, presentes: estado === 'Previsto' ? null : pres.length,
        ausencias: estado === 'Previsto' ? null : gente.length - pres.length, jefe: jefe ? jefe.nombre + ' ' + jefe.apellidos.split(' ')[0] : '—', zonas: Object.entries(zonas).map(([z, v]) => ({ zona: ZN()[z] || z, plan: v.plan, presentes: estado === 'Previsto' ? null : v.pres })),
        procesados: proc, previsto: prev, carga: prev ? Math.round(100 * (estado === 'Previsto' ? 0 : proc) / prev) : 0, productividad: T > ini && pres.length ? Math.round(proc / horas / pres.length) : null,
        ett: gente.filter((p) => p.empresa === 'ETT').length });
    }
    return { turnos: out, notas: (this.extra.notas || []).filter((n) => n.t <= T).slice(-20).reverse() };
  };
  P.productividad = function (q, T) {
    const tr = this.turnoEn(T);
    const ini = q.turno === 'anterior' ? tr.ini - 8 * HOUR : tr.ini;
    const fin = q.turno === 'anterior' ? tr.ini : T;
    const cnt = new Map();
    const HE = [['tRec', 2], ['tInd', 3], ['tCon', 5], ['tStg', 6], ['tCar', 7]];
    for (const p of this.paquetes) {
      for (const [h, et] of HE) {
        const t = p[h];
        if (!t || t < ini || t > fin) continue;
        if (et === 3 && !(p.fl & 8)) continue; // la inducción automática no cuenta como trabajo individual
        const a = this.actor(p.i, et, t);
        if (a >= 0) cnt.set(a, (cnt.get(a) || 0) + 1);
      }
    }
    const horas = Math.max(0.25, (fin - ini) / HOUR);
    const turnoId = this.turnoEn(ini + MIN).id;
    const filas = this.personal.filter((p) => p.rol === 'OPERARIO' && p.turno === turnoId && this.presente(p, U.startOfDay(ini + HOUR))).map((p) => {
      const n = cnt.get(p.i) || 0;
      const activo = horas * (0.84 + 0.12 * U.hrand('act' + p.i + ini));
      return { i: p.i, nombre: p.nombre.split(' ')[0][0] + '. ' + p.apellidos.split(' ')[0], completo: p.nombre + ' ' + p.apellidos, zona: p.zona, zonaNombre: ZN()[p.zona] || p.zona, paquetes: n, porHora: Math.round(n / activo), activo };
    });
    const porZona = {};
    for (const f of filas) { const z = porZona[f.zona] || (porZona[f.zona] = { zona: f.zona, nombre: f.zonaNombre, personas: 0, paquetes: 0, activo: 0 }); z.personas++; z.paquetes += f.paquetes; z.activo += f.activo; }
    const zonas = Object.values(porZona).map((z) => Object.assign(z, { porHora: z.activo ? Math.round(z.paquetes / z.activo) : 0, porPersona: z.personas ? Math.round(z.paquetes / z.personas / Math.max(0.25, horas)) : 0, estandar: CIM.ia.PROD_STD[z.zona] || null }));
    // señales de proceso (no vigilancia): falta de personal, reparto de tareas y zonas saturadas
    const senales = [];
    for (const c of this.cargaZonas(T)) if (c.demanda !== null && c.margen < 0) senales.push({ tono: 'warn', texto: 'Falta personal en ' + ZN()[c.id] + ': ' + c.presentes + ' presentes para ' + c.necesarios + ' necesarios en la próxima hora.' });
    const rm = this.ritmoMuelles(T).muelles.filter((m) => m.vsMedia !== null && m.vsMedia < -15);
    for (const m of rm) senales.push({ tono: 'info', texto: 'El muelle ' + m.id + ' descarga un ' + Math.abs(m.vsMedia) + ' % más lento: puede ser un problema de equipamiento, no de las personas.' });
    if (!senales.length) senales.push({ tono: 'ok', texto: 'El reparto de personal cubre la carga prevista de la próxima hora.' });
    return { turno: this.turnoEn(ini + MIN), desde: ini, hasta: fin, horas, operarios: filas.sort((a, b) => b.porHora - a.porHora), zonas, senales };
  };

  /* ---------------- analítica ---------------- */
  P.analitica = function (q, T) {
    const dia = U.startOfDay(T);
    const sec = q.seccion || 'operacion';
    const ultDias = (n) => { const l = []; for (let k = n - 1; k >= 1; k--) l.push(H.dia(this.centroId, U.dayKey(U.addDays(dia, -k) + 12 * HOUR))); const hoy = this.diaReal(dia, T); hoy.parcial = true; l.push(hoy); return l; };
    if (sec === 'operacion') {
      const horas = this.horasReal(dia, T).map((h) => Object.assign(h, { plan: Math.round(this.previstoRecepcion(dia + h.h * HOUR, dia + (h.h + 1) * HOUR)) }));
      const turnos = D.TURNOS.map((t) => { let a = dia + t.ini * HOUR; if (t.id === 'N') a = dia - 2 * HOUR; const b = a + 8 * HOUR; return { turno: t.nombre, paquetes: a < T ? this.hitos('tCls', a, Math.min(b, T)) : 0, parcial: b > T && a < T }; });
      const cams = this.camiones.filter((c) => c.tFin >= dia && c.tFin <= T);
      const tDesc = cams.length ? Math.round(U.sum(cams, (c) => (c.tFin - c.tIni) / MIN) / cams.length) : 0;
      let sCls = 0, nCls = 0, sCar = 0, nCar = 0;
      for (const p of this.paquetes) {
        if (p.tCls >= dia && p.tCls <= T && p.tInd && !p.exc) { sCls += p.tCls - p.tInd; nCls++; }
        if (p.tCar >= dia && p.tCar <= T && p.tRec && (p.i & 3) === 0) { sCar += p.tCar - p.tRec; nCar++; }
      }
      return { seccion: sec, horas, dias: ultDias(30), turnos, tiempos: { descarga: tDesc, clasificacion: nCls ? Math.round(sCls / nCls / 1000) : 0, hastaCarga: nCar ? Math.round(sCar / nCar / MIN) : 0, porCamion: cams.length } };
    }
    if (sec === 'rendimiento') {
      const transcurrido = Math.max(1, T - Math.max(dia, this.anchor));
      const muelles = this.muellesEntrada.map((m) => {
        let ocup = 0;
        for (const c of this.camiones) if (c.muelle === m.i) { const a = Math.max(c.tMuelle, dia), b = Math.min(c.tOut, T); if (b > a) ocup += b - a; }
        return { id: m.id, tipo: 'entrada', uso: Math.round(100 * ocup / transcurrido) };
      }).concat(this.muellesSalida.map((m) => {
        let ocup = 0;
        for (const s of this.salidas) if (s.tipo === 'arrastre' && s.muelle === m.i) { const a = Math.max(s.tDock, dia), b = Math.min(s.tSal || s.tProg, T); if (b > a) ocup += b - a; }
        return { id: m.id, tipo: 'salida', uso: Math.round(100 * ocup / transcurrido) };
      }));
      const sal = this.salidas.filter((s) => s.tProg >= dia && s.tSal && s.tSal <= T);
      const vehiculos = { arrastre: Math.round(U.sum(sal.filter((s) => s.tipo === 'arrastre'), (s) => s.pk.length / s.cap) / Math.max(1, sal.filter((s) => s.tipo === 'arrastre').length) * 100),
        reparto: Math.round(U.sum(sal.filter((s) => s.tipo === 'reparto'), (s) => s.pk.length / s.cap) / Math.max(1, sal.filter((s) => s.tipo === 'reparto').length) * 100), salidas: sal.length };
      const st = this.staging(T);
      const turnos = [];
      for (let k = 6; k >= 0; k--) { const d = U.addDays(dia, -k); const x = k ? H.dia(this.centroId, U.dayKey(d + 12 * HOUR)) : null; turnos.push({ fecha: U.dayKey(d + 12 * HOUR), productividad: x ? x.productividad : this.turnos(T).turnos.find((t) => t.estado === 'En curso')?.productividad || null }); }
      return { seccion: sec, muelles, vehiculos, zonas: { zonaA: Math.round(100 * st.zonaA.paquetes / st.zonaA.capacidad), zonaB: Math.round(100 * st.zonaB.paquetes / st.zonaB.capacidad) }, ritmoMuelles: this.ritmoMuelles(T), turnos, dias: ultDias(14) };
    }
    if (sec === 'calidad') {
      const dias = ultDias(30);
      const hoyInc = this.incidencias.filter((i) => i.t >= dia && i.t <= T && !i.auto);
      const porTipo = Object.entries(Object.fromEntries(U.groupCount(hoyInc, (i) => D.TIPO_INC[i.tipo].nombre))).sort((a, b) => b[1] - a[1]);
      const recibidos = this.hitos('tRec', dia, T);
      return { seccion: sec, dias, porTipo, tasas: { incidencias: recibidos ? Math.round(10000 * hoyInc.length / recibidos) / 100 : 0, danados: recibidos ? Math.round(100000 * hoyInc.filter((i) => i.tipo === 'DAN').length / recibidos) / 1000 : 0,
        sinLectura: recibidos ? Math.round(100000 * hoyInc.filter((i) => i.tipo === 'ETQ').length / recibidos) / 1000 : 0, errores: recibidos ? Math.round(100000 * hoyInc.filter((i) => i.tipo === 'CLA').length / recibidos) / 1000 : 0, recibidos } };
    }
    // histórico: comparación anual, día de la semana, franja horaria
    const lp = U.lp(T);
    const meses = [];
    for (let m = 1; m <= 12; m++) {
      const fila = { mes: U.MESES_C[m - 1] };
      for (const y of [lp.y - 1, lp.y]) {
        let tot = 0, n = 0;
        const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
        for (let d = 1; d <= dim; d++) {
          const k = y + '-' + U.p2(m) + '-' + U.p2(d);
          const t = U.fromDayKey(k);
          if (t >= dia) continue;
          tot += H.dia(this.centroId, k).paquetes; n++;
        }
        fila[y] = n ? tot : null;
      }
      meses.push(fila);
    }
    const ytd = (y) => meses.reduce((a, f) => a + (f[y] || 0), 0);
    const ytdPrev = (() => { let tot = 0; for (let t = U.fromDayKey((lp.y - 1) + '-01-01'); t < U.addDays(dia, -365); t = U.addDays(t, 1)) tot += H.dia(this.centroId, U.dayKey(t + 12 * HOUR)).paquetes; return tot; })();
    const semana = new Array(7).fill(0), ns = new Array(7).fill(0);
    for (let k = 1; k <= 56; k++) { const d = U.addDays(dia, -k); const x = H.dia(this.centroId, U.dayKey(d + 12 * HOUR)); const w = U.lp(d + 12 * HOUR).dow; semana[w] += x.paquetes; ns[w]++; }
    const heat = [];
    for (let k = 1; k <= 28; k++) { const d = U.addDays(dia, -k); const w = U.lp(d + 12 * HOUR).dow; H.horas(this.centroId, U.dayKey(d + 12 * HOUR)).forEach((h) => heat.push([w, h.h, h.incidencias])); }
    const hm = Array.from({ length: 7 }, () => new Array(24).fill(0));
    for (const [w, h, n] of heat) hm[w][h] += n;
    return { seccion: sec, meses, anio: lp.y, ytd: ytd(lp.y), ytdPrev, crecimiento: ytdPrev ? Math.round(1000 * (ytd(lp.y) / ytdPrev - 1)) / 10 : null, semana: semana.map((v, w) => ({ dia: U.DIAS[w], media: ns[w] ? Math.round(v / ns[w]) : 0 })),
      heatmap: hm, muelles: this.ritmoMuelles(T), hitos: Object.entries(D.HITOS).filter(([k]) => this.centroId === 'BCN' && U.fromDayKey(k) < dia).map(([k, v]) => ({ fecha: k, texto: v })).reverse() };
  };

  /* ---------------- informes ---------------- */
  P.informeDiario = function (q, T) {
    const dia = q.fecha ? U.fromDayKey(q.fecha) : U.startOfDay(T);
    const x = this.datosDia(dia, T);
    const ay = this.datosDia(U.addDays(dia, -1), T);
    const sem = H.dia(this.centroId, U.dayKey(U.addDays(dia, -7) + 12 * HOUR));
    return { centro: this.cfg.nombre, fecha: dia, dia: x, ayer: ay, semana: sem, programados: this.extra.informes || [
      { id: 'INF-1', nombre: 'Parte diario del centro', cuando: 'Cada día a las 07:00', para: 'Dirección del centro', formato: 'PDF', activo: true },
      { id: 'INF-2', nombre: 'Paquetes procesados', cuando: 'Cada lunes a las 07:00', para: 'Operaciones', formato: 'Excel', activo: true },
      { id: 'INF-3', nombre: 'Parte del turno de noche', cuando: 'Cada día a las 06:15', para: 'Jefes de turno', formato: 'PDF', activo: true },
      { id: 'INF-4', nombre: 'Discrepancias de descarga', cuando: 'Cada día a las 08:00', para: 'Centros de origen', formato: 'CSV', activo: false }] };
  };

  /* ---------------- reglas ---------------- */
  const CAMPOS_REGLA = { destino: 'Destino', servicio: 'Servicio', cliente: 'Cliente', peso: 'Peso (kg)', manipulacion: 'Manipulación', cp: 'Código postal' };
  P.valorCampo = function (p, campo) {
    switch (campo) {
      case 'destino': return this.rutas[p.ruta].dest;
      case 'servicio': return D.SERVICIOS[p.srv].id;
      case 'cliente': return D.CLIENTES[p.cli].id;
      case 'peso': return p.peso;
      case 'manipulacion': return this.manipulacion(p);
      case 'cp': return this.cp(p);
      default: return null;
    }
  };
  P.cumpleRegla = function (regla, p) {
    return regla.si.every((c) => {
      const v = this.valorCampo(p, c.campo);
      if (Array.isArray(v)) return c.op === '=' ? v.includes(c.valor) : !v.includes(c.valor);
      if (c.op === '=') return String(v) === String(c.valor);
      if (c.op === '≠' || c.op === '!=') return String(v) !== String(c.valor);
      if (c.op === '>') return +v > +c.valor;
      if (c.op === '<') return +v < +c.valor;
      if (c.op === 'empieza') return String(v).startsWith(String(c.valor));
      return false;
    });
  };
  P.reglasLista = function (T) {
    const dia = U.startOfDay(T);
    const hoy = this.paquetes.filter((p) => p.tInd && p.tInd >= dia && p.tInd <= T);
    return { campos: CAMPOS_REGLA, reglas: this.extra.reglas.filter((r) => !r.borrada).map((r) => Object.assign({}, r, { afectadosHoy: r.activa ? hoy.filter((p) => p.tInd >= r.creada && this.cumpleRegla(r, p)).length : 0 })) };
  };
  P.probarRegla = function (q, T) {
    const p = this.buscarPaquete(q.paquete);
    if (!p) return { error: 'No encuentro el paquete ' + q.paquete };
    const regla = q.regla;
    const ok = this.cumpleRegla(regla, p);
    return { paquete: this.idPaq(p), cumple: ok, valores: regla.si.map((c) => ({ campo: CAMPOS_REGLA[c.campo] || c.campo, esperado: c.op + ' ' + c.valor, real: [].concat(this.valorCampo(p, c.campo)).join(', ') || '—' })), acciones: ok ? regla.entonces : [] };
  };

  /* ---------------- integraciones ---------------- */
  P.integraciones = function (T) {
    const dia = U.startOfDay(T);
    const vol = this.hitos('tRec', dia, T);
    const edi = this._ventanaEdi(T);
    return D.INTEGRACIONES.map((x) => {
      const ov = this.extra.integraciones[x.id] || {};
      let estado = ov.estado || x.estado;
      if (x.id === 'edi') estado = edi ? 'error' : ov.estado || 'ok';
      const h = U.hrand('int' + x.id);
      const activo = estado !== 'off';
      const msgs = activo ? Math.round(vol * ({ tms: 2.1, wcs: 1.0, dws: 1.0, zpl: 0.08, pda: 3.2, edi: 0.03, gps: 0.002, rep: 0.3, erp: 0.01, rrhh: 0.0001, msg: 0.002, rfid: 0, sso: 0, cam: 0, bi: 0 }[x.id] || 0.01) * (0.9 + 0.2 * h)) : 0;
      return Object.assign({}, x, { estado, mensajesHoy: msgs, errores: activo ? Math.round(msgs * 0.0004 * (estado === 'error' ? 30 : 1)) : 0, ultimo: activo ? (estado === 'error' && edi ? edi.t0 : T - Math.round((1 + h * 50) * 1000)) : 0,
        latencia: activo ? Math.round(({ wcs: 12, dws: 40, tms: 180 }[x.id] || 250) * (0.8 + 0.4 * h)) : null, config: ov.config || null });
    });
  };

  /* ---------------- auditoría ---------------- */
  P.auditoria = function (q, T) {
    const base = this._auditoriaBase();
    let l = base.concat(this.extra.auditoria || []).filter((a) => a.t <= T);
    if (q.usuario) l = l.filter((a) => U.normaliza(a.usuario).includes(U.normaliza(q.usuario)));
    if (q.accion) l = l.filter((a) => a.accion === q.accion);
    if (q.q) { const n = U.normaliza(q.q); l = l.filter((a) => U.normaliza(a.usuario + ' ' + a.accion + ' ' + a.elemento + ' ' + (a.anterior || '') + ' ' + (a.nuevo || '')).includes(n)); }
    l.sort((a, b) => b.t - a.t);
    return { total: l.length, items: l.slice(0, +q.size || 200), acciones: [...new Set(base.concat(this.extra.auditoria || []).map((a) => a.accion))].sort() };
  };
  P._auditoriaBase = function () {
    if (this._audBase) return this._audBase;
    const d = this.dia0;
    const pk = (k) => this.idPaq(this.paquetes[Math.min(this.paquetes.length - 1, 3000 + k * 977)]);
    const l = [
      [d - 15 * HOUR, 'Jordi Puig Vidal', 'Inicio de sesión', 'Consola web', '', '', '10.12.4.21 · Chrome'],
      [d - 14.5 * HOUR, 'Jordi Puig Vidal', 'Cambio de configuración', 'Umbral «camión esperando»', '30 min', '25 min', '10.12.4.21 · Chrome'],
      [d - 13 * HOUR, 'Marta Ruiz Casals', 'Exportación', 'Informe de discrepancias (CSV)', '', '412 filas', '10.12.4.33 · Edge'],
      [d + 6.1 * HOUR, 'Carlos López Ferrer', 'Inicio de sesión', 'Consola web', '', '', '10.12.4.18 · Chrome'],
      [d + 7.3 * HOUR, 'Carlos López Ferrer', 'Cambio de ruta', pk(1), 'BCN-18', 'BCN-21', '10.12.4.18 · Chrome'],
      [d + 8.2 * HOUR, 'Carlos López Ferrer', 'Consulta de datos personales', pk(2), '', 'Motivo: reclamación del cliente', '10.12.4.18 · Chrome'],
      [d + 9.9 * HOUR, 'Jordi Puig Vidal', 'Alta de usuario', 'ETT · 6 operarios de campaña', '', 'Plantilla «Operario ETT»', '10.12.4.21 · Chrome'],
      [d + 10.4 * HOUR, 'Marta Ruiz Casals', 'Cambio de regla', 'R-005 Contra reembolso controlado', 'Activa', 'Inactiva', '10.12.4.33 · Edge'],
      [d + 11.6 * HOUR, 'Carlos López Ferrer', 'Retener paquete', pk(3), 'En zona de ruta', 'En custodia', 'PDA-07'],
      [d + 12.8 * HOUR, 'Laura Sanz Molina', 'Inicio de sesión', 'Consola web (solo lectura)', '', '', '10.12.4.40 · Firefox']
    ];
    this._audBase = l.map(([t, usuario, accion, elemento, anterior, nuevo, disp], k) => ({ id: 'AUD-' + (5000 + k), t, usuario, accion, elemento, anterior, nuevo, dispositivo: disp }));
    return this._audBase;
  };

  /* ---------------- terminal del operario ---------------- */
  P.pda = function (q, T) {
    const u = +q.usuario;
    const p = this.personal[u];
    const tareas = this.tareas(T, { horas: 4 }).filter((t) => (t.responsables || []).includes(u) && t.estado !== 'Completada' && t.estado !== 'Cancelada' && t.inicio < T + 90 * MIN);
    const po = { 'Crítica': 0, Alta: 1, Media: 2, Baja: 3 };
    tareas.sort((a, b) => (a.estado === 'En curso' ? -1 : 0) - (b.estado === 'En curso' ? -1 : 0) || po[a.prioridad] - po[b.prioridad] || a.limite - b.limite);
    const hechas = this.tareas(T, { horas: 8 }).filter((t) => (t.responsables || []).includes(u) && t.estado === 'Completada' && t.limite >= this.turnoEn(T).ini).length;
    const sal = this._salidasCerca(T).filter((s) => !(s.tSal && s.tSal <= T) && T >= (s.tipo === 'arrastre' ? s.tDock : s.tProg - 50 * MIN)).sort((a, b) => a.tProg - b.tProg).slice(0, 6).map((s) => this.filaSalida(s, T));
    const mensajes = (this.extra.mensajes || []).filter((m) => m.t <= T && m.t > T - 8 * HOUR && (!m.zona || m.zona === (p && this._zonaActual(p, T)))).slice(-5).reverse();
    return { usuario: p ? this.filaUsuario(p, T) : null, tareas: tareas.slice(0, 12), urgentes: tareas.filter((t) => t.prioridad === 'Crítica' || t.prioridad === 'Alta').length, hechas, salidas: sal, mensajes };
  };

  /* ---------------- red de centros (dirección) ---------------- */
  P.red = function (T) {
    const out = [];
    const dia = U.startOfDay(T);
    const frac = (T - dia) / DAY;
    for (const id of Object.keys(D.CENTROS)) {
      const c = D.CENTROS[id];
      if (id === this.centroId) {
        const ini = this.inicio(T);
        const crit = ini.kpis.alertas.criticas;
        out.push({ id, nombre: c.nombre, ciudad: c.ciudad, tipo: c.tipo, activo: true, recibidos: ini.kpis.recibidos.dia, previsto: ini.kpis.recibidos.previstoDia, pendientes: ini.kpis.pendientes.n, incidencias: ini.kpis.incidencias.abiertas,
          alertas: crit, aTiempo: this.diaReal(dia, T).aTiempo, tono: crit ? 'bad' : ini.kpis.alertas.total > 2 ? 'warn' : 'ok' });
      } else {
        const x = H.dia(id, U.dayKey(dia + 12 * HOUR));
        const h = U.hrand('red' + id + Math.floor(T / (10 * MIN)));
        const alertas = h > 0.86 ? 1 : 0;
        out.push({ id, nombre: c.nombre, ciudad: c.ciudad, tipo: c.tipo, activo: false, recibidos: Math.round(x.entrada * Math.min(1, U.sum(CIM.estado.PERFIL_MEZCLA.slice(0, U.lp(T).hh)) + CIM.estado.PERFIL_MEZCLA[U.lp(T).hh] * (U.lp(T).mm / 60))), previsto: x.entrada,
          pendientes: Math.round(x.paquetes * (0.18 + 0.1 * h)), incidencias: Math.round(4 + 10 * h), alertas, aTiempo: Math.round(1000 - 40 * h) / 10, tono: alertas ? 'bad' : h > 0.6 ? 'warn' : 'ok' });
      }
    }
    return { centros: out, frac };
  };

  /* ---------------- sistema ---------------- */
  P.sistema = function (T) {
    const lp = U.lp(T);
    const backup = U.startOfDay(T) + 3 * HOUR + 12 * MIN;
    return {
      centro: { id: this.centroId, nombre: this.cfg.nombre, codigo: this.cfg.codigo, tipo: this.cfg.tipo, direccion: this.cfg.direccion, superficie: this.cfg.superficie, tz: 'Europe/Madrid',
        muellesEntrada: this.muellesEntrada.length, muellesSalida: this.muellesSalida.length, lineas: this.cfg.lineasInduccion, ritmoLinea: this.cfg.ritmoLinea, salidasSorter: this.rutas.length, rutas: this.rutas.length, sorter: this.cfg.sorterTipo },
      estado: { sistema: 'Operativo', servidor: 'Conectado', bd: 'Sincronizada', escaneres: 64 + Math.round(U.hrand('esc' + Math.floor(T / HOUR)) * 6), escaneresTotal: 72, ultimaCopia: backup < T ? backup : backup - DAY, version: D.MARCA.version, motor: { paquetes: this.paquetes.length, eventos: this.paquetes.length * 8, generacionHasta: this.frontera } },
      seguridad: { contrasena: 'Mín. 12 caracteres, caduca cada 180 días, bloqueo tras 5 intentos', mfa: 'Obligatorio para administradores', sesionInactiva: '5 min en terminales compartidos, 30 min en escritorio', cifrado: 'TLS 1.3 en tránsito · AES-256 en reposo',
        retencion: '90 días en caliente, 3 años templado, archivo después; datos personales anonimizados a los 18 meses', copias: 'Diaria completa a las 03:12 y continua de eventos (RPO 5 min · RTO 2 h)', borradoHistorial: 'No permitido: las correcciones se registran como eventos nuevos' },
      ajustes: this.extra.ajustes, umbrales: this.umbrales(), hora: T, dia: lp
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
