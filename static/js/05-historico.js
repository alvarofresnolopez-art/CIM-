/* =====================================================================
   05-historico.js — histórico agregado (días y horas).

   Los volúmenes agregados por día y hora se conservan siempre, aunque el
   detalle de los paquetes se archive. En la demostración, los días
   pasados se calculan de forma determinista (estacionalidad, festivos,
   hitos); el día de hoy sale de los eventos reales de la simulación.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos, M = CIM.motor;
  const { MIN, HOUR, DAY } = U;
  const PERF = CIM.estado.PERFIL_MEZCLA;
  const CFG = {};
  const CACHE = new Map();

  /* Estadísticas de un día pasado (determinista) */
  function dia(centroId, key) {
    const ck = centroId + key;
    if (CACHE.has(ck)) return CACHE.get(ck);
    const r = diaCalc(centroId, key);
    if (CACHE.size > 4000) CACHE.clear();
    CACHE.set(ck, r);
    return r;
  }
  function diaCalc(centroId, key) {
    const c = D.CENTROS[centroId];
    const f = M.factorDia(key);
    const h = (s) => U.hrand(centroId + ':' + key + ':' + s);
    const pico = f > 1.3;
    const paquetes = Math.round(c.volumen * f * (0.985 + 0.03 * h('v')));
    const camiones = Math.round(paquetes * 0.62 / 1000 + paquetes * 0.38 / 160);
    const cfg = CFG[centroId] || (CFG[centroId] = M.construirConfig(centroId));
    const salidas = cfg.rutas.reduce((a, r) => a + r.horas.length, 0);
    let retrasos = Math.round(salidas * (0.025 + 0.05 * h('r')) * (pico ? 2.1 : 1) * (f < 0.6 ? 0.4 : 1));
    let incid = Math.round(paquetes * (0.0045 + 0.0025 * h('i')) * (pico ? 1.25 : 1));
    let paradaMin = h('p') < 0.55 ? Math.round(8 + 28 * h('p2')) : 0;
    let ausencias = Math.round((c.volumen / 42000) * 140 * (0.03 + 0.04 * h('a')));
    const hito = centroId === 'BCN' ? D.HITOS[key] : null;
    if (hito && /sorter/.test(hito)) { paradaMin = 47; retrasos = Math.max(retrasos, 6); incid = Math.round(incid * 1.3); }
    if (hito && /prealertas/.test(hito)) incid = Math.round(incid * 1.4);
    if (hito && /ausencias/.test(hito)) ausencias = 9 + Math.round(ausencias / 2);
    if (hito && /Black Friday/.test(hito)) retrasos = Math.max(retrasos, 3);
    const sla = Math.max(95, 99.4 - (pico ? 1.1 : 0) - 0.9 * h('s') - retrasos * 0.05);
    const tMedio = Math.round(6 + 4 * h('t') + Math.max(0, f - 1) * 7 + paradaMin * 0.08);
    return {
      fecha: key, factor: f, paquetes, entrada: Math.round(paquetes * (0.992 + 0.016 * h('e'))), salida: Math.round(paquetes * (0.988 + 0.02 * h('s2'))),
      camiones, salidas, retrasos, aTiempo: Math.round(1000 * (salidas - retrasos) / salidas) / 10,
      incidencias: incid, danados: Math.round(paquetes * (0.0006 + 0.0005 * h('d'))), perdidos: Math.round(paquetes * 0.00006 * (0.5 + h('pe'))),
      erroresClas: Math.round(paquetes * (0.0003 + 0.0002 * h('ec'))), sinEscaneo: Math.round(paquetes * (0.0009 + 0.0008 * h('se'))),
      sla: Math.round(sla * 10) / 10, tMedio, picoHora: Math.round(paquetes / 24 * (1.85 + 0.35 * h('ph'))),
      paradaSorter: paradaMin, ausencias, operarios: Math.round((c.volumen / 42000) * 140 * Math.min(1.3, Math.max(0.55, f)) - ausencias),
      productividad: Math.round(150 + 25 * h('pr') - (hito && /calor/.test(hito) ? 9 : 0)), hito: hito || null
    };
  }

  /* Perfil horario de un día pasado, para «Reproducir jornada» */
  function horas(centroId, key) {
    const d = dia(centroId, key);
    const out = [];
    let wip = Math.round(d.paquetes * 0.24);
    for (let hh = 0; hh < 24; hh++) {
      const h = (s) => U.hrand(centroId + key + hh + s);
      const ent = Math.round(d.entrada * PERF[hh] * (0.9 + 0.2 * h('e')));
      const salPerf = [0.02, 0.03, 0.02, 0.02, 0.03, 0.05, 0.07, 0.14, 0.07, 0.04, 0.035, 0.03, 0.035, 0.035, 0.07, 0.07, 0.035, 0.04, 0.04, 0.04, 0.04, 0.04, 0.04, 0.03][hh];
      const sal = Math.round(d.salida * salPerf * (0.9 + 0.2 * h('s')));
      wip = Math.max(800, wip + ent - sal);
      const cls = Math.round(ent * (0.95 + 0.08 * h('c')));
      out.push({ h: hh, entradas: ent, clasificados: cls, salidas: sal, enCentro: wip, incidencias: Math.round(d.incidencias * PERF[hh] * (0.6 + 0.8 * h('i'))),
        colaInduccion: Math.round(Math.max(0, ent - (CIM.datos.CENTROS[centroId].lineasInduccion * CIM.datos.CENTROS[centroId].ritmoLinea * 60)) * 0.6 + 120 * h('q')) });
    }
    if (d.paradaSorter) { const hh = 10 + Math.floor(U.hrand(key + 'ps') * 9); out[hh].colaInduccion += d.paradaSorter * 45; out[hh].evento = 'Parada del sorter (' + d.paradaSorter + ' min)'; }
    return out;
  }

  function rango(centroId, desdeKey, hastaKey) {
    const out = [];
    let t = U.fromDayKey(desdeKey);
    const fin = U.fromDayKey(hastaKey);
    let guard = 0;
    while (t <= fin && guard++ < 1200) { out.push(dia(centroId, U.dayKey(t + 12 * HOUR))); t = U.addDays(t, 1); }
    return out;
  }

  /* Día de hoy (o cualquier día dentro de la simulación) a partir de los eventos */
  const P = M.Mundo.prototype;
  P.diaReal = function (dia0, T) {
    const fin = Math.min(dia0 + DAY, T);
    const ent = this.hitos('tRec', dia0, fin), sal = this.hitos('tSal', dia0, fin), cls = this.hitos('tCls', dia0, fin);
    const salidas = this.salidas.filter((s) => s.tProg >= dia0 && s.tProg < dia0 + DAY);
    const hechas = salidas.filter((s) => s.tSal && s.tSal <= fin);
    const tarde = hechas.filter((s) => s.retraso);
    const incid = this.incidencias.filter((i) => i.t >= dia0 && i.t < fin && !i.auto);
    const cams = this.camiones.filter((c) => c.tLleg >= dia0 && c.tLleg < fin);
    // tiempo medio desde la llegada al centro hasta la carga (paquetes cargados hoy)
    let sum = 0, n = 0;
    for (const p of this.paquetes) {
      if (!p.tCon || p.tCon < dia0 || p.tCon > fin || !p.tRec || p.exc || p.cus) continue;
      if (n > 6000 && (p.i & 7)) continue; // muestra
      sum += p.tCon - p.tRec; n++; // tiempo de proceso: de la descarga a la jaula de su salida
    }
    return {
      fecha: U.dayKey(dia0 + 12 * HOUR), paquetes: cls, entrada: ent, salida: sal, camiones: cams.length, salidas: salidas.length, salidasHechas: hechas.length,
      retrasos: tarde.length, aTiempo: hechas.length ? Math.round(1000 * (hechas.length - tarde.length) / hechas.length) / 10 : 100,
      incidencias: incid.length, danados: incid.filter((i) => i.tipo === 'DAN').length, perdidos: incid.filter((i) => i.tipo === 'PER').length,
      erroresClas: incid.filter((i) => i.tipo === 'CLA').length, sinEscaneo: incid.filter((i) => i.tipo === 'ETQ').length,
      tMedio: n ? Math.round(sum / n / MIN) : 0, parcial: fin < dia0 + DAY, hito: null
    };
  };

  /* Espera media desde la jaula hasta la carga (red y reparto) para lo cargado en las últimas horas */
  P.esperaCarga = function (T) {
    let sr = 0, nr = 0, sl = 0, nl = 0;
    for (const p of this.paquetes) {
      if (!p.tCar || p.tCar > T || p.tCar < T - 6 * HOUR || !p.tCon || (p.i & 3)) continue;
      if (this.rutas[p.ruta].tipo === 'arrastre') { sr += p.tCar - p.tCon; nr++; } else { sl += p.tCar - p.tCon; nl++; }
    }
    return nr || nl ? { red: nr ? sr / nr : 0, local: nl ? sl / nl : 0 } : null;
  };

  /* Perfil horario real de un día (desde los eventos) */
  P.horasReal = function (dia0, T) {
    const out = [];
    const E = this.E;
    for (let hh = 0; hh < 24; hh++) {
      const a = dia0 + hh * HOUR, b = a + HOUR;
      if (a > T) { out.push({ h: hh, futuro: true }); continue; }
      const bb = Math.min(b, T);
      const enCentro = [E.EN_PATIO, E.RECIBIDO, E.INDUCIDO, E.CLASIFICADO, E.EN_CONTENEDOR, E.EN_STAGING, E.CARGADO, E.EN_INCIDENCIA, E.EN_CUSTODIA].reduce((acc, s) => acc + this.enEstado(s, bb), 0);
      out.push({ h: hh, entradas: this.hitos('tRec', a, bb), clasificados: this.hitos('tCls', a, bb), salidas: this.hitos('tSal', a, bb), enCentro,
        colaInduccion: this.enEstado(E.RECIBIDO, bb), incidencias: this.incidencias.filter((i) => i.t >= a && i.t < bb && !i.auto).length, parcial: b > T });
    }
    return out;
  };

  CIM.historico = { dia, horas, rango };
})(typeof window !== 'undefined' ? window : globalThis);
