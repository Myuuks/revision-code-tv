// Révision Code TV : lanceur injecté par TizenBrew dans chaque page du site élève.
// Il ne change (presque) jamais : il charge le vrai code (app.js) depuis GitHub,
// où une correction est visible en 5 minutes. jsDelivr, lui, peut garder une
// ancienne version de la branche pendant des heures.
(function () {
  'use strict';
  if (window.top !== window || window.__revisionCodeTvLoader) return;
  window.__revisionCodeTvLoader = true;

  var SOURCES = [
    'https://raw.githubusercontent.com/Myuuks/revision-code-tv/main/app.js',
    'https://cdn.jsdelivr.net/gh/Myuuks/revision-code-tv@main/app.js' // secours si GitHub ne répond pas
  ];

  function load(i) {
    if (i >= SOURCES.length) {
      console.error('Révision Code TV : impossible de charger app.js');
      return;
    }
    fetch(SOURCES[i], { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error(SOURCES[i] + ' : HTTP ' + res.status);
        return res.text();
      })
      .then(function (code) { (0, eval)(code); })
      .catch(function (err) {
        console.error('Révision Code TV :', err);
        load(i + 1);
      });
  }

  load(0);
})();
