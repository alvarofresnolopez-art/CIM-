/* =====================================================================
   09-comandos.js — acciones de los usuarios.

   Cada acción es un comando inmutable {id, tipo, datos, usuario, t} que se
   aplica sobre el mundo. En modo servidor los comandos se guardan en la
   base de datos y todos los navegadores los aplican en el mismo orden,
   así todos ven lo mismo (la PDA escanea y el supervisor lo ve al
   momento). Nada se borra: una corrección es otro comando.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util, D = CIM.datos, M = CIM.motor;
  const { MIN, HOUR } = U;
  const ST = M.ST;
  const P = M.Mundo.prototype;

  P.aplicar = function (cmd) {
    if (cmd.id && this.cmdIds.has(cmd.id)) return this._resultados && this._resultados.get(cmd.id);
    if (cmd.id) this.cmdIds.add(cmd.id);
    this.cmds.push(cmd);
    const t = cmd.t || this.ahora();
    const u = cmd.usuario || { nombre: 'Sistema' };
    const d = cmd.datos || {};
    const fn = COMANDOS[cmd.tipo];
    let res;
    try {
      res = fn ? fn.call(this, d, t, u, cmd) : { error: 'Acción desconocida: ' + cmd.tipo };
    } catch (e) {
      res = { error: e.message || String(e) };
      if (typeof console !== 'undefined') console.error('[comando]', cmd.tipo, e);
    }
    if (!this._resultados) this._resultados = new Map();
    if (cmd.id) this._resultados.set(cmd.id, res);
    this.tocar();
    this._motivoCambio = 'cmd';
    return res;
  };

  P._auditar = function (t, u, accion, elemento, anterior, nuevo, disp) {
    const a = this.extra.auditoria || (this.extra.auditoria = []);
    a.push({ id: 'AUD-' + (6000 + a.length), t, usuario: u.nombre || 'Sistema', accion, elemento: String(elemento || ''), anterior: anterior === undefined ? '' : String(anterior), nuevo: nuevo === undefined ? '' : String(nuevo), dispositivo: u.dispositivo || 'Consola web' });
  };
  P._eventoManual = function (p, t, ev, nombre, u, o) {
    (p.man || (p.man = [])).push(Object.assign({ t, ev, nombre, actor: u.nombre ? u.nombre.split(' ')[0] + ' ' + (u.nombre.split(' ')[1] || '')[0] + '.' : '', dispositivo: u.dispositivo || '', tono: 'info' }, o || {}));
  };

  /* Un paquete vuelve al flujo en el instante t (tras una incidencia, custodia o reencaminamiento) */
  P._reinyectar = function (p, t, salidaForzada) {
    const r = this.rutas[p.ruta];
    if (p.sal >= 0) {
      const s0 = this.salidas[p.sal];
      s0.pk = s0.pk.filter((x) => x !== p.i);
      s0.manual = s0.manual.filter((x) => x !== p.i);
    }
    p.tCls = p.tCls && p.tCls < t ? p.tCls : t + 2 * MIN;
    if (!p.tInd || p.tInd > t) p.tInd = t + MIN;
    if (!p.tRec || p.tRec > t) p.tRec = t;
    p.tRdy = t + 2 * MIN;
    let s = salidaForzada || null;
    if (!s) {
      const exp = D.SERVICIOS[p.srv].express;
      for (const si of r.salidas) {
        const x = this.salidas[si];
        if (x.tCorte < p.tRdy + (exp ? 4 : 8) * MIN) continue;
        if (x.tSal && x.tSal <= t) continue;
        if (x.pk.length >= x.cap * 1.02) continue;
        s = x; break;
      }
    }
    p.saca = -1; p.cont = -1;
    p.tCon = p.tRdy + 90000;
    p.tStg = p.tCon + 8 * MIN;
    p.tCar = 0; p.tSal = 0;
    p.st |= ST.MANUAL;
    if (!s) { p.sal = -1; return null; }
    p.sal = s.i;
    s.pk.push(p.i);
    if (s.fin) {
      const ini = s.tipo === 'arrastre' ? s.tDock : s.tProg - 45 * MIN;
      const tc = Math.max(p.tStg + 3 * MIN, ini);
      if (!s.tSal || tc < s.tSal - MIN) { p.tCar = tc; p.tSal = s.tSal; }
      else if (s.tSal > t) { p.tCar = Math.max(t + 2 * MIN, s.tSal - MIN); p.tStg = Math.min(p.tStg, p.tCar - MIN); p.tCon = Math.min(p.tCon, p.tStg - MIN); p.tSal = s.tSal; }
    } else s.manual.push(p.i);
    return s;
  };

  /* Crear incidencia sobre un paquete: lo saca del flujo hasta que se resuelva */
  P._incidenciaPaquete = function (p, tipo, t, o) {
    const E = this.E;
    const s = this.estado(p, t);
    const inc = this._incidencia(tipo, t, Object.assign({ paquete: p.i, tRes: 0 }, o));
    if (s !== E.SALIDO && s !== E.CARGADO && s >= 0) (p.exc || (p.exc = [])).push({ tipo, t, tRes: 0, inc: inc.i, manual: true });
    return inc;
  };

  const COMANDOS = {
    /* --- sesiones --- */
    'sesion.login'(d, t, u) { this._auditar(t, u, 'Inicio de sesión', d.medio || 'Consola web', '', '', u.dispositivo); return { ok: true }; },
    'sesion.logout'(d, t, u) { this._auditar(t, u, 'Cierre de sesión', 'Consola web'); return { ok: true }; },

    /* --- incidencias --- */
    'incidencia.crear'(d, t, u) {
      const o = { zona: d.zona, desc: d.descripcion || '', prioridad: d.prioridad, reporta: d.reporta !== undefined ? d.reporta : -1 };
      let inc;
      const p = d.paquete ? this.buscarPaquete(d.paquete) : null;
      if (p) inc = this._incidenciaPaquete(p, d.tipo, t, o);
      else {
        if (d.camion) { const c = this.camiones.find((x) => x.id === d.camion); if (c) o.camion = c.i; }
        if (d.salida) { const s = this.salidas.find((x) => x.id === d.salida); if (s) o.salida = s.i; }
        if (d.muelle) { const m = this.muellesEntrada.concat(this.muellesSalida).find((x) => x.id === d.muelle); if (m) o.muelle = m.i; }
        inc = this._incidencia(d.tipo, t, Object.assign({ tRes: 0 }, o));
      }
      inc.ov = { acciones: [], manual: true, creadaPor: u.nombre };
      inc.reportaNombre = u.nombre;
      if (d.fotos) inc.fotos = d.fotos;
      if (d.tipo === 'MUE' && o.muelle !== undefined) this.extra.muellesOv[this.muellesEntrada.concat(this.muellesSalida)[o.muelle].id] = { estado: 'Bloqueado', t, motivo: d.descripcion || 'Incidencia ' + inc.id };
      this._auditar(t, u, 'Alta de incidencia', inc.id, '', D.TIPO_INC[d.tipo].nombre + (p ? ' · ' + this.idPaq(p) : ''));
      return { ok: true, id: inc.id };
    },
    'incidencia.estado'(d, t, u) {
      const inc = this.incidencias.find((x) => x.id === d.id); if (!inc) return { error: 'No existe ' + d.id };
      inc.ov = inc.ov || { acciones: [] };
      const ant = this.filaIncidencia(inc, t).estado;
      inc.ov.estado = d.estado; inc.ov.estadoT = t;
      (inc.ov.acciones || (inc.ov.acciones = [])).push({ t, texto: 'Estado: ' + d.estado, u: u.nombre });
      this._auditar(t, u, 'Cambio de estado de incidencia', d.id, ant, d.estado);
      return { ok: true };
    },
    'incidencia.paso'(d, t, u) {
      const inc = this.incidencias.find((x) => x.id === d.id); if (!inc) return { error: 'No existe ' + d.id };
      inc.ov = inc.ov || { acciones: [] };
      (inc.ov.pasos || (inc.ov.pasos = [])).push(d.paso);
      (inc.ov.acciones || (inc.ov.acciones = [])).push({ t, texto: D.TIPO_INC[inc.tipo].pasos[d.paso], u: u.nombre, paso: d.paso });
      if (!inc.ov.estado) { inc.ov.estado = 'En curso'; inc.ov.estadoT = t; }
      return { ok: true };
    },
    'incidencia.comentario'(d, t, u) {
      const inc = this.incidencias.find((x) => x.id === d.id); if (!inc) return { error: 'No existe ' + d.id };
      inc.ov = inc.ov || { acciones: [] };
      (inc.ov.acciones || (inc.ov.acciones = [])).push({ t, texto: d.texto, u: u.nombre, comentario: true });
      if (d.foto) inc.ov.fotos = (inc.ov.fotos || 0) + 1;
      return { ok: true };
    },
    'incidencia.asignar'(d, t, u) {
      const inc = this.incidencias.find((x) => x.id === d.id); if (!inc) return { error: 'No existe ' + d.id };
      inc.ov = inc.ov || { acciones: [] };
      const ant = this.filaIncidencia(inc, t).asignado;
      inc.ov.asignado = d.asignado;
      (inc.ov.acciones || (inc.ov.acciones = [])).push({ t, texto: 'Asignada a ' + d.asignado, u: u.nombre });
      this._auditar(t, u, 'Asignación de incidencia', d.id, ant, d.asignado);
      return { ok: true };
    },
    'incidencia.prioridad'(d, t, u) {
      const inc = this.incidencias.find((x) => x.id === d.id); if (!inc) return { error: 'No existe ' + d.id };
      inc.ov = inc.ov || { acciones: [] };
      const ant = this.filaIncidencia(inc, t).prioridad;
      inc.ov.prioridad = d.prioridad;
      this._auditar(t, u, 'Cambio de prioridad', d.id, ant, d.prioridad);
      return { ok: true };
    },
    'incidencia.resolver'(d, t, u) {
      const inc = this.incidencias.find((x) => x.id === d.id); if (!inc) return { error: 'No existe ' + d.id };
      const fi = this.filaIncidencia(inc, t);
      if (fi.resuelta) return { error: 'La incidencia ya estaba resuelta' };
      inc.ov = inc.ov || { acciones: [] };
      inc.ov.resuelta = { u: u.nombre, t };
      inc.ov.causa = d.causa || ''; inc.ov.solucion = d.solucion || 'Resuelta';
      inc.ov.cerrada = !!d.cerrar;
      if (inc.paquete >= 0) {
        const p = this.paquetes[inc.paquete];
        const e = p.exc && p.exc.find((x) => x.inc === inc.i);
        if (e) {
          e.tRes = t;
          const accion = d.accion || 'devolver';
          if (accion === 'custodia') { p.cus = { tIn: t, tOut: 0, motivo: d.solucion || 'Retenido tras incidencia', ubic: this._ubicCustodia(p.i), limite: t + 72 * HOUR }; }
          else if (accion === 'devolver_remitente') { p.st |= ST.ANULADO; this._eventoManual(p, t, 'REROUTED', 'Devuelto al remitente', u, { tono: 'warn' }); }
          else this._reinyectar(p, t);
        }
      }
      if (inc.tipo === 'MUE' && inc.muelle >= 0) { const m = this.muellesEntrada.concat(this.muellesSalida)[inc.muelle]; const ov = this.extra.muellesOv[m.id]; if (ov) ov.hasta = t; }
      this._auditar(t, u, 'Resolución de incidencia', d.id, fi.estado, 'Resuelta: ' + (d.solucion || ''));
      return { ok: true };
    },

    /* --- paquetes --- */
    'paquete.reencaminar'(d, t, u) {
      const p = this.buscarPaquete(d.id); if (!p) return { error: 'No encuentro ' + d.id };
      const ant = p.sal >= 0 ? this.salidas[p.sal].codigo : '—';
      let s = null;
      if (d.salida) s = this.salidas.find((x) => x.id === d.salida);
      if (d.ruta) { const r = this.rutas.find((x) => x.id === d.ruta); if (r) p.ruta = r.i; }
      const res = this._reinyectar(p, t, s);
      this._eventoManual(p, t, 'REROUTED', 'Reencaminado a ' + (res ? res.codigo : 'pendiente de salida') + (d.motivo ? ' · ' + d.motivo : ''), u, { tono: 'warn' });
      this._auditar(t, u, 'Cambio de ruta', this.idPaq(p), ant, res ? res.codigo : '—');
      return { ok: true, salida: res ? res.codigo : null };
    },
    'paquete.retener'(d, t, u) {
      const p = this.buscarPaquete(d.id); if (!p) return { error: 'No encuentro ' + d.id };
      const ant = D.ESTADOS[this.estado(p, t)].nombre;
      p.cus = { tIn: t, tOut: 0, motivo: d.motivo || 'Retenido por el supervisor', ubic: d.ubic || this._ubicCustodia(p.i), limite: t + 72 * HOUR };
      this._eventoManual(p, t, 'HELD', 'Retenido en custodia · ' + p.cus.motivo, u, { lugar: p.cus.ubic, tono: 'warn' });
      this._auditar(t, u, 'Retener paquete', this.idPaq(p), ant, 'En custodia');
      return { ok: true };
    },
    'paquete.liberar'(d, t, u) {
      const p = this.buscarPaquete(d.id); if (!p || !p.cus) return { error: 'El paquete no está en custodia' };
      p.cus.tOut = t;
      this._reinyectar(p, t);
      this._eventoManual(p, t, 'RELEASED', 'Liberado de custodia', u, { tono: 'ok' });
      this._auditar(t, u, 'Liberar paquete', this.idPaq(p), 'En custodia', 'Vuelve al flujo');
      return { ok: true };
    },
    'paquete.reetiquetar'(d, t, u) {
      const p = this.buscarPaquete(d.id); if (!p) return { error: 'No encuentro ' + d.id };
      this._eventoManual(p, t, 'RELABEL', 'Etiqueta reimpresa y vinculada a la original', u, { tono: 'info' });
      this._auditar(t, u, 'Reetiquetar', this.idPaq(p), '', 'Etiqueta nueva');
      return { ok: true };
    },
    'paquete.datosPersonales'(d, t, u) { this._auditar(t, u, 'Consulta de datos personales', d.id, '', 'Motivo: ' + (d.motivo || 'consulta')); return { ok: true }; },
    'paquete.masivo'(d, t, u) {
      let n = 0;
      for (const id of d.ids || []) {
        const sub = { reencaminar: 'paquete.reencaminar', retener: 'paquete.retener', reetiquetar: 'paquete.reetiquetar' }[d.accion];
        if (!sub) break;
        const r = COMANDOS[sub].call(this, Object.assign({ id }, d.datos || {}), t, u);
        if (r && r.ok) n++;
      }
      return { ok: true, n };
    },

    /* --- camiones y muelles --- */
    'camion.asignarMuelle'(d, t, u) {
      const c = this.camiones.find((x) => x.id === d.id); if (!c) return { error: 'No existe el camión ' + d.id };
      const m = this.muellesEntrada.find((x) => x.id === d.muelle); if (!m) return { error: 'Muelle no válido' };
      if (t >= c.tIni) return { error: 'El camión ya está descargando' };
      const ant = this.muellesEntrada[c.muelle].id;
      const nuevoIni = Math.max(t + 4 * MIN, c.tLleg + 3 * MIN);
      const delta = nuevoIni + 3 * MIN - c.tIni;
      c.muelle = m.i; c.tMuelle = nuevoIni; c.tIni += delta; c.tFin += delta; c.tOut += delta;
      for (const pi of c.pk) {
        const p = this.paquetes[pi];
        for (const k of ['tRec', 'tInd', 'tCls', 'tRdy', 'tCon']) if (p[k]) p[k] += delta;
        if (p.tStg && p.tStg > t) p.tStg = Math.max(p.tStg, p.tCon + MIN);
      }
      this._auditar(t, u, 'Asignación de muelle', 'Camión ' + c.id, ant, m.id);
      return { ok: true };
    },
    'muelle.estado'(d, t, u) {
      const m = this.muellesEntrada.concat(this.muellesSalida).find((x) => x.id === d.id); if (!m) return { error: 'Muelle no válido' };
      const ant = this.muelleEstado(m, t).estado;
      if (d.estado === 'Disponible') { const ov = this.extra.muellesOv[m.id]; if (ov) ov.hasta = t; if (ov && ov.estado === 'Inactivo') delete this.extra.muellesOv[m.id]; for (const b of m.bloqueos) if (t >= b[0] && t < b[1]) b[1] = t; }
      else this.extra.muellesOv[m.id] = { estado: d.estado, t, motivo: d.motivo || '' };
      this._auditar(t, u, 'Cambio de estado de muelle', m.id, ant, d.estado + (d.motivo ? ' · ' + d.motivo : ''));
      return { ok: true };
    },

    /* --- salidas --- */
    'salida.checklist'(d, t, u) {
      const ov = this.extra.checklist[d.id] || (this.extra.checklist[d.id] = {});
      ov[d.item] = d.ok ? { u: u.nombre, t } : false;
      return { ok: true };
    },
    'salida.darSalida'(d, t, u) {
      const s = this.salidas.find((x) => x.id === d.id); if (!s) return { error: 'Salida no encontrada' };
      if (s.tSal && s.tSal <= t) return { error: 'La salida ya se había dado' };
      const sig = this._siguienteSalida(s);
      let tierra = 0;
      // jaulas y palés sin cargar: se quedan en su carril de staging y pasan a la siguiente salida de la ruta
      const inicioSig = sig ? (sig.tipo === 'arrastre' ? sig.tDock : sig.tProg - 45 * MIN) : 0;
      for (const ci of s.conts.slice()) {
        const c = this.conts[ci];
        if (c.sal !== s.i || c.padre >= 0 || (c.tCar && c.tCar <= t)) continue;
        c.tCar = 0;
        if (!sig) continue;
        c.quedo = 1; c.sal = sig.i; sig.conts.push(c.i);
        const tc = sig.fin ? Math.min(sig.tSal - 3 * MIN, Math.max(t + 10 * MIN, inicioSig + 2 * MIN)) : 0;
        c.tCar = tc;
        const mover = (pi) => { const p = this.paquetes[pi]; if (p.sal !== s.i) return; p.sal = sig.i; p.st |= ST.TIERRA; p.tCar = tc; p.tSal = tc ? sig.tSal : 0; sig.pk.push(pi); tierra++; };
        c.pk.forEach(mover);
        c.hijos.forEach((h) => { this.conts[h].tCar = tc; this.conts[h].pk.forEach(mover); });
      }
      s.conts = s.conts.filter((ci) => this.conts[ci].sal === s.i);
      // paquetes sueltos todavía sin cargar
      for (const pi of s.pk.slice()) {
        const p = this.paquetes[pi];
        if (p.sal !== s.i) continue;
        if (p.tCar && p.tCar <= t) { p.tSal = t; continue; }
        tierra++;
        p.st |= ST.TIERRA;
        if (sig) this._reinyectar(p, t, sig); else { p.tCar = 0; p.tSal = 0; }
      }
      s.pk = s.pk.filter((pi) => this.paquetes[pi].sal === s.i);
      s.tSal = t; s.fin = true;
      s.retraso = t - s.tProg > 5 * MIN ? { min: Math.round((t - s.tProg) / MIN), motivo: d.motivo || 'Salida confirmada por el jefe de turno' } : null;
      s.forzada = { u: u.nombre, t, tierra };
      this._auditar(t, u, 'Dar salida', s.codigo, 'Cargando', 'Salida' + (tierra ? ' · ' + tierra + ' en tierra' : ''));
      return { ok: true, tierra, siguiente: sig ? sig.codigo : null };
    },
    'salida.reasignarPendientes'(d, t, u) {
      const s = this.salidas.find((x) => x.id === d.id), dest = this.salidas.find((x) => x.id === d.destino);
      if (!s || !dest) return { error: 'Salida no encontrada' };
      let n = 0;
      for (const pi of s.pk.slice()) {
        const p = this.paquetes[pi];
        if (p.sal !== s.i || (p.tCar && p.tCar <= t)) continue;
        if (d.max && n >= d.max) break;
        this._reinyectar(p, t, dest); n++;
      }
      this._auditar(t, u, 'Reasignar pendientes', s.codigo, n + ' paquetes', dest.codigo);
      return { ok: true, n };
    },

    /* --- tareas --- */
    'tarea.crear'(d, t, u) {
      const id = 'T-M-' + String(1000 + this.extra.tareas.length);
      const resp = (d.responsables || []).map(Number).filter((x) => x >= 0);
      // Una tarea es solo: qué hay que hacer, zona, prioridad y quién.
      this.extra.tareas.push({ id, tipo: d.tipo || 'Manual', titulo: d.titulo, zona: d.zona || '', ubicacion: CIM.ia.ZONA_NOMBRE[d.zona] || '', prioridad: d.prioridad || 'Media', estado: 'Pendiente',
        creada: t, inicio: t, limite: d.limite || t + 30 * MIN, estimado: 30, responsables: resp, instrucciones: '', evidencia: d.evidencia || '',
        dependencia: '', origen: d.origen || 'Manual', ref: d.ref || null, revisor: d.revisor || '', creadaPor: d.origen === 'Revisor' ? 'Agente revisor' : u.nombre, operarios: d.operarios || resp.length });
      this._auditar(t, u, d.origen === 'Revisor' ? 'El revisor pone la tarea' : d.origen === 'IA' ? 'Aplicar recomendación' : 'Alta de tarea', id, '', d.titulo);
      return { ok: true, id };
    },
    'tarea.estado'(d, t, u) {
      const ov = this.extra.tareasOv[d.id] || (this.extra.tareasOv[d.id] = {});
      ov.estado = d.estado; ov.t = t; ov.u = u.nombre;
      const m = this.extra.tareas.find((x) => x.id === d.id);
      if (m) m.estado = d.estado;
      if (d.estado === 'Bloqueada') this._auditar(t, u, 'No puede hacer la tarea ahora', d.id, '', '');
      if (d.estado === 'Completada' || d.estado === 'Cancelada') this._auditar(t, u, d.estado === 'Cancelada' ? 'Cancelar tarea' : 'Completar tarea', d.id, '', d.estado);
      return { ok: true };
    },
    'tarea.asignar'(d, t, u) {
      const ov = this.extra.tareasOv[d.id] || (this.extra.tareasOv[d.id] = {});
      ov.responsables = (d.responsables || []).map(Number);
      const m = this.extra.tareas.find((x) => x.id === d.id);
      if (m) m.responsables = ov.responsables;
      this._auditar(t, u, 'Asignación de tarea', d.id, '', ov.responsables.map((i) => this.nombreActor(i, true)).join(', '));
      return { ok: true };
    },

    /* --- alertas --- */
    'alerta.ver'(d, t, u) { const ov = this.extra.alertasOv[d.id] || (this.extra.alertasOv[d.id] = {}); if (!ov.vista) ov.vista = { u: u.nombre, t }; return { ok: true }; },
    'alerta.resolver'(d, t, u) {
      const ov = this.extra.alertasOv[d.id] || (this.extra.alertasOv[d.id] = {});
      if (!ov.vista) ov.vista = { u: u.nombre, t };
      ov.resuelta = { u: u.nombre, t, nota: d.nota || '' };
      this._auditar(t, u, 'Resolver alerta', d.id, '', d.nota || 'Resuelta');
      return { ok: true };
    },

    /* --- usuarios --- */
    'usuario.crear'(d, t, u) {
      if (this.personal.some((p) => p.usuario === d.usuario)) return { error: 'Ya existe el usuario «' + d.usuario + '»' };
      const i = this.personal.length;
      const p = { i, emp: d.emp || 'EMP-' + String(1900 + i).padStart(4, '0'), nombre: d.nombre, apellidos: d.apellidos || '', usuario: d.usuario, email: d.email || '', telefono: d.telefono || '', rol: d.rol || 'OPERARIO',
        turno: d.turno || 'M', zona: d.zona || 'RCP', centros: d.centros && d.centros.length ? d.centros : [this.centroId], estado: 'Activo', empresa: d.empresa || 'Propia', alta: t, fin: d.fin || null,
        velocidad: 1, habil: Object.assign({ prl: true, carretilla: false, adr: false, av: false }, d.habil || {}), tarjeta: 'TRJ-' + (20000 + i), dispositivo: 'PDA-' + U.p2(1 + (i % 80)), creado: true };
      this.personal.push(p);
      this._auditar(t, u, 'Alta de usuario', p.usuario, '', D.ROL[p.rol].nombre + ' · ' + p.nombre + ' ' + p.apellidos);
      return { ok: true, i };
    },
    'usuario.editar'(d, t, u) {
      const p = this.personal[d.i]; if (!p) return { error: 'Usuario no encontrado' };
      const ov = this.extra.usuariosOv[d.i] || (this.extra.usuariosOv[d.i] = {});
      const cambios = [];
      for (const [k, v] of Object.entries(d.cambios || {})) {
        const ant = ov[k] !== undefined ? ov[k] : p[k];
        if (String(ant) === String(v)) continue;
        ov[k] = v; cambios.push(k + ': ' + (k === 'rol' ? (D.ROL[ant] || {}).nombre : ant) + ' → ' + (k === 'rol' ? (D.ROL[v] || {}).nombre : v));
        if (k === 'zona') ov.zonaT = t;
      }
      if (cambios.length) this._auditar(t, u, d.cambios.rol ? 'Cambio de rol o permisos' : 'Edición de usuario', p.usuario, '', cambios.join(' · '));
      return { ok: true };
    },

    /* --- configuración --- */
    'regla.guardar'(d, t, u) {
      const r = d.regla;
      const l = this.extra.reglas;
      const k = l.findIndex((x) => x.id === r.id);
      if (k >= 0) { const ant = l[k]; l[k] = Object.assign({}, ant, r, { editada: t, editor: u.nombre }); this._auditar(t, u, 'Cambio de regla', r.id + ' ' + r.nombre, ant.activa ? 'Activa' : 'Inactiva', r.activa ? 'Activa' : 'Inactiva'); }
      else { const id = 'R-' + String(l.length + 1).padStart(3, '0'); l.push(Object.assign({}, r, { id, creada: t, autor: u.nombre, orden: l.length + 1 })); this._auditar(t, u, 'Alta de regla', id + ' ' + r.nombre, '', 'Activa'); return { ok: true, id }; }
      return { ok: true, id: r.id };
    },
    'regla.borrar'(d, t, u) {
      const r = this.extra.reglas.find((x) => x.id === d.id); if (!r) return { error: 'Regla no encontrada' };
      r.borrada = t; r.activa = false;
      this._auditar(t, u, 'Baja de regla', r.id + ' ' + r.nombre, 'Activa', 'Archivada');
      return { ok: true };
    },
    'integracion.estado'(d, t, u) {
      const ov = this.extra.integraciones[d.id] || (this.extra.integraciones[d.id] = {});
      const ant = ov.estado || (D.INTEGRACIONES.find((x) => x.id === d.id) || {}).estado;
      ov.estado = d.estado;
      this._auditar(t, u, 'Cambio de integración', d.id, ant, d.estado);
      return { ok: true };
    },
    'ajustes.guardar'(d, t, u) {
      const a = this.extra.ajustes;
      const ant = JSON.stringify(a[d.clave] || '');
      a[d.clave] = d.valor;
      this._auditar(t, u, 'Cambio de configuración', d.clave, ant.slice(0, 60), JSON.stringify(d.valor).slice(0, 60));
      return { ok: true };
    },
    'plan.estado'(d, t, u) {
      const ov = this.extra.plan || (this.extra.plan = {});
      ov[d.version] = d.estado;
      this._auditar(t, u, 'Plan de clasificación', d.version, '', d.estado);
      return { ok: true };
    },
    'vehiculo.estado'(d, t, u) {
      const v = this.vehiculos[d.i]; if (!v) return { error: 'Vehículo no encontrado' };
      const ant = this.estadoVehiculo(v, t).id;
      this.extra.vehiculosOv[d.i] = { estado: d.estado, t, motivo: d.motivo || '' };
      this._auditar(t, u, 'Cambio de estado de vehículo', v.matricula, ant, d.estado);
      return { ok: true };
    },
    'nota.turno'(d, t, u) { (this.extra.notas || (this.extra.notas = [])).push({ t, u: u.nombre, texto: d.texto }); return { ok: true }; },
    'mensaje.enviar'(d, t, u) { (this.extra.mensajes || (this.extra.mensajes = [])).push({ t, u: u.nombre, texto: d.texto, zona: d.zona || null }); this._auditar(t, u, 'Mensaje a terminales', d.zona ? CIM.ia.ZONA_NOMBRE[d.zona] : 'Todo el turno', '', d.texto); return { ok: true }; },
    'informe.programar'(d, t, u) {
      const l = this.extra.informes || (this.extra.informes = this.informeDiario({}, t).programados.slice());
      if (d.id) { const x = l.find((y) => y.id === d.id); if (x) Object.assign(x, d.cambios || {}); }
      else l.push({ id: 'INF-' + (l.length + 1), nombre: d.nombre, cuando: d.cuando, para: d.para, formato: d.formato, activo: true });
      this._auditar(t, u, 'Programar informe', d.nombre || d.id, '', d.cuando || '');
      return { ok: true };
    },
    'exportar'(d, t, u) { this._auditar(t, u, 'Exportación', d.que, '', (d.filas || 0) + ' filas · ' + (d.formato || 'CSV')); return { ok: true }; },

    /* --- escaneo desde la terminal --- */
    'escaneo'(d, t, u) {
      const E = this.E;
      const p = this.buscarPaquete(d.codigo);
      const modo = d.modo;
      if (!p) return { ok: false, tono: 'bad', titulo: 'CÓDIGO DESCONOCIDO', detalle: 'Revisa la etiqueta o regístralo como incidencia.' };
      const s = this.estado(p, t);
      const r = this.rutas[p.ruta];
      const id = this.idPaq(p);
      const manip = this.manipulacion(p);
      const av = manip.length ? manip.map((m) => D.MANIP_INFO.find((x) => x.id === m).nombre).join(' · ') : '';
      if (modo === 'buscar') return { ok: true, tono: 'info', titulo: id, detalle: D.ESTADOS[s].nombre + ' · ' + this.ubicacion(p, t), paquete: id };
      if (s === E.EN_INCIDENCIA) return { ok: false, tono: 'warn', titulo: 'EN INCIDENCIA', detalle: 'Llévalo a la zona de incidencias.', paquete: id };
      if (s === E.EN_CUSTODIA) return { ok: false, tono: 'warn', titulo: 'RETENIDO', detalle: 'Debe estar en ' + p.cus.ubic + '.', paquete: id };
      if (modo === 'carga') {
        const sl = this.salidas.find((x) => x.id === d.salida);
        if (!sl) return { ok: false, tono: 'bad', titulo: 'ELIGE UN VEHÍCULO', detalle: '' };
        if (s === E.CARGADO || s === E.SALIDO) return { ok: false, tono: 'warn', titulo: 'YA CARGADO', detalle: id + ' ya estaba cargado.', paquete: id };
        if (p.sal !== sl.i) {
          const suya = p.sal >= 0 ? this.salidas[p.sal] : null;
          this._eventoManual(p, t, 'MANUAL', 'Intento de carga en el vehículo equivocado (' + sl.codigo + ')', u, { tono: 'bad' });
          return { ok: false, tono: 'bad', titulo: 'NO ES DE ESTA RUTA', detalle: suya ? 'Va en ' + suya.codigo + ' · ' + U.hhmm(suya.tProg) : 'Sin salida asignada', paquete: id, alarma: true };
        }
        p.tCar = t;
        if (p.tStg > t || !p.tStg) p.tStg = t - 30000;
        if (p.tCon > t || !p.tCon) p.tCon = t - 60000;
        if (sl.tSal && sl.tSal > t) p.tSal = sl.tSal;
        this._eventoManual(p, t, 'LOAD', 'Cargado (escaneo de terminal) en ' + (this.vehiculos[sl.vehiculo] || {}).matricula, u, { tono: 'ok' });
        const c = this.salidaCuenta(sl, t);
        return { ok: true, tono: 'ok', titulo: 'CARGADO', detalle: sl.codigo + (av ? ' · ' + av : ''), paquete: id, contador: { hechos: c.carg + 1, total: c.prev } };
      }
      if (modo === 'clasificar') {
        if (s > E.EN_CONTENEDOR) return { ok: false, tono: 'warn', titulo: 'YA CLASIFICADO', detalle: 'Está en ' + this.ubicacion(p, t), paquete: id };
        this._eventoManual(p, t, 'SORT', 'Clasificado manualmente → ' + r.salidaSorter, u, { tono: 'ok' });
        return { ok: true, tono: 'ok', titulo: 'SALIDA ' + r.salidaSorter.replace('S', ''), detalle: 'RUTA ' + r.id + ' · ' + r.nombre.toUpperCase() + (av ? ' · ' + av : ''), paquete: id, express: !!D.SERVICIOS[p.srv].express };
      }
      if (modo === 'contenedor') {
        const c = this.conts.find((x) => x.id === d.contenedor);
        if (!c) return { ok: false, tono: 'bad', titulo: 'ESCANEA PRIMERO LA JAULA', detalle: '' };
        if (c.ruta !== p.ruta) { this._eventoManual(p, t, 'MANUAL', 'Intento de consolidar en ' + c.id + ' (destino distinto)', u, { tono: 'bad' }); return { ok: false, tono: 'bad', titulo: 'NO CORRESPONDE', detalle: 'Este paquete va a ' + r.id + ', la jaula es de ' + this.rutas[c.ruta].id, paquete: id, alarma: true }; }
        this._eventoManual(p, t, 'CONTAINER', 'Consolidado en ' + c.id + ' (terminal)', u, { tono: 'ok' });
        return { ok: true, tono: 'ok', titulo: 'OK · ' + c.id, detalle: r.id + ' · ' + r.nombre, paquete: id };
      }
      if (modo === 'descarga') {
        const c = this.camiones[p.cam];
        if (d.camion && c.id !== d.camion) return { ok: false, tono: 'warn', titulo: 'NO ES DE ESTE CAMIÓN', detalle: 'Prealertado en el camión ' + c.id + '. Se registra como sobrante.', paquete: id };
        if (p.st & ST.FALT) { p.encontrado = t; this._eventoManual(p, t, 'RECEIVE', 'Encontrado y recibido (estaba como faltante)', u, { tono: 'ok' }); return { ok: true, tono: 'ok', titulo: 'RECIBIDO', detalle: 'Estaba como faltante: localizado', paquete: id }; }
        this._eventoManual(p, t, 'RECEIVE', 'Escaneo de descarga (terminal)', u, { tono: 'ok' });
        return { ok: true, tono: 'ok', titulo: 'RECIBIDO', detalle: 'Camión ' + c.id + ' · ' + c.origenNombre + (av ? ' · ' + av : ''), paquete: id };
      }
      return { ok: false, tono: 'bad', titulo: 'MODO NO VÁLIDO', detalle: '' };
    }
  };

  CIM.comandos = { COMANDOS };
})(typeof window !== 'undefined' ? window : globalThis);
