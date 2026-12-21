/* =====================================================================
   04-alertas.js — motor de alertas.

   Cada dos minutos se evalúan las reglas sobre el estado del centro. Una
   alerta nace cuando su condición se cumple y se cierra sola cuando deja
   de cumplirse; además, alguien puede marcarla como vista o resolverla.
   Queda el historial: cuándo apareció, quién la vio, quién la resolvió y
   cuánto duró.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos, M = CIM.motor;
  const { MIN, HOUR } = U;
  const ST = M.ST;
  const P = M.Mundo.prototype;
  const PASO = 2 * MIN;
  const SEV_ORDEN = { critica: 0, importante: 1, aviso: 2, info: 3 };
  const SEV_NOMBRE = { critica: 'Crítico', importante: 'Importante', aviso: 'Aviso', info: 'Información' };

  /* Umbrales configurables (Administración > Reglas > Alertas) */
  P.umbrales = function () {
    const a = this.extra.ajustes.umbrales || {};
    return Object.assign({ esperaPatio: 25, esperaPatioCritica: 40, carrilAviso: 90, riesgoCritico: 60, riesgoImportante: 35, sinAsignar: 150, capVehiculo: 95, cuello: 2.2 }, a);
  };

  /* Condiciones que se cumplen en el instante T */
  P.condiciones = function (T, opts = {}) {
    const E = this.E;
    const u = this.umbrales();
    const out = [];
    // 1. salidas en riesgo
    for (const s of this._salidasCerca(T)) {
      if (s.tProg <= T || s.tProg > T + 75 * MIN || (s.tSal && T >= s.tSal)) continue;
      const e = this.salidaEstado(s, T);
      if (!e.riesgo || e.prev === 0) continue;
      const r = e.riesgo;
      if (r.prob >= u.riesgoImportante) {
        const crit = r.prob >= u.riesgoCritico;
        out.push({
          key: 'riesgo:' + s.id, tipo: 'salida', sev: crit ? 'critica' : 'importante', ref: { tipo: 'salida', id: s.id },
          titulo: crit ? 'Salida ' + s.codigo + ' no llegará a tiempo' : 'Salida ' + s.codigo + ' puede retrasarse',
          detalle: [['Salida', U.hhmm(s.tProg)], ['Hora actual', U.hhmm(T)], ['Paquetes pendientes', U.fmtN(e.pend)], ['Velocidad de carga', r.vel + ' paquetes/min'],
            ['Tiempo necesario', r.necesario + ' min'], ['Tiempo disponible', Math.max(0, r.disponible) + ' min'], ['Probabilidad de retraso', r.prob + ' %']],
          accion: 'Reforzar la carga o reasignar los pendientes a la siguiente salida'
        });
      }
      if (e.prev / s.cap * 100 >= u.capVehiculo && s.tProg - T < 3 * HOUR) {
        const v = this.vehiculos[s.vehiculo];
        out.push({ key: 'capveh:' + s.id, tipo: 'vehiculo', sev: 'aviso', ref: { tipo: 'salida', id: s.id },
          titulo: 'Vehículo ' + (v ? v.matricula : '') + ' próximo a capacidad',
          detalle: [['Salida', s.codigo + ' · ' + U.hhmm(s.tProg)], ['Previstos', U.fmtN(e.prev) + ' de ' + U.fmtN(s.cap)], ['Ocupación', Math.round(e.prev / s.cap * 100) + ' %']],
          accion: 'Preparar un segundo vehículo o desviar a la siguiente salida' });
      }
      if (s.averia && T >= s.tProg - 35 * MIN) {
        out.push({ key: 'veh:' + s.id, tipo: 'vehiculo', sev: 'critica', ref: { tipo: 'salida', id: s.id },
          titulo: 'Vehículo averiado en la salida ' + s.codigo, detalle: [['Causa', s.averia.causa], ['Salida prevista', U.hhmm(s.tProg)], ['Retraso estimado', s.averia.min + ' min']],
          accion: 'Asignar vehículo de sustitución y trasvasar la carga' });
      }
    }
    // 2. muelles bloqueados
    for (const m of this.muellesEntrada.concat(this.muellesSalida)) {
      const e = this.muelleEstado(m, T);
      if (e.estado === 'Bloqueado') out.push({ key: 'muelle:' + m.id, tipo: 'muelle', sev: 'critica', ref: { tipo: 'muelle', id: m.id },
        titulo: 'Muelle ' + m.id + ' bloqueado', detalle: [['Desde', U.hhmm(e.desde)], ['Duración', U.dur(T - e.desde)], ['Motivo', e.motivo || this._motivoBloqueo(m, T)]],
        accion: 'Reasignar los camiones previstos a otros muelles y avisar a mantenimiento' });
    }
    // 3. carriles de staging por encima de capacidad
    const umbralCarril = u.carrilAviso / 100;
    for (const r of this.rutas) {
      const n = this.carril(r, T);
      if (n > r.capCarril) out.push({ key: 'carril:' + r.id, tipo: 'staging', sev: 'critica', ref: { tipo: 'ruta', id: r.id },
        titulo: r.id + ' está ' + U.fmtN(n - r.capCarril) + ' paquetes por encima de capacidad', detalle: [['Carril', r.carril], ['En staging', U.fmtN(n)], ['Capacidad', U.fmtN(r.capCarril)]],
        accion: 'Abrir carril de desbordamiento o adelantar la carga' });
      else if (n > r.capCarril * umbralCarril) out.push({ key: 'carril:' + r.id, tipo: 'staging', sev: 'aviso', ref: { tipo: 'ruta', id: r.id },
        titulo: 'Carril ' + r.carril + ' (' + r.id + ') al ' + Math.round(n / r.capCarril * 100) + ' %', detalle: [['En staging', U.fmtN(n)], ['Capacidad', U.fmtN(r.capCarril)]],
        accion: 'Vigilar y preparar carril de desbordamiento' });
    }
    // 4. camiones esperando muelle
    for (const c of this._camionesCerca(T)) {
      if (!(T >= c.tLleg && T < c.tMuelle)) continue;
      const espera = (T - c.tLleg) / MIN;
      if (espera >= u.esperaPatio) out.push({ key: 'espera:' + c.id, tipo: 'patio', sev: espera >= u.esperaPatioCritica ? 'critica' : 'importante', ref: { tipo: 'camion', id: c.id },
        titulo: 'Camión ' + c.id + ' lleva ' + Math.round(espera) + ' min en patio sin muelle', detalle: [['Origen', c.origenNombre], ['Matrícula', c.matricula], ['Paquetes', U.fmtN(c.previstos)], ['Muelle previsto', this.muellesEntrada[c.muelle].id + ' a las ' + U.hhmm(c.tMuelle)]],
        accion: 'Asignar otro muelle libre o acelerar la descarga en curso' });
    }
    // 5. paradas de equipos
    for (const p of this.paradas) {
      if (p.tipo === 'CIN' && T >= p.t0 && T < p.t1) out.push({ key: 'parada:' + p.t0, tipo: 'equipo', sev: 'critica', ref: { tipo: 'zona', id: 'CLS' },
        titulo: 'Sorter parado: ' + p.linea, detalle: [['Desde', U.hhmm(p.t0)], ['Causa', p.causa], ['Capacidad actual', 'clasificación manual de emergencia']],
        accion: 'Activar clasificación manual y avisar a mantenimiento' });
    }
    // 6. incidencias de alto valor sin atender
    for (const inc of this._incAbiertas(T)) {
      if (inc.prioridad !== 'Crítica' || inc.paquete < 0) continue;
      if (T - inc.t < 10 * MIN) continue;
      out.push({ key: 'incav:' + inc.id, tipo: 'incidencia', sev: 'critica', ref: { tipo: 'incidencia', id: inc.id },
        titulo: 'Incidencia crítica ' + inc.id + ' lleva ' + Math.round((T - inc.t) / MIN) + ' min abierta', detalle: [['Tipo', D.TIPO_INC[inc.tipo].nombre], ['Paquete', this.idPaq(this.paquetes[inc.paquete])]],
        accion: 'Asignar responsable y resolver' });
    }
    // 7. paquetes sin asignación a su salida prevista (cálculo más costoso: se refresca cada 6 min)
    if (!opts.ligero || !this._sinAsig) {
      let n = 0;
      for (const p of this._desplazados()) {
        const s = this.estado(p, T);
        if (s >= E.CLASIFICADO && s <= E.EN_STAGING) n++;
      }
      this._sinAsig = n >= u.sinAsignar ? { key: 'sinasig', tipo: 'planificacion', sev: 'importante', ref: { tipo: 'vista', id: 'paq-db' },
        titulo: U.fmtN(n) + ' paquetes sin asignación a su salida prevista', detalle: [['Motivo', 'Salida llena: pasan a la siguiente salida de su ruta'], ['Paquetes', U.fmtN(n)]],
        accion: 'Revisar capacidad de las salidas o añadir un vehículo' } : { ninguno: true };
    }
    if (this._sinAsig && !this._sinAsig.ninguno) out.push(this._sinAsig);
    // 8. cuello de botella
    const fl = this.flujo(T);
    if (fl.cuello && fl.ratioCuello >= u.cuello) {
      const et = fl.etapas.find((e) => e.id === fl.cuello);
      out.push({ key: 'cuello', tipo: 'flujo', sev: 'importante', ref: { tipo: 'vista', id: 'op-vivo' },
        titulo: 'Cuello de botella en ' + nombreCuello(fl.cuello), detalle: [['Paquetes esperando', U.fmtN(et.n)], ['Espera media', U.fmtD(et.espera) + ' min (normal ' + U.fmtD(et.normal) + ')']],
        accion: 'Reforzar ' + nombreCuello(fl.cuello) + ' con personal de zonas con margen' });
    }
    // 9. integraciones (simulado: una caída breve de ficheros EDI cada pocos días)
    const v = this._ventanaEdi(T);
    if (v) out.push({ key: 'edi:' + v.t0, tipo: 'integracion', sev: 'importante', ref: { tipo: 'vista', id: 'adm-integraciones' },
      titulo: 'Integración EDI: sin ficheros desde hace ' + Math.round((T - v.t0) / MIN) + ' min', detalle: [['Conexión', 'SFTP de clientes'], ['Último fichero', U.hhmm(v.t0)]],
      accion: 'Revisar el servidor SFTP y avisar a soporte' });
    return out;
  };

  function nombreCuello(id) {
    return { EN_PATIO: 'el patio (camiones esperando)', RECIBIDO: 'la inducción', INDUCIDO: 'el escaneo', CLASIFICADO: 'la clasificación' }[id] || 'la operación';
  }

  P._motivoBloqueo = function (m, T) {
    const p = this.paradas.find((x) => x.tipo === 'MUE' && x.muelle === m.i && T >= x.t0 && T < x.t1);
    return p ? p.causa : 'Bloqueo manual';
  };
  P._ventanaEdi = function (T) {
    const dia = U.startOfDay(T);
    if (U.hrand('edi' + this.centroId + dia) > 0.45) return null;
    const t0 = dia + (9 + U.hrand('edi2' + dia) * 9) * HOUR;
    const t1 = t0 + (25 + U.hrand('edi3' + dia) * 25) * MIN;
    return T >= t0 + 20 * MIN && T < t1 ? { t0, t1 } : null;
  };
  P._desplazados = function () {
    if (this._desp && this._desp.v === this.version) return this._desp.l;
    const l = this.paquetes.filter((p) => p.st & ST.DESP);
    this._desp = { v: this.version, l };
    return l;
  };
  P._incAbiertas = function (T) {
    return this.incidencias.filter((i) => i.t <= T && (!this._tResInc(i) || this._tResInc(i) > T) && !i.anulada);
  };
  P._tResInc = function (inc) {
    const ov = inc.ov;
    if (ov && ov.resuelta) return ov.resuelta.t;
    return inc.tRes;
  };

  /* Historial de alertas hasta T (incremental, en una rejilla de 2 min) */
  P.alertas = function (T) {
    const h = this._al || (this._al = { hasta: 0, lista: [], activas: new Map(), v: 0 });
    if (h.v !== this.version && h.hasta > T) { /* cambios: se recalcula desde el último punto */ }
    let t = h.hasta ? h.hasta + PASO : Math.floor((Math.max(this.anchor + 6 * HOUR, this.dia0 - 3 * HOUR)) / PASO) * PASO;
    const lim = Math.floor(T / PASO) * PASO;
    let k = 0;
    for (; t <= lim; t += PASO, k++) {
      const conds = this.condiciones(t, { ligero: k % 3 !== 0 && t < lim });
      const vistas = new Set();
      for (const c of conds) {
        vistas.add(c.key);
        let a = h.activas.get(c.key);
        if (!a) {
          a = { id: 'ALR-' + (100000 + (U.hash32(c.key + ':' + t) % 900000)), key: c.key, t, tFin: 0, sev: c.sev, tipo: c.tipo, titulo: c.titulo, detalle: c.detalle, ref: c.ref, accion: c.accion, max: c.sev };
          h.activas.set(c.key, a);
          h.lista.push(a);
          this._vistaSimulada(a);
        } else {
          a.titulo = c.titulo; a.detalle = c.detalle; a.sev = c.sev;
          if (SEV_ORDEN[c.sev] < SEV_ORDEN[a.max]) a.max = c.sev;
        }
      }
      for (const [key, a] of h.activas) if (!vistas.has(key)) { a.tFin = t; h.activas.delete(key); }
    }
    h.hasta = lim;
    h.v = this.version;
    return h.lista;
  };

  /* En el historial anterior a la sesión, alguien del turno vio y atendió las alertas */
  P._vistaSimulada = function (a) {
    const now = this.ahora();
    if (a.t > now - 4 * MIN) return;
    const sup = this.personal.filter((p) => ['SUPERVISOR', 'JEFE_EQUIPO'].includes(p.rol) && p.turno === this.turnoEn(a.t).id);
    if (!sup.length) return;
    const quien = sup[U.hash32(a.key + a.t) % sup.length];
    a.vista = { u: quien.nombre + ' ' + quien.apellidos.split(' ')[0], t: a.t + (1 + U.hrand(a.key) * 6) * MIN };
  };

  /* Alertas con el estado que ve el usuario en T */
  P.alertasEn = function (T) {
    const lista = this.alertas(T);
    const out = [];
    for (const a of lista) {
      if (a.t > T) continue;
      const ov = this.extra.alertasOv[a.id] || {};
      const activa = !a.tFin || a.tFin > T;
      const vista = ov.vista || (a.vista && a.vista.t <= T ? a.vista : null);
      const resuelta = ov.resuelta || (!activa ? { u: 'Sistema', t: a.tFin, auto: true } : null);
      const estado = resuelta ? 'Resuelta' : vista ? 'Vista' : 'Nueva';
      out.push(Object.assign({}, a, { activa: activa && !ov.resuelta, estado, vista, resuelta, sevNombre: SEV_NOMBRE[a.sev], duracion: (resuelta ? resuelta.t : T) - a.t }));
    }
    out.sort((x, y) => (x.activa === y.activa ? 0 : x.activa ? -1 : 1) || SEV_ORDEN[x.sev] - SEV_ORDEN[y.sev] || y.t - x.t);
    return out;
  };

  CIM.alertas = { SEV_ORDEN, SEV_NOMBRE, nombreCuello };
})(typeof window !== 'undefined' ? window : globalThis);
