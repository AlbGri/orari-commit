// Il tema si applica prima del primo disegno, se no nello scuro lampeggia il chiaro. ?tema=scuro lo forza per le schermate.
(function () {
  var tema = new URLSearchParams(location.search).get('tema');
  try { tema = tema || localStorage.getItem('orari-commit/tema'); } catch (e) { /* archivio del browser non disponibile */ }
  if (tema) document.documentElement.dataset.tema = tema;
})();
