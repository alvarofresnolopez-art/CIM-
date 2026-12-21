/* =====================================================================
   03-estado.js — reconstrucción del estado en cualquier instante.

   El estado de un paquete en el instante T se deduce de sus marcas de
   tiempo (eventos). Para contar rápido cuántos paquetes hay en cada
   etapa en cualquier momento (panel, viaje en el tiempo, reproducción
   de la jornada) se construyen índices ordenados que se rehacen solo
   cuando el mundo cambia.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos, M = CIM.motor;
  const { MIN, HOUR, DAY } = U;
  const ST = M.ST;
  const P = M.Mundo.prototype;
  const E = {};
  D.ESTADOS.forEach((e, i) => (E[e.id] = i));
  const NEST = D.ESTADOS.length;
  const SH = 1048576; // 2^20: clave = segundos * SH + índice

  /* búsqueda binaria: nº de elementos <= x */
  function ub(arr, x) {
    let lo = 0, hi = arr.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] <= x) lo = m + 1; else hi = m; }
    return lo;
  }

  /* ---------------- estado de un paquete ---------------- */
  P.estado = function (p, T) {
    if (p.st & ST.ANULADO) return E.ANULADO;
    const c = this.camiones[p.cam];
    if (p.st & ST.FALT) {
      if (T >= c.tFin) return p.encontrado && T >= p.encontrado ? E.RECIBIDO : E.NO_LOCALIZADO;
      return T >= c.tPre ? E.PREALERTADO : -1;
    }
    if (p.perdido && T >= p.perdido && !(p.tSal && T >= p.tSal)) return E.NO_LOCALIZADO;
    if (p.exc) for (let k = 0; k < p.exc.length; k++) { const e = p.exc[k]; if (T >= e.t && (!e.tRes || T < e.tRes)) return E.EN_INCIDENCIA; }
    if (p.cus && T >= p.cus.tIn && (!p.cus.tOut || T < p.cus.tOut)) return E.EN_CUSTODIA;
    if (p.tSal && T >= p.tSal) return E.SALIDO;
    if (p.tCar && T >= p.tCar) return E.CARGADO;
    if (p.tStg && T >= p.tStg) return E.EN_STAGING;
    if (p.tCon && T >= p.tCon) return E.EN_CONTENEDOR;
    if (p.tCls && T >= p.tCls) return E.CLASIFICADO;
    if (p.tInd && T >= p.tInd) return E.INDUCIDO;
    if (p.tRec && T >= p.tRec) return E.RECIBIDO;
    if (T >= c.tLleg) return E.EN_PATIO;
    const tp = (p.st & ST.SOB) ? c.tLleg : c.tPre;
    if (T >= tp) return E.PREALERTADO;
    return -1;
  };

  /* Tramos [desde, hasta) de cada estado por los que pasa un paquete */
  P._segmentos = function (p, cb) {
    const c = this.camiones[p.cam];
    const pts = [(p.st & ST.SOB) ? c.tLleg : c.tPre, (p.st & ST.FALT) ? c.tFin : c.tLleg];
    if (p.tRec) pts.push(p.tRec);
    if (p.tInd) pts.push(p.tInd);
    if (p.tCls) pts.push(p.tCls);
    if (p.tCon) pts.push(p.tCon);
    if (p.tStg) pts.push(p.tStg);
    if (p.tCar) pts.push(p.tCar);
    if (p.tSal) pts.push(p.tSal);
    if (p.exc) for (const e of p.exc) { pts.push(e.t); if (e.tRes) pts.push(e.tRes); }
    if (p.cus) { pts.push(p.cus.tIn); if (p.cus.tOut) pts.push(p.cus.tOut); }
    if (p.perdido) pts.push(p.perdido);
    if (p.encontrado) pts.push(p.encontrado);
    pts.sort((a, b) => a - b);
    let prevS = -1, prevT = 0;
    for (let k = 0; k < pts.length; k++) {
      const t = pts[k];
      if (k && t === pts[k - 1]) continue;
      const s = this.estado(p, t);
      if (s !== prevS) { if (prevS >= 0) cb(prevS, prevT, t); prevS = s; prevT = t; }
    }
    if (prevS >= 0) cb(prevS, prevT, Infinity);
  };

  /* ---------------- índices ---------------- */
  const HITOS = ['tRec', 'tInd', 'tCls', 'tCon', 'tStg', 'tCar', 'tSal'];
  P.idx = function (forzar) {
    if (this._idx && this._idx.v === this.version) return this._idx;
    // tras una acción de usuario se reaprovecha el índice unos instantes (se rehace en segundo plano)
    if (!forzar && this._idx && this._motivoCambio === 'cmd' && Date.now() - this._idx.hecho < 1500 && this._idx.frontera === this.frontera) return this._idx;
    const t0 = Date.now();
    const base = this.anchor - 12 * HOUR;
    const sec = (t) => Math.floor((t - base) / 1000);
    const n = this.paquetes.length;
    const hit = {};
    for (const h of HITOS) hit[h] = new Float64Array(n);
    const nh = {}; HITOS.forEach((h) => (nh[h] = 0));
    const ent = [], sal = [], ne = new Int32Array(NEST), ns = new Int32Array(NEST);
    for (let s = 0; s < NEST; s++) { ent.push([]); sal.push([]); }
    const exc = [];
    for (let i = 0; i < n; i++) {
      const p = this.paquetes[i];
      for (const h of HITOS) { const t = p[h]; if (t) hit[h][nh[h]++] = sec(t) * SH + i; }
      this._segmentos(p, (s, a, b) => { ent[s].push(sec(a)); if (b !== Infinity) sal[s].push(sec(b)); });
      if (p.exc) for (const e of p.exc) exc.push(sec(e.t) * SH + i);
    }
    const idx = { v: this.version, base, sec, hit: {}, ent: [], sal: [], exc: Float64Array.from(exc).sort() };
    for (const h of HITOS) idx.hit[h] = hit[h].subarray(0, nh[h]).sort();
    for (let s = 0; s < NEST; s++) { idx.ent.push(Float64Array.from(ent[s]).sort()); idx.sal.push(Float64Array.from(sal[s]).sort()); }
    // por salida: horas de disponibilidad y de carga de sus paquetes (para contar en cualquier momento)
    for (const s of this.salidas) {
      const rdy = [], car = [];
      for (const pi of s.pk) { const p = this.paquetes[pi]; if (p.sal !== s.i) continue; rdy.push(p.tRdy || p.tCls); if (p.tCar) car.push(p.tCar); }
      s._rdy = Float64Array.from(rdy).sort();
      s._car = Float64Array.from(car).sort();
    }
    // por ruta: ocupación del carril de staging (entra al llegar la jaula, sale al cargarla)
    for (const r of this.rutas) r._ev = [];
    for (const c of this.conts) {
      if (c.padre >= 0 || !c.tStg) continue;
      const r = this.rutas[c.ruta];
      r._ev.push([c.tStg, c.n]);
      if (c.tCar) r._ev.push([c.tCar, -c.n]);
    }
    for (const s of this.salidas) for (const pi of s.manual) {
      const p = this.paquetes[pi];
      if (p.sal !== s.i || !p.tStg) continue;
      const r = this.rutas[s.ruta];
      r._ev.push([p.tStg, 1]); if (p.tCar) r._ev.push([p.tCar, -1]);
    }
    for (const r of this.rutas) {
      r._ev.sort((a, b) => a[0] - b[0]);
      r._tt = new Float64Array(r._ev.length); r._cum = new Int32Array(r._ev.length);
      let acc = 0;
      r._ev.forEach((e, k) => { acc += e[1]; r._tt[k] = e[0]; r._cum[k] = acc; });
      r._ev = null;
    }
    idx.ms = Date.now() - t0;
    idx.hecho = Date.now();
    idx.frontera = this.frontera;
    this._motivoCambio = null;
    this._idx = idx;
    return idx;
  };

  /* Nº de paquetes en el estado s en el instante T */
  P.enEstado = function (s, T) {
    const x = this.idx(); const k = x.sec(T);
    return ub(x.ent[s], k) - ub(x.sal[s], k);
  };
  /* Nº de paquetes que pasaron un hito (tRec, tCls…) en (t0, t1] */
  P.hitos = function (h, t0, t1) {
    const x = this.idx(); const a = x.hit[h];
    return ub(a, (x.sec(t1) + 1) * SH - 1) - ub(a, (x.sec(t0) + 1) * SH - 1);
  };
  /* Ocupación de un carril de staging en T */
  P.carril = function (r, T) {
    this.idx();
    const k = ub(r._tt, T);
    return k ? r._cum[k - 1] : 0;
  };
  /* Paquetes de una salida: asignados hasta T y cargados hasta T */
  P.salidaCuenta = function (s, T) {
    this.idx();
    const asig = ub(s._rdy, T), carg = ub(s._car, T);
    return { asig, carg, prev: s._rdy.length, pend: s._rdy.length - carg };
  };

  /* ---------------- muelles ---------------- */
  P.muelleEstado = function (m, T) {
    const ov = this.extra.muellesOv[m.id];
    if (ov && ov.estado === 'Inactivo' && T >= ov.t) return { estado: 'Inactivo', tono: 'idle', motivo: ov.motivo };
    for (const [b0, b1] of m.bloqueos) if (T >= b0 && T < b1) return { estado: 'Bloqueado', tono: 'bad', desde: b0, hasta: b1 };
    if (ov && ov.estado === 'Bloqueado' && T >= ov.t && (!ov.hasta || T < ov.hasta)) return { estado: 'Bloqueado', tono: 'bad', desde: ov.t, motivo: ov.motivo };
    if (m.tipo === 'entrada') {
      for (const c of this._camionesCerca(T)) {
        if (c.muelle !== m.i) continue;
        if (T >= c.tIni && T < c.tFin) {
          const prog = (T - c.tIni) / (c.tFin - c.tIni);
          return { estado: 'Descargando', tono: 'ok', camion: c.i, prog, desde: c.tIni, fin: c.tFin };
        }
        if (T >= c.tMuelle && T < c.tIni) return { estado: 'Abriendo', tono: 'info', camion: c.i, prog: 0, desde: c.tMuelle };
        if (T >= c.tFin && T < c.tOut) return { estado: 'Cerrando', tono: 'info', camion: c.i, prog: 1, desde: c.tFin };
        if (T >= c.tLleg && T < c.tMuelle) return { estado: 'Asignado', tono: 'info', camion: c.i, prog: 0, desde: c.tLleg, llega: c.tMuelle };
      }
      return { estado: 'Libre', tono: 'idle' };
    }
    // muelle de salida: vehículo de arrastre cargando
    for (const s of this._salidasCerca(T)) {
      if (s.tipo !== 'arrastre' || s.muelle !== m.i) continue;
      const tFin = s.tSal || s.tProg + 30 * MIN;
      if (T >= s.tDock && T < tFin) {
        const c = this.salidaCuenta(s, T);
        return { estado: 'Cargando', tono: 'ok', salida: s.i, prog: c.prev ? c.carg / Math.max(c.prev, 1) : 0, desde: s.tDock, fin: s.tProg };
      }
    }
    return { estado: 'Libre', tono: 'idle' };
  };
  P._camionesCerca = function (T) {
    const key = Math.floor(T / (5 * MIN));
    if (this._cc && this._cc.k === key && this._cc.v === this.version) return this._cc.l;
    const l = this.camiones.filter((c) => c.tLleg - 6 * HOUR <= T && c.tOut + HOUR >= T);
    this._cc = { k: key, v: this.version, l };
    return l;
  };
  P._salidasCerca = function (T) {
    const key = Math.floor(T / (5 * MIN));
    if (this._sc && this._sc.k === key && this._sc.v === this.version) return this._sc.l;
    const l = this.salidas.filter((s) => s.tDock - 2 * HOUR <= T && (s.tSal || s.tProg + 2 * HOUR) + HOUR >= T);
    this._sc = { k: key, v: this.version, l };
    return l;
  };

  /* ---------------- salidas: estado y riesgo ---------------- */
  P.salidaEstado = function (s, T) {
    const c = this.salidaCuenta(s, T);
    const lh = s.tipo === 'arrastre';
    const ov = this.extra.checklist[s.id] || {};
    let estado, tono;
    if (s.tSal && T >= s.tSal) { estado = s.retraso ? 'Salida con retraso' : 'Salida'; tono = s.retraso ? 'warn' : 'ok'; }
    else if (T >= (lh ? s.tDock : s.tProg - 50 * MIN)) { estado = c.pend <= 0 && c.prev ? 'Lista' : 'Cargando'; tono = 'info'; }
    else { estado = 'Programada'; tono = 'idle'; }
    // riesgo de no salir a tiempo
    let riesgo = null;
    if (!(s.tSal && T >= s.tSal)) {
      const vel = lh ? 62 : 32; // paquetes/min que se pueden cargar
      const noListos = c.prev - this._listosHasta(s, T);
      const necesario = c.pend / vel + (noListos > 0 ? 12 : 0);
      const disponible = (s.tProg - T) / MIN - 3;
      const ratio = disponible > 0 ? necesario / disponible : necesario > 0 ? 9 : 0;
      let prob = 1 / (1 + Math.exp(-6 * (ratio - 0.85)));
      if (s.retraso && s.retraso.prev && s.tProg - T < 45 * MIN) prob = Math.max(prob, 0.62 + 0.25 * U.hrand('pr' + s.id));
      if (s.averia && T >= s.tProg - 35 * MIN) prob = Math.max(prob, 0.95);
      if (disponible > 120) prob = Math.min(prob, 0.2);
      riesgo = { prob: Math.round(prob * 100), necesario: Math.round(necesario), disponible: Math.round(disponible), vel, nivel: prob >= 0.6 ? 'alto' : prob >= 0.3 ? 'medio' : 'bajo' };
    }
    return { estado, tono, asig: c.asig, prev: c.prev, carg: c.carg, pend: c.pend, pct: c.prev ? Math.round((100 * c.carg) / c.prev) : 0, riesgo, checklist: ov };
  };
  /* paquetes de la salida ya en staging o cargados en T */
  P._listosHasta = function (s, T) {
    let n = 0;
    for (const ci of s.conts) { const c = this.conts[ci]; if (c.tStg && c.tStg <= T && c.sal === s.i) n += c.n; }
    return n;
  };

  /* ---------------- turno y plan ---------------- */
  P.turnoEn = function (T) {
    const lp = U.lp(T);
    const t = D.turnoDeHora(lp.hh);
    const dia = U.startOfDay(T);
    let ini = dia + t.ini * HOUR;
    if (t.id === 'N' && lp.hh < 6) ini -= DAY;
    return { id: t.id, nombre: t.nombre, ini, fin: ini + 8 * HOUR, etiqueta: 'Turno ' + t.nombre.toLowerCase() + ' · ' + U.p2(t.ini) + ':00–' + U.p2(t.fin) + ':00' };
  };
  /* Volumen previsto acumulado de recepción entre t0 y t1 (según el perfil horario del día) */
  P.previstoRecepcion = function (t0, t1) {
    let total = 0;
    const PERF = PERFIL_MEZCLA;
    for (let t = Math.floor(t0 / HOUR) * HOUR; t < t1; t += HOUR) {
      const a = Math.max(t, t0), b = Math.min(t + HOUR, t1);
      if (b <= a) continue;
      const h = U.lp(t).hh;
      const V = this.cfg.volumen * this._factorHoy(U.startOfDay(t));
      total += V * PERF[h] * ((b - a) / HOUR);
    }
    return total;
  };
  const LH = [6, 7, 7, 6, 5, 4, 3, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 5, 6, 6];
  const PU = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 4, 6, 8, 9, 9, 8, 6, 3, 2, 1];
  const sLH = LH.reduce((a, b) => a + b, 0), sPU = PU.reduce((a, b) => a + b, 0);
  const PERFIL_MEZCLA = LH.map((x, h) => 0.62 * x / sLH + 0.38 * PU[h] / sPU);

  /* Personal presente del turno por zona */
  P.personalTurno = function (T) {
    const tr = this.turnoEn(T);
    const dia = U.startOfDay(tr.ini + HOUR);
    const zonas = {};
    for (const z of D.ZONAS_TRABAJO) zonas[z.id] = { id: z.id, nombre: z.nombre, plan: 0, presentes: 0 };
    let total = 0, presentes = 0;
    for (const p of this.personal) {
      if (p.turno !== tr.id || p.rol !== 'OPERARIO') continue;
      const z = zonas[this._zonaActual(p, T)] || zonas[p.zona];
      if (!z) continue;
      z.plan++; total++;
      if (this.presente(p, dia)) { z.presentes++; presentes++; }
    }
    return { turno: tr, zonas: Object.values(zonas).filter((z) => z.plan), total, presentes };
  };
  P._zonaActual = function (p, T) {
    const ov = this.extra.usuariosOv[p.i];
    if (ov && ov.zona && (!ov.zonaT || T >= ov.zonaT)) return ov.zona;
    return p.zona;
  };

  /* ---------------- flujo (paquetes en cada etapa) ---------------- */
  P.flujo = function (T) {
    const dia = U.startOfDay(T);
    const etapas = D.ETAPAS_FLUJO.map((e) => {
      const s = E[e.id];
      const n = e.id === 'SALIDO' ? this.hitos('tSal', dia, T) : this.enEstado(s, T);
      return { id: e.id, nombre: e.nombre, sub: e.sub, n };
    });
    // cuello de botella: etapa cuyo tiempo de espera actual (ley de Little: en etapa / ritmo de entrada)
    // supera más su valor normal
    const x = this.idx(), k1 = x.sec(T), k0 = x.sec(T - HOUR);
    const NORMAL = { EN_PATIO: 22, RECIBIDO: 3, INDUCIDO: 1.3, CLASIFICADO: 3.4 };
    let cuello = null, peor = 0;
    for (const e of etapas) {
      if (e.id === 'SALIDO') continue;
      const s = E[e.id];
      const entradas = ub(x.ent[s], k1) - ub(x.ent[s], k0);
      e.ritmo = Math.round(entradas); // paquetes/h que entran en la etapa
      e.espera = entradas > 0 ? Math.round((e.n / (entradas / 60)) * 10) / 10 : null; // minutos
      // solo con volumen suficiente: con 1 camión o 4 paquetes la ley de Little no dice nada
      if (NORMAL[e.id] && e.espera !== null && entradas >= 600 && e.n >= 200) {
        e.normal = NORMAL[e.id];
        e.ratio = e.espera / NORMAL[e.id];
        if (e.ratio > peor) { peor = e.ratio; cuello = e.id; }
      }
    }
    const inc = this.enEstado(E.EN_INCIDENCIA, T), cus = this.enEstado(E.EN_CUSTODIA, T);
    return { etapas, cuello: peor > 1.25 ? cuello : null, ratioCuello: peor, incidencia: inc, custodia: cus };
  };

  P.E = E;
  CIM.estado = { E, ub, SH, PERFIL_MEZCLA };
})(typeof window !== 'undefined' ? window : globalThis);
