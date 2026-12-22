/* =====================================================================
   25-menu.js — el menú lateral del supervisor queda en solo 5 pestañas:
     1. General      (27-vista-general.js)
     2. Agentes IA   (22-vistas-agentes.js)
     3. Camiones     (26-vistas-camiones.js)
     4. Paquetes     (23-vistas-paquetes-muelles.js)
     5. Personas     (24-vistas-personas.js)
   Las demás pantallas siguen existiendo (la ficha de un paquete o de un
   camión las enlaza), pero ya no aparecen en su menú.

   El operario lo ve todo como al principio del proyecto: entra
   directamente en su terminal (modo operario) y su menú lateral es el
   original (Paquetes, Mis tareas, Incidencias). El botón «Modo operario»
   está abajo en el menú lateral para todos los que pueden usarlo.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM;
  const D = CIM.datos;
  const { App, NAV } = CIM.ui;

  const ORIGINAL = NAV.slice();          // el menú tal como era al principio
  const PESTANAS = [
    { id: 'general', t: 'General', ic: 'analitica', perm: 'inicio.ver' },
    { id: 'ia', t: 'Agentes IA', ic: 'ia', perm: 'ia.usar' },
    { id: 'camiones', t: 'Camiones', ic: 'camion', perm: 'paquetes.ver' },
    { id: 'paquetes', t: 'Paquetes', ic: 'paquete', perm: 'paquetes.ver' },
    { id: 'personas', t: 'Personas', ic: 'personal', perm: 'personal.ver' },
  ];

  // Pantalla de arranque de cada rol: la primera pestaña de trabajo que puede ver
  // (Agentes IA o, sin permiso de IA, Camiones). «General» se abre desde el menú.
  // El operario no cambia: sigue entrando en su terminal ('pda').
  for (const rol of D.ROLES) {
    if (rol.inicio === 'pda') continue;
    const p = PESTANAS.find((x) => x.id !== 'general' && (rol.permisos || []).includes(x.perm));
    if (p) rol.inicio = p.id;
  }

  // El menú depende de quién ha entrado: el operario ve el original; el resto, las 5 pestañas.
  const esOperario = () => { const u = App.S.usuario; return !!(u && D.ROL[u.rol] && D.ROL[u.rol].inicio === 'pda'); };
  let actual = null;
  function ajustarMenu() {
    const quiere = esOperario() ? ORIGINAL : PESTANAS;
    if (actual === quiere) return;
    NAV.splice(0, NAV.length, ...quiere);
    actual = quiere;
  }
  ajustarMenu();
  const renderBase = App.render;
  App.render = function () { ajustarMenu(); return renderBase.apply(this, arguments); };
})(window);
