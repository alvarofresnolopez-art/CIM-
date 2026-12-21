/* =====================================================================
   06-ia.js — capa de inteligencia operativa.

   Predicción (saturación, retrasos), optimización (dónde poner a la
   gente), detección de anomalías y un asistente que responde preguntas
   sobre la operación. En esta versión los modelos son reglas y
   estadística sobre los eventos del centro; el punto de integración para
   un modelo de lenguaje real es `preguntar()` (en la demo publicada se
   usa Claude cuando el visor lo permite; ver 30-ia-ui.js).
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos, M = CIM.motor, H = CIM.historico;
  const { MIN, HOUR, DAY } = U;
  const P = M.Mundo.prototype;

  const PROD_STD = { RCP: 450, IND: 560, CLS: 900, CON: 520, EXP: 480 }; // paquetes/hora por operario
  const ZONA_HITO = { RCP: 'tRec', IND: 'tInd', CLS: 'tCls', CON: 'tCon', EXP: 'tCar' };
  const ZONA_NOMBRE = { RCP: 'Descarga', IND: 'Inducción', CLS: 'Clasificación', CON: 'Consolidación', EXP: 'Carga', INC: 'Incidencias', CUS: 'Custodia', PAT: 'Patio' };

  /* Carga de trabajo de la próxima hora frente al personal presente */
  P.cargaZonas = function (T) {
    const pt = this.personalTurno(T);
    const out = [];
    for (const z of pt.zonas) {
      const h = ZONA_HITO[z.id];
      if (!h) { out.push(Object.assign({ demanda: null, necesarios: z.plan, margen: z.presentes - z.plan, ocupacion: null }, z)); continue; }
      const demanda = this.hitos(h, T, T + HOUR);
      const necesarios = Math.max(1, Math.ceil(demanda / PROD_STD[z.id]));
      out.push(Object.assign({ demanda, necesarios, margen: z.presentes - necesarios, ocupacion: Math.round(100 * necesarios / Math.max(1, z.presentes)) }, z));
    }
    return out;
  };

  /* Productividad de descarga por muelle (hoy), corregida por el tipo de vehículo */
  P.ritmoMuelles = function (T) {
    const dia = U.startOfDay(T);
    const acc = this.muellesEntrada.map((m) => ({ id: m.id, paq: 0, min: 0, esperado: 0, camiones: 0 }));
    for (const c of this.camiones) {
      if (c.tIni < dia || c.tFin > T) continue;
      const a = acc[c.muelle];
      const min = (c.tFin - c.tIni) / MIN;
      a.paq += c.recibidos; a.min += min; a.esperado += min * (c.lh ? 26 : 14); a.camiones++;
    }
    let tp = 0, tm = 0, te = 0;
    for (const a of acc) { tp += a.paq; tm += a.min; te += a.esperado; }
    const media = tm ? tp / tm : 0, efMedia = te ? tp / te : 1;
    for (const a of acc) {
      a.ritmo = a.min ? a.paq / a.min : null;
      a.eficiencia = a.esperado ? a.paq / a.esperado : null;
      a.vsMedia = a.eficiencia !== null && a.camiones ? Math.round(100 * (a.eficiencia / efMedia - 1)) : null;
    }
    return { media, muelles: acc };
  };

  /* Panel de IA: resumen, predicciones, recomendaciones, anomalías y retrasos */
  P.ia = function (T) {
    const key = Math.floor(T / MIN) + ':' + this.version;
    if (this._iaC && this._iaC.k === key) return this._iaC.v;
    const E = this.E;
    const esc = this.cfg.escala;
    const pred = [], rec = [], anom = [], ret = [];
    // --- predicción de saturación en la cola de inducción ---
    const umbral = Math.round(650 * esc);
    let satT = 0, satN = 0;
    for (let t = T + 15 * MIN; t <= T + 150 * MIN; t += 5 * MIN) {
      const q = this.enEstado(E.RECIBIDO, t);
      if (q > umbral) { satT = t; satN = q; break; }
    }
    if (satT) {
      let pico = satN, tPico = satT;
      for (let t = satT; t <= satT + 90 * MIN; t += 5 * MIN) { const q = this.enEstado(E.RECIBIDO, t); if (q > pico) { pico = q; tPico = t; } }
      pred.push({ id: 'sat', nivel: 'aviso', texto: 'A las ' + U.hhmm(satT) + ' se prevé saturación en la inducción', detalle: 'Cola estimada de ' + U.fmtN(pico) + ' paquetes hacia las ' + U.hhmm(tPico) + ' (normal: menos de ' + U.fmtN(umbral) + ').', t: satT, confianza: 78 + Math.round(U.hrand('c' + satT) * 15) });
    } else pred.push({ id: 'sat', nivel: 'ok', texto: 'Sin saturación prevista en las próximas 2 horas', detalle: 'La cola de inducción se mantiene por debajo de ' + U.fmtN(umbral) + ' paquetes.', confianza: 85 });
    // volumen que llega en las próximas 2 horas
    const llegan = this.hitos('tRec', T, T + 2 * HOUR);
    const previsto = this.previstoRecepcion(T, T + 2 * HOUR);
    const dif = previsto ? Math.round(100 * (llegan / previsto - 1)) : 0;
    pred.push({ id: 'vol', nivel: dif > 12 ? 'aviso' : 'info', texto: 'Entre las ' + U.hhmm(T) + ' y las ' + U.hhmm(T + 2 * HOUR) + ' llegarán unos ' + U.fmtN(Math.round(llegan / 50) * 50) + ' paquetes',
      detalle: (dif >= 0 ? '+' : '') + dif + ' % respecto a lo habitual a estas horas, según las prealertas recibidas.', confianza: 90 });
    // carriles que superarán su capacidad
    for (const r of this.rutas) {
      const ahora = this.carril(r, T);
      for (let t = T + 15 * MIN; t <= T + 120 * MIN; t += 15 * MIN) {
        const n = this.carril(r, t);
        if (n > r.capCarril && ahora <= r.capCarril) {
          pred.push({ id: 'car' + r.id, nivel: 'aviso', texto: 'El carril ' + r.carril + ' (' + r.id + ') superará su capacidad a las ' + U.hhmm(t), detalle: U.fmtN(n) + ' paquetes previstos para ' + U.fmtN(r.capCarril) + ' de capacidad.', t, confianza: 74 });
          break;
        }
      }
      if (pred.length > 5) break;
    }
    // --- riesgo de retraso por salida ---
    for (const s of this._salidasCerca(T)) {
      if (s.tProg <= T || s.tProg > T + 3 * HOUR || (s.tSal && s.tSal <= T)) continue;
      const e = this.salidaEstado(s, T);
      if (e.riesgo && e.riesgo.prob >= 25 && e.prev > 0) ret.push({ salida: s.id, codigo: s.codigo, hora: s.tProg, prob: e.riesgo.prob, pend: e.pend, texto: 'La salida ' + s.codigo + ' tiene un ' + e.riesgo.prob + ' % de probabilidad de retrasarse' });
    }
    ret.sort((a, b) => b.prob - a.prob);
    // --- optimización de personal ---
    const cz = this.cargaZonas(T).filter((z) => z.demanda !== null);
    const falta = cz.filter((z) => z.margen < 0).sort((a, b) => a.margen - b.margen)[0];
    const sobra = cz.filter((z) => z.margen >= 2).sort((a, b) => b.margen - a.margen)[0];
    if (falta && sobra) {
      const n = Math.max(1, Math.min(-falta.margen, sobra.margen - 1, 3));
      const durMin = 20 + 10 * Math.min(4, Math.round(-falta.margen));
      rec.push({ id: 'mov:' + sobra.id + ':' + falta.id, tipo: 'personal', prioridad: -falta.margen >= 2 ? 'Alta' : 'Media',
        texto: 'Recomiendo mover ' + n + ' operario' + (n > 1 ? 's' : '') + ' de ' + ZONA_NOMBRE[sobra.id] + ' a ' + ZONA_NOMBRE[falta.id] + ' durante los próximos ' + durMin + ' minutos',
        motivo: ZONA_NOMBRE[falta.id] + ' necesita ' + falta.necesarios + ' personas para ' + U.fmtN(falta.demanda) + ' paquetes en la próxima hora y hay ' + falta.presentes + '; ' + ZONA_NOMBRE[sobra.id] + ' tiene ' + sobra.margen + ' de margen.',
        tarea: { titulo: 'Reubicar ' + n + ' operario' + (n > 1 ? 's' : '') + ' de ' + ZONA_NOMBRE[sobra.id] + ' a ' + ZONA_NOMBRE[falta.id], zona: falta.id, desde: sobra.id, prioridad: 'Alta', estimado: durMin, operarios: n,
          instrucciones: 'Trasladar ' + n + ' operario' + (n > 1 ? 's' : '') + ' de ' + ZONA_NOMBRE[sobra.id] + ' a ' + ZONA_NOMBRE[falta.id] + ' durante ' + durMin + ' min y volver a revisar la carga de trabajo.' } });
    }
    const fl = this.flujo(T);
    if (fl.cuello && fl.ratioCuello > 1.6) {
      const et = fl.etapas.find((e) => e.id === fl.cuello);
      rec.push({ id: 'cuello', tipo: 'flujo', prioridad: 'Alta', texto: 'Reforzar ' + CIM.alertas.nombreCuello(fl.cuello) + ': la espera es de ' + U.fmtD(et.espera) + ' min (normal ' + U.fmtD(et.normal) + ')',
        motivo: U.fmtN(et.n) + ' paquetes esperando. Abrir la línea de inducción de reserva reduce la cola en unos 20 minutos.',
        tarea: { titulo: 'Abrir línea de inducción de reserva', zona: 'IND', prioridad: 'Alta', estimado: 25, operarios: 2, instrucciones: 'Activar la línea de reserva y asignar 2 operarios hasta que la cola baje de ' + U.fmtN(umbral) + ' paquetes.' } });
    }
    for (const r of this.rutas) {
      const n = this.carril(r, T);
      if (n > r.capCarril) {
        const jaulas = Math.ceil((n - r.capCarril) / (r.tipo === 'arrastre' ? 170 : 120)) + 1;
        rec.push({ id: 'car:' + r.id, tipo: 'staging', prioridad: 'Alta', texto: 'Reubicar ' + jaulas + ' jaulas del carril ' + r.carril + ' al carril de desbordamiento',
          motivo: r.id + ' está ' + U.fmtN(n - r.capCarril) + ' paquetes por encima de capacidad.',
          tarea: { titulo: 'Reubicar ' + jaulas + ' jaulas de ' + r.carril, zona: 'STG', prioridad: 'Alta', estimado: 6 * jaulas, operarios: 2, instrucciones: 'Mover ' + jaulas + ' jaulas del carril ' + r.carril + ' al carril de desbordamiento D-01 y avisar a carga.' } });
        if (rec.length > 4) break;
      }
    }
    if (ret.length && ret[0].prob >= 60) {
      const s = this.salidas.find((x) => x.id === ret[0].salida);
      rec.push({ id: 'ret:' + s.id, tipo: 'salida', prioridad: 'Alta', texto: 'Reforzar la carga de ' + s.codigo + ' con 2 operarios',
        motivo: ret[0].texto + ': quedan ' + U.fmtN(ret[0].pend) + ' paquetes por cargar.',
        tarea: { titulo: 'Reforzar carga de ' + s.codigo, zona: 'EXP', prioridad: 'Crítica', estimado: 20, operarios: 2, instrucciones: 'Asignar 2 operarios a la carga del vehículo ' + (this.vehiculos[s.vehiculo] || {}).matricula + ' hasta completar la salida.' } });
    }
    // --- anomalías ---
    const rm = this.ritmoMuelles(T);
    for (const m of rm.muelles) if (m.vsMedia !== null && m.vsMedia <= -15 && m.camiones >= 2) anom.push({ id: 'muelle:' + m.id, texto: 'La productividad del muelle ' + m.id + ' es un ' + Math.abs(m.vsMedia) + ' % inferior a la media', detalle: U.fmtD(m.ritmo, 1) + ' paquetes/min frente a ' + U.fmtD(rm.media, 1) + ' de media en ' + m.camiones + ' camiones descargados hoy. Revisar rampa niveladora y dotación.' });
    const hoy = this.diaReal(U.startOfDay(T), T);
    const ult = [];
    for (let k = 1; k <= 7; k++) ult.push(H.dia(this.centroId, U.dayKey(U.startOfDay(T) - k * DAY + 12 * HOUR)));
    const tMedioRef = Math.round(U.sum(ult, (d) => d.tMedio) / ult.length);
    if (hoy.tMedio && Math.abs(hoy.tMedio / tMedioRef - 1) > 0.15) anom.push({ id: 'tmedio', texto: 'El tiempo medio de proceso (descarga a jaula) es de ' + hoy.tMedio + ' min, un ' + Math.abs(Math.round(100 * (hoy.tMedio / tMedioRef - 1))) + ' % ' + (hoy.tMedio > tMedioRef ? 'más' : 'menos') + ' que la media de los últimos 7 días', detalle: 'Media de referencia: ' + tMedioRef + ' min.' });
    const dan = this.incidencias.filter((i) => i.tipo === 'DAN' && i.t >= U.startOfDay(T) && i.t <= T && i.paquete >= 0);
    if (dan.length >= 4) {
      const porCli = U.groupCount(dan, (i) => this.paquetes[i.paquete].cli);
      const [cli, n] = [...porCli.entries()].sort((a, b) => b[1] - a[1])[0];
      if (n / dan.length >= 0.3) anom.push({ id: 'dan', texto: D.CLIENTES[cli].nombre + ' concentra el ' + Math.round(100 * n / dan.length) + ' % de los paquetes dañados de hoy', detalle: n + ' de ' + dan.length + ' daños. Conviene revisar su embalaje y reclamar al origen si procede.' });
    }
    // --- resumen en una frase (lo que el supervisor necesita saber ya) ---
    const enCentro = [E.EN_PATIO, E.RECIBIDO, E.INDUCIDO, E.CLASIFICADO, E.EN_CONTENEDOR, E.EN_STAGING, E.CARGADO, E.EN_INCIDENCIA, E.EN_CUSTODIA].reduce((a, s) => a + this.enEstado(s, T), 0);
    const pendCls = this.enEstado(E.EN_PATIO, T) + this.enEstado(E.RECIBIDO, T) + this.enEstado(E.INDUCIDO, T);
    let zonaB = 0, capB = 0, zonaA = 0, capA = 0;
    for (const r of this.rutas) { if (r.tipo === 'reparto') { zonaB += this.carril(r, T); capB += r.capCarril; } else { zonaA += this.carril(r, T); capA += r.capCarril; } }
    const pA = Math.round(100 * zonaA / Math.max(1, capA)), pB = Math.round(100 * zonaB / Math.max(1, capB));
    const partes = ['Hay ' + U.fmtN(enCentro) + ' paquetes en el centro', U.fmtN(pendCls) + ' están pendientes de clasificación', pB >= pA ? 'la zona B (reparto) está al ' + pB + ' % de capacidad' : 'la zona A (red) está al ' + pA + ' % de capacidad'];
    if (ret.length) partes.push('la salida ' + ret[0].codigo + ' tiene riesgo ' + (ret[0].prob >= 60 ? 'alto' : 'medio') + ' de retraso');
    let frase = partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1] + '.';
    if (rec.length) frase += ' ' + rec[0].texto.replace(/^Recomiendo/, 'Recomendamos') + '.';
    const out = { resumen: frase, predicciones: pred.slice(0, 5), recomendaciones: rec.slice(0, 5), anomalias: anom, retrasos: ret.slice(0, 5), cifras: { enCentro, pendCls, zonaA: pA, zonaB: pB } };
    this._iaC = { k: key, v: out };
    return out;
  };

  /* Las anomalías de muelle también generan una alerta de aviso */
  const condBase = P.condiciones;
  P.condiciones = function (T, opts) {
    const out = condBase.call(this, T, opts);
    const m7 = this.muellesEntrada.find((m) => m.factor < 0.85);
    if (m7) {
      const e = this.muelleEstado(m7, T);
      if (e.estado === 'Descargando') out.push({ key: 'anom:' + m7.id, tipo: 'anomalia', sev: 'aviso', ref: { tipo: 'muelle', id: m7.id },
        titulo: 'Productividad del muelle ' + m7.id + ' un ' + Math.round((1 - m7.factor) * 100) + ' % inferior a la media', detalle: [['Detectado por', 'Asistente de operaciones'], ['Posible causa', 'Rampa niveladora lenta o falta de personal']],
        accion: 'Revisar el muelle y reforzar la descarga' });
    }
    return out;
  };

  /* =================================================================
     Asistente: responde preguntas sobre la operación (modo sin conexión)
     ================================================================= */
  const MESES = U.MESES.map((m) => U.normaliza(m));
  function parseFecha(nq, T) {
    const hoy = U.startOfDay(T);
    if (/anteayer/.test(nq)) return { dia: U.addDays(hoy, -2), txt: 'anteayer' };
    if (/\bayer\b/.test(nq)) return { dia: U.addDays(hoy, -1), txt: 'ayer' };
    if (/\bhoy\b/.test(nq)) return { dia: hoy, txt: 'hoy' };
    let m = nq.match(/(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?: de (\d{4}))?/);
    if (m) {
      const lp = U.lp(T);
      let y = m[3] ? +m[3] : lp.y;
      const mo = MESES.indexOf(m[2]) + 1;
      let k = y + '-' + U.p2(mo) + '-' + U.p2(+m[1]);
      if (!m[3] && U.fromDayKey(k) > hoy) { y--; k = y + '-' + U.p2(mo) + '-' + U.p2(+m[1]); }
      return { dia: U.fromDayKey(k), txt: 'el ' + (+m[1]) + ' de ' + U.MESES[mo - 1] + (y !== lp.y ? ' de ' + y : '') };
    }
    m = nq.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    if (m) {
      const lp = U.lp(T);
      let y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : lp.y;
      let k = y + '-' + U.p2(+m[2]) + '-' + U.p2(+m[1]);
      if (!m[3] && U.fromDayKey(k) > hoy) { y--; k = y + '-' + U.p2(+m[2]) + '-' + U.p2(+m[1]); }
      return { dia: U.fromDayKey(k), txt: 'el ' + U.fecha(U.fromDayKey(k)) };
    }
    return null;
  }

  P.datosDia = function (dia, T) {
    const hoy = U.startOfDay(T);
    if (dia === hoy) return Object.assign(this.diaReal(dia, T), { real: true });
    return H.dia(this.centroId, U.dayKey(dia + 12 * HOUR));
  };
  function mediaMismoDia(centroId, dia, semanas) {
    const xs = [];
    for (let k = 1; k <= semanas; k++) xs.push(H.dia(centroId, U.dayKey(dia - k * 7 * DAY + 12 * HOUR)));
    const avg = (f) => U.sum(xs, f) / xs.length;
    return { paquetes: avg((d) => d.paquetes), retrasos: avg((d) => d.retrasos), incidencias: avg((d) => d.incidencias), tMedio: avg((d) => d.tMedio), ausencias: avg((d) => d.ausencias) };
  }

  P.preguntar = function (q, T) {
    const nq = U.normaliza(q);
    const hoy = U.startOfDay(T);
    const f = parseFecha(nq, T);
    const dia = f ? f.dia : null;
    const nombreDia = (d) => U.DIAS[U.lp(d + 12 * HOUR).dow] + ' ' + U.fechaCorta(d + 12 * HOUR);
    const r = { texto: '', puntos: [], fuentes: [], sugerencias: [] };
    // 1. un paquete concreto
    let m = q.match(/PK-?\s?(\d{6,8})/i) || q.match(/\b([A-Z]{2}\d{10})\b/);
    if (m) {
      const p = this.buscarPaquete(m[0].replace(/\s/g, '').toUpperCase().replace(/^PK(\d)/, 'PK-$1'));
      if (!p) { r.texto = 'No encuentro ese código entre los paquetes del centro. Prueba con el número de seguimiento completo o el código PK.'; return r; }
      const est = D.ESTADOS[this.estado(p, T)];
      const s = p.sal >= 0 ? this.salidas[p.sal] : null;
      r.texto = 'El paquete **' + this.idPaq(p) + '** está **' + (est ? est.nombre.toLowerCase() : 'sin estado') + '**' + (s ? ', asignado a la salida ' + s.codigo + ' de las ' + U.hhmm(s.tProg) : '') + '.';
      const ev = this.eventosPaquete(p, T).slice(0, 4);
      r.puntos = ev.map((e) => U.hhmm(e.t) + ' · ' + e.nombre + (e.lugar ? ' · ' + e.lugar : '') + (e.actor ? ' · ' + e.actor : ''));
      r.fuentes = ['Registro de eventos del paquete'];
      r.ref = { tipo: 'paquete', id: this.idPaq(p) };
      return r;
    }
    // 2. retrasos
    if (/retras|tarde|a tiempo|puntual/.test(nq) && !/camion|llegaron/.test(nq)) {
      const d = dia !== null ? dia : (/ayer/.test(nq) ? U.addDays(hoy, -1) : hoy);
      const x = this.datosDia(d, T), ref = mediaMismoDia(this.centroId, d, 4);
      const etiqueta = d === hoy ? 'Hoy' : (f && f.txt === 'ayer' ? 'Ayer' : 'El ' + nombreDia(d));
      r.texto = etiqueta + ' ' + (d === hoy ? 'llevamos' : 'hubo') + ' **' + x.retrasos + ' salida' + (x.retrasos === 1 ? '' : 's') + ' con retraso** de ' + (x.salidasHechas || x.salidas) + ' (' + U.fmtD(100 - (x.aTiempo || 0), 1) + ' %), frente a una media de ' + U.fmtD(ref.retrasos, 1) + ' en los mismos días de las 4 semanas anteriores.';
      const factores = [];
      const dv = Math.round(100 * (x.paquetes / ref.paquetes - 1));
      factores.push('Volumen: ' + U.fmtN(x.paquetes) + ' paquetes, ' + (dv >= 0 ? '+' : '') + dv + ' % sobre la media' + (dv > 8 ? ' (más carga en las salidas de la tarde)' : ''));
      if (x.paradaSorter) factores.push('Parada del sorter de ' + x.paradaSorter + ' min: la cola de inducción tardó en recuperarse');
      if (x.incidencias) factores.push('Incidencias: ' + U.fmtN(x.incidencias) + (ref.incidencias ? ' (' + (x.incidencias >= ref.incidencias ? '+' : '') + Math.round(100 * (x.incidencias / ref.incidencias - 1)) + ' % sobre la media)' : ''));
      if (x.ausencias !== undefined) factores.push('Personal: ' + x.ausencias + ' ausencias frente a ' + U.fmtD(ref.ausencias, 0) + ' habituales');
      if (d === hoy) {
        const tarde = this.salidas.filter((s) => s.tProg >= hoy && s.tSal && s.tSal <= T && s.retraso);
        for (const s of tarde.slice(0, 4)) factores.push(s.codigo + ' (' + U.hhmm(s.tProg) + '): ' + s.retraso.min + ' min · ' + s.retraso.motivo.toLowerCase());
      }
      if (x.hito) factores.push('Ese día: ' + x.hito);
      r.puntos = factores;
      r.texto += x.retrasos > ref.retrasos + 1 ? ' La causa principal parece ' + (x.paradaSorter ? 'la parada del sorter' : dv > 8 ? 'el exceso de volumen' : 'la combinación de incidencias y personal') + '.' : ' Está dentro de lo normal.';
      r.recomendacion = x.paradaSorter ? 'Revisar el plan de contingencia de clasificación manual para paradas de más de 15 minutos.' : dv > 8 ? 'En días con más de un 8 % de volumen extra, reforzar la carga de la tarde con 2 operarios y adelantar el corte de las salidas más llenas.' : null;
      r.fuentes = [d === hoy ? 'Eventos del día' : 'Histórico agregado por día', 'Salidas y horas de corte'];
      return r;
    }
    // 3. incidencias por franja horaria
    if (/incidenc/.test(nq) && /franja|hora|momento/.test(nq)) {
      const porH = new Array(24).fill(0);
      const desde = hoy - 28 * DAY;
      for (let d = desde; d < hoy; d = U.addDays(d, 1)) H.horas(this.centroId, U.dayKey(d + 12 * HOUR)).forEach((h) => (porH[h.h] += h.incidencias));
      const orden = porH.map((n, h) => [h, n]).sort((a, b) => b[1] - a[1]);
      r.texto = 'En las últimas 4 semanas, la franja con más incidencias es **' + U.p2(orden[0][0]) + ':00–' + U.p2(orden[0][0] + 1) + ':00** (' + U.fmtN(orden[0][1]) + ' incidencias), seguida de ' + U.p2(orden[1][0]) + ':00 y ' + U.p2(orden[2][0]) + ':00.';
      r.puntos = ['Coincide con el pico de recogidas y la mayor cola de inducción', 'Las etiquetas ilegibles y los daños concentran la mayoría de casos en esas horas'];
      r.recomendacion = 'Reforzar el equipo de incidencias con una persona entre las ' + U.p2(orden[0][0] - 1) + ':00 y las ' + U.p2(orden[0][0] + 2) + ':00.';
      r.fuentes = ['Histórico agregado por hora (28 días)'];
      return r;
    }
    // 4. incidencias de un día
    if (/incidenc|danad|perdid|etiqueta/.test(nq)) {
      const d = dia !== null ? dia : hoy;
      if (d === hoy || d >= this.anchor) {
        const inc = this.incidencias.filter((i) => i.t >= d && i.t < Math.min(d + DAY, T) && !i.auto);
        const por = [...U.groupCount(inc, (i) => i.tipo).entries()].sort((a, b) => b[1] - a[1]);
        const abiertas = inc.filter((i) => !this._tResInc(i) || this._tResInc(i) > T).length;
        r.texto = (d === hoy ? 'Hoy' : 'El ' + nombreDia(d)) + ' van **' + inc.length + ' incidencias**, ' + abiertas + ' abiertas ahora mismo.';
        r.puntos = por.slice(0, 6).map(([t, n]) => D.TIPO_INC[t].nombre + ': ' + n);
        const origen = [...U.groupCount(inc.filter((i) => i.camion >= 0 || i.paquete >= 0), (i) => this.camiones[i.camion >= 0 ? i.camion : this.paquetes[i.paquete].cam].origenNombre).entries()].sort((a, b) => b[1] - a[1])[0];
        if (origen) r.puntos.push('Origen con más incidencias: ' + origen[0] + ' (' + origen[1] + ')');
      } else {
        const x = this.datosDia(d, T);
        r.texto = 'El ' + nombreDia(d) + ' hubo **' + U.fmtN(x.incidencias) + ' incidencias**: ' + x.danados + ' paquetes dañados, ' + x.perdidos + ' no localizados, ' + x.erroresClas + ' errores de clasificación y ' + x.sinEscaneo + ' sin lectura.';
        if (x.hito) r.puntos.push(x.hito);
      }
      r.fuentes = ['Bandeja de incidencias', 'Histórico agregado'];
      return r;
    }
    // 5. un muelle
    m = nq.match(/muelle\s*m?\s?(\d{1,2})/);
    if (m) {
      const id = 'M' + U.p2(+m[1]);
      const mm = this.muellesEntrada.concat(this.muellesSalida).find((x) => x.id === id);
      if (!mm) { r.texto = 'El centro no tiene el muelle ' + id + '.'; return r; }
      const e = this.muelleEstado(mm, T);
      if (mm.tipo === 'entrada') {
        const rm = this.ritmoMuelles(T).muelles.find((x) => x.id === id);
        const paq = this.camiones.filter((c) => c.muelle === mm.i && c.tIni >= hoy && c.tIni <= T);
        r.texto = 'El muelle **' + id + '** está ahora **' + e.estado.toLowerCase() + '**. Hoy ha descargado ' + paq.length + ' camiones y ' + U.fmtN(U.sum(paq, (c) => (c.tFin <= T ? c.recibidos : 0))) + ' paquetes.';
        if (rm && rm.vsMedia !== null) r.puntos.push('Ritmo de descarga: ' + U.fmtD(rm.ritmo, 1) + ' paquetes/min (' + (rm.vsMedia >= 0 ? '+' : '') + rm.vsMedia + ' % frente a la media)');
        if (rm && rm.vsMedia !== null && rm.vsMedia < -15) r.recomendacion = 'Revisar la rampa niveladora y la dotación del muelle ' + id + '.';
      } else {
        const s = e.salida !== undefined ? this.salidas[e.salida] : null;
        r.texto = 'El muelle **' + id + '** (salida) está **' + e.estado.toLowerCase() + '**' + (s ? ' con la salida ' + s.codigo + ' de las ' + U.hhmm(s.tProg) : '') + '.';
      }
      r.fuentes = ['Estado de muelles', 'Eventos de descarga'];
      return r;
    }
    // 5b. qué muelle es menos (o más) eficiente
    if (/muelle/.test(nq) && /eficien|productiv|lento|rapido|peor|mejor/.test(nq)) {
      const rm = this.ritmoMuelles(T);
      const l = rm.muelles.filter((x) => x.eficiencia !== null && x.camiones).sort((a, b) => a.eficiencia - b.eficiencia);
      if (!l.length) { r.texto = 'Todavía no hay descargas terminadas hoy para comparar muelles.'; return r; }
      const peor = l[0], mejor = l[l.length - 1];
      r.texto = 'Hoy el muelle menos eficiente es el **' + peor.id + '**: rinde un ' + Math.abs(peor.vsMedia) + ' % ' + (peor.vsMedia < 0 ? 'por debajo' : 'por encima') + ' de la media una vez corregido el tipo de vehículo (' + U.fmtD(peor.ritmo, 1) + ' paquetes/min). El más eficiente es el ' + mejor.id + ' (' + (mejor.vsMedia >= 0 ? '+' : '') + mejor.vsMedia + ' %).';
      r.puntos = l.map((x) => x.id + ': ' + (x.vsMedia >= 0 ? '+' : '') + x.vsMedia + ' % · ' + U.fmtD(x.ritmo, 1) + ' paquetes/min · ' + x.camiones + ' camiones');
      if (peor.vsMedia < -15) r.recomendacion = 'Revisar la rampa niveladora del ' + peor.id + ' y asignarle los camiones más pequeños hasta repararla.';
      r.fuentes = ['Eventos de descarga de hoy'];
      return r;
    }
    // 6. día de la semana con más volumen
    if (/dia de la semana|que dia.*(mas|menos)/.test(nq)) {
      const acc = new Array(7).fill(0), n = new Array(7).fill(0);
      for (let d = hoy - 56 * DAY; d < hoy; d = U.addDays(d, 1)) { const x = H.dia(this.centroId, U.dayKey(d + 12 * HOUR)); const w = U.lp(d + 12 * HOUR).dow; acc[w] += x.paquetes; n[w]++; }
      const med = acc.map((a, w) => [w, n[w] ? a / n[w] : 0]).sort((a, b) => b[1] - a[1]);
      r.texto = 'En las últimas 8 semanas, el día con más volumen es el **' + U.DIAS[med[0][0]] + '** (' + U.fmtN(med[0][1]) + ' paquetes de media) y el de menos, el ' + U.DIAS[med[6][0]] + ' (' + U.fmtN(med[6][1]) + ').';
      r.puntos = med.map(([w, v]) => U.DIAS[w] + ': ' + U.fmtN(v));
      r.fuentes = ['Histórico agregado por día (56 días)'];
      return r;
    }
    // 7. tiempos
    if (/tiempo|tardamos|cuanto tarda|llegada hasta|desde que llega/.test(nq)) {
      const d = dia !== null ? dia : hoy;
      const x = this.datosDia(d, T), ref = mediaMismoDia(this.centroId, d, 4);
      r.texto = (d === hoy ? 'Hoy' : 'El ' + nombreDia(d)) + ', un paquete tarda de media **' + x.tMedio + ' min** desde que se descarga hasta que está en la jaula de su salida (referencia: ' + Math.round(ref.tMedio) + ' min).';
      if (d === hoy) {
        const esp = this.esperaCarga(T);
        if (esp) r.texto += ' Después espera de media ' + U.dur(esp.red) + ' hasta cargarse en su camión de red; los de reparto local esperan a la salida de las furgonetas (' + U.dur(esp.local) + ' de media).';
        const fl = this.flujo(T);
        r.puntos = fl.etapas.filter((e) => e.espera !== null && e.espera !== undefined && e.normal).map((e) => e.nombre + ': ' + U.fmtD(e.espera, 1) + ' min de espera ahora (normal ' + U.fmtD(e.normal, 1) + ')');
      }
      r.fuentes = ['Eventos de descarga, consolidación y carga'];
      return r;
    }
    // 8. personal
    if (/personal|operari|plantilla|gente|productiv/.test(nq)) {
      const cz = this.cargaZonas(T);
      const pt = this.personalTurno(T);
      r.texto = 'En el ' + pt.turno.etiqueta.toLowerCase() + ' hay **' + pt.presentes + ' de ' + pt.total + ' operarios** presentes.';
      r.puntos = cz.map((z) => ZONA_NOMBRE[z.id] + ': ' + z.presentes + ' presentes' + (z.demanda !== null ? ', ' + z.necesarios + ' necesarios para la próxima hora' + (z.margen < 0 ? ' (faltan ' + -z.margen + ')' : '') : ''));
      const ia = this.ia(T);
      const rp = ia.recomendaciones.find((x) => x.tipo === 'personal');
      if (rp) r.recomendacion = rp.texto + '.';
      r.nota = 'Las métricas se muestran por zona y equipo; las individuales requieren un permiso específico.';
      r.fuentes = ['Cuadrante del turno', 'Previsión de la próxima hora'];
      return r;
    }
    // 9. qué ocurrió un día
    if (dia !== null || /que (ocurrio|paso)|resumen/.test(nq)) {
      const d = dia !== null ? dia : U.addDays(hoy, -1);
      const x = this.datosDia(d, T);
      r.texto = (d === hoy ? 'Hoy, hasta ahora' : 'El ' + nombreDia(d)) + ' se procesaron **' + U.fmtN(x.paquetes) + ' paquetes**' + (x.camiones ? ' de ' + x.camiones + ' camiones' : '') + ', con ' + U.fmtN(x.incidencias) + ' incidencias y ' + x.retrasos + ' salidas con retraso.';
      if (x.hito) r.puntos.push(x.hito);
      if (!x.real) {
        const ref = mediaMismoDia(this.centroId, d, 4);
        const dv = Math.round(100 * (x.paquetes / ref.paquetes - 1));
        r.puntos.push('Volumen ' + (dv >= 0 ? '+' : '') + dv + ' % respecto a los mismos días de las semanas anteriores');
        r.puntos.push('SLA: ' + U.fmtD(x.sla, 1) + ' % · Tiempo medio de proceso: ' + x.tMedio + ' min');
        if (x.paradaSorter) r.puntos.push('Parada del sorter: ' + x.paradaSorter + ' min');
      }
      r.fuentes = ['Histórico agregado por día'];
      r.ref = { tipo: 'dia', id: U.dayKey(d + 12 * HOUR) };
      return r;
    }
    // 10. volumen
    if (/cuant|volumen|paquetes|procesa/.test(nq)) {
      const x = this.datosDia(hoy, T);
      r.texto = 'Hoy llevamos **' + U.fmtN(x.entrada) + ' paquetes recibidos** y ' + U.fmtN(x.salida) + ' salidos. La previsión para el día completo es de unos ' + U.fmtN(Math.round(this.previstoRecepcion(hoy, hoy + DAY) / 100) * 100) + '.';
      r.fuentes = ['Eventos del día', 'Previsión por prealertas'];
      return r;
    }
    // respuesta por defecto
    const ia = this.ia(T);
    r.texto = ia.resumen;
    r.sugerencias = ['¿Por qué ayer tuvimos tantos retrasos?', '¿Qué día de la semana tenemos más volumen?', '¿Qué muelle es menos eficiente?', '¿En qué franja horaria se producen más incidencias?', '¿Cuánto tardamos desde la llegada hasta la carga?'];
    r.fuentes = ['Estado del centro en tiempo real'];
    return r;
  };

  CIM.ia = { ZONA_NOMBRE, PROD_STD, parseFecha };
})(typeof window !== 'undefined' ? window : globalThis);
