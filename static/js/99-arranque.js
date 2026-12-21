/* Arranque: cuando el documento está listo, se monta el programa. */
(function (root) {
  'use strict';
  function go() { root.CIM.shell.arrancar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})(window);
