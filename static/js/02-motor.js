/* =====================================================================
   02-motor.js — motor de simulación del centro logístico.

   Genera, de forma determinista (semilla = centro + hora), la jornada de
   un centro: camiones que llegan, paquetes, inducción con su cola real,
   clasificación, contenedores (sacas, jaulas, palés), salidas con su
   carga, incidencias y paradas de equipos. La generación avanza por
   bloques de una hora y siempre va unas horas por delante del reloj:
   el «presente» es simplemente el instante en que se consulta.

   Cada paquete guarda la hora de cada etapa; su estado en cualquier
   momento se reconstruye a partir de esas marcas (registro de eventos).
   Las acciones de los usuarios son comandos que se aplican encima.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const U = CIM.util;
  const D = CIM.datos;
  const { MIN, HOUR, DAY, Rng } = U;

  /* ---------- aleatorio barato y sin estado para decisiones por entidad ---------- */
  function rnd(a, b) {
    let t = (Math.imul(a | 0, 0x9e3779b1) + Math.imul((b | 0) + 0x632be5ab, 0x85ebca77)) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const uni = (a, b, x) => a + (b - a) * x;

  /* ---------- montículo mínimo (para procesar paquetes en orden temporal) ---------- */
  class Heap {
    constructor(key) { this.a = []; this.key = key; }
    get size() { return this.a.length; }
    push(x) {
      const a = this.a, k = this.key; a.push(x);
      let i = a.length - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (k(a[p]) <= k(a[i])) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
    }
    peek() { return this.a[0]; }
    pop() {
      const a = this.a, k = this.key; const top = a[0]; const last = a.pop();
      if (a.length) {
        a[0] = last; let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1; let m = i;
          if (l < a.length && k(a[l]) < k(a[m])) m = l;
          if (r < a.length && k(a[r]) < k(a[m])) m = r;
          if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
        }
      }
      return top;
    }
  }
  function poisson(rng, lambda) {
    if (lambda <= 0) return 0;
    if (lambda < 30) { const L = Math.exp(-lambda); let k = 0, p = 1; do { k++; p *= rng.next(); } while (p > L); return k - 1; }
    return Math.max(0, Math.round(rng.normal(lambda, Math.sqrt(lambda))));
  }

  /* ---------- volumen esperado de un día (estacionalidad, festivos, tendencia) ---------- */
  const FESTIVOS = { '01-01': 0.32, '01-06': 0.38, '05-01': 0.35, '08-15': 0.4, '10-12': 0.38, '11-01': 0.42, '12-06': 0.45, '12-08': 0.45, '12-25': 0.18, '06-24': 0.62, '09-11': 0.55 };
  const SEMANA = [0.47, 1.12, 1.07, 1.04, 1.03, 1.0, 0.68]; // domingo..sábado
  const SEMANA_MEDIA = SEMANA.reduce((a, b) => a + b, 0) / 7;
  function viernesNegro(y) { // último viernes de noviembre
    for (let d = 30; d > 20; d--) if (new Date(Date.UTC(y, 10, d)).getUTCDay() === 5) return d;
    return 28;
  }
  function factorDia(key) {
    const [y, m, d] = key.split('-').map(Number);
    const t = Date.UTC(y, m - 1, d);
    const dow = new Date(t).getUTCDay();
    let f = SEMANA[dow] / SEMANA_MEDIA;
    f *= Math.pow(1.27, (t - Date.UTC(2026, 9, 8)) / (365 * DAY)); // +27 % anual
    let s = 1;
    if (m === 1) s = d <= 6 ? 0.82 : d <= 20 ? 1.12 : 1.0;
    else if (m === 2 || m === 3) s = 0.98;
    else if (m === 4) s = d <= 6 && y === 2026 ? 0.86 : 1.0;
    else if (m === 7) s = d < 20 ? 0.97 : 0.9;
    else if (m === 8) s = d >= 8 && d <= 22 ? 0.74 : 0.84;
    else if (m === 9) s = d <= 15 ? 1.1 : 1.04;
    else if (m === 10) s = 1.03;
    else if (m === 11) {
      const bf = viernesNegro(y);
      if (d >= bf - 4 && d <= bf + 3) s = 1.45 + 0.15 * (1 - Math.abs(d - bf) / 4);
      else if (d > bf + 3) s = 1.32; else s = 1.08;
    } else if (m === 12) s = d <= 21 ? 1.33 : d <= 24 ? 1.15 : 0.88;
    f *= s;
    const fes = FESTIVOS[U.p2(m) + '-' + U.p2(d)];
    if (fes) f *= fes;
    f *= 0.96 + 0.08 * U.hrand('dia:' + key);
    return f;
  }

  /* ---------- configuración operativa de un centro ---------- */
  const PERFIL_LH = [6, 7, 7, 6, 5, 4, 3, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 5, 6, 6];
  const PERFIL_PU = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 4, 6, 8, 9, 9, 8, 6, 3, 2, 1];
  const SUM_LH = PERFIL_LH.reduce((a, b) => a + b, 0), SUM_PU = PERFIL_PU.reduce((a, b) => a + b, 0);
  /* Marcas de estado del paquete (bits) */
  const ST = { FALT: 1, SOB: 2, DESP: 4, TIERRA: 8, MANUAL: 16, ANULADO: 32 };
  const CUOTA_LH = 0.62; // parte del volumen que entra en arrastres (el resto, recogidas)
  const CAP_FURGO = 340, CAP_JAULA_LH = 170, CAP_JAULA_LOC = 120, CAP_SACA = 30, CAP_PALE = 14;

  function construirConfig(id) {
    const c = Object.assign({}, D.CENTROS[id]);
    const V = c.volumen;
    // rutas de arrastre: una por destino de red
    const rutas = [];
    let nS = 0;
    const arr = Object.keys(c.arrastres);
    for (const dest of arr) {
      const w = c.arrastres[dest] / 100;
      const diario = V * w * 1.2;
      let tipoV, cap;
      if (diario >= 5000) { tipoV = 'Tráiler'; cap = 2600; } else if (diario >= 1800) { tipoV = 'Tráiler'; cap = 2200; } else if (diario >= 900) { tipoV = 'Rígido'; cap = 1500; } else { tipoV = 'Rígido'; cap = 1000; }
      const n = Math.max(1, Math.ceil(diario / (cap * 0.88)));
      const base = 5.25 + (U.hash32(id + dest) % 8) * 0.5;
      const horas = [];
      for (let k = 0; k < n; k++) horas.push(Math.round(((base + (k * 24) / n) % 24) * 4) / 4);
      horas.sort((a, b) => a - b);
      nS++;
      rutas.push({
        id: id + '-' + dest, tipo: 'arrastre', dest, nombre: D.NODOS[dest].nombre, peso: w, horas, vehiculoTipo: tipoV, cap,
        salidaSorter: 'S' + U.p2(nS), carril: 'A-' + U.p2(nS), capCarril: Math.round(cap * 0.6 / 10) * 10
      });
    }
    // rutas de reparto local
    const local = c.local;
    const R = Math.max(4, Math.ceil((V * local * 1.15 * 0.75) / (CAP_FURGO * 0.85)));
    let cps = c.cpLocal;
    if (!cps) { cps = []; for (let k = 1; k <= R * 2; k++) cps.push(c.cpPrefijo + String(k).padStart(3, '0')); }
    for (let r = 0; r < R; r++) {
      nS++;
      const mis = cps.filter((_, k) => k % R === r);
      rutas.push({
        id: id + '-' + U.p2(r + 1), tipo: 'reparto', dest: id, nombre: 'Reparto ' + (mis[0] || '') + (mis.length > 1 ? ' y ' + (mis.length - 1) + ' CP más' : ''),
        peso: local / R, cps: mis.length ? mis : [cps[r % cps.length]], horas: [7 + (r * 50) / R / 60, 14.5 + (r * 40) / R / 60],
        vehiculoTipo: 'Furgoneta', cap: CAP_FURGO, salidaSorter: 'S' + U.p2(nS), carril: 'B-' + U.p2(r + 1), capCarril: 360
      });
    }
    rutas.forEach((r, i) => (r.i = i));
    c.rutas = rutas;
    c.rutasLH = rutas.filter((r) => r.tipo === 'arrastre').map((r) => r.i);
    c.rutasLoc = rutas.filter((r) => r.tipo === 'reparto').map((r) => r.i);
    c.pesosLH = c.rutasLH.map((i) => rutas[i].peso);
    const orig = Object.keys(c.origenes);
    c.origenesLista = orig;
    c.origenesPesos = orig.map((o) => c.origenes[o]);
    c.escala = V / 42000;
    return c;
  }

  /* =====================================================================
     El mundo simulado de un centro
     ===================================================================== */
  class Mundo {
    constructor(centroId, opts = {}) {
      this.centroId = centroId;
      this.cfg = construirConfig(centroId);
      this.reloj = opts.reloj || (() => Date.now());
      this.version = 1; // cambia con cada modificación (invalida cachés)
      this.cmds = [];
      this.cmdIds = new Set();
      const now = this.reloj();
      this.dia0 = U.startOfDay(now);
      this.anchor = this.dia0 - 8 * HOUR;
      this.frontera = this.anchor;
      this.semilla = 'cim:' + centroId + ':' + U.dayKey(this.dia0);
      this.baseNum = 1000000 + (Math.floor(this.dia0 / DAY) * 61803) % 8000000;
      this._maestros();
      this._personal(now);
      this.paquetes = []; this.camiones = []; this.conts = []; this.salidas = []; this.incidencias = []; this.paradas = [];
      this.g = {
        indNext: this.anchor, pool: [], heap: new Heap((p) => p.tRdy), abiertos: new Map(), dias: new Set(),
        cortes: [], corteIdx: 0, finIdx: 0, salidaFreeOut: new Float64Array(this.muellesSalida.length).fill(this.anchor),
        muelleFree: new Float64Array(this.muellesEntrada.length).fill(this.anchor), seqCam: 4400 + (Math.floor(this.dia0 / DAY) % 40) * 7,
        seqCont: 0, seqSaca: 0, seqInc: 4000 + (Math.floor(this.dia0 / DAY) % 50) * 13, seqSal: 600, seqEnv: 2200000
      };
      this.extra = { tareas: [], tareasOv: {}, alertasOv: {}, usuariosOv: {}, reglas: [], integraciones: {}, ajustes: {}, notas: [], mensajes: [], muellesOv: {}, vehiculosOv: {}, checklist: {} };
      this._reglasIniciales();
      this.generarHasta(now + 4 * HOUR);
    }

    ahora() { return this.reloj(); }
    tocar() { this.version++; }

    /* ---------------- maestros: muelles, rutas, vehículos ---------------- */
    _maestros() {
      const c = this.cfg;
      const rng = new Rng(this.semilla + ':maestros');
      this.rutas = c.rutas.map((r) => Object.assign({ salidas: [] }, r));
      this.muellesEntrada = [];
      for (let k = 0; k < c.muellesEntrada; k++) {
        const id = 'M' + U.p2(k + 1);
        this.muellesEntrada.push({ i: k, id, tipo: 'entrada', factor: id === 'M07' ? 0.77 : U.clamp(rng.normal(1, 0.05), 0.9, 1.1), bloqueos: [] });
      }
      this.muellesSalida = [];
      for (let k = 0; k < c.muellesSalida; k++) this.muellesSalida.push({ i: k, id: 'M' + U.p2(c.muellesEntrada + k + 1), tipo: 'salida', bloqueos: [] });
      // flota propia: furgonetas (una por ruta local + reserva) y rígidos
      this.vehiculos = [];
      const nFur = c.rutasLoc.length + Math.ceil(c.rutasLoc.length * 0.12);
      for (let k = 0; k < nFur; k++) {
        const ruta = k < c.rutasLoc.length ? c.rutasLoc[k] : -1;
        this.vehiculos.push({
          i: this.vehiculos.length, matricula: U.matricula(rng), tipo: 'Furgoneta', cap: CAP_FURGO, pesoMax: 1350, vol: 13,
          propio: true, empresa: 'Flota propia', conductor: this._nombre(rng), ruta, taller: ruta < 0 && k % 3 === 0
        });
      }
      this.rutas.forEach((r) => { if (r.tipo === 'reparto') { const v = this.vehiculos.find((x) => x.ruta === r.i); r.vehiculo = v ? v.i : -1; } });
      this.fur0 = 0;
    }

    _nombre(rng) { return rng.pick(D.NOMBRES) + ' ' + rng.pick(D.APELLIDOS); }

    /* ---------------- personal del centro ---------------- */
    _personal(now) {
      const c = this.cfg;
      const rng = new Rng(this.semilla.replace(/:\d{4}-\d\d-\d\d$/, '') + ':personal');
      const esc = c.escala;
      const zonas = { RCP: 10, IND: 8, CLS: 6, CON: 9, EXP: 10, INC: 3, CUS: 1 };
      const factorT = { M: 1.0, T: 1.08, N: 0.85 };
      const usados = new Set();
      const gente = [];
      const nuevo = (rol, turno, zona, extra) => {
        let nombre, apellidos, usuario;
        for (let k = 0; k < 50; k++) {
          nombre = rng.pick(D.NOMBRES); apellidos = rng.pick(D.APELLIDOS) + ' ' + rng.pick(D.APELLIDOS);
          usuario = U.normaliza(nombre.split(' ')[0][0] + apellidos.split(' ')[0]).replace(/[^a-z]/g, '');
          if (!usados.has(usuario)) break;
          usuario += k + 2;
          if (!usados.has(usuario)) break;
        }
        usados.add(usuario);
        const r = rng.next();
        const p = {
          i: gente.length, emp: 'EMP-' + String(1040 + gente.length * 3 + rng.int(0, 2)).padStart(4, '0'), nombre, apellidos, usuario,
          email: usuario + '@empresa.demo', telefono: '6' + rng.int(10, 99) + ' ' + rng.int(100, 999) + ' ' + rng.int(100, 999),
          rol, turno, zona, centros: [this.centroId], estado: 'Activo', empresa: r < 0.76 ? 'Propia' : r < 0.95 ? 'ETT' : 'Subcontrata',
          alta: this.dia0 - rng.int(20, 2400) * DAY, velocidad: U.clamp(rng.normal(1, 0.12), 0.7, 1.35),
          habil: { prl: true, carretilla: rng.chance(0.3), adr: rng.chance(0.1), av: rng.chance(0.08) },
          tarjeta: 'TRJ-' + rng.int(10000, 99999), dispositivo: 'PDA-' + U.p2(rng.int(1, 80))
        };
        Object.assign(p, extra || {});
        gente.push(p);
        return p;
      };
      for (const t of D.TURNOS) {
        for (const z of Object.keys(zonas)) {
          const n = Math.max(1, Math.round(zonas[z] * esc * factorT[t.id]));
          for (let k = 0; k < n; k++) nuevo('OPERARIO', t.id, z);
        }
        for (const z of ['RCP', 'CLS', 'EXP']) nuevo('JEFE_EQUIPO', t.id, z);
      }
      // jefes de turno, oficina y cuentas de demostración
      for (const t of D.TURNOS) nuevo('SUPERVISOR', t.id, 'Todas');
      for (let k = 0; k < 2; k++) nuevo('PORTERIA', k ? 'T' : 'M', 'PAT');
      for (let k = 0; k < 2; k++) nuevo('MANTENIMIENTO', k ? 'T' : 'M', 'Todas');
      nuevo('PLANIFICADOR', 'M', 'Todas');
      for (let k = 0; k < 2; k++) nuevo('ATENCION', 'M', 'Todas');
      // Las cuentas de demostración del jefe de turno y de la operaria ocupan el puesto de alguien
      // del turno actual (así la atribución de escaneos es idéntica en todos los navegadores).
      const tNow = D.turnoDeHora(U.lp(now).hh).id;
      // un trabajador generado no puede llevarse el nombre de usuario de una cuenta de demostración
      for (const du of D.DEMO_USUARIOS) for (const x of gente) if (x.usuario === du.usuario) { x.usuario = du.usuario + '2'; x.email = x.usuario + '@empresa.demo'; }
      for (const du of D.DEMO_USUARIOS) {
        if (!du.centros.includes(this.centroId)) continue;
        const ident = { nombre: du.nombre, apellidos: du.apellidos, usuario: du.usuario, email: du.usuario + '@empresa.demo', centros: du.centros.slice(), demo: true, empresa: 'Propia',
          habil: { prl: true, carretilla: true, adr: du.rol !== 'OPERARIO', av: true } };
        let p = null;
        if (du.rol === 'SUPERVISOR') p = gente.find((x) => x.rol === 'SUPERVISOR' && x.turno === tNow);
        else if (du.rol === 'OPERARIO') p = gente.find((x) => x.rol === 'OPERARIO' && x.turno === tNow && x.zona === 'EXP');
        if (p) { usados.delete(p.usuario); Object.assign(p, ident); }
        else nuevo(du.rol, 'M', 'Todas', ident);
      }
      this.personal = gente;
      // índices por turno y zona (operarios), para atribuir cada escaneo a una persona
      this.plantilla = {};
      for (const p of gente) {
        if (p.rol !== 'OPERARIO') continue;
        const k = p.turno + ':' + p.zona;
        (this.plantilla[k] || (this.plantilla[k] = [])).push(p.i);
      }
    }

    /* ¿Ha venido a trabajar esta persona en este turno y día? (5 % de ausencias) */
    presente(p, diaStart) {
      if (p.estado !== 'Activo') return false;
      if (p.demo) return true;
      return U.hrand('pres:' + p.i + ':' + diaStart) > 0.05;
    }
    /* Operario que hace la etapa `etapa` de un paquete en el instante t */
    actor(pi, etapa, t) {
      const lp = U.lp(t);
      const turno = D.turnoDeHora(lp.hh).id;
      const zona = ['PAT', 'RCP', 'RCP', 'IND', 'CLS', 'CON', 'CON', 'EXP', 'INC', 'CUS'][etapa] || 'INC';
      const lista = this.plantilla[turno + ':' + zona];
      if (!lista || !lista.length) return -1;
      return lista[Math.floor(rnd(pi, etapa * 7919 + 13) * lista.length)];
    }

    /* =================================================================
       Generación por bloques de una hora
       ================================================================= */
    generarHasta(T) {
      let cambios = false;
      while (this.frontera < T) {
        this._bloque(this.frontera, this.frontera + HOUR);
        this.frontera += HOUR;
        cambios = true;
      }
      if (cambios) this.tocar();
    }

    _bloque(b0, b1) {
      const g = this.g;
      for (let d = U.startOfDay(b0) - DAY; d <= U.startOfDay(b1) + 2 * DAY; d = U.addDays(d, 1)) this._asegurarDia(d);
      // camiones que llegan en el bloque
      const rng = new Rng(this.semilla + ':b' + b0);
      const dia = U.startOfDay(b0);
      const fd = this._factorHoy(dia);
      const h = U.lp(b0).hh;
      const V = this.cfg.volumen * fd;
      const lamLH = (V * CUOTA_LH / 1000) * PERFIL_LH[h] / SUM_LH;
      const lamPU = (V * (1 - CUOTA_LH) / 160) * PERFIL_PU[h] / SUM_PU;
      const llegadas = [];
      for (let k = poisson(rng, lamLH); k > 0; k--) llegadas.push({ t: b0 + rng.next() * HOUR, lh: true });
      for (let k = poisson(rng, lamPU / 2.3); k > 0; k--) { // las recogidas llegan en grupos
        const tc = b0 + rng.next() * HOUR;
        for (let n = 1 + poisson(rng, 1.3); n > 0; n--) llegadas.push({ t: Math.min(b1 - 1, tc + rng.next() * 12 * MIN), lh: false });
      }
      llegadas.sort((a, b) => a.t - b.t);
      for (const ll of llegadas) this._camion(ll.t, ll.lh);
      // inducción: paquetes recibidos antes del fin del bloque, en orden
      g.pool.sort((a, b) => a.tRec - b.tRec);
      let k = 0;
      while (k < g.pool.length && g.pool[k].tRec < b1) { this._induccion(g.pool[k]); k++; }
      g.pool.splice(0, k);
      // asignación a salidas y contenedores, en orden de disponibilidad
      while (g.heap.size && g.heap.peek().tRdy < b1) {
        const p = g.heap.pop();
        this._cerrarCortesHasta(p.tRdy);
        this._asignar(p);
      }
      this._cerrarCortesHasta(b1);
      this._finalizarSalidasHasta(b1 - 25 * MIN);
    }

    _factorHoy(dia) {
      const k = U.dayKey(dia + 12 * HOUR);
      if (!this._fd) this._fd = {};
      if (this._fd[k] === undefined) this._fd[k] = factorDia(k);
      return this._fd[k];
    }

    /* Salidas programadas y paradas de equipos de un día */
    _asegurarDia(dia) {
      const g = this.g;
      if (g.dias.has(dia)) return;
      g.dias.add(dia);
      const rng = new Rng(this.semilla + ':dia' + U.dayKey(dia + 12 * HOUR));
      const nuevas = [];
      for (const r of this.rutas) {
        r.horas.forEach((hh, k) => {
          const tProg = dia + Math.round(hh * 60) * MIN;
          if (tProg < this.anchor + 3 * HOUR) return;
          const lh = r.tipo === 'arrastre';
          const s = {
            i: this.salidas.length, id: 'SAL-' + String(g.seqSal++).padStart(4, '0'), ruta: r.i, tipo: r.tipo,
            codigo: lh ? r.id + '-' + U.p2(k + 1) : r.id, ola: lh ? null : k === 0 ? 'mañana' : 'tarde',
            tProg, tCorte: tProg - (lh ? 40 : 30) * MIN, tDock: lh ? tProg - 240 * MIN : tProg - 50 * MIN,
            cap: r.cap, asig: 0, pk: [], conts: [], manual: [], tSal: 0, fin: false, retraso: null,
            muelle: -1, posicion: lh ? null : 'P' + U.p2(this.cfg.rutasLoc.indexOf(r.i) + 1),
            vehiculo: -1, conductor: '', precinto: lh ? 'PRC-' + rng.int(100000, 999999) : null
          };
          if (lh) {
            const v = { i: this.vehiculos.length, matricula: U.matricula(rng), tipo: r.vehiculoTipo, cap: r.cap, pesoMax: r.vehiculoTipo === 'Tráiler' ? 24000 : 12000,
              vol: r.vehiculoTipo === 'Tráiler' ? 90 : 45, propio: false, empresa: rng.pick(D.TRANSPORTISTAS), conductor: this._nombre(rng), ruta: r.i, salida: s.i };
            this.vehiculos.push(v);
            s.vehiculo = v.i; s.conductor = v.conductor;
          } else {
            s.vehiculo = r.vehiculo;
            s.conductor = r.vehiculo >= 0 ? this.vehiculos[r.vehiculo].conductor : '';
          }
          this.salidas.push(s);
          r.salidas.push(s.i);
          nuevas.push(s);
        });
      }
      // muelles de salida para los arrastres, en orden cronológico
      for (const s of nuevas.filter((x) => x.tipo === 'arrastre').sort((a, b) => a.tDock - b.tDock)) {
        let best = 0;
        for (let m = 1; m < g.salidaFreeOut.length; m++) if (g.salidaFreeOut[m] < g.salidaFreeOut[best]) best = m;
        s.muelle = best;
        s.tDock = Math.max(s.tDock, g.salidaFreeOut[best]);
        g.salidaFreeOut[best] = s.tProg + 15 * MIN;
      }
      for (const r of this.rutas) r.salidas.sort((a, b) => this.salidas[a].tProg - this.salidas[b].tProg);
      g.cortes = g.cortes.slice(g.corteIdx).concat(nuevas.map((s) => s.i)).sort((a, b) => this.salidas[a].tCorte - this.salidas[b].tCorte);
      g.corteIdx = 0;
      // paradas de equipos y averías del día
      const ini = Math.max(dia, this.anchor);
      const p = rng.next();
      const nCin = p < 0.3 ? 0 : p < 0.85 ? 1 : 2;
      for (let k = 0; k < nCin; k++) {
        const t0 = dia + (8 + rng.next() * 14) * HOUR;
        if (t0 < ini) continue;
        const durM = 8 + Math.round(rng.next() * 24);
        this.paradas.push({ tipo: 'CIN', t0, t1: t0 + durM * MIN, linea: 'Línea ' + rng.int(1, this.cfg.lineasInduccion), causa: rng.pick(['Atasco en la curva de transferencia', 'Fallo del motor de la cinta', 'Parada de emergencia activada', 'Error de comunicación con el PLC']) });
      }
      if (rng.next() < 0.5) {
        const t0 = dia + (7 + rng.next() * 13) * HOUR;
        if (t0 >= ini) {
          const m = rng.int(0, this.muellesEntrada.length - 1);
          const t1 = t0 + (40 + rng.next() * 80) * MIN;
          this.muellesEntrada[m].bloqueos.push([t0, t1]);
          this.paradas.push({ tipo: 'MUE', t0, t1, muelle: m, causa: rng.pick(['Puerta seccional averiada', 'Rampa niveladora bloqueada', 'Derrame de líquido en el muelle']) });
        }
      }
      if (rng.next() < 0.45) {
        const cand = nuevas.filter((s) => s.tProg > ini + HOUR);
        if (cand.length) {
          const s = rng.pick(cand);
          s.averia = { min: 25 + Math.round(rng.next() * 30), causa: rng.pick(['Pinchazo en el remolque', 'Fallo eléctrico del vehículo', 'Avería en la plataforma elevadora']) };
          this.paradas.push({ tipo: 'VEH', t0: s.tProg - 35 * MIN, t1: s.tProg + s.averia.min * MIN, salida: s.i, causa: s.averia.causa });
        }
      }
      this.paradas.sort((a, b) => a.t0 - b.t0);
    }

    /* Capacidad de inducción (paquetes/min) en el instante t */
    _capInd(t) {
      const c = this.cfg;
      const h = U.lp(t).hh;
      let lineas = c.lineasInduccion;
      if (h >= 22 || h < 6) lineas = Math.max(1, lineas - 1);
      let cap = lineas * c.ritmoLinea;
      for (const p of this.paradas) if (p.tipo === 'CIN' && t >= p.t0 && t < p.t1) cap = Math.max(cap * 0.12, 4);
      return cap;
    }

    /* ---------------- un camión que llega ---------------- */
    _camion(tLleg, lh) {
      const g = this.g;
      const num = g.seqCam++;
      const rng = new Rng(this.semilla + ':cam' + num);
      const c = this.cfg;
      const origen = lh ? c.origenesLista[rng.weighted(c.origenesPesos)] : null;
      const n = lh ? Math.round(U.clamp(rng.normal(1000, 230), 520, 1480)) : Math.round(U.clamp(rng.normal(160, 52), 50, 300));
      const cam = {
        i: this.camiones.length, id: String(num), matricula: U.matricula(rng), lh,
        tipo: lh ? 'Tráiler' : n > 200 ? 'Rígido' : 'Furgoneta',
        transportista: lh ? rng.pick(D.TRANSPORTISTAS) : rng.chance(0.6) ? 'Flota propia · recogidas' : rng.pick(D.TRANSPORTISTAS),
        conductor: this._nombre(rng), origen: lh ? origen : 'REC', origenNombre: lh ? D.NODOS[origen].nombre : 'Recogidas área ' + c.ciudad.split(' ')[0],
        tLleg, previstos: n, recibidos: 0, faltantes: 0, sobrantes: 0, danados: 0,
        precinto: 'PRC-' + rng.int(100000, 999999), manifiesto: 'MNF-' + rng.int(1000000, 9999999), pk: []
      };
      // prealerta y hora estimada
      const tarde = lh && rng.chance(0.08);
      cam.tETA = tarde ? tLleg - (35 + rng.next() * 50) * MIN : tLleg + U.clamp(rng.normal(0, lh ? 10 : 6), -25, 25) * MIN;
      cam.sinPrealerta = rng.chance(0.03);
      cam.tPre = cam.sinPrealerta ? tLleg : cam.tETA - (lh ? (2 + rng.next() * 3) * HOUR : (20 + rng.next() * 60) * MIN);
      // muelle: el primero que quede libre (respetando bloqueos)
      const listo = tLleg + (3 + rng.next() * 3) * MIN;
      let best = -1, bestT = Infinity;
      for (let m = 0; m < this.muellesEntrada.length; m++) {
        let t = Math.max(listo, g.muelleFree[m]);
        for (const [b0, b1] of this.muellesEntrada[m].bloqueos) if (t + 10 * MIN > b0 && t < b1) t = b1 + 2 * MIN;
        t += rnd(num, m) * 20000; // desempate aleatorio
        if (t < bestT) { bestT = t; best = m; }
      }
      cam.muelle = best;
      cam.tMuelle = bestT;
      cam.tIni = bestT + (lh ? 4 + rng.next() * 4 : 3 + rng.next() * 3) * MIN;
      const ritmo = (lh ? 26 : 14) * this.muellesEntrada[best].factor * U.clamp(rng.normal(1, 0.07), 0.8, 1.2);
      // paquetes
      const falt = lh ? Math.max(0, Math.round(rng.normal(n * 0.0025, 1))) : rng.chance(0.15) ? 1 : 0;
      const sob = lh ? Math.max(0, Math.round(rng.normal(n * 0.0015, 0.8))) : 0;
      const total = n - falt + sob;
      cam.tFin = cam.tIni + (total / ritmo) * MIN;
      g.muelleFree[best] = cam.tFin + (5 + rng.next() * 5) * MIN;
      cam.tOut = cam.tFin + (6 + rng.next() * 6) * MIN;
      cam.ritmo = ritmo;
      cam.faltantes = falt; cam.sobrantes = sob; cam.recibidos = total;
      this.camiones.push(cam);
      let env = null, envRest = 0;
      for (let j = 0; j < n + sob; j++) {
        const p = this._paquete(cam, rng, j, n + sob);
        if (j >= n) p.st |= ST.SOB;
        // envíos de varios bultos: comparten número de envío, cliente, servicio y destino
        if (envRest > 0) {
          p.env = env.env; p.bn = env.bt - envRest + 1; p.bt = env.bt; p.cli = env.cli; p.srv = env.srv; p.ruta = env.ruta;
          envRest--;
        } else if (rng.chance(0.07)) {
          const bt = rng.int(2, 4);
          env = { env: p.env, bt, cli: p.cli, srv: p.srv, ruta: p.ruta };
          p.bt = bt; p.bn = 1; envRest = bt - 1;
        }
        cam.pk.push(p.i);
      }
      // faltantes: estaban en el manifiesto pero no llegan
      for (let j = 0; j < falt; j++) {
        const pq = this.paquetes[cam.pk[Math.floor(rng.next() * cam.pk.length)]];
        if (pq.st & (ST.FALT | ST.SOB)) continue;
        pq.st |= ST.FALT; pq.tRec = 0;
      }
      cam.recibidos = 0;
      for (const x of cam.pk) { const p = this.paquetes[x]; if (!(p.st & ST.FALT)) { g.pool.push(p); cam.recibidos++; } }
      cam.faltantes = cam.pk.length - cam.recibidos;
      if (falt > 0) this._incidencia('FAL', cam.tFin + 2 * MIN, { camion: cam.i, zona: 'RCP', tRes: cam.tFin + (30 + rng.next() * 90) * MIN,
        desc: falt + ' paquete' + (falt > 1 ? 's' : '') + ' del manifiesto ' + cam.manifiesto + ' no ha' + (falt > 1 ? 'n' : '') + ' llegado en el camión ' + cam.id + '.' });
      if (sob > 0) this._incidencia('SOB', cam.tFin, { camion: cam.i, zona: 'RCP', tRes: cam.tFin + (20 + rng.next() * 60) * MIN,
        desc: sob + ' paquete' + (sob > 1 ? 's' : '') + ' sin prealerta en el camión ' + cam.id + ': registro provisional.' });
      if (cam.tLleg - cam.tETA > 45 * MIN) this._incidencia('RET', cam.tLleg, { camion: cam.i, zona: 'PAT', tRes: cam.tLleg + 10 * MIN,
        desc: 'El camión ' + cam.id + ' (' + cam.origenNombre + ') ha llegado ' + Math.round((cam.tLleg - cam.tETA) / MIN) + ' min tarde respecto a su prealerta.' });
      return cam;
    }

    _paquete(cam, rng, j, n) {
      const c = this.cfg;
      const i = this.paquetes.length;
      const srv = rng.weighted(SRV_PESOS, SRV_TOTAL);
      const cli = rng.weighted(CLI_PESOS, CLI_TOTAL);
      const cl = D.CLIENTES[cli];
      let ruta;
      if (rng.next() < c.local) ruta = c.rutasLoc[Math.floor(rng.next() * c.rutasLoc.length)];
      else {
        ruta = c.rutasLH[rng.weighted(c.pesosLH)];
        if (this.rutas[ruta].dest === cam.origen) ruta = c.rutasLH[rng.weighted(c.pesosLH)];
      }
      let fl = 0;
      if (rng.next() < (cl.fragil || 0.05)) fl |= 1;
      if (rng.next() < (cl.adr || 0.004)) fl |= 2;
      if (rng.next() < (cl.altoValor || 0.003)) fl |= 4;
      if (rng.next() < (cl.voluminoso || 0.02)) fl |= 8;
      if (D.SERVICIOS[srv].id === 'INT') fl |= 16;
      if (D.SERVICIOS[srv].id === 'REE') fl |= 32;
      let peso = (fl & 8) ? 12 + rng.next() * 30 : U.clamp(Math.exp(rng.normal(Math.log(1.7), 0.85)), 0.08, 30);
      const p = {
        i, cli, srv, ruta, peso: Math.round(peso * 10) / 10, fl, cam: cam.i, env: this.g.seqEnv++, bn: 1, bt: 1, st: 0,
        tRec: cam.tIni + ((j + 0.5) / n) * (cam.tFin - cam.tIni) + (rng.next() - 0.5) * 20000,
        tInd: 0, tCls: 0, tRdy: 0, tCon: 0, tStg: 0, tCar: 0, tSal: 0, sal: -1, cont: -1, saca: -1, exc: null, cus: null, man: null, pm: 0
      };
      this.paquetes.push(p);
      return p;
    }

    /* ---- datos derivados del paquete (se calculan al consultarlos, no ocupan memoria) ---- */
    idPaq(p) { return 'PK-' + (this.baseNum + p.i); }
    trk(p) { return D.CLIENTES[p.cli].codigo + String(U.hash32('trk' + (this.baseNum + p.i)) % 10000000000).padStart(10, '0'); }
    envio(p) { return 'ENV-' + p.env; }
    cp(p) {
      const r = this.rutas[p.ruta];
      const h = U.hash32('cp' + p.env);
      return r.tipo === 'reparto' ? r.cps[h % r.cps.length] : D.NODOS[r.dest].cp + String(1 + (h % 98)).padStart(3, '0');
    }
    dims(p) {
      const x = (k) => rnd(p.i, 300 + k);
      const vol = p.peso * (2600 + x(1) * 4200) * ((p.fl & 8) ? 2.2 : 1);
      const lado = Math.cbrt(vol);
      const l = Math.round(lado * (1.25 + x(2) * 0.4)), a = Math.round(lado * (0.85 + x(3) * 0.2));
      return { l, a, h: Math.max(2, Math.round(vol / (l * a))) };
    }
    pesoMedido(p) { return p.pm || Math.round(p.peso * uni(0.97, 1.03, rnd(p.i, 6)) * 10) / 10; }
    importe(p) { return (p.fl & 32) ? Math.round(15 + rnd(p.i, 330) * 160) : 0; }
    tLleg(p) { return (p.st & ST.FALT) ? 0 : this.camiones[p.cam].tLleg; }
    tPre(p) { const c = this.camiones[p.cam]; return (p.st & ST.SOB) ? c.tLleg : c.tPre; }

    /* ---------------- inducción, medición y clasificación ---------------- */
    _induccion(p) {
      const g = this.g;
      const i = p.i;
      const x = (s) => rnd(i, s);
      // dañado en origen: se detecta en la descarga
      if (x(1) < 0.0008) {
        const tRes = p.tRec + uni(15, 110, x(2)) * MIN;
        this._excepcion(p, 'DAN', p.tRec + 30000, tRes, 'RCP', 'Caja aplastada en una esquina, contenido visible. Detectado al descargar.');
        p.tInd = tRes + uni(2, 6, x(3)) * MIN;
      } else if (p.fl & 8) {
        p.tInd = p.tRec + uni(6, 24, x(3)) * MIN; // no mecanizable: flujo manual
      } else {
        let t = Math.max(p.tRec + uni(1, 3, x(4)) * MIN, g.indNext);
        g.indNext = t + 60000 / this._capInd(t);
        p.tInd = t;
      }
      // peso medido en la cubicadora
      if (x(5) < 0.0012) {
        p.pm = Math.round(p.peso * uni(1.25, 1.9, x(6)) * 10) / 10;
        this._incidencia('PES', p.tInd + 20000, { paquete: i, zona: 'IND', tRes: p.tInd + uni(1, 4, x(7)) * MIN, auto: true,
          desc: 'Peso declarado ' + U.fmtD(p.peso) + ' kg, medido ' + U.fmtD(p.pm) + ' kg. Se regulariza la facturación al cliente.' });
      }
      let tSiguiente = p.tInd;
      let manual = false;
      // incidencias en inducción
      const e = x(8);
      if (e < 0.0015) {
        const tRes = p.tInd + uni(5, 55, x(9)) * MIN;
        this._excepcion(p, 'ETQ', p.tInd + 15000, tRes, 'IND', 'El lector no puede leer el código: etiqueta arrugada o mojada.');
        tSiguiente = tRes; manual = true;
      } else if (e < 0.002) {
        const tRes = p.tInd + uni(30, 240, x(9)) * MIN;
        this._excepcion(p, 'SIN', p.tInd + 15000, tRes, 'INC', 'El código existe pero el sistema central no tiene datos de destino.');
        tSiguiente = tRes; manual = true;
      } else if (e < 0.0022) {
        const tRes = p.tInd + uni(8, 30, x(9)) * MIN;
        this._excepcion(p, 'DUP', p.tInd + 15000, tRes, 'IND', 'Otro bulto ya se ha escaneado hoy con el mismo código.');
        tSiguiente = tRes; manual = true;
      } else if (e < 0.0023 && !(p.fl & 2)) {
        const tRes = p.tInd + uni(40, 150, x(9)) * MIN;
        this._excepcion(p, 'ADR', p.tInd + 15000, tRes, 'ADR', 'Marca de batería de litio sin declaración ADR en el manifiesto.');
        p.fl |= 2; tSiguiente = tRes; manual = true;
      }
      // aduana: algunos internacionales quedan retenidos en custodia
      if ((p.fl & 16) && x(10) < 0.3) {
        const tIn = tSiguiente + uni(2, 6, x(11)) * MIN;
        const tOut = tIn + uni(4, 30, x(12)) * HOUR;
        p.cus = { tIn, tOut, motivo: 'Aduana: pendiente de despacho', ubic: this._ubicCustodia(i), limite: tIn + 48 * HOUR };
        tSiguiente = tOut; manual = true;
      } else if (x(10) > 0.9992) {
        const tIn = tSiguiente + uni(2, 6, x(11)) * MIN;
        const tOut = tIn + uni(2, 20, x(12)) * HOUR;
        p.cus = { tIn, tOut, motivo: x(13) < 0.5 ? 'Recogida en el centro' : 'Entrega concertada', ubic: this._ubicCustodia(i), limite: tIn + 72 * HOUR };
        tSiguiente = tOut; manual = true;
      }
      // clasificación
      if (manual || (p.fl & 8)) p.tCls = tSiguiente + uni(3, 12, x(14)) * MIN;
      else p.tCls = p.tInd + uni(0.6, 1.8, x(14)) * MIN + (x(15) < 0.015 ? 1.2 * MIN : 0);
      p.tRdy = p.tCls;
      if (x(16) < 0.0004) { // error de clasificación detectado al consolidar
        const t0 = p.tCls + uni(2, 6, x(17)) * MIN;
        const tRes = t0 + uni(6, 25, x(18)) * MIN;
        this._excepcion(p, 'CLA', t0, tRes, 'CLS', 'El paquete ha caído en una salida que no es la suya; detectado al meterlo en la jaula.');
        p.tRdy = tRes + uni(1, 3, x(19)) * MIN;
      }
      g.heap.push(p);
    }

    _ubicCustodia(i) {
      return 'CUS-' + 'ABCD'[i % 4] + '-' + U.p2(1 + (i >> 2) % 12) + '-' + (1 + (i >> 4) % 4);
    }

    _excepcion(p, tipo, t, tRes, zona, desc) {
      const inc = this._incidencia(tipo, t, { paquete: p.i, zona, tRes, desc });
      (p.exc || (p.exc = [])).push({ tipo, t, tRes, inc: inc.i });
    }

    _incidencia(tipo, t, o) {
      const ti = D.TIPO_INC[tipo];
      const g = this.g;
      const n = g.seqInc++;
      const ac = this.actor((o.paquete || 0) + n, 8, t);
      const inc = {
        i: this.incidencias.length, id: 'INC-' + n, tipo, prioridad: o.prioridad || ti.prioridad, t, tRes: o.tRes || 0,
        paquete: o.paquete !== undefined ? o.paquete : -1, camion: o.camion !== undefined ? o.camion : -1, salida: o.salida !== undefined ? o.salida : -1,
        muelle: o.muelle !== undefined ? o.muelle : -1, zona: o.zona || ti.zona, desc: o.desc || '', auto: !!o.auto,
        reporta: o.reporta !== undefined ? o.reporta : this.actor((o.paquete || n) + 3, 3, t), asignado: ac,
        causa: o.causa || '', solucion: o.solucion || '', acciones: [], fotos: tipo === 'DAN' || tipo === 'ETQ' || tipo === 'ADR' ? 2 : tipo === 'MUE' || tipo === 'VEH' ? 1 : 0
      };
      if ((tipo === 'DAN' || tipo === 'PER') && o.paquete !== undefined && this.paquetes[o.paquete] && (this.paquetes[o.paquete].fl & 4)) inc.prioridad = 'Crítica';
      this.incidencias.push(inc);
      return inc;
    }

    /* ---------------- salidas y contenedores ---------------- */
    _asignar(p) {
      const r = this.rutas[p.ruta];
      const exp = D.SERVICIOS[p.srv].express;
      const lead = (exp ? 6 : 12) * MIN;
      let elegida = -1, primera = -1;
      for (const si of r.salidas) {
        const s = this.salidas[si];
        if (s.tCorte < p.tRdy + lead) continue;
        if (primera < 0) primera = si;
        if (s.asig < s.cap) { elegida = si; break; }
      }
      if (elegida < 0) return; // sin salida en el horizonte
      if (elegida !== primera) p.st |= ST.DESP;
      const s = this.salidas[elegida];
      s.asig++;
      s.pk.push(p.i);
      p.sal = elegida;
      p.tCon = p.tRdy + uni(1.5, 5, rnd(p.i, 31)) * MIN;
      this._meterEnContenedor(p, s);
    }

    _abiertos(s) {
      let st = this.g.abiertos.get(s.i);
      if (!st) { st = { J: -1, S: -1, P: -1, nJ: 0 }; this.g.abiertos.set(s.i, st); }
      return st;
    }

    _nuevoCont(tipo, s, t) {
      const g = this.g;
      const n = tipo === 'S' ? g.seqSaca++ : g.seqCont++;
      const c = {
        i: this.conts.length, tipo, id: (tipo === 'J' ? 'J-' : tipo === 'S' ? 'S-' : 'P-') + String(tipo === 'S' ? 10000 + n : 200 + n).padStart(tipo === 'S' ? 5 : 4, '0'),
        sscc: '0' + String(843000000 + (U.hash32(this.semilla + tipo + n) % 99999999)).padStart(9, '0') + String(100000 + n).slice(-6) + (n % 10),
        sal: s.i, ruta: s.ruta, pk: [], hijos: [], padre: -1, n: 0, tOpen: t, tClose: 0, tStg: 0, tCar: 0, quedo: 0
      };
      this.conts.push(c);
      return c;
    }

    _meterEnContenedor(p, s) {
      const st = this._abiertos(s);
      const lh = s.tipo === 'arrastre';
      const t = p.tCon;
      if (p.fl & 8) {
        if (st.P < 0) st.P = this._nuevoCont('P', s, t).i;
        const c = this.conts[st.P];
        c.pk.push(p.i); c.n++; p.cont = c.i;
        if (c.n >= CAP_PALE) { this._cerrarCont(c, t + MIN); st.P = -1; }
        return;
      }
      if (p.peso < 1.2 && !(p.fl & 6)) {
        if (st.S < 0) st.S = this._nuevoCont('S', s, t).i;
        const sc = this.conts[st.S];
        sc.pk.push(p.i); sc.n++; p.saca = sc.i;
        if (sc.n >= CAP_SACA) { sc.tClose = t + 40000; this._sacaAJaula(sc, s, st, t + 40000); st.S = -1; }
        return;
      }
      if (st.J < 0) st.J = this._nuevoCont('J', s, t).i;
      const j = this.conts[st.J];
      j.pk.push(p.i); j.n++; p.cont = j.i;
      if (j.n >= (lh ? CAP_JAULA_LH : CAP_JAULA_LOC)) { this._cerrarCont(j, t + uni(1, 3, rnd(j.i, 5)) * MIN); st.J = -1; }
    }

    _sacaAJaula(sc, s, st, t) {
      if (st.J < 0) st.J = this._nuevoCont('J', s, t).i;
      const j = this.conts[st.J];
      j.hijos.push(sc.i); j.n += sc.n; sc.padre = j.i;
      for (const pi of sc.pk) this.paquetes[pi].cont = j.i;
      if (j.n >= (s.tipo === 'arrastre' ? CAP_JAULA_LH : CAP_JAULA_LOC)) { this._cerrarCont(j, t + MIN); st.J = -1; }
    }

    _cerrarCont(c, t) {
      c.tClose = t;
      c.tStg = t + uni(4, 12, rnd(c.i, 9)) * MIN;
      const s = this.salidas[c.sal];
      s.conts.push(c.i);
      const set = (pi) => { this.paquetes[pi].tStg = c.tStg; };
      c.pk.forEach(set);
      for (const h of c.hijos) this.conts[h].pk.forEach(set);
    }

    /* Al llegar la hora de corte se cierran los contenedores abiertos de esa salida */
    _cerrarCortesHasta(T) {
      const g = this.g;
      while (g.corteIdx < g.cortes.length && this.salidas[g.cortes[g.corteIdx]].tCorte <= T) {
        const s = this.salidas[g.cortes[g.corteIdx++]];
        const st = g.abiertos.get(s.i);
        if (!st) continue;
        const t = s.tCorte;
        if (st.S >= 0) { const sc = this.conts[st.S]; sc.tClose = t; this._sacaAJaula(sc, s, st, t); st.S = -1; }
        if (st.J >= 0) { this._cerrarCont(this.conts[st.J], t); st.J = -1; }
        if (st.P >= 0) { this._cerrarCont(this.conts[st.P], t); st.P = -1; }
        g.abiertos.delete(s.i);
      }
    }

    /* Carga de cada vehículo y hora real de salida */
    _finalizarSalidasHasta(T) {
      const pend = this.salidas.filter((s) => !s.fin && s.tCorte <= T).sort((a, b) => a.tProg - b.tProg);
      for (const s of pend) this._finalizar(s);
    }

    _finalizar(s) {
      const lh = s.tipo === 'arrastre';
      const conts = s.conts.map((ci) => this.conts[ci]).sort((a, b) => a.tStg - b.tStg);
      const inicio = lh ? s.tDock + 5 * MIN : s.tProg - 45 * MIN;
      let prev = inicio;
      const sig = this._siguienteSalida(s);
      const cargados = [];
      for (const c of conts) {
        let t = Math.max(c.tStg + uni(2, 8, rnd(c.i, 11)) * MIN, inicio + uni(1, 4, rnd(c.i, 12)) * MIN, prev + (lh ? 2.5 : 3.5) * MIN);
        if (t > s.tProg + 8 * MIN && sig) { // se queda en tierra: pasa a la siguiente salida de la ruta
          c.quedo = 1; c.sal = sig.i; sig.conts.push(c.i);
          const mover = (pi) => { const p = this.paquetes[pi]; p.sal = sig.i; p.st |= ST.TIERRA; sig.pk.push(pi); sig.asig++; };
          c.pk.forEach(mover); c.hijos.forEach((h) => this.conts[h].pk.forEach(mover));
          s.pk = s.pk.filter((pi) => this.paquetes[pi].sal === s.i);
          continue;
        }
        c.tCar = t; prev = t; cargados.push(c);
      }
      // paquetes reinyectados a mano (sin contenedor)
      for (const pi of s.manual) {
        const p = this.paquetes[pi];
        if (p.sal !== s.i) continue;
        const t = Math.max(p.tStg + 3 * MIN, inicio, prev + 0.3 * MIN);
        p.tCar = t; prev = Math.max(prev, t);
      }
      let tSal = Math.max(s.tProg + uni(0, 3, rnd(s.i, 21)) * MIN, prev + uni(3, 6, rnd(s.i, 22)) * MIN);
      if (s.averia) { tSal += s.averia.min * MIN; s.retraso = { min: 0, motivo: 'Vehículo averiado: ' + s.averia.causa.toLowerCase(), prev: true }; }
      else if (rnd(s.i * 7 + 3, 23) < 0.02) { tSal += uni(5, 15, rnd(s.i, 24)) * MIN; s.retraso = { min: 0, motivo: 'Documentación del vehículo incompleta' }; }
      if (tSal - s.tProg > 5 * MIN) {
        s.retraso = s.retraso || { motivo: 'Carga terminada tarde: últimas jaulas llegaron después del corte', prev: true };
        s.retraso.min = Math.round((tSal - s.tProg) / MIN);
      } else s.retraso = null;
      s.tSal = tSal;
      s.fin = true;
      for (const c of cargados) {
        const set = (pi) => { const p = this.paquetes[pi]; p.tCar = c.tCar; p.tSal = tSal; };
        c.pk.forEach(set); c.hijos.forEach((h) => { this.conts[h].tCar = c.tCar; this.conts[h].pk.forEach(set); });
      }
      for (const pi of s.manual) { const p = this.paquetes[pi]; if (p.sal === s.i && p.tCar) p.tSal = tSal; }
      if (s.averia) {
        this._incidencia('VEH', s.tProg - 35 * MIN, { salida: s.i, zona: 'EXP', tRes: tSal - 5 * MIN, prioridad: 'Crítica',
          desc: s.averia.causa + ' en el vehículo ' + this.vehiculos[s.vehiculo].matricula + ' de la salida ' + s.codigo + '.',
          causa: s.averia.causa, solucion: 'Vehículo de sustitución y trasvase de la carga.' });
      }
    }

    _siguienteSalida(s) {
      const r = this.rutas[s.ruta];
      const k = r.salidas.indexOf(s.i);
      return k >= 0 && k + 1 < r.salidas.length ? this.salidas[r.salidas[k + 1]] : null;
    }

    /* ---------------- reglas de negocio iniciales ---------------- */
    _reglasIniciales() {
      const lh = this.rutas.filter((r) => r.tipo === 'arrastre');
      const mad = lh[0];
      this.extra.reglas = [
        { id: 'R-001', nombre: 'Express a ' + mad.nombre + ' con prioridad alta', activa: true, orden: 1, creada: this.dia0 - 40 * DAY, autor: 'Jordi Puig Vidal',
          si: [{ campo: 'destino', op: '=', valor: mad.dest }, { campo: 'servicio', op: '=', valor: 'EXP' }],
          entonces: [{ campo: 'prioridad', valor: 'Alta' }, { campo: 'zona', valor: 'Zona A' }, { campo: 'aviso', valor: 'Resaltar en terminal' }] },
        { id: 'R-002', nombre: 'Voluminosos al flujo manual', activa: true, orden: 2, creada: this.dia0 - 120 * DAY, autor: 'Jordi Puig Vidal',
          si: [{ campo: 'peso', op: '>', valor: '30' }],
          entonces: [{ campo: 'zona', valor: 'Voluminosos' }, { campo: 'aviso', valor: 'Manipular entre dos personas' }] },
        { id: 'R-003', nombre: 'Alto valor siempre por zona restringida', activa: true, orden: 3, creada: this.dia0 - 200 * DAY, autor: 'Marta Ruiz Casals',
          si: [{ campo: 'manipulacion', op: '=', valor: 'av' }],
          entonces: [{ campo: 'zona', valor: 'Alto valor' }, { campo: 'aviso', valor: 'Escaneo en cada paso' }] },
        { id: 'R-004', nombre: 'Baterías de litio a zona ADR', activa: true, orden: 4, creada: this.dia0 - 90 * DAY, autor: 'Jordi Puig Vidal',
          si: [{ campo: 'manipulacion', op: '=', valor: 'adr' }],
          entonces: [{ campo: 'zona', valor: 'Mercancía peligrosa' }, { campo: 'aviso', valor: 'Solo personal habilitado ADR' }] },
        { id: 'R-005', nombre: 'Contra reembolso controlado hasta la salida', activa: false, orden: 5, creada: this.dia0 - 15 * DAY, autor: 'Marta Ruiz Casals',
          si: [{ campo: 'servicio', op: '=', valor: 'REE' }],
          entonces: [{ campo: 'aviso', valor: 'Importe visible en la carga' }] }
      ];
    }
  }

  const SRV_PESOS = D.SERVICIOS.map((s) => s.peso), SRV_TOTAL = SRV_PESOS.reduce((a, b) => a + b, 0);
  const CLI_PESOS = D.CLIENTES.map((s) => s.peso), CLI_TOTAL = CLI_PESOS.reduce((a, b) => a + b, 0);

  CIM.motor = { Mundo, construirConfig, factorDia, rnd, uni, Heap, ST, CAP: { FURGO: CAP_FURGO, JAULA_LH: CAP_JAULA_LH, JAULA_LOC: CAP_JAULA_LOC, SACA: CAP_SACA, PALE: CAP_PALE } };
})(typeof window !== 'undefined' ? window : globalThis);
