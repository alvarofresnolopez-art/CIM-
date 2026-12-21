/* =====================================================================
   21-revisor-ia.js — conecta el panel de IA con el agente revisor.

   Cada recomendación del panel se envía UNA vez al servidor
   (POST api/v1/agentes/revisar) junto con las predicciones de aviso.
     · DEVUELTA  -> no se muestra (empeora una predicción).
     · APROBADA  -> se muestra con la marca «Revisada por IA».
     · ESCALAR   -> se muestra con un aviso para que decida el supervisor.
   Mientras llega la respuesta, se muestra marcada como «revisando».
   Si el servidor o Ollama no responden, el panel funciona como antes
   y se vuelve a intentar al cabo de un minuto.

   Memoria: las decisiones se guardan en el servidor (almacen.db) y en
   este navegador. Al recargar la página se recuperan las del día: el
   historial sigue ahí y no se vuelve a preguntar a la IA lo ya decidido.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const P = CIM.motor.Mundo.prototype;
  const iaBase = P.ia;
  const LS = CIM.LS;

  const veredictos = {};      // clave -> { veredicto, motivo, t }
  const enCurso = new Map();  // clave -> recomendación que se está revisando
  const historial = [];       // todas las decisiones, la más reciente primero (máx. 200)
  const MAX_HISTORIAL = 200;
  const REINTENTO = 60000;    // ms antes de reintentar si falló la conexión
  const TIEMPO_MAX = 120000;  // ms máximos esperando al revisor (el servidor corta la IA a los 90 s)

  const avisos = (preds) => preds.filter((p) => p.nivel !== 'ok');
  const clave = (rec, preds) => rec.id + '|' + avisos(preds).map((p) => p.id).sort().join(',');
  const app = () => (CIM.ui && CIM.ui.App) || null;
  const horaApp = () => { const a = app(); return a && a.T ? a.T() : Date.now(); };
  const repintar = () => { const a = app(); if (a && a.programar) a.programar(); };
  const enServidor = () => CIM.api && CIM.api.modo === 'servidor';

  /* ---------- memoria (servidor + este navegador) ---------- */
  const mem = { para: '', cargando: false, lista: false };
  const ambito = () => (CIM.api && CIM.api.centro || 'BCN') + ':' + (CIM.api && CIM.api.dia || '');
  const claveLS = () => 'cim:revisor:' + ambito();
  const claveOlvido = () => 'cim:revisor:olvido:' + ambito();
  const qs = () => '?centro=' + encodeURIComponent(CIM.api.centro) + '&dia=' + encodeURIComponent(CIM.api.dia);

  function guardarLocal() { LS.set(claveLS(), historial.slice(0, MAX_HISTORIAL)); }

  async function cargarMemoria() {
    const para = ambito();
    if (mem.para === para && (mem.lista || mem.cargando)) return;
    // En la primera carga se conservan las decisiones que ya hubiera en memoria;
    // al cambiar de centro o de día se empieza de cero.
    const previas = mem.para === '' ? historial.slice() : [];
    mem.para = para; mem.cargando = true; mem.lista = false;
    historial.length = 0;
    for (const k of Object.keys(veredictos)) delete veredictos[k];
    const porId = new Map();
    for (const d of previas) porId.set(d.id, d);
    for (const d of LS.get(claveLS()) || []) porId.set(d.id, d);
    if (enServidor()) {
      try {
        const r = await fetch('api/v1/agentes/decisiones' + qs(), { headers: { Accept: 'application/json' } });
        if (r.ok) for (const d of (await r.json()).items || []) porId.set(d.id, d);
      } catch (e) { /* sin servidor: se usa lo guardado en este navegador */ }
    }
    if (mem.para !== para) return;                     // cambió el centro o el día mientras tanto
    const lista = [...porId.values()].sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, MAX_HISTORIAL);
    historial.push(...lista);
    const olvido = LS.get(claveOlvido()) || 0;
    for (const d of lista.slice().reverse()) {         // de la más antigua a la más reciente: gana la última
      if (!d.clave || d.veredicto === 'SIN_REVISOR' || (d.tr || 0) < olvido) continue;
      veredictos[d.clave] = { veredicto: d.veredicto, motivo: d.motivo, confianza: d.confianza == null ? null : d.confianza, t: d.tr || Date.now() };
    }
    mem.cargando = false; mem.lista = true;
    guardarLocal();
    repintar();
  }
  if (CIM.api && CIM.api.on) CIM.api.on((tipo) => { if (tipo === 'centro' || tipo === 'dia') { historial.length = 0; mem.para = ''; cargarMemoria(); } });

  function anotar(k, preds, rec, v) {
    const d = {
      id: k + '@' + Date.now(), clave: k, t: horaApp(), tr: Date.now(), veredicto: v.veredicto, motivo: v.motivo, confianza: v.confianza == null ? null : v.confianza,
      recomendacion: { texto: rec.texto, motivo: rec.motivo, prioridad: rec.prioridad, tipo: rec.tipo },
      predicciones: avisos(preds).map((p) => p.texto),
    };
    historial.unshift(d);
    if (historial.length > MAX_HISTORIAL) historial.length = MAX_HISTORIAL;
    guardarLocal();
    if (enServidor()) {
      fetch('api/v1/agentes/decisiones' + qs(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
        .catch(() => { /* queda en este navegador; se sube con la próxima recarga */ });
    }
  }

  async function pedirRevision(k, preds, rec) {
    enCurso.set(k, { texto: rec.texto, desde: horaApp() });
    const ctl = new AbortController();
    const corte = setTimeout(() => ctl.abort(), TIEMPO_MAX);
    try {
      const r = await fetch('api/v1/agentes/revisar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ predicciones: avisos(preds), recomendacion: rec }),
        signal: ctl.signal,
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const v = await r.json();
      // confianza: solo la trae Jev (de 0 a 1); con el LLM no hay % real
      veredictos[k] = { veredicto: v.veredicto, motivo: v.motivo, confianza: typeof v.confianza === 'number' ? v.confianza : null, t: Date.now() };
      if (v.veredicto === 'APROBADA') ponerTarea(k, rec);
    } catch (e) {
      veredictos[k] = { veredicto: 'SIN_REVISOR', t: Date.now(),
        motivo: e && e.name === 'AbortError' ? 'El revisor ha tardado demasiado en responder.' : 'No se ha podido conectar con el servidor de agentes.' };
    } finally {
      clearTimeout(corte);
      anotar(k, preds, rec, veredictos[k]);
      enCurso.delete(k);
      repintar();
    }
  }

  // El revisor pone la tarea él mismo cuando APRUEBA la recomendación.
  // Si la devuelve, no hay tarea; si duda (ESCALAR), decide el supervisor con «Aplicar».
  // Solo la pone una vez por recomendación y solo desde la pantalla de quien puede asignar tareas.
  function tareaDelRevisor(k) { return (CIM.api.mundo.extra.tareas || []).find((t) => t.revisor === k); }
  function ponerTarea(k, rec) {
    const App = CIM.ui && CIM.ui.App;
    if (!App || !rec.tarea || tareaDelRevisor(k) || !App.puede('tareas.asignar') || App.soloLectura()) return;
    if (CIM.vistas && CIM.vistas.aplicarRecomendacion) CIM.vistas.aplicarRecomendacion(Object.assign({}, rec, { claveRevisor: k }), 'Revisor');
  }

  P.ia = function (T) {
    const out = iaBase.call(this, T);
    const preds = out.predicciones || [];
    const mostradas = [], devueltas = [];
    if (!mem.lista || mem.para !== ambito()) cargarMemoria();
    const listo = mem.lista && mem.para === ambito();

    for (const rec of out.recomendaciones || []) {
      const k = clave(rec, preds);
      let v = veredictos[k];
      if (v && v.veredicto === 'SIN_REVISOR' && Date.now() - v.t > REINTENTO) { delete veredictos[k]; v = null; }
      if (!v) {
        // Hasta recuperar la memoria no se pregunta: puede que ya esté decidida.
        if (listo && !enCurso.has(k)) pedirRevision(k, preds, rec);
        mostradas.push(Object.assign({}, rec, { revision: 'PENDIENTE', motivo: rec.motivo + ' · Revisando con IA…' }));
        continue;
      }
      if (v.veredicto === 'DEVUELTA') { devueltas.push(Object.assign({}, rec, { motivoRevision: v.motivo })); continue; }
      const nota = v.veredicto === 'APROBADA' ? ' · ✓ Revisada por IA.'
        : v.veredicto === 'ESCALAR' ? ' · ⚠ El revisor no ha podido confirmarla: ' + v.motivo
        : ' · Sin revisar (revisor no disponible).';
      const puesta = v.veredicto === 'APROBADA' ? tareaDelRevisor(k) : null;
      mostradas.push(Object.assign({}, rec, { revision: v.veredicto, motivoRevision: v.motivo, confianzaRevisor: v.confianza == null ? null : v.confianza, motivo: rec.motivo + nota, tareaPuesta: puesta ? puesta.id : null }));
    }

    // La frase de resumen solo recomienda algo ya aprobado por el revisor.
    let resumen = out.resumen;
    const original = out.recomendaciones && out.recomendaciones[0];
    if (original) resumen = resumen.replace(' ' + original.texto.replace(/^Recomiendo/, 'Recomendamos') + '.', '');
    const primera = mostradas.find((r) => r.revision === 'APROBADA');
    if (primera) resumen += ' ' + primera.texto.replace(/^Recomiendo/, 'Recomendamos') + '.';

    return Object.assign({}, out, { resumen, recomendaciones: mostradas, recomendacionesDevueltas: devueltas });
  };

  // Lo que necesita la pestaña «Agentes IA» (22-vistas-agentes.js)
  CIM.revisor = {
    historial,
    enRevision: () => Array.from(enCurso.values()),
    // Olvida las decisiones: las recomendaciones actuales se vuelven a revisar (también tras recargar).
    revisarDeNuevo() {
      for (const k of Object.keys(veredictos)) delete veredictos[k];
      LS.set(claveOlvido(), Date.now());
    },
  };
})(window);
