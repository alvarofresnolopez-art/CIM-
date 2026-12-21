/* =====================================================================
   01-datos.js — datos maestros: centros, red de destinos, servicios,
   clientes, catálogos (estados, incidencias, eventos), roles y permisos.
   Todo es ficticio y sirve para la simulación de demostración.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;

  /* ---------- Marca (editable desde Administración > Sistema) ---------- */
  const MARCA = { nombre: '[Tu marca]', producto: 'Plataforma de operaciones logísticas', version: '1.0.0' };

  /* ---------- Red de nodos (centros y destinos de arrastre) ---------- */
  const NODOS = {
    BCN: { nombre: 'Barcelona', cp: '08' }, MAD: { nombre: 'Madrid', cp: '28' }, VLC: { nombre: 'Valencia', cp: '46' },
    SVQ: { nombre: 'Sevilla', cp: '41' }, BIO: { nombre: 'Bilbao', cp: '48' }, ZAZ: { nombre: 'Zaragoza', cp: '50' },
    GRO: { nombre: 'Girona', cp: '17' }, TGN: { nombre: 'Tarragona', cp: '43' }, LLE: { nombre: 'Lleida', cp: '25' },
    PMI: { nombre: 'Palma', cp: '07' }, MLG: { nombre: 'Málaga', cp: '29' }, ALC: { nombre: 'Alicante', cp: '03' },
    VGO: { nombre: 'Vigo', cp: '36' }, VLL: { nombre: 'Valladolid', cp: '47' }, MUR: { nombre: 'Murcia', cp: '30' },
    PNA: { nombre: 'Pamplona', cp: '31' }, CAS: { nombre: 'Castellón', cp: '12' }, HUE: { nombre: 'Huesca', cp: '22' },
    LOG: { nombre: 'Logroño', cp: '26' }, TER: { nombre: 'Teruel', cp: '44' }
  };

  /* Códigos postales reales del área de reparto de Barcelona (para dar realismo) */
  const CP_BCN = [
    '08001', '08002', '08003', '08004', '08005', '08006', '08007', '08008', '08009', '08010', '08011', '08012', '08013', '08014',
    '08015', '08016', '08017', '08018', '08019', '08020', '08021', '08022', '08023', '08024', '08025', '08026', '08027', '08028',
    '08029', '08030', '08031', '08032', '08033', '08034', '08035', '08036', '08037', '08038', '08039', '08040', '08041', '08042',
    '08820', '08830', '08840', '08850', '08860', '08901', '08902', '08903', '08904', '08905', '08906', '08907', '08908', '08911',
    '08912', '08913', '08914', '08915', '08916', '08917', '08918', '08921', '08923', '08924', '08930', '08940', '08950', '08960',
    '08970', '08980', '08172', '08173', '08174', '08190', '08191', '08192'
  ];

  /* Centros de la empresa. `arrastres`: destinos de red con su peso en el
     volumen de salida; `local`: parte que se reparte en el área del centro. */
  const CENTROS = {
    BCN: {
      id: 'BCN', codigo: 'BCN1', nombre: 'Barcelona Hub', ciudad: 'Barcelona', tipo: 'Hub',
      direccion: 'Parque Logístico Llobregat, nave 4 · 08820 El Prat de Llobregat (Barcelona)',
      volumen: 42000, muellesEntrada: 8, muellesSalida: 12, lineasInduccion: 4, ritmoLinea: 19,
      local: 0.30, cpLocal: CP_BCN, sorterTipo: 'Sorter de bandejas, 4 líneas de inducción',
      arrastres: { MAD: 20, VLC: 11, SVQ: 7, BIO: 6, ZAZ: 6, GRO: 5, TGN: 5, LLE: 4, PMI: 4, MLG: 2 },
      origenes: { MAD: 30, VLC: 14, ZAZ: 10, BIO: 8, SVQ: 8, MLG: 5, VGO: 4, VLL: 4, PMI: 4, ALC: 5, MUR: 4, PNA: 4 },
      superficie: 32000
    },
    MAD: {
      id: 'MAD', codigo: 'MAD1', nombre: 'Madrid Hub', ciudad: 'Coslada (Madrid)', tipo: 'Hub',
      direccion: 'Plataforma Logística Henares, nave 12 · 28821 Coslada (Madrid)',
      volumen: 54000, muellesEntrada: 10, muellesSalida: 14, lineasInduccion: 5, ritmoLinea: 19,
      local: 0.32, cpPrefijo: '28', sorterTipo: 'Sorter de bandejas, 5 líneas de inducción',
      arrastres: { BCN: 14, VLC: 10, SVQ: 10, BIO: 7, ZAZ: 5, MLG: 6, VGO: 5, VLL: 6, ALC: 5 },
      origenes: { BCN: 24, VLC: 14, SVQ: 12, BIO: 9, ZAZ: 8, MLG: 8, VGO: 6, VLL: 7, ALC: 6, MUR: 6 },
      superficie: 41000
    },
    VLC: {
      id: 'VLC', codigo: 'VLC1', nombre: 'Valencia Delegación', ciudad: 'Riba-roja de Túria (Valencia)', tipo: 'Delegación',
      direccion: 'Parque Empresarial Túria Sud, nave 7 · 46190 Riba-roja de Túria (Valencia)',
      volumen: 19000, muellesEntrada: 5, muellesSalida: 8, lineasInduccion: 2, ritmoLinea: 18,
      local: 0.42, cpPrefijo: '46', sorterTipo: 'Clasificación mixta: sorter lineal + manual',
      arrastres: { MAD: 18, BCN: 14, ALC: 8, MUR: 7, CAS: 6, ZAZ: 5 },
      origenes: { MAD: 34, BCN: 28, ZAZ: 10, ALC: 10, MUR: 9, SVQ: 9 },
      superficie: 14000
    },
    ZAZ: {
      id: 'ZAZ', codigo: 'ZAZ1', nombre: 'Zaragoza Plataforma', ciudad: 'Zaragoza', tipo: 'Punto de cruce',
      direccion: 'Plataforma Logística Ebro Norte, nave 3 · 50197 Zaragoza',
      volumen: 14000, muellesEntrada: 4, muellesSalida: 7, lineasInduccion: 2, ritmoLinea: 17,
      local: 0.28, cpPrefijo: '50', sorterTipo: 'Clasificación manual guiada por terminal',
      arrastres: { MAD: 16, BCN: 16, BIO: 9, PNA: 8, LOG: 7, HUE: 8, TER: 8 },
      origenes: { MAD: 30, BCN: 30, BIO: 12, VLC: 12, PNA: 8, LOG: 8 },
      superficie: 11000
    }
  };

  /* ---------- Servicios ---------- */
  const SERVICIOS = [
    { id: 'STD', nombre: 'Estándar 24 h', corto: '24 h', peso: 58, prioridad: 'Media' },
    { id: 'EXP', nombre: 'Express antes de las 10:00', corto: 'Exp 10', peso: 8, prioridad: 'Alta', express: true },
    { id: 'E14', nombre: 'Express antes de las 14:00', corto: 'Exp 14', peso: 6, prioridad: 'Alta', express: true },
    { id: 'ECO', nombre: 'Económico 48 h', corto: '48 h', peso: 17, prioridad: 'Baja' },
    { id: 'INT', nombre: 'Internacional', corto: 'Intl', peso: 3, prioridad: 'Media' },
    { id: 'REE', nombre: 'Contra reembolso', corto: 'Reemb.', peso: 3, prioridad: 'Media' },
    { id: 'PUD', nombre: 'Punto de recogida', corto: 'PUDO', peso: 5, prioridad: 'Media' }
  ];

  /* ---------- Clientes (remitentes ficticios) ---------- */
  const CLIENTES = [
    { id: 'C01', nombre: 'Moda Litoral', codigo: 'ML', peso: 16, sector: 'Moda' },
    { id: 'C02', nombre: 'ElectroHogar Ibérica', codigo: 'EH', peso: 12, sector: 'Electrónica', fragil: 0.35 },
    { id: 'C03', nombre: 'Farmacia en Línea Sant Jordi', codigo: 'FS', peso: 7, sector: 'Parafarmacia', fragil: 0.2 },
    { id: 'C04', nombre: 'Libros Brújula', codigo: 'LB', peso: 6, sector: 'Libros' },
    { id: 'C05', nombre: 'Deportes Cumbre', codigo: 'DC', peso: 8, sector: 'Deporte', voluminoso: 0.08 },
    { id: 'C06', nombre: 'Bodegas Montserrat Directo', codigo: 'BM', peso: 4, sector: 'Alimentación', fragil: 0.7 },
    { id: 'C07', nombre: 'Juguetes Tirabuixó', codigo: 'JT', peso: 6, sector: 'Juguetes' },
    { id: 'C08', nombre: 'Cosmética Alba', codigo: 'CA', peso: 6, sector: 'Cosmética', fragil: 0.15 },
    { id: 'C09', nombre: 'TecnoRecambios', codigo: 'TR', peso: 7, sector: 'Recambios', adr: 0.06 },
    { id: 'C10', nombre: 'Mobles Garbí', codigo: 'MG', peso: 4, sector: 'Mueble', voluminoso: 0.45 },
    { id: 'C11', nombre: 'Huerta en Casa', codigo: 'HC', peso: 5, sector: 'Alimentación' },
    { id: 'C12', nombre: 'Papelería Ágora', codigo: 'PA', peso: 5, sector: 'Papelería' },
    { id: 'C13', nombre: 'Joyería Faro', codigo: 'JF', peso: 2, sector: 'Joyería', altoValor: 0.6 },
    { id: 'C14', nombre: 'Particulares y pymes', codigo: 'PP', peso: 12, sector: 'Varios' }
  ];

  /* Bit de manipulación especial */
  const MANIP = { FRAGIL: 1, ADR: 2, ALTO_VALOR: 4, VOLUMINOSO: 8, ADUANA: 16, REEMBOLSO: 32 };
  const MANIP_INFO = [
    { bit: 1, id: 'fragil', nombre: 'Frágil', corto: 'FRÁG' },
    { bit: 2, id: 'adr', nombre: 'Mercancía peligrosa (ADR)', corto: 'ADR' },
    { bit: 4, id: 'av', nombre: 'Alto valor', corto: 'AV' },
    { bit: 8, id: 'vol', nombre: 'Voluminoso', corto: 'VOL' },
    { bit: 16, id: 'adu', nombre: 'Aduana', corto: 'ADU' },
    { bit: 32, id: 'ree', nombre: 'Contra reembolso', corto: 'REEMB' }
  ];

  const TRANSPORTISTAS = ['Transportes Llobregat', 'TransIbérica Cargo', 'Logística del Ebro', 'Arrastres Mediterráneo',
    'Grupo Ruta Norte', 'Carga Sur Express', 'Flota Pirineus', 'Translevante'];

  /* ---------- Nombres ficticios ---------- */
  const NOMBRES = ['Ana', 'Marc', 'Laura', 'Jordi', 'Marta', 'David', 'Núria', 'Pablo', 'Lucía', 'Sergi', 'Carmen', 'Javier', 'Elena',
    'Óscar', 'Montse', 'Iván', 'Sara', 'Pau', 'Cristina', 'Adrián', 'Irene', 'Raúl', 'Paula', 'Xavier', 'Silvia', 'Hugo', 'Rocío',
    'Álex', 'Mireia', 'Daniel', 'Patricia', 'Alberto', 'Noelia', 'Gerard', 'Beatriz', 'Rubén', 'Ainhoa', 'Víctor', 'Clara', 'Joan',
    'Eva', 'Manuel', 'Judith', 'Fernando', 'Alba', 'Miguel', 'Rosa', 'Iker', 'Lorena', 'Albert', 'Nerea', 'Héctor', 'Inés',
    'Mohamed', 'Fatima', 'Andrei', 'Ioana', 'Yassine', 'Amina', 'Bogdan', 'Elena María', 'Juan Carlos', 'María José'];
  const APELLIDOS = ['García', 'Martínez', 'López', 'Sánchez', 'Pérez', 'Gómez', 'Martín', 'Jiménez', 'Ruiz', 'Hernández', 'Díaz',
    'Moreno', 'Muñoz', 'Álvarez', 'Romero', 'Alonso', 'Gutiérrez', 'Navarro', 'Torres', 'Domínguez', 'Vázquez', 'Ramos', 'Gil',
    'Ramírez', 'Serrano', 'Blanco', 'Molina', 'Morales', 'Suárez', 'Ortega', 'Delgado', 'Castro', 'Ortiz', 'Rubio', 'Marín',
    'Sanz', 'Núñez', 'Iglesias', 'Medina', 'Garrido', 'Puig', 'Ferrer', 'Vidal', 'Soler', 'Font', 'Roca', 'Pujol', 'Vila',
    'Casals', 'Riera', 'Costa', 'Bosch', 'Mas', 'Prats', 'Popescu', 'El Amrani', 'Benali', 'Ionescu'];

  /* ---------- Turnos ---------- */
  const TURNOS = [
    { id: 'M', nombre: 'Mañana', ini: 6, fin: 14 },
    { id: 'T', nombre: 'Tarde', ini: 14, fin: 22 },
    { id: 'N', nombre: 'Noche', ini: 22, fin: 6 }
  ];
  function turnoDeHora(h) { return h >= 6 && h < 14 ? TURNOS[0] : h >= 14 && h < 22 ? TURNOS[1] : TURNOS[2]; }

  /* ---------- Estados del paquete (recorrido normal y desvíos) ---------- */
  const ESTADOS = [
    { id: 'PREALERTADO', nombre: 'Prealertado', etapa: 0, tono: 'info' },
    { id: 'EN_PATIO', nombre: 'En patio', etapa: 1, tono: 'info' },
    { id: 'RECIBIDO', nombre: 'Recibido', etapa: 2, tono: 'neutral' },
    { id: 'INDUCIDO', nombre: 'Inducido', etapa: 3, tono: 'neutral' },
    { id: 'CLASIFICADO', nombre: 'Clasificado', etapa: 4, tono: 'neutral' },
    { id: 'EN_CONTENEDOR', nombre: 'En contenedor', etapa: 5, tono: 'neutral' },
    { id: 'EN_STAGING', nombre: 'En zona de ruta', etapa: 6, tono: 'neutral' },
    { id: 'CARGADO', nombre: 'Cargado', etapa: 7, tono: 'ok' },
    { id: 'SALIDO', nombre: 'Salido', etapa: 8, tono: 'ok' },
    { id: 'EN_INCIDENCIA', nombre: 'En incidencia', etapa: -1, tono: 'bad' },
    { id: 'EN_CUSTODIA', nombre: 'En custodia', etapa: -2, tono: 'warn' },
    { id: 'NO_LOCALIZADO', nombre: 'No localizado', etapa: -3, tono: 'bad' },
    { id: 'ANULADO', nombre: 'Anulado', etapa: -4, tono: 'idle' }
  ];
  const ESTADO = {};
  ESTADOS.forEach((e, i) => { e.idx = i; ESTADO[e.id] = e; });

  /* Etapas del flujo que se muestran en el panel (de camión a salida) */
  const ETAPAS_FLUJO = [
    { id: 'EN_PATIO', nombre: 'Llegada', sub: 'en camiones, sin descargar' },
    { id: 'RECIBIDO', nombre: 'Descarga', sub: 'descargados, esperando inducción' },
    { id: 'INDUCIDO', nombre: 'Escaneo', sub: 'inducidos y medidos' },
    { id: 'CLASIFICADO', nombre: 'Clasificación', sub: 'en salidas del sorter' },
    { id: 'EN_CONTENEDOR', nombre: 'Consolidación', sub: 'en jaulas y sacas abiertas' },
    { id: 'EN_STAGING', nombre: 'Staging', sub: 'en zona de ruta' },
    { id: 'CARGADO', nombre: 'Carga', sub: 'cargados, vehículo sin salir' },
    { id: 'SALIDO', nombre: 'Salida', sub: 'salidos hoy' }
  ];

  /* ---------- Catálogo de incidencias (código fijo para informes comparables) ---------- */
  const TIPOS_INCIDENCIA = [
    { id: 'ETQ', nombre: 'Etiqueta ilegible', prioridad: 'Alta', ambito: 'paquete', zona: 'IND',
      pasos: ['Fotografiar la etiqueta', 'Videocodificar o buscar en el manifiesto', 'Reetiquetar y vincular a la etiqueta original', 'Devolver al flujo'] },
    { id: 'SIN', nombre: 'Paquete sin datos', prioridad: 'Media', ambito: 'paquete', zona: 'INC',
      pasos: ['Registrar provisionalmente', 'Consultar al cliente remitente', 'Completar datos de destino', 'Devolver al flujo o retener'] },
    { id: 'DAN', nombre: 'Paquete dañado', prioridad: 'Alta', ambito: 'paquete', zona: 'INC',
      pasos: ['Fotografiar el daño', 'Valorar el contenido', 'Reembalar', 'Avisar a atención al cliente', 'Devolver al flujo o retener'] },
    { id: 'PES', nombre: 'Peso o medidas incorrectos', prioridad: 'Baja', ambito: 'paquete', zona: 'IND',
      pasos: ['Verificar en báscula', 'Registrar diferencia para regularizar facturación', 'Cerrar'] },
    { id: 'DES', nombre: 'Destino incorrecto', prioridad: 'Alta', ambito: 'paquete', zona: 'CLS',
      pasos: ['Confirmar destino en el sistema central', 'Reencaminar', 'Cerrar con motivo'] },
    { id: 'SOB', nombre: 'Paquete no esperado', prioridad: 'Media', ambito: 'paquete', zona: 'RCP',
      pasos: ['Registrar como sobrante', 'Solicitar datos al centro de origen', 'Devolver al flujo'] },
    { id: 'FAL', nombre: 'Paquete esperado pero ausente', prioridad: 'Alta', ambito: 'camion', zona: 'RCP',
      pasos: ['Revisar el camión y el muelle', 'Comunicar faltante al centro de origen', 'Cerrar con informe de discrepancias'] },
    { id: 'DUP', nombre: 'Etiqueta duplicada', prioridad: 'Media', ambito: 'paquete', zona: 'IND',
      pasos: ['Separar ambos bultos', 'Reetiquetar el duplicado', 'Cerrar'] },
    { id: 'PER', nombre: 'Paquete no localizado', prioridad: 'Crítica', ambito: 'paquete', zona: 'INC',
      pasos: ['Buscar en la última ubicación conocida', 'Revisar cámaras del último escaneo', 'Barrido de zona', 'Cerrar o declarar pérdida'] },
    { id: 'CLA', nombre: 'Error de clasificación', prioridad: 'Media', ambito: 'paquete', zona: 'CLS',
      pasos: ['Retirar de la jaula', 'Reclasificar a su salida', 'Cerrar'] },
    { id: 'ADR', nombre: 'Mercancía peligrosa no declarada', prioridad: 'Crítica', ambito: 'paquete', zona: 'ADR',
      pasos: ['Aislar en zona ADR', 'Avisar al consejero de seguridad', 'Contactar con el remitente', 'Cerrar con informe'] },
    { id: 'VEH', nombre: 'Vehículo averiado', prioridad: 'Crítica', ambito: 'vehiculo', zona: 'EXP',
      pasos: ['Avisar al transportista', 'Asignar vehículo de sustitución', 'Trasvasar carga', 'Cerrar'] },
    { id: 'MUE', nombre: 'Muelle bloqueado', prioridad: 'Crítica', ambito: 'muelle', zona: 'RCP',
      pasos: ['Señalizar el muelle', 'Avisar a mantenimiento', 'Reasignar camiones a otros muelles', 'Cerrar al reparar'] },
    { id: 'CIN', nombre: 'Cinta o sorter parado', prioridad: 'Crítica', ambito: 'equipo', zona: 'CLS',
      pasos: ['Activar clasificación manual de emergencia', 'Avisar a mantenimiento', 'Registrar causa de la parada', 'Cerrar al reanudar'] },
    { id: 'RET', nombre: 'Retraso de camión', prioridad: 'Media', ambito: 'camion', zona: 'PAT',
      pasos: ['Contactar con el transportista', 'Replanificar muelle', 'Cerrar'] },
    { id: 'SAT', nombre: 'Saturación de zona', prioridad: 'Alta', ambito: 'zona', zona: 'STG',
      pasos: ['Abrir salida de desbordamiento', 'Reforzar personal', 'Cerrar al normalizar'] }
  ];
  const TIPO_INC = {};
  TIPOS_INCIDENCIA.forEach((t) => (TIPO_INC[t.id] = t));
  const PRIORIDADES = ['Crítica', 'Alta', 'Media', 'Baja'];

  /* ---------- Códigos de evento (registro inmutable) ---------- */
  const EVENTOS = {
    PREALERT: { codigo: 'PackagePrealerted', nombre: 'Prealerta recibida' },
    ARRIVE: { codigo: 'VehicleArrived', nombre: 'Llegada del camión a patio' },
    RECEIVE: { codigo: 'PackageReceived', nombre: 'Descargado y escaneado' },
    SCAN: { codigo: 'PackageScanned', nombre: 'Inducido · peso y medidas' },
    SORT: { codigo: 'PackageSorted', nombre: 'Clasificado' },
    ASSIGN: { codigo: 'PackageAssigned', nombre: 'Asignado a salida' },
    CONTAINER: { codigo: 'PackageContainerized', nombre: 'Consolidado en contenedor' },
    MOVE: { codigo: 'PackageMoved', nombre: 'Movido a zona de ruta' },
    LOAD: { codigo: 'PackageLoaded', nombre: 'Cargado en vehículo' },
    DISPATCH: { codigo: 'PackageDispatched', nombre: 'Salida del vehículo' },
    EXCEPTION: { codigo: 'PackageException', nombre: 'Incidencia abierta' },
    RESOLVED: { codigo: 'PackageExceptionResolved', nombre: 'Incidencia resuelta' },
    HELD: { codigo: 'PackageHeld', nombre: 'Retenido en custodia' },
    RELEASED: { codigo: 'PackageReleased', nombre: 'Liberado de custodia' },
    REROUTED: { codigo: 'PackageRerouted', nombre: 'Reencaminado' },
    RELABEL: { codigo: 'PackageRelabeled', nombre: 'Reetiquetado' },
    MANUAL: { codigo: 'ManualScan', nombre: 'Escaneo manual' }
  };

  /* ---------- Roles y permisos ---------- */
  const PERMISOS = [
    ['inicio.ver', 'Ver el inicio y el control operativo'],
    ['operacion.ver', 'Ver la operación completa'],
    ['operacion.editar', 'Asignar muelles, cerrar descargas y dar salidas'],
    ['paquetes.ver', 'Consultar paquetes'],
    ['paquetes.editar', 'Reencaminar, retener y reetiquetar paquetes'],
    ['paquetes.datos_personales', 'Ver datos personales del destinatario'],
    ['transporte.ver', 'Ver rutas, vehículos y camiones'],
    ['transporte.editar', 'Modificar planificación y vehículos'],
    ['tareas.ver_propias', 'Ver sus tareas'],
    ['tareas.ver_todas', 'Ver todas las tareas'],
    ['tareas.asignar', 'Crear y asignar tareas'],
    ['incidencias.reportar', 'Reportar incidencias'],
    ['incidencias.gestionar', 'Gestionar y cerrar incidencias'],
    ['alertas.gestionar', 'Atender y resolver alertas'],
    ['personal.ver', 'Ver personal y turnos'],
    ['personal.individual', 'Ver métricas individuales de operarios'],
    ['usuarios.gestionar', 'Crear y editar usuarios'],
    ['analitica.ver', 'Ver analítica e histórico'],
    ['informes.exportar', 'Exportar datos e informes'],
    ['admin.ver', 'Ver la configuración'],
    ['admin.editar', 'Cambiar la configuración, reglas e integraciones'],
    ['auditoria.ver', 'Consultar el registro de auditoría'],
    ['pda.usar', 'Usar el modo operario (terminal)'],
    ['ia.usar', 'Preguntar al asistente de operaciones']
  ];
  const TODOS = PERMISOS.map((p) => p[0]);
  const BASE_OPERARIO = ['tareas.ver_propias', 'incidencias.reportar', 'paquetes.ver', 'pda.usar'];
  const BASE_SUP = BASE_OPERARIO.concat(['inicio.ver', 'operacion.ver', 'operacion.editar', 'paquetes.editar', 'transporte.ver',
    'transporte.editar', 'tareas.ver_todas', 'tareas.asignar', 'incidencias.gestionar', 'alertas.gestionar', 'personal.ver', 'ia.usar',
    'informes.exportar']);
  const ROLES = [
    { id: 'OPERARIO', nombre: 'Operario', inicio: 'pda', permisos: BASE_OPERARIO,
      desc: 'Ve sus tareas, escanea, cambia los estados permitidos y reporta incidencias desde la terminal.' },
    { id: 'JEFE_EQUIPO', nombre: 'Jefe de equipo', inicio: 'op-vivo', permisos: BASE_OPERARIO.concat(['inicio.ver', 'operacion.ver', 'tareas.ver_todas', 'tareas.asignar', 'incidencias.gestionar', 'personal.ver', 'transporte.ver']),
      desc: 'Ve su zona, asigna tareas y resuelve incidencias simples.' },
    { id: 'SUPERVISOR', nombre: 'Jefe de turno', inicio: 'inicio', permisos: BASE_SUP,
      desc: 'Opera el turno: asigna tareas, gestiona incidencias, ve la operación completa y modifica la planificación.' },
    { id: 'RESPONSABLE', nombre: 'Responsable de operaciones', inicio: 'an-operacion',
      permisos: BASE_SUP.concat(['analitica.ver', 'personal.individual', 'auditoria.ver', 'paquetes.datos_personales']),
      desc: 'Además: métricas, informes, planificación e histórico.' },
    { id: 'ADMIN', nombre: 'Administrador', inicio: 'adm-sistema', permisos: TODOS,
      desc: 'Además: usuarios, permisos, configuración, integraciones y centros.' },
    { id: 'AUDITOR', nombre: 'Auditor', inicio: 'inicio', soloLectura: true,
      permisos: ['inicio.ver', 'operacion.ver', 'paquetes.ver', 'transporte.ver', 'tareas.ver_todas', 'personal.ver', 'analitica.ver', 'admin.ver', 'auditoria.ver'],
      desc: 'Solo lectura: ve todo lo permitido sin modificar nada.' },
    { id: 'PORTERIA', nombre: 'Portería', inicio: 'op-entradas', permisos: ['operacion.ver', 'transporte.ver', 'incidencias.reportar', 'paquetes.ver'],
      desc: 'Registra llegadas y salidas de vehículos y confirma el muelle sugerido.' },
    { id: 'PLANIFICADOR', nombre: 'Planificador', inicio: 'tr-planificacion', permisos: BASE_SUP.concat(['analitica.ver']),
      desc: 'Prealertas, previsión, plan de clasificación, citas de muelle y cuadrantes.' },
    { id: 'MANTENIMIENTO', nombre: 'Mantenimiento', inicio: 'op-vivo', permisos: ['inicio.ver', 'operacion.ver', 'incidencias.reportar', 'incidencias.gestionar', 'tareas.ver_propias'],
      desc: 'Equipos, dispositivos, averías y paradas.' },
    { id: 'ATENCION', nombre: 'Atención al cliente', inicio: 'inc-abiertas', permisos: ['paquetes.ver', 'paquetes.datos_personales', 'incidencias.reportar', 'incidencias.gestionar', 'ia.usar'],
      desc: 'Busca paquetes, ve datos del destinatario y gestiona incidencias.' }
  ];
  const ROL = {};
  ROLES.forEach((r) => (ROL[r.id] = r));

  /* Cuentas de demostración (contraseña "demo", PIN 1234) */
  const DEMO_USUARIOS = [
    { usuario: 'clopez', nombre: 'Carlos', apellidos: 'López Ferrer', rol: 'SUPERVISOR', centros: ['BCN', 'MAD'], zona: 'Todas' },
    { usuario: 'agarcia', nombre: 'Ana', apellidos: 'García Soler', rol: 'OPERARIO', centros: ['BCN'], zona: 'Carga' },
    { usuario: 'mruiz', nombre: 'Marta', apellidos: 'Ruiz Casals', rol: 'RESPONSABLE', centros: ['BCN', 'MAD', 'VLC', 'ZAZ'], zona: 'Todas' },
    { usuario: 'jpuig', nombre: 'Jordi', apellidos: 'Puig Vidal', rol: 'ADMIN', centros: ['BCN', 'MAD', 'VLC', 'ZAZ'], zona: 'Todas' },
    { usuario: 'lsanz', nombre: 'Laura', apellidos: 'Sanz Molina', rol: 'AUDITOR', centros: ['BCN', 'MAD', 'VLC', 'ZAZ'], zona: 'Todas' }
  ];

  /* Zonas de trabajo de un centro */
  const ZONAS_TRABAJO = [
    { id: 'PAT', nombre: 'Patio y portería' },
    { id: 'RCP', nombre: 'Descarga' },
    { id: 'IND', nombre: 'Inducción' },
    { id: 'CLS', nombre: 'Clasificación' },
    { id: 'CON', nombre: 'Consolidación' },
    { id: 'STG', nombre: 'Staging' },
    { id: 'EXP', nombre: 'Carga' },
    { id: 'INC', nombre: 'Incidencias' },
    { id: 'CUS', nombre: 'Custodia' }
  ];

  /* Integraciones (todas genéricas: el cliente conecta sus propios sistemas) */
  const INTEGRACIONES = [
    { id: 'tms', nombre: 'Sistema central de seguimiento (TMS)', para: 'Recibir prealertas y enviar cada evento para el seguimiento', como: 'API REST + webhooks', estado: 'ok', tipo: 'Sistemas centrales' },
    { id: 'erp', nombre: 'ERP corporativo', para: 'Clientes, servicios y facturación de regularizaciones', como: 'API · lote nocturno', estado: 'ok', tipo: 'Sistemas centrales' },
    { id: 'edi', nombre: 'EDI y ficheros SFTP', para: 'Clientes que envían manifiestos por fichero', como: 'SFTP cada 5 min', estado: 'aviso', tipo: 'Sistemas centrales' },
    { id: 'wcs', nombre: 'Sorter (WCS / PLC)', para: 'Dar la salida de cada paquete y recibir el resultado', como: 'Conector local · TCP', estado: 'ok', tipo: 'Automatización' },
    { id: 'dws', nombre: 'Cubicadoras y básculas', para: 'Peso, medidas y foto de cada paquete', como: 'Conector local', estado: 'ok', tipo: 'Automatización' },
    { id: 'zpl', nombre: 'Impresoras de etiquetas', para: 'Etiquetas de paquete y de contenedor (SSCC)', como: 'ZPL por red', estado: 'ok', tipo: 'Automatización' },
    { id: 'pda', nombre: 'Terminales Android (PDA)', para: 'App de operarios con modo sin conexión', como: 'App propia + MDM', estado: 'ok', tipo: 'Dispositivos' },
    { id: 'gps', nombre: 'GPS de flota', para: 'Posición y llegada estimada de los camiones', como: 'API', estado: 'ok', tipo: 'Transporte' },
    { id: 'rep', nombre: 'App de reparto y optimizador de rutas', para: 'Enviar listas de carga y orden; recibir entregas y retornos', como: 'API', estado: 'ok', tipo: 'Transporte' },
    { id: 'rrhh', nombre: 'RR. HH. y fichaje', para: 'Personas, contratos y presencia del turno', como: 'Fichero diario', estado: 'ok', tipo: 'Personas' },
    { id: 'sso', nombre: 'Directorio corporativo (SSO)', para: 'Inicio de sesión con la cuenta de la empresa', como: 'SAML / OIDC', estado: 'off', tipo: 'Personas' },
    { id: 'msg', nombre: 'Email, SMS y mensajería', para: 'Alertas e informes programados', como: 'API', estado: 'ok', tipo: 'Comunicación' },
    { id: 'cam', nombre: 'Cámaras de seguridad', para: 'Ver el vídeo del momento de un escaneo', como: 'Grabador de vídeo', estado: 'off', tipo: 'Seguridad' },
    { id: 'bi', nombre: 'Herramientas de BI', para: 'Análisis propio del cliente', como: 'Conector de datos', estado: 'off', tipo: 'Datos' },
    { id: 'rfid', nombre: 'Lectores RFID', para: 'Lectura automática de jaulas y palés', como: 'Conector local', estado: 'off', tipo: 'Automatización' }
  ];

  /* Días destacados del histórico (simulados, para el viaje al pasado y el asistente) */
  const HITOS = {
    '2025-11-28': 'Black Friday: récord de volumen, pico de 5.180 paquetes/hora y 3 salidas con retraso.',
    '2025-12-01': 'Ciber Lunes: segundo día de mayor volumen del año.',
    '2025-12-22': 'Pico navideño: los tres turnos reforzados con 38 operarios de ETT.',
    '2026-01-08': 'Devoluciones después de Reyes: +22 % de entradas por recogidas.',
    '2026-02-12': 'Parada del sorter de 47 min por avería en la línea 2: 6 salidas con retraso.',
    '2026-03-12': 'Corte de prealertas del sistema central de 03:00 a 05:00: 14 camiones sin prealerta.',
    '2026-04-02': 'Semana Santa: volumen un 14 % por debajo de la media.',
    '2026-06-24': 'Sant Joan: 9 ausencias en el turno de noche.',
    '2026-07-15': 'Ola de calor: pausas adicionales y productividad un 6 % menor.',
    '2026-09-08': 'Vuelta al cole: +18 % en libros y papelería.',
    '2026-09-29': 'Muelle M07 fuera de servicio 5 h por avería en la puerta seccional.'
  };

  CIM.datos = {
    MARCA, NODOS, CENTROS, SERVICIOS, CLIENTES, MANIP, MANIP_INFO, TRANSPORTISTAS, NOMBRES, APELLIDOS, TURNOS, turnoDeHora,
    ESTADOS, ESTADO, ETAPAS_FLUJO, TIPOS_INCIDENCIA, TIPO_INC, PRIORIDADES, EVENTOS, PERMISOS, ROLES, ROL, DEMO_USUARIOS,
    ZONAS_TRABAJO, INTEGRACIONES, HITOS
  };
})(typeof window !== 'undefined' ? window : globalThis);
