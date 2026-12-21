/* =====================================================================
   10-api.js — capa de datos de la interfaz.

   Las pantallas piden datos con api.q('/ruta', parámetros), igual que lo
   harían a un servidor REST. Hay dos modos:
   · demo: todo ocurre en el navegador; las acciones se guardan en este
     navegador para que sobrevivan a una recarga.
   · servidor: cuando la página la sirve el backend FastAPI del proyecto,
     las acciones (comandos) se envían a /api/v1/comandos y todos los
     navegadores conectados las aplican en el mismo orden.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util;
  const { MIN, HOUR } = U;

  /* Tabla de rutas: método, patrón, función(mundo, query, T, cuerpo, parámetros) */
  const RUTAS = [
    ['GET', '/sistema', (m, q, T) => m.sistema(T)],
    ['GET', '/inicio', (m, q, T) => m.inicio(T)],
    ['GET', '/operacion/vivo', (m, q, T) => m.vivo(T)],
    ['GET', '/entradas', (m, q, T) => m.entradas(q, T)],
    ['GET', '/entradas/:id', (m, q, T, b, p) => m.fichaCamion(p.id, T)],
    ['GET', '/clasificacion', (m, q, T) => m.clasificacion(T)],
    ['GET', '/staging', (m, q, T) => m.staging(T)],
    ['GET', '/salidas', (m, q, T) => m.salidasLista(q, T)],
    ['GET', '/salidas/:id', (m, q, T, b, p) => m.fichaSalida(p.id, T)],
    ['GET', '/paquetes', (m, q, T) => m.consultaPaquetes(q, T)],
    ['GET', '/paquetes/:id', (m, q, T, b, p) => m.fichaPaquete(p.id, T, { datosPersonales: q.dp === '1' })],
    ['POST', '/paquetes/masivo', (m, q, T, b) => m.consultaMasiva(b.codigos || [], T)],
    ['GET', '/contenedores', (m, q, T) => m.contenedores(q, T)],
    ['GET', '/contenedores/:id', (m, q, T, b, p) => m.fichaCont(p.id, T)],
    ['GET', '/historico/dias', (m, q, T) => CIM.historico.rango(m.centroId, q.desde, q.hasta).map((d) => (d.fecha === U.dayKey(T) ? Object.assign(m.diaReal(U.startOfDay(T), T), { real: true }) : d))],
    ['GET', '/historico/dia/:fecha', (m, q, T, b, p) => {
      const d0 = U.fromDayKey(p.fecha);
      const real = d0 >= m.anchor + 8 * HOUR && d0 <= T;
      return { fecha: p.fecha, real, dia: real ? m.diaReal(d0, T) : CIM.historico.dia(m.centroId, p.fecha), horas: real ? m.horasReal(d0, T) : CIM.historico.horas(m.centroId, p.fecha) };
    }],
    ['GET', '/rutas', (m, q, T) => m.rutasLista(T)],
    ['GET', '/vehiculos', (m, q, T) => m.vehiculosLista(q, T)],
    ['GET', '/camiones', (m, q, T) => m.viajes(q, T)],
    ['GET', '/planificacion/muelles', (m, q, T) => m.planMuelles(q, T)],
    ['GET', '/tareas', (m, q, T) => m.tareasLista(q, T)],
    ['GET', '/tareas/plan', (m, q, T) => m.planPersonal(T)],
    ['GET', '/incidencias', (m, q, T) => m.incidenciasLista(q, T)],
    ['GET', '/incidencias/analisis', (m, q, T) => m.incidenciasAnalisis(q, T)],
    ['GET', '/incidencias/:id', (m, q, T, b, p) => m.fichaIncidencia(p.id, T)],
    ['GET', '/alertas', (m, q, T) => m.alertasLista(q, T)],
    ['GET', '/usuarios', (m, q, T) => m.usuariosLista(q, T)],
    ['GET', '/turnos', (m, q, T) => m.turnos(T)],
    ['GET', '/productividad', (m, q, T) => m.productividad(q, T)],
    ['GET', '/analitica', (m, q, T) => m.analitica(q, T)],
    ['GET', '/informes/diario', (m, q, T) => m.informeDiario(q, T)],
    ['GET', '/reglas', (m, q, T) => m.reglasLista(T)],
    ['POST', '/reglas/probar', (m, q, T, b) => m.probarRegla(b, T)],
    ['GET', '/integraciones', (m, q, T) => m.integraciones(T)],
    ['GET', '/auditoria', (m, q, T) => m.auditoria(q, T)],
    ['GET', '/buscar', (m, q, T) => m.buscar(q.q, T)],
    ['GET', '/eventos', (m, q, T) => m.eventos(T, +q.n || 30)],
    ['GET', '/pda', (m, q, T) => m.pda(q, T)],
    ['GET', '/ia', (m, q, T) => m.ia(T)],
    ['POST', '/ia/preguntar', (m, q, T, b) => m.preguntar(b.pregunta || '', T)],
    ['GET', '/red', (m, q, T) => m.red(T)]
  ].map(([met, pat, fn]) => {
    const keys = [];
    const re = new RegExp('^' + pat.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    return { met, pat, re, keys, fn };
  });

  const LS = {
    get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* almacenamiento no disponible */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* nada */ } }
  };

  const CLAVE_PENDIENTES = 'cim:pendientes';

  class Api {
    constructor() {
      this.modo = 'demo';
      this.offset = 0;
      this.mundo = null;
      this.centro = 'BCN';
      this.seq = 0;
      this.oyentes = new Set();
      this.conexion = { servidor: null, ultimo: 0, error: null, latencia: null };
      this.cache = new Map();
      this.tick = 0;
    }
    ahora() { return Date.now() + this.offset; }
    on(fn) { this.oyentes.add(fn); return () => this.oyentes.delete(fn); }
    emitir(tipo, datos) { for (const fn of this.oyentes) { try { fn(tipo, datos); } catch (e) { console.error(e); } } }

    /* ¿Nos sirve el backend del proyecto? */
    async detectarServidor() {
      if (!/^https?:$/.test(location.protocol)) return false;
      if (/claude\.ai|claudeusercontent|anthropic/.test(location.hostname)) return false;
      try {
        const ctl = new AbortController();
        const to = setTimeout(() => ctl.abort(), 1500);
        const t0 = Date.now();
        const r = await fetch('api/v1/estado', { signal: ctl.signal, headers: { Accept: 'application/json' } });
        clearTimeout(to);
        if (!r.ok) return false;
        const j = await r.json();
        if (!j || j.servicio !== 'cim') return false;
        const rtt = Date.now() - t0;
        this.offset = j.hora + rtt / 2 - Date.now();
        this.conexion = { servidor: true, ultimo: Date.now(), error: null, latencia: rtt, version: j.version };
        return true;
      } catch (e) { return false; }
    }

    async iniciar(centro) {
      if (await this.detectarServidor()) this.modo = 'servidor';
      this.crearMundo(centro || this.centro);
      if (this.modo === 'servidor') { await this.sincronizar(true); this._programarSondeo(); this._escucharConexion(); }
      return this.mundo;
    }

    /* Sondeo adaptativo: cada 2 s con la pestaña a la vista, cada 15 s en segundo plano,
       y si el servidor no responde espera cada vez más (hasta 30 s) para no saturarlo.
       Al volver a la pestaña o recuperar la red se sincroniza al momento. */
    _programarSondeo(espera) {
      clearTimeout(this._poll);
      const base = typeof document !== 'undefined' && document.hidden ? 15000 : 2000;
      const ms = espera !== undefined ? espera : this.conexion.servidor === false ? Math.min(30000, (this._fallos || 1) * 2000) : base;
      this._poll = setTimeout(async () => { await this.sincronizar(); this._programarSondeo(); }, ms);
    }
    _escucharConexion() {
      if (this._escuchando || typeof window === 'undefined') return;
      this._escuchando = true;
      const ya = () => { this._fallos = 0; this._programarSondeo(0); };
      document.addEventListener('visibilitychange', () => { if (!document.hidden) ya(); });
      window.addEventListener('online', ya);
    }

    /* Acciones que no se pudieron enviar al servidor: se guardan en este equipo y se
       reenvían solas. El servidor descarta los duplicados por su id, así que reintentar es seguro. */
    pendientes() { return LS.get(CLAVE_PENDIENTES) || []; }
    async enviarPendientes() {
      const cola = this.pendientes();
      if (!cola.length) return 0;
      let enviadas = 0;
      while (cola.length) {
        const c = cola[0];
        let r;
        try {
          r = await fetch('api/v1/comandos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) });
        } catch (e) { break; }                               // sigue sin red: se intenta en el próximo sondeo
        if (r.status >= 500) break;                          // servidor con problemas: se intenta luego
        if (!r.ok) console.warn('Acción pendiente rechazada por el servidor y descartada:', c.tipo, r.status);
        cola.shift(); enviadas++;
        LS.set(CLAVE_PENDIENTES, cola);
      }
      if (enviadas) this.emitir('pendientes', cola.length);
      return enviadas;
    }

    crearMundo(centro) {
      this.centro = centro;
      const t0 = Date.now();
      this.mundo = new CIM.motor.Mundo(centro, { reloj: () => this.ahora() });
      this.dia = U.dayKey(this.mundo.dia0 + 12 * HOUR);
      this.seq = 0;
      this.cache.clear();
      if (this.modo === 'demo') {
        // las acciones de este navegador se vuelven a aplicar (la simulación es determinista)
        const guardados = LS.get(this._claveLS()) || [];
        for (const c of guardados) this.mundo.aplicar(c);
      }
      this.mundo.idx(true);
      this.genMs = Date.now() - t0;
      return this.mundo;
    }
    _claveLS() { return 'cim:comandos:' + this.centro + ':' + this.dia; }

    async cambiarCentro(centro) {
      this.crearMundo(centro);
      if (this.modo === 'servidor') await this.sincronizar(true);
      this.emitir('centro', centro);
    }

    /* Mantiene la simulación por delante del reloj y comprueba el cambio de día */
    avanzar() {
      const now = this.ahora();
      if (U.startOfDay(now) !== this.mundo.dia0 && U.lp(now).hh >= 4) { this.crearMundo(this.centro); this.emitir('dia'); }
      this.mundo.generarHasta(now + 4 * HOUR);
      this.tick++;
      this.cache.clear();
    }

    /* Consulta síncrona (el mundo vive en el navegador en ambos modos) */
    q(path, params = {}) {
      const key = path + '?' + JSON.stringify(params) + '#' + this.mundo.version;
      const c = this.cache.get(key);
      if (c !== undefined) return c;
      const res = this._ejecutar('GET', path, params, null);
      this.cache.set(key, res);
      if (this.cache.size > 300) this.cache.delete(this.cache.keys().next().value);
      return res;
    }
    post(path, body, params = {}) { return this._ejecutar('POST', path, params, body); }
    _ejecutar(met, path, params, body) {
      const m = this.mundo;
      for (const r of RUTAS) {
        if (r.met !== met) continue;
        const mm = path.match(r.re);
        if (!mm) continue;
        const prm = {};
        r.keys.forEach((k, i) => (prm[k] = decodeURIComponent(mm[i + 1])));
        const now = this.ahora();
        const T = params.t ? Math.min(+params.t, now) : now;
        return r.fn(m, params, T, body || {}, prm);
      }
      throw new Error('Ruta desconocida: ' + met + ' ' + path);
    }

    /* Acciones del usuario */
    async cmd(tipo, datos, usuario) {
      const c = { id: U.uid('c-'), tipo, datos: datos || {}, usuario: usuario || {}, centro: this.centro, dia: this.dia };
      if (this.modo === 'servidor') {
        let r;
        try {
          r = await fetch('api/v1/comandos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) });
        } catch (e) { r = null; }
        if (r && r.ok) {
          await this.sincronizar();
          this.cache.clear();
          return (this.mundo._resultados && this.mundo._resultados.get(c.id)) || { ok: true };
        }
        if (r && r.status < 500) {                           // la acción no es válida: reintentarla no sirve
          const d = await r.json().catch(() => ({}));
          return { error: 'El servidor no ha aceptado la acción: ' + (d.detail || 'error ' + r.status) };
        }
        // Sin conexión o servidor caído: la acción se guarda en este equipo y se enviará sola.
        const cola = this.pendientes(); cola.push(c); LS.set(CLAVE_PENDIENTES, cola.slice(-2000));
        this.conexion.servidor = false; this.conexion.error = r ? 'El servidor respondió ' + r.status : 'Sin conexión';
        this._fallos = 1; this._programarSondeo(2000);
        this.emitir('conexion', false);
        return { error: 'Sin conexión con el servidor. La acción se ha guardado en este equipo y se enviará sola en cuanto vuelva la conexión.' };
      }
      c.t = this.ahora();
      const res = this.mundo.aplicar(c);
      if (!(res && res.error) && tipo !== 'escaneo') {
        const l = LS.get(this._claveLS()) || [];
        l.push(c);
        LS.set(this._claveLS(), l.slice(-3000));
      } else if (tipo === 'escaneo') {
        const l = LS.get(this._claveLS()) || [];
        l.push(c);
        LS.set(this._claveLS(), l.slice(-3000));
      }
      this.cache.clear();
      this.emitir('cmd', c);
      return res;
    }

    async sincronizar(inicial) {
      try {
        await this.enviarPendientes();
        const t0 = Date.now();
        const r = await fetch('api/v1/comandos?centro=' + encodeURIComponent(this.centro) + '&dia=' + this.dia + '&desde=' + this.seq);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json();
        const volvio = this.conexion.servidor === false;
        this.conexion = Object.assign(this.conexion, { servidor: true, ultimo: Date.now(), error: null, latencia: Date.now() - t0 });
        this._fallos = 0;
        if (volvio) this.emitir('conexion', true);
        if (j.hora) this.offset = j.hora + (Date.now() - t0) / 2 - Date.now();
        let n = 0;
        for (const c of j.items || []) {
          if (c.seq <= this.seq) continue;
          this.mundo.aplicar(c);
          this.seq = c.seq; n++;
        }
        if (n) { this.cache.clear(); if (!inicial) this.emitir('sync', n); }
      } catch (e) {
        this.conexion.error = e.message;
        this.conexion.servidor = false;
        this._fallos = (this._fallos || 0) + 1;
        this.emitir('conexion', false);
      }
    }

    /* Borrar las acciones guardadas (demo) */
    async reiniciarDemo() {
      LS.del(this._claveLS());
      if (this.modo === 'servidor') {
        try { await fetch('api/v1/comandos/reiniciar?centro=' + encodeURIComponent(this.centro) + '&dia=' + this.dia, { method: 'POST' }); } catch (e) { /* sin conexión */ }
      }
      this.crearMundo(this.centro);
      if (this.modo === 'servidor') await this.sincronizar(true);
    }
  }

  CIM.api = new Api();
  CIM.LS = LS;
})(typeof window !== 'undefined' ? window : globalThis);
