/* =====================================================================
   agentes-navegador.js — los 4 agentes de CIM dentro del navegador.

   En el ordenador del centro, los agentes viven en el servidor (FastAPI +
   Ollama/llama3.2). En esta versión para el móvil no hay servidor ni modelo
   local, así que las rutas /api/v1/agentes/* se atienden aquí mismo con una
   traducción fiel de agentes/*.py a JavaScript.

   Se respetan los principios de CIM:
     · El CÓDIGO decide: lector, previsor, planificador y revisión del plan son
       los mismos algoritmos que en Python, sin IA.
     · La IA solo REDACTA: los comentarios y explicaciones los escribe un
       redactor de plantillas (sin modelo de lenguaje) a partir de las cifras.
     · El SUPERVISOR aprueba: nada se aplica sin su botón «Aplicar»; si el
       revisor duda, ESCALAR.
     · Métricas por zona y hora; los datos personales se descartan en el lector
       y nunca llegan al redactor.
   ===================================================================== */
(function (root) {
  'use strict';

  /* ---------- datos del centro (datos_centro/*.json) ---------- */
  const CENTRO = {"nombre":"Centro demo Barcelona","muelles":[{"id":"M01","tipo":"entrada","rampa":true},{"id":"M02","tipo":"entrada","rampa":true},{"id":"M03","tipo":"entrada","rampa":false},{"id":"M04","tipo":"entrada","rampa":false}],"mozos_por_muelle":2,"mozos_max_por_muelle":4,"productividad_bultos_hora":{"descarga":120,"induccion":350,"clasificacion":250,"carga":180},"desfase_min":{"descarga":0,"induccion":20,"clasificacion":40,"carga":90},"dotacion_minima":{"descarga":2,"induccion":1,"clasificacion":2,"carga":2},"turnos":[{"nombre":"Mañana","inicio":"05:00","fin":"13:00","mozos":22},{"nombre":"Tarde","inicio":"13:00","fin":"21:00","mozos":14}],"cambio_camion_min":10,"espera_maxima_min":20,"voluminosos_para_rampa":10};
  const CAMIONES = [
    {"id":"C01","origen":"Madrid","centros_origen":["2800500"],"hora_prevista":"05:30"},
    {"id":"C02","origen":"Valencia","centros_origen":["4600200"],"hora_prevista":"05:45"},
    {"id":"C03","origen":"Barcelona","centros_origen":["0812345"],"hora_prevista":"06:00"},
    {"id":"C04","origen":"Madrid","centros_origen":["2800500"],"hora_prevista":"06:00"},
    {"id":"C05","origen":"Barcelona","centros_origen":["0801000"],"hora_prevista":"06:15"},
    {"id":"C06","origen":"Valencia","centros_origen":["4600200"],"hora_prevista":"08:30"},
    {"id":"C07","origen":"Barcelona","centros_origen":["0812345"],"hora_prevista":"10:00"},
    {"id":"C08","origen":"Barcelona","centros_origen":["0801000"],"hora_prevista":"14:00"}];
  const HISTORICO = {"dias_analizados":30,"retraso_medio_min":{"Madrid":15,"Valencia":5,"Barcelona":0},"factor_volumen":1.08};
  const PLANTILLA = {"posicion_base":1,"fin_incluido":false,"campos":[
    ["producto","Producto",29,32,"plan"],["servicio","Servicio",32,35,"plan"],["nif_1","NIF",37,54,"personal"],["nombre_1","Nombre",54,94,"personal"],
    ["nombre_2","Nombre",274,314,"personal"],["via","Nombre vía",314,384,"personal"],["poblacion","Nombre población",402,472,"plan"],["cp","CP",472,482,"plan"],
    ["telefono","Teléfono",482,494,"personal"],["referencia","Referencia",501,551,"plan"],["segunda_referencia","Segunda referencia",551,601,"otro"],
    ["numero_bultos","Número de bultos",null,null,"plan","entero"],["clave_portes","Clave portes",610,611,"otro"],["comprobante_entrega","Comprobante entrega",611,612,"otro"],
    ["clave_reembolso","Clave reembolso (Div)",null,null,"otro"],["tipo_pago_comision","Tipo pago comisión",612,613,"otro"],["valor_reembolso","Valor reembolso",613,623,"otro"],
    ["asegurado","Asegurado (Div)",623,624,"otro"],["valor_seguro","Valor seguro",624,634,"otro"],["libro_control","Libro control",634,635,"otro"],["cambio","Cambio",635,636,"otro"],
    ["entrega_sabado","Entrega en sábado",636,637,"plan","si_no"],["codigo_centro_seur","Código centro Seur",641,644,"plan"],["observaciones","Observaciones",644,792,"plan","texto_libre"],
    ["referencia_2","Referencia",794,844,"otro"],["ecb","ECB",894,908,"plan"],["peso","Peso",908,917,"plan","numero"],["largo","Largo",917,922,"plan","numero"],
    ["alto","Alto",922,925,"plan","numero"],["ancho","Ancho",925,928,"plan","numero"],["tipo_mercancia","Tipo mercancía",959,960,"plan"],["contacto","Contacto",983,1008,"personal"],
    ["cod_pais","Cód país",1024,1026,"plan"],["email","E-mail",1367,1467,"personal"],["entrega_con_dni","Entrega con peticion DNI",1467,1468,"otro"],
    ["solo_titular","Entregar solo al Titular",1467,1468,"otro"],["clave_declarado","Clave declarado (Div)",null,null,"otro"],["nif_2","NIF",1468,1485,"personal"],["centro_seur","Centro seur",1485,1492,"plan"]
  ].map(([id, nombre, inicio, fin, uso, tipo]) => ({ id, nombre, inicio, fin, uso, tipo, decimales: 0 }))};

  /* ---------- utilidades (agentes/comun.py) ---------- */
  const aMin = (s) => { const [h, m] = s.split(':'); return +h * 60 + +m; };
  const p2 = (n) => String(n).padStart(2, '0');
  const aHHMM = (m) => { m = Math.round(m); return p2(Math.floor(m / 60) % 24) + ':' + p2(((m % 60) + 60) % 60); };
  const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100, r4 = (x) => Math.round(x * 1e4) / 1e4;
  const fmt = (n) => Number(n).toLocaleString('es-ES');
  const contar = (arr) => { const m = {}; for (const k of arr) m[k] = (m[k] || 0) + 1; return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1])); };

  /* ---------- plantilla (lector.py) ---------- */
  function revisarPlantilla(p) {
    const avisos = [], con = p.campos.filter((c) => c.inicio !== null);
    for (const c of p.campos) if (c.inicio === null) avisos.push(`'${c.nombre}' no tiene posiciones configuradas${c.uso === 'plan' ? ' (IMPRESCINDIBLE para planificar)' : ''}.`);
    con.forEach((a, i) => con.slice(i + 1).forEach((b) => {
      if (a.inicio < b.fin && b.inicio < a.fin) avisos.push(`'${a.nombre}' (${a.inicio}-${a.fin}) y '${b.nombre}' (${b.inicio}-${b.fin}) ocupan las mismas posiciones.`);
    }));
    return avisos;
  }
  PLANTILLA.avisos = revisarPlantilla(PLANTILLA);
  PLANTILLA.longitud_minima = Math.max(...PLANTILLA.campos.filter((c) => c.fin).map((c) => c.fin)) - (PLANTILLA.posicion_base === 1 ? 1 : 0) + (PLANTILLA.fin_incluido ? 1 : 0);

  const recortar = (l, c, p) => l.slice(c.inicio - p.posicion_base, c.fin - p.posicion_base + (p.fin_incluido ? 1 : 0)).trim();
  function numero(txt, dec) {
    const t = txt.replace(',', '.').trim();
    if (!t) return null;
    if (/^\d+$/.test(t)) return dec ? parseInt(t, 10) / 10 ** dec : parseInt(t, 10);
    if (/^\d*\.\d+$/.test(t)) return parseFloat(t);
    throw new Error(`'${txt}' no es un número`);
  }
  function siNo(txt) {
    const t = txt.trim().toUpperCase();
    if (['S', 'SI', 'Y', '1', 'X'].includes(t)) return true;
    if (['N', 'NO', '0', ''].includes(t)) return false;
    throw new Error(`'${txt}' no es sí/no`);
  }
  function decodificar(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('windows-1252').decode(buf); }
  }

  // Datos personales: se borran antes de que nada salga del lector.
  const PERSONALES = [
    [/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, '[email]'],
    [/(?:\+?34[\s.-]?)?\b[6789]\d{2}[\s.-]?\d{3}[\s.-]?\d{3}\b/g, '[telefono]'],
    [/\b[XYZ]?\d{7,8}[A-Z]\b/gi, '[dni]'],
  ];
  const limpiarPersonales = (t) => PERSONALES.reduce((s, [re, x]) => s.replace(re, x), t);
  const REGLAS_OBS = {
    fragil: ['FRAGIL', 'FRÁGIL', 'CRISTAL', 'VIDRIO', 'DELICADO', 'NO VOLCAR'],
    voluminoso: ['VOLUMINOSO', 'PALET', 'PALE', 'BULTO GRANDE', 'SOBREDIMENSION'],
    manipulacion_especial: ['ESTE LADO ARRIBA', 'NO APILAR', 'DOS PERSONAS', '2 PERSONAS', 'CARRETILLA', 'PELIGROS'],
  };
  function clasificarPorReglas(texto) {
    const t = texto.toUpperCase(), r = {};
    for (const k in REGLAS_OBS) r[k] = REGLAS_OBS[k].some((p) => t.includes(p));
    return Object.values(r).some(Boolean) ? Object.assign(r, { origen: 'reglas' }) : null;
  }
  function validar(e) {
    const f = [];
    if (['ES', ''].includes(e.cod_pais ?? 'ES') && e.cp && !/^\d{5}$/.test(e.cp)) f.push(`CP '${e.cp}' no tiene 5 cifras`);
    if (e.peso != null && !(e.peso > 0 && e.peso < 2000)) f.push(`Peso fuera de rango: ${e.peso}`);
    for (const m of ['largo', 'alto', 'ancho']) if (e[m] != null && e[m] > 400) f.push(`${m} fuera de rango: ${e[m]} cm`);
    if (!e.referencia && !e.ecb) f.push('Sin referencia ni código ECB: no se podrá identificar');
    return f;
  }
  function leerFichero(texto) {
    const p = PLANTILLA;
    const campos = p.campos.filter((c) => c.inicio !== null && c.uso !== 'personal');
    const envios = [], errores = [];
    texto.split(/\r\n|\n|\r/).forEach((linea, i) => {
      const n = i + 1;
      if (!linea.trim()) return;
      if (linea.length < p.longitud_minima) { errores.push({ linea: n, error: `Línea corta: ${linea.length} caracteres, se esperan al menos ${p.longitud_minima}.` }); return; }
      const env = { linea: n }, fallos = [];
      for (const c of campos) {
        const txt = recortar(linea, c, p);
        try {
          if (c.tipo === 'numero' || c.tipo === 'entero') env[c.id] = numero(txt, c.decimales || 0);
          else if (c.tipo === 'si_no') env[c.id] = siNo(txt);
          else if (c.tipo === 'texto_libre') env[c.id] = limpiarPersonales(txt);
          else env[c.id] = txt;
        } catch (e) { fallos.push(`${c.nombre}: ${e.message}`); }
      }
      fallos.push(...validar(env));
      if (fallos.length) { errores.push({ linea: n, referencia: env.referencia, error: fallos.join('; ') }); return; }
      env.volumen_m3 = env.largo && env.alto && env.ancho ? r4(env.largo * env.alto * env.ancho / 1e6) : null;
      envios.push(env);
    });
    // Observaciones: reglas de palabras clave. Lo que no resuelven queda «sin_clasificar»
    // (en el servidor lo clasificaría la IA; aquí no se envía a ningún modelo).
    const cache = {};
    for (const e of envios) {
      const o = e.observaciones || '';
      if (!o) continue;
      if (!(o in cache)) cache[o] = clasificarPorReglas(o);
      e.manipulacion = cache[o] || { origen: 'sin_clasificar' };
    }
    const suma = (k) => r2(envios.reduce((s, e) => s + (e[k] || 0), 0));
    const esp = {};
    for (const e of envios) for (const k of ['fragil', 'voluminoso', 'manipulacion_especial']) if ((e.manipulacion || {})[k]) esp[k] = (esp[k] || 0) + 1;
    return {
      envios, errores, avisos_plantilla: p.avisos,
      resumen: {
        envios_validos: envios.length, lineas_con_error: errores.length, peso_total_kg: suma('peso'), volumen_total_m3: suma('volumen_m3'),
        por_centro_seur: contar(envios.map((e) => e.centro_seur || '?')), por_provincia_cp: contar(envios.map((e) => (e.cp || '??').slice(0, 2))),
        entrega_sabado: envios.filter((e) => e.entrega_sabado).length, manipulacion_especial: esp,
      },
    };
  }

  /* ---------- previsor.py ---------- */
  function prever(envios, camiones, historico) {
    const avisos = [], factor = historico.factor_volumen || 1, retrasos = historico.retraso_medio_min || {};
    const porCentro = {};
    for (const c of camiones) for (const o of c.centros_origen) (porCentro[o] = porCentro[o] || []).push(c.id);
    const asignados = {}, sinCamion = [], turno = {};
    for (const e of envios) {
      const ids = porCentro[e.centro_seur];
      if (!ids) { sinCamion.push(e); continue; }
      const t = turno[e.centro_seur] || 0;
      (asignados[ids[t % ids.length]] = asignados[ids[t % ids.length]] || []).push(e);
      turno[e.centro_seur] = t + 1;
    }
    const estimados = envios.some((e) => e.numero_bultos == null);
    if (estimados) avisos.push("El fichero no trae 'Número de bultos': se cuenta 1 bulto por envío. La previsión será más baja que la realidad si hay envíos de varias cajas.");
    if (sinCamion.length) avisos.push(`${sinCamion.length} envíos no tienen camión previsto (centros ${[...new Set(sinCamion.map((e) => e.centro_seur || '?'))].sort().join(', ')}).`);
    const prev = camiones.map((c) => {
      const lista = asignados[c.id] || [];
      if (!lista.length) avisos.push(`El camión ${c.id} (${c.origen}) no trae ningún envío del fichero.`);
      const bultos = lista.reduce((s, e) => s + (e.numero_bultos || 1), 0);
      const retraso = retrasos[c.origen] || 0;
      const man = lista.map((e) => e.manipulacion || {});
      return {
        camion: c.id, origen: c.origen, hora_prevista: c.hora_prevista, retraso_medio_min: retraso,
        llegada_estimada: aHHMM(aMin(c.hora_prevista) + retraso), envios: lista.length, bultos_anunciados: bultos,
        bultos_estimados: Math.ceil(bultos * factor), peso_kg: r1(lista.reduce((s, e) => s + (e.peso || 0), 0)),
        volumen_m3: r2(lista.reduce((s, e) => s + (e.volumen_m3 || 0), 0)),
        fragiles: man.filter((m) => m.fragil).length, voluminosos: man.filter((m) => m.voluminoso).length,
        manipulacion_especial: man.filter((m) => m.manipulacion_especial).length,
      };
    }).sort((a, b) => aMin(a.llegada_estimada) - aMin(b.llegada_estimada));
    const curvaM = {};
    for (const p of prev) {
      const f = aHHMM(Math.floor(aMin(p.llegada_estimada) / 60) * 60);
      const x = curvaM[f] = curvaM[f] || { camiones: [], bultos: 0 };
      x.camiones.push(p.camion); x.bultos += p.bultos_estimados;
    }
    const curva = Object.keys(curvaM).sort().map((k) => Object.assign({ franja: k }, curvaM[k]));
    const punta = curva.length ? curva.reduce((a, b) => (b.bultos > a.bultos ? b : a)) : null;
    const r = {
      camiones: prev, llegadas_por_hora: curva, hora_punta: punta,
      totales: { camiones: prev.length, bultos_estimados: prev.reduce((s, p) => s + p.bultos_estimados, 0), peso_kg: r1(prev.reduce((s, p) => s + p.peso_kg, 0)),
        volumen_m3: r2(prev.reduce((s, p) => s + p.volumen_m3, 0)), envios_sin_camion: sinCamion.length },
      bultos_son_estimados: estimados, avisos,
    };
    r.comentario = Redactor.comentarioPrevisor(r);
    return r;
  }

  /* ---------- planificador.py ---------- */
  const ETAPAS = ['descarga', 'induccion', 'clasificacion', 'carga'];
  const NOMBRE_ETAPA = { descarga: 'Descarga', induccion: 'Inducción', clasificacion: 'Clasificación', carga: 'Carga' };
  const disponibles = (c, min) => c.turnos.filter((t) => aMin(t.inicio) <= min && min < aMin(t.fin)).reduce((s, t) => s + t.mozos, 0);

  function planificar(prevision, centro, ajustado, refuerzo) {
    refuerzo = refuerzo || new Set();
    const prod = centro.productividad_bultos_hora, mpm = centro.mozos_por_muelle;
    const muelles = centro.muelles.filter((m) => m.tipo === 'entrada');
    const hayRampa = muelles.some((m) => m.rampa);
    const libre = Object.fromEntries(muelles.map((m) => [m.id, 0]));
    const asig = [];
    for (const c of prevision.camiones) {
      if (!c.bultos_estimados) continue;
      const lleg = aMin(c.llegada_estimada);
      const rampa = hayRampa && c.voluminosos >= (centro.voluminosos_para_rampa || 1);
      const cand = muelles.filter((m) => m.rampa || !rampa);
      const k = (m) => [Math.max(lleg, libre[m.id]), (!!m.rampa !== !!c.voluminosos) ? 1 : 0, m.id];
      const m = cand.slice().sort((a, b) => { const x = k(a), y = k(b); return x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : 1); })[0];
      const ini = Math.max(lleg, libre[m.id]);
      const mozos = refuerzo.has(c.camion) ? (centro.mozos_max_por_muelle || mpm) : mpm;
      const dur = Math.ceil(c.bultos_estimados / (mozos * prod.descarga) * 60);
      const fin = ini + dur;
      libre[m.id] = fin + centro.cambio_camion_min;
      asig.push({ camion: c.camion, origen: c.origen, muelle: m.id, rampa: !!m.rampa, llegada_estimada: c.llegada_estimada,
        inicio: aHHMM(ini), fin: aHHMM(fin), espera_min: ini - lleg, bultos: c.bultos_estimados, mozos,
        fragiles: c.fragiles, voluminosos: c.voluminosos, _ini: ini, _fin: fin });
    }
    const bultos = {}, minDesc = {};
    for (const a of asig) {
      const porMin = a.bultos / (a._fin - a._ini);
      for (let t = a._ini; t < a._fin; t++) {
        const h0 = Math.floor(t / 60);
        minDesc[h0] = (minDesc[h0] || 0) + a.mozos;
        for (const e of ETAPAS) { const h = Math.floor((t + centro.desfase_min[e]) / 60); (bultos[h] = bultos[h] || {})[e] = ((bultos[h] || {})[e] || 0) + porMin; }
      }
    }
    const horasTurno = [...Array(24).keys()].filter((h) => disponibles(centro, h * 60) > 0);
    const horas = [...new Set([...horasTurno, ...Object.keys(bultos).map(Number)])].sort((a, b) => a - b);
    const dotacion = horas.map((h) => {
      const disp = disponibles(centro, h * 60), hay = h in bultos, b = bultos[h] || {}, nec = {};
      for (const e of ETAPAS) {
        nec[e] = !hay ? 0 : e === 'descarga' ? Math.ceil((minDesc[h] || 0) / 60) : Math.ceil((b[e] || 0) / prod[e]);
        if (hay && disp) nec[e] = Math.max(nec[e], centro.dotacion_minima[e]);
      }
      const as = ajustado ? repartir(nec, disp, hay ? centro.dotacion_minima : {}) : Object.assign({}, nec);
      const suma = ETAPAS.reduce((s, e) => s + as[e], 0);
      return { franja: aHHMM(h * 60) + '-' + aHHMM(h * 60 + 60), disponibles: disp, asignados: suma, reserva: Math.max(0, disp - suma),
        etapas: Object.fromEntries(ETAPAS.map((e) => [e, { bultos: Math.round(b[e] || 0), necesarios: nec[e], asignados: as[e] }])) };
    });
    const tareas = asig.map((a) => `${a.inicio}-${a.fin} · Descargar ${a.camion} (${a.origen}) en ${a.muelle} · ${a.mozos} mozos · ${a.bultos} bultos`
      + (a.fragiles ? ` · ${a.fragiles} frágiles` : '') + (a.voluminosos ? ` · ${a.voluminosos} voluminosos` : ''))
      .concat(dotacion.filter((d) => d.asignados).map((d) => `${d.franja} · ` + ETAPAS.map((e) => `${NOMBRE_ETAPA[e]}: ${d.etapas[e].asignados}`).join(' · ')));
    for (const a of asig) { delete a._ini; delete a._fin; }
    return { modo: ajustado ? 'ajustado' : 'normal', muelles: asig, dotacion, tareas };
  }
  function repartir(nec, disp, minimos) {
    const as = Object.fromEntries(ETAPAS.map((e) => [e, Math.min(nec[e], minimos[e] || 0)]));
    let resto = disp - ETAPAS.reduce((s, e) => s + as[e], 0);
    while (resto > 0) {
      const faltan = ETAPAS.filter((e) => nec[e] > as[e]);
      if (!faltan.length) break;
      const e = faltan.reduce((a, b) => ((nec[b] - as[b]) / Math.max(1, nec[b]) > (nec[a] - as[a]) / Math.max(1, nec[a]) ? b : a));
      as[e]++; resto--;
    }
    return as;
  }

  /* ---------- revisor.py: revisión del plan (todo con código) ---------- */
  function revisarPlan(plan, prevision, centro) {
    const errores = [], falta = [];
    const conRampa = new Set(centro.muelles.filter((m) => m.rampa).map((m) => m.id));
    const prev = prevision.camiones.reduce((s, c) => s + c.bultos_estimados, 0), pl = plan.muelles.reduce((s, a) => s + a.bultos, 0);
    if (prev !== pl) errores.push(`Se prevén ${prev} bultos y el plan descarga ${pl}.`);
    const porMuelle = {};
    for (const a of plan.muelles) (porMuelle[a.muelle] = porMuelle[a.muelle] || []).push([aMin(a.inicio), aMin(a.fin), a.camion]);
    for (const m in porMuelle) {
      const l = porMuelle[m].sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      for (let i = 1; i < l.length; i++) if (l[i][0] < l[i - 1][1]) errores.push(`${l[i - 1][2]} y ${l[i][2]} coinciden en el muelle ${m}.`);
    }
    for (const a of plan.muelles) if (a.voluminosos >= (centro.voluminosos_para_rampa || 1) && conRampa.size && !conRampa.has(a.muelle))
      errores.push(`${a.camion} trae ${a.voluminosos} voluminosos y va a ${a.muelle}, sin rampa.`);
    const reserva = Object.fromEntries(plan.dotacion.map((d) => [d.franja.slice(0, 5), d.reserva]));
    const refuerzo = new Set();
    for (const a of plan.muelles) {
      if (a.espera_min <= centro.espera_maxima_min) continue;
      const lleg = aMin(a.llegada_estimada), ini = aMin(a.inicio);
      const bloquean = [...new Set(plan.muelles.filter((b) => b.camion !== a.camion && aMin(b.inicio) < ini && aMin(b.fin) > lleg
        && b.mozos < (centro.mozos_max_por_muelle || b.mozos)).map((b) => b.camion))].sort();
      let sobra = Infinity, hay = false;
      for (let h = Math.floor(lleg / 60); h <= Math.floor(ini / 60); h++) { hay = true; sobra = Math.min(sobra, reserva[p2(h) + ':00'] || 0); }
      if (!hay) sobra = 0;
      const t = `${a.camion} esperará ${a.espera_min} min para descargar en ${a.muelle} (llega ${a.llegada_estimada}, empieza ${a.inicio}).`;
      if (bloquean.length && sobra >= 2) { errores.push(t + ` Hay ${sobra} mozos de reserva: reforzar la descarga de ${bloquean.join(', ')}.`); bloquean.forEach((b) => refuerzo.add(b)); }
      else falta.push(t + ' No hay muelles libres ni margen para descargar más rápido.');
    }
    for (const d of plan.dotacion) {
      if (d.asignados > d.disponibles) { errores.push(`${d.franja}: se planifican ${d.asignados} mozos y solo hay ${d.disponibles}.`); continue; }
      for (const e in d.etapas) {
        const v = d.etapas[e];
        if (v.asignados < v.necesarios) falta.push(`${d.franja}: cuello de botella en ${e}, faltan ${v.necesarios - v.asignados} mozos (${v.asignados} de ${v.necesarios} para ${v.bultos} bultos).`);
      }
      if (d.etapas.descarga.bultos && d.disponibles === 0) falta.push(`${d.franja}: hay descargas previstas y ningún turno trabajando.`);
    }
    const veredicto = errores.length ? 'DEVUELTO' : falta.length ? 'ESCALAR' : 'APROBADO';
    return { veredicto, problemas: errores.concat(falta), errores_del_plan: errores, falta_de_recursos: falta, refuerzo: [...refuerzo].sort() };
  }

  /* ---------- orquestador.py ---------- */
  const ESTADO = { APROBADO: 'LISTO_PARA_SUPERVISOR', ESCALAR: 'NECESITA_DECISION', DEVUELTO: 'NO_VALIDO' };
  function planDiario(texto) {
    const pasos = [];
    const lectura = leerFichero(texto);
    pasos.push(`Lector: ${lectura.resumen.envios_validos} envíos válidos, ${lectura.resumen.lineas_con_error} líneas con error.`);
    const prevision = prever(lectura.envios, CAMIONES, HISTORICO);
    pasos.push(`Previsor: ${prevision.totales.camiones} camiones, ${prevision.totales.bultos_estimados} bultos estimados.`);
    let ajustado = false, refuerzo = new Set(), plan, revision;
    for (let i = 1; i <= 2; i++) {
      plan = planificar(prevision, CENTRO, ajustado, refuerzo);
      revision = revisarPlan(plan, prevision, CENTRO);
      pasos.push(`Planificador (intento ${i}, modo ${plan.modo}) -> Revisor: ${revision.veredicto}` + (revision.problemas.length ? ` (${revision.problemas.length} problemas)` : ''));
      if (revision.veredicto !== 'DEVUELTO') break;
      ajustado = true; revision.refuerzo.forEach((c) => refuerzo.add(c));
    }
    plan.explicacion = Redactor.explicarPlan(plan, revision, prevision);
    return { estado: ESTADO[revision.veredicto], pasos, plan, revision, prevision,
      lectura: { resumen: lectura.resumen, errores: lectura.errores, avisos_plantilla: lectura.avisos_plantilla } };
  }

  /* ---------- redactor: sustituye al LLM. Solo escribe; no decide nada ----------
     Recibe cifras ya calculadas (nunca datos personales) y las pone en frases. */
  const Redactor = {
    comentarioPrevisor(r) {
      const t = r.totales, p = r.hora_punta;
      let s = `Hoy llegan ${t.camiones} camiones con unos ${fmt(t.bultos_estimados)} bultos.`;
      if (p) s += ` La hora punta es a las ${p.franja} con ${fmt(p.bultos)} bultos (${p.camiones.length} ${p.camiones.length === 1 ? 'camión' : 'camiones'}).`;
      const fr = r.camiones.reduce((s, c) => s + c.fragiles, 0), vo = r.camiones.reduce((s, c) => s + c.voluminosos, 0);
      if (fr || vo) s += ` Mercancía especial: ${fr} frágiles y ${vo} voluminosos.`;
      return s;
    },
    explicarPlan(plan, rev, prevision) {
      const n = plan.muelles.length, m = new Set(plan.muelles.map((a) => a.muelle)).size;
      let s = `Plan con ${n} descargas en ${m} muelles (modo ${plan.modo}).`;
      const esp = plan.muelles.filter((a) => a.espera_min > 0);
      if (esp.length) s += ` ${esp.length} ${esp.length === 1 ? 'camión espera' : 'camiones esperan'} turno de muelle.`;
      if (rev.problemas.length) s += rev.problemas.length === 1 ? ' El revisor ha encontrado 1 problema que necesita una decisión.' : ` El revisor ha encontrado ${rev.problemas.length} problemas que necesitan una decisión.`;
      // Sugerencias fijas por tipo de problema: el supervisor elige; nada se aplica solo.
      const sug = [];
      if (rev.falta_de_recursos.some((p) => p.includes('cuello de botella'))) sug.push('Adelantar la entrada de parte del turno de tarde o pedir refuerzos de ETT para las franjas en rojo.');
      if (rev.falta_de_recursos.some((p) => p.includes('esperará'))) sug.push('Pedir al transportista que retrase la llegada o habilitar un muelle de salida como entrada temporal.');
      if (rev.falta_de_recursos.some((p) => p.includes('ningún turno'))) sug.push('Alargar el turno de tarde o cubrir la franja con horas extra.');
      return { explicacion: s, sugerencias: sug.slice(0, 3) };
    },
  };

  /* ---------- revisor de recomendaciones en directo ----------
     En el servidor, la IA comprueba la coherencia. Aquí la regla del propio
     prompt del revisor se aplica con código: reforzar una etapa ANTERIOR a una
     que se va a saturar la empeora → DEVUELTA. Si no se puede saber → ESCALAR. */
  const ORDEN = { RCP: 0, IND: 1, CLS: 2, CON: 3, STG: 3, EXP: 4 };
  const NOMBRE_Z = { RCP: 'descarga', IND: 'inducción', CLS: 'clasificación', CON: 'consolidación', STG: 'staging', EXP: 'carga' };
  function etapaDePrediccion(p) {
    const t = ((p.texto || '') + ' ' + (p.detalle || '')).toLowerCase();
    if (t.includes('inducción') || t.includes('induccion')) return 'IND';
    if (t.includes('carril')) return 'STG';
    if (t.includes('clasific')) return 'CLS';
    if (t.includes('carga') || t.includes('salida')) return 'EXP';
    if (t.includes('descarga') || t.includes('muelle')) return 'RCP';
    return null;
  }
  function revisarRecomendacion(predicciones, rec) {
    if (!rec || !rec.texto) return { veredicto: 'DEVUELTA', motivo: 'La recomendación no tiene texto.', comprobacion: 'forma' };
    if (![undefined, null, 'Crítica', 'Alta', 'Media', 'Baja'].includes(rec.prioridad)) return { veredicto: 'DEVUELTA', motivo: 'Prioridad desconocida: ' + rec.prioridad, comprobacion: 'forma' };
    const av = (predicciones || []).filter((p) => p.nivel !== 'ok');
    if (!av.length) return { veredicto: 'APROBADA', motivo: 'No hay predicciones de aviso que pueda empeorar.', comprobacion: 'forma' };
    const z = rec.tarea && rec.tarea.zona, desde = rec.tarea && rec.tarea.desde;
    if (!(z in ORDEN)) return { veredicto: 'ESCALAR', motivo: 'No se sabe a qué zona afecta la recomendación: decide tú.', comprobacion: 'coherencia' };
    for (const p of av) {
      const e = etapaDePrediccion(p);
      if (!e) continue;
      if (desde && desde === e) return { veredicto: 'DEVUELTA', comprobacion: 'coherencia', prediccion_afectada: p.id,
        motivo: `Quita personas de ${NOMBRE_Z[e]}, justo donde se prevé el problema («${p.texto}»).` };
      if (ORDEN[z] < ORDEN[e] && z !== desde) return { veredicto: 'DEVUELTA', comprobacion: 'coherencia', prediccion_afectada: p.id,
        motivo: `Reforzar ${NOMBRE_Z[z]} mete aún más paquetes en ${NOMBRE_Z[e]}, que ya se prevé saturada («${p.texto}»).` };
    }
    const atiende = av.find((p) => etapaDePrediccion(p) === z || (z === 'STG' && etapaDePrediccion(p) === 'STG'));
    return { veredicto: 'APROBADA', comprobacion: 'coherencia',
      motivo: atiende ? `Atiende directamente el aviso previsto: «${atiende.texto}».` : `Actúa sobre ${NOMBRE_Z[z]} y no empeora ninguna de las ${av.length} predicciones de aviso.` };
  }

  /* ---------- fichero SEUR de ejemplo (generar_ejemplo_seur.py) ---------- */
  function ejemploSeur(N) {
    N = N || 2500;
    let s = 7;
    const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const pick = (l) => l[Math.floor(rnd() * l.length)];
    const OBS = ['', '', '', 'FRAGIL - CONTIENE VIDRIO', 'Dejar en conserjería, llamar al 612 345 678', 'Caja muy pesada, entre dos personas', 'Este lado arriba', 'Entregar por la mañana'];
    const CENTROS = ['0812345', '0812345', '0812345', '0801000', '0801000', '2800500', '2800500', '2800500', '2800500', '4600200', '4600200', '4600200'];
    const CPS = ['08038', '08940', '28045', '46010', '08201'];
    const p = PLANTILLA, base = p.posicion_base;
    const linea = (v) => {
      const l = Array(p.longitud_minima + 5).fill(' ');
      for (const c of p.campos) {
        if (c.inicio === null || !(c.id in v)) continue;
        const ini = c.inicio - base, fin = c.fin - base, w = fin - ini;
        let x = String(v[c.id]);
        x = c.tipo === 'numero' ? x.padStart(w, '0') : x.padEnd(w);
        for (let i = 0; i < w; i++) l[ini + i] = x[i];
      }
      return l.join('');
    };
    const filas = [];
    for (let i = 1; i <= N; i++) filas.push(linea({
      producto: '002', servicio: '031', nif_1: 'B12345678', nombre_1: 'CLIENTE EJEMPLO SL', nombre_2: 'DESTINATARIO XXXXX', via: 'CALLE XXXXX',
      poblacion: 'BARCELONA', cp: pick(CPS), telefono: '600000000', referencia: 'REF' + String(i).padStart(6, '0'), entrega_sabado: pick('NNNS'),
      codigo_centro_seur: '081', observaciones: i % 40 === 0 ? 'PALET - VOLUMINOSO' : pick(OBS), ecb: String(i).padStart(14, '0'), peso: ri(1, 30),
      largo: ri(20, 120), alto: ri(10, 80), ancho: ri(10, 60), tipo_mercancia: '1', cod_pais: 'ES', email: 'xxx@xxx.com', centro_seur: pick(CENTROS),
    }));
    filas.push(linea({ referencia: 'REF-MAL', cp: '8038', peso: 0, cod_pais: 'ES' }));
    filas.push('LINEA CORTADA');
    return filas.join('\r\n') + '\r\n';
  }

  /* ---------- las rutas /api/v1/agentes/* atendidas en el navegador ---------- */
  const LSK = 'cim:nav:decisiones:';
  const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } } };
  const json = (d, st) => new Response(JSON.stringify(d), { status: st || 200, headers: { 'Content-Type': 'application/json' } });
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const fetchOriginal = root.fetch ? root.fetch.bind(root) : null;

  async function atender(url, init) {
    const u = new URL(url, 'https://cim.local/');
    const ruta = u.pathname.replace(/^.*\/api\/v1\/agentes/, '');
    const metodo = ((init && init.method) || 'GET').toUpperCase();
    const q = (k) => u.searchParams.get(k);
    if (ruta === '/estado') return json({ conectado: true, proveedor: 'navegador', modelo: 'redactor de plantillas', modelo_descargado: true,
      detalle: 'Versión para el móvil: los agentes funcionan dentro del navegador. El código decide y el redactor solo escribe los textos; ningún dato sale del teléfono.' });
    if (ruta === '/revisar' && metodo === 'POST') {
      const b = JSON.parse(init.body || '{}');
      await espera(500 + Math.random() * 700);
      return json(revisarRecomendacion(b.predicciones, b.recomendacion));
    }
    if (ruta === '/plantilla') return json({ campos: PLANTILLA.campos, avisos: PLANTILLA.avisos, longitud_minima: PLANTILLA.longitud_minima });
    if (ruta === '/plan-diario' && metodo === 'POST') {
      let texto, nombre;
      const f = init && init.body && init.body.get ? init.body.get('fichero') : null;
      if (f && f.arrayBuffer) {
        if (f.size > 50 * 1024 * 1024) return json({ detail: 'El fichero supera los 50 MB.' }, 413);
        texto = decodificar(new Uint8Array(await f.arrayBuffer())); nombre = f.name || 'fichero SEUR';
      } else { texto = ejemploSeur(); nombre = 'ejemplo_seur.txt'; }
      await espera(400);
      const r = planDiario(texto);
      r.fichero = nombre;
      return json(r);
    }
    if (ruta === '/plan-diario/ultimo') return json({ plan: null });
    if (ruta === '/decisiones') {
      const k = LSK + q('centro') + ':' + q('dia');
      const l = ls.get(k) || [];
      if (metodo === 'POST') { const d = JSON.parse(init.body || '{}'); l.unshift(d); ls.set(k, l.slice(0, 200)); return json({ ok: true }); }
      return json({ items: l });
    }
    return json({ detail: 'Ruta no disponible en la versión para el móvil.' }, 404);
  }

  root.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (/(^|\/)api\/v1\/agentes\//.test(url)) return atender(url, init);
    // El resto de la API (sincronización entre puestos) no existe aquí: modo demostración.
    if (/(^|\/)api\/v1\//.test(url)) return Promise.reject(new TypeError('Sin servidor: modo demostración'));
    return fetchOriginal ? fetchOriginal(input, init) : Promise.reject(new TypeError('fetch no disponible'));
  };
  root.CIM_AGENTES_NAVEGADOR = { leerFichero, prever, planificar, revisarPlan, planDiario, revisarRecomendacion, ejemploSeur };
})(window);
