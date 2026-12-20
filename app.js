// Révision Code TV : le vrai code, chargé par userScript.js depuis GitHub.
// Flèches = se déplacer, OK = cliquer, Retour = page précédente,
// Lecture/Pause = la série en cours. Les identifiants restent sur la TV.
(function () {
  'use strict';
  if (window.top !== window || window.__revisionCodeTv) return;
  window.__revisionCodeTv = true;

  var VERSION = '1.4.3'; // affichée à l'ouverture : dit quelle version la TV a chargée
  var KEYS = {
    LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13,
    BACK: 10009, RED: 403, GREEN: 404, PLAY_PAUSE: 10252, PLAY: 415, PAUSE: 19
  };
  var DIALOGS = '.modal.in, .modal.show, [role=dialog], [aria-modal=true], dialog[open]';
  var DISMISS = '[data-dismiss="modal"], [data-bs-dismiss="modal"], .modal .close';
  var DIRECTIONS = { 37: 'left', 38: 'up', 39: 'right', 40: 'down' };
  var CREDS_KEY = 'revisionCodeTv.creds';
  var TRIED_KEY = 'revisionCodeTv.autoLoginTried';
  var CLICKABLE = 'a[href], button, input:not([type=hidden]), select, textarea, video, ' +
    '[onclick], [role=button], [role=link], [role=radio], [role=checkbox], [tabindex]';

  // Une "cible" = quelque chose qu'on peut sélectionner : un élément HTML,
  // ou un bouton dessiné dans le lecteur de séries (canvas EaselJS).
  // { key, rect(): DOMRect-like, activate(), focusable? }

  // ---------- Cibles HTML ----------
  function isVisible(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    var s = getComputedStyle(el);
    // checkVisibility voit aussi un parent transparent ou masqué.
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    return s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0' &&
      !el.disabled && el.getAttribute('tabindex') !== '-1' && el.getAttribute('aria-hidden') !== 'true' &&
      !isEmptyBox(el, s);
  }

  // Une zone cliquable sans rien dedans (ni texte, ni image, ni fond) : invisible à l'écran.
  function isEmptyBox(el, s) {
    if (/^(INPUT|SELECT|TEXTAREA|VIDEO|CANVAS|IMG|svg)$/.test(el.tagName)) return false;
    if (el.textContent.trim() || el.querySelector('img, svg, canvas, video, input, i')) return false;
    var painted = s.backgroundImage !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor) ||
      parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderLeftWidth) > 0;
    return !painted && !hasCssIcon(el);
  }

  // Icône dessinée en CSS (::before d'une police d'icônes), sans texte dans la page.
  function hasCssIcon(el) {
    var nodes = [el].concat(Array.prototype.slice.call(el.querySelectorAll('*'), 0, 20));
    return nodes.some(function (n) {
      return ['::before', '::after'].some(function (p) {
        var c = getComputedStyle(n, p).content;
        return c && c !== 'none' && c !== 'normal' && c !== '""';
      });
    });
  }

  // La fenêtre (pop-up) ouverte au premier plan, s'il y en a une.
  // Recalculée au plus toutes les 100 ms : elle sert pour chaque élément de la page.
  var dialogCache = { time: 0, value: null };
  function openDialog() {
    if (Date.now() - dialogCache.time > 100) {
      dialogCache = { time: Date.now(), value: markedDialog() || centerLayer() };
    }
    return dialogCache.value;
  }

  function markedDialog() {
    var dialogs = document.querySelectorAll(DIALOGS);
    for (var i = dialogs.length - 1; i >= 0; i--) {
      var r = dialogs[i].getBoundingClientRect();
      var shown = !dialogs[i].checkVisibility || dialogs[i].checkVisibility({ opacityProperty: true, visibilityProperty: true });
      if (r.width > 4 && r.height > 4 && shown) return dialogs[i];
    }
    return null;
  }

  // Fenêtre faite maison (celle « Reprendre votre dernière série ») : au centre de
  // l'écran, un bloc en position fixe qui contient des boutons. La page normale,
  // elle, défile : rien n'y est fixe au centre.
  function centerLayer() {
    var hit = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
    var layer = null;
    for (var n = hit; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (getComputedStyle(n).position === 'fixed') layer = n;
    }
    return layer && layer.querySelector(CLICKABLE) ? layer : null;
  }

  // Fenêtre ouverte : seul son contenu compte, le reste de la page est derrière.
  function reachable(el) {
    var dialog = openDialog();
    return (!dialog || dialog.contains(el)) && isVisible(el) && !isCovered(el);
  }

  // Caché derrière une fenêtre (pop-up, fond grisé) : ce qui est au centre n'est pas lui.
  function isCovered(el, r) {
    r = r || el.getBoundingClientRect();
    var x = r.left + r.width / 2;
    var y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return false;
    var hit = document.elementFromPoint(x, y);
    return !!hit && hit !== el && !el.contains(hit) && !hit.contains(el);
  }

  function hasPointerCursor(el) {
    if (getComputedStyle(el).cursor !== 'pointer') return false;
    var parent = el.parentElement;
    return !parent || getComputedStyle(parent).cursor !== 'pointer';
  }

  function isTextField(el) {
    return !!el && (el.tagName === 'TEXTAREA' ||
      (el.tagName === 'INPUT' && /^(text|password|email|search|number|tel|url)$/i.test(el.type)));
  }

  // Appui complet au centre de l'élément, comme un doigt ou une souris.
  function press(el) {
    var r = el.getBoundingClientRect();
    var init = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2,
      bubbles: true, cancelable: true, view: window, button: 0 };
    if (window.PointerEvent) el.dispatchEvent(new PointerEvent('pointerdown', init));
    el.dispatchEvent(new MouseEvent('mousedown', init));
    if (window.PointerEvent) el.dispatchEvent(new PointerEvent('pointerup', init));
    el.dispatchEvent(new MouseEvent('mouseup', init));
    el.click();
  }

  function htmlTarget(el) {
    return {
      key: el,
      rect: function () { return el.getBoundingClientRect(); },
      alive: function () { return document.contains(el) && reachable(el); },
      select: function () {
        if (el.matches('input, textarea, select, a, button')) el.focus({ preventScroll: true });
      },
      activate: function () {
        if (isTextField(el)) { el.focus(); el.click(); return; } // ouvre le clavier de la TV
        if (el.tagName === 'VIDEO') { if (el.paused) el.play(); else el.pause(); return; }
        if (el.matches('a[href], button, input, select, label')) { el.click(); return; }
        press(el); // bloc rendu cliquable par le site : il peut écouter l'appui, pas le clic
      }
    };
  }

  // Boutons sans balise ni curseur de bouton (« Lancer ! » de la fenêtre Reprendre) :
  // on les reconnaît à leur nom de style, à un clic jQuery, ou à leur allure.
  function looksLikeButton(el) {
    return typeof el.className === 'string' && /(^|[\s_-])(btn|button|bouton)/i.test(el.className);
  }

  function hasJqueryClick(el) {
    var jq = window.jQuery;
    var events = jq && jq._data && jq._data(el, 'events');
    return !!(events && (events.click || events.mousedown || events.touchstart || events.tap));
  }

  // Petit bloc coloré avec un texte court : l'allure d'un bouton.
  function isColoredLabel(el) {
    var text = el.textContent.trim();
    if (!text || text.length > 30 || el.children.length > 2) return false;
    var r = el.getBoundingClientRect();
    if (r.width > window.innerWidth * 0.4 || r.height > 120) return false;
    var bg = getComputedStyle(el).backgroundColor;
    if (/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) return false;
    var parentBg = el.parentElement ? getComputedStyle(el.parentElement).backgroundColor : '';
    return bg !== parentBg;
  }

  function htmlTargets() {
    var found = Array.prototype.slice.call(document.querySelectorAll(CLICKABLE));
    var others = document.querySelectorAll('a, div, span, li, img, svg, td, label, p'); // a : liens sans href (« Lancer ! »)
    var dialog = openDialog();
    for (var i = 0; i < others.length; i++) {
      if (hasPointerCursor(others[i]) || looksLikeButton(others[i]) || hasJqueryClick(others[i]) ||
          (dialog && dialog.contains(others[i]) && isColoredLabel(others[i]))) {
        found.push(others[i]);
      }
    }
    var usable = found.filter(function (el, i) {
      if (found.indexOf(el) !== i) return false;
      if (el.tagName === 'CANVAS' && window.stage) return false; // remplacé par ses boutons
      return reachable(el);
    });
    // Un bloc cliquable qui contient des boutons : on garde les boutons, pas le bloc.
    var kept = usable.filter(function (el) {
      return !usable.some(function (other) { return other !== el && el.contains(other); });
    });
    // La croix de fermeture en dernier : à l'ouverture, on tombe sur un vrai bouton.
    return kept.filter(function (el) { return !el.matches(DISMISS); })
      .concat(kept.filter(function (el) { return el.matches(DISMISS); }))
      .map(htmlTarget);
  }

  // ---------- Cibles du lecteur de séries (canvas) ----------
  function playerCanvas() {
    var stage = window.stage;
    return stage && stage.canvas && document.contains(stage.canvas) ? stage.canvas : null;
  }

  // Rectangle d'un objet EaselJS, en pixels du canvas.
  function stageRect(obj) {
    var b = obj.getBounds && obj.getBounds();
    if (b) {
      var p1 = obj.localToGlobal(b.x, b.y);
      var p2 = obj.localToGlobal(b.x + b.width, b.y + b.height);
      return { x1: Math.min(p1.x, p2.x), y1: Math.min(p1.y, p2.y), x2: Math.max(p1.x, p2.x), y2: Math.max(p1.y, p2.y) };
    }
    // Boutons de la barre : des formes centrées sans taille déclarée.
    var kids = (obj.children || []).filter(function (c) { return c.visible; });
    if (!kids.length) return null;
    var cx = 0;
    var cy = 0;
    kids.forEach(function (c) { cx += c.x; cy += c.y; });
    cx /= kids.length;
    cy /= kids.length;
    var a = obj.localToGlobal(0, 0);
    var c2 = obj.localToGlobal(cx * 2, cy * 2);
    return { x1: Math.min(a.x, c2.x), y1: Math.min(a.y, c2.y), x2: Math.max(a.x, c2.x), y2: Math.max(a.y, c2.y) };
  }

  function canvasTarget(canvas, obj) {
    function rect() {
      var cr = canvas.getBoundingClientRect();
      var sx = cr.width / canvas.width;
      var sy = cr.height / canvas.height;
      var r = stageRect(obj);
      if (!r) return { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };
      var left = cr.left + r.x1 * sx;
      var top = cr.top + r.y1 * sy;
      var width = (r.x2 - r.x1) * sx;
      var height = (r.y2 - r.y1) * sy;
      return { left: left, top: top, width: width, height: height, right: left + width, bottom: top + height };
    }
    return {
      key: obj,
      rect: rect,
      alive: function () {
        var r = rect();
        var dialog = openDialog();
        return isShown(obj) && r.width > 4 && !isCovered(canvas, r) && (!dialog || dialog.contains(canvas));
      },
      select: function () { if (document.activeElement) document.activeElement.blur(); },
      activate: function () {
        var r = rect();
        tap(canvas, r.left + r.width / 2, r.top + r.height / 2);
      }
    };
  }

  function isShown(obj) {
    for (var o = obj; o; o = o.parent) {
      if (!o.visible || o.alpha === 0) return false;
    }
    return obj.enabled !== false;
  }

  // Le lecteur écoute les vrais événements souris du canvas : on les simule.
  function tap(canvas, x, y) {
    var init = { clientX: x, clientY: y, bubbles: true, cancelable: true, view: window, button: 0 };
    canvas.dispatchEvent(new MouseEvent('mousedown', init));
    window.dispatchEvent(new MouseEvent('mouseup', init));
    canvas.dispatchEvent(new MouseEvent('click', init));
  }

  function canvasTargets() {
    var canvas = playerCanvas();
    var dialog = openDialog();
    if (!canvas || (dialog && !dialog.contains(canvas))) return [];
    var cr = canvas.getBoundingClientRect();
    var found = [];
    (function walk(obj) {
      if (!obj || !obj.visible || obj.alpha === 0) return;
      if (obj !== window.stage && obj.hasEventListener &&
          (obj.hasEventListener('mousedown') || obj.hasEventListener('click'))) {
        var t = canvasTarget(canvas, obj);
        var r = t.rect();
        var small = r.width * r.height < cr.width * cr.height * 0.25; // pas le fond entier
        var inside = r.right > cr.left && r.left < cr.right && r.bottom > cr.top && r.top < cr.bottom;
        if (r.width > 4 && small && inside && obj.enabled !== false && !isCovered(canvas, r)) found.push(t);
      }
      (obj.children || []).forEach(walk);
    })(window.stage);
    // Barre cachée pendant la lecture : on garde le canvas pour pouvoir l'appeler.
    if (!found.length && !isCovered(canvas)) {
      found.push({
        key: canvas,
        rect: function () { return canvas.getBoundingClientRect(); },
        alive: function () { return document.contains(canvas); },
        select: function () {},
        activate: function () {
          var r = canvas.getBoundingClientRect();
          tap(canvas, r.left + r.width / 2, r.top + r.height / 2);
        }
      });
    }
    return found;
  }


  // ---------- Sélection et repère visuel ----------
  var ring = document.createElement('div');
  ring.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;' +
    'border:5px solid #ffcc00;border-radius:8px;box-shadow:0 0 0 3px rgba(0,0,0,.6),0 0 24px #ffcc00;' +
    'display:none';
  var current = null;

  // En plein écran, seul l'élément plein écran (#playerdiv du lecteur) est affiché :
  // le cadre et le bandeau doivent y être, sinon ils deviennent invisibles.
  function overlayHost() {
    var full = document.fullscreenElement || document.webkitFullscreenElement;
    return full && full.tagName !== 'CANVAS' && full.tagName !== 'VIDEO' ? full : document.body;
  }

  function attachToScreen(el) {
    var host = overlayHost();
    if (host && el.parentNode !== host) host.appendChild(el);
  }

  function drawRing() {
    attachToScreen(ring);
    if (!current || !current.alive()) {
      ring.style.display = 'none';
      return;
    }
    var r = current.rect();
    ring.style.display = 'block';
    ring.style.left = (r.left - 8) + 'px';
    ring.style.top = (r.top - 8) + 'px';
    ring.style.width = (r.width + 6) + 'px';
    ring.style.height = (r.height + 6) + 'px';
  }

  function select(target) {
    current = target;
    if (target) {
      var r = target.rect();
      if (r.top < 0 || r.bottom > window.innerHeight) {
        window.scrollBy(0, r.top + r.height / 2 - window.innerHeight / 2);
      }
      target.select();
    }
    drawRing();
  }

  function center(r) {
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  // Le plus proche dans la direction, en pénalisant l'écart sur l'autre axe.
  function nearest(direction, from, list) {
    var a = center(from);
    var best = null;
    var bestScore = Infinity;
    for (var i = 0; i < list.length; i++) {
      var b = center(list[i].rect());
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      var main = { left: -dx, right: dx, up: -dy, down: dy }[direction];
      var side = direction === 'left' || direction === 'right' ? dy : dx;
      if (main <= 1) continue;
      var score = main + Math.abs(side) * 2.5;
      if (score < bestScore) { bestScore = score; best = list[i]; }
    }
    return best;
  }

  function onScreen(t) {
    var r = t.rect();
    return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
  }

  function sameAs(a, b) {
    return a && b && a.key === b.key;
  }

  function move(direction) {
    var inPlayer = canvasTargets();
    var list = inPlayer.concat(htmlTargets());
    var stillThere = current && list.filter(function (t) { return sameAs(t, current); })[0];
    if (!stillThere || !onScreen(stillThere)) {
      var visible = list.filter(onScreen);
      if (visible.length) return select(visible[0]);
      return scrollPage(direction);
    }
    current = stillThere;
    var notCurrent = function (t) { return !sameAs(t, current); };
    // Dans le lecteur, on reste dans le lecteur tant qu'il y a un bouton dans cette direction.
    var next = inPlayer.indexOf(stillThere) !== -1 ? nearest(direction, current.rect(), inPlayer.filter(notCurrent)) : null;
    next = next || nearest(direction, current.rect(), list.filter(notCurrent));
    if (next) return select(next);
    scrollPage(direction);
  }

  function scrollPage(direction) {
    var step = window.innerHeight * 0.4;
    if (direction === 'up') window.scrollBy(0, -step);
    if (direction === 'down') window.scrollBy(0, step);
    drawRing();
  }

  function playPause() {
    if (window.player && typeof window.player.playPause === 'function' && playerCanvas()) {
      window.player.playPause();
      return true;
    }
    var v = document.querySelector('video');
    if (!v) return false;
    if (v.paused) v.play(); else v.pause();
    return true;
  }

  // ---------- Connexion automatique ----------
  function loadCreds() {
    try { return JSON.parse(localStorage.getItem(CREDS_KEY)); } catch (e) { return null; }
  }

  function forgetCreds() {
    localStorage.removeItem(CREDS_KEY);
    sessionStorage.removeItem(TRIED_KEY);
    banner('Identifiants oubliés. Tape-les à nouveau pour les enregistrer.');
  }

  function banner(text, duration) {
    var b = document.getElementById('revision-code-tv-banner');
    if (!b) {
      b = document.createElement('div');
      b.id = 'revision-code-tv-banner';
      b.style.cssText = 'position:fixed;left:50%;bottom:48px;transform:translateX(-50%);z-index:2147483647;pointer-events:none;' +
        'background:#111;color:#fff;font:600 28px/1.3 sans-serif;padding:18px 32px;border-radius:12px;' +
        'box-shadow:0 6px 24px rgba(0,0,0,.5);max-width:80%;text-align:center';
      attachToScreen(b);
    }
    attachToScreen(b);
    b.textContent = text;
    clearTimeout(banner.timer);
    b.style.fontSize = text.length > 200 ? '18px' : '28px';
    b.style.textAlign = text.length > 200 ? 'left' : 'center';
    b.style.maxWidth = text.length > 200 ? '94%' : '80%';
    banner.timer = setTimeout(function () { b.remove(); }, duration || 6000);
  }

  function addForgetButton(form) {
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Oublier les identifiants enregistrés sur la TV';
    button.className = 'btn btn-link btn-block';
    button.addEventListener('click', function () { forgetCreds(); button.remove(); });
    form.parentNode.insertBefore(button, form.nextSibling);
  }

  function handleLoginPage() {
    var form = document.getElementById('auth-form');
    if (!form) {
      sessionStorage.removeItem(TRIED_KEY); // connecté : on réarme la connexion auto
      return;
    }
    var user = document.getElementById('auth-identifier-input');
    var pass = document.getElementById('auth-password-input');
    if (!user || !pass) return;

    form.addEventListener('submit', function () {
      if (user.value && pass.value) {
        localStorage.setItem(CREDS_KEY, JSON.stringify({ user: user.value, pass: pass.value }));
      }
    });

    var creds = loadCreds();
    if (!creds) {
      select(htmlTarget(user));
      banner('Connecte-toi une fois : tes identifiants resteront enregistrés sur la TV.');
      return;
    }
    addForgetButton(form);
    if (sessionStorage.getItem(TRIED_KEY)) {
      banner('La connexion automatique a échoué. Vérifie ton identifiant et ton mot de passe.');
      user.value = creds.user;
      select(htmlTarget(pass));
      return;
    }
    sessionStorage.setItem(TRIED_KEY, '1');
    user.value = creds.user;
    pass.value = creds.pass;
    banner('Connexion automatique…');
    var submit = form.querySelector('[type=submit]');
    if (submit) submit.click(); else form.submit();
  }

  // Retour ferme d'abord une fenêtre ouverte, au lieu de quitter la page.
  function closePopup() {
    var buttons = document.querySelectorAll(DISMISS);
    for (var i = 0; i < buttons.length; i++) {
      if (isVisible(buttons[i]) && !isCovered(buttons[i])) {
        buttons[i].click();
        current = null;
        setTimeout(function () { move('down'); }, 400);
        return true;
      }
    }
    return false;
  }

  // Touche verte : ce qui est sélectionné, pour comprendre un écran qui bloque (photo à envoyer).
  function describeSelection() {
    var el = current && current.key;
    var what = !el ? 'rien' : el.tagName ? el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
      (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '') +
      ' « ' + (el.textContent || '').trim().slice(0, 30) + ' »' : 'lecteur : ' + (el.name || 'réponse');
    var dialog = openDialog();
    var centre = [];
    for (var n = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2); n && n !== document.body && centre.length < 6; n = n.parentElement) {
      var st = getComputedStyle(n);
      centre.push(n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') +
        (typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\s+/).slice(0, 2).join('.') : '') +
        (st.position !== 'static' ? '[' + st.position + ']' : ''));
    }
    banner('v' + VERSION + ' · ' + what + ' · fenêtre : ' +
      (dialog ? dialog.tagName.toLowerCase() + '.' + String(dialog.className).trim().split(/\s+/).join('.') : 'aucune') +
      ' · centre : ' + centre.join(' < ') + ' · iframes : ' + document.querySelectorAll('iframe').length +
      ' · ' + describeLaunchButtons(), 30000);
  }

  function nodeName(n) {
    var st = getComputedStyle(n);
    return n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') +
      (typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\s+/).slice(0, 3).join('.') : '') +
      (st.position !== 'static' ? '[' + st.position + ']' : '');
  }

  // Pourquoi les « Lancer ! » ne sont pas sélectionnables : leur construction et
  // chaque test qu'ils passent ou ratent, pour corriger depuis une photo.
  function describeLaunchButtons() {
    var all = document.querySelectorAll('body *');
    var found = [];
    for (var i = 0; i < all.length && found.length < 2; i++) {
      var own = Array.prototype.some.call(all[i].childNodes, function (c) {
        return c.nodeType === 3 && /lancer/i.test(c.textContent);
      });
      var box = all[i].getBoundingClientRect();
      if (own && box.width > 0 && box.height > 0 && all[i].id !== 'revision-code-tv-banner') found.push(all[i]);
    }
    if (!found.length) return 'aucun texte « Lancer » dans la page';
    return found.map(function (el) {
      var chain = [];
      for (var n = el; n && n !== document.body && chain.length < 4; n = n.parentElement) chain.push(nodeName(n));
      var st = getComputedStyle(el);
      var r = el.getBoundingClientRect();
      var hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      var dialog = openDialog();
      return '[' + chain.join(' < ') + ' | curseur ' + st.cursor + ' | fond ' + st.backgroundColor +
        ' | ' + Math.round(r.width) + 'x' + Math.round(r.height) +
        ' | visible ' + isVisible(el) + ' | couvert ' + isCovered(el) + (hit ? ' par ' + nodeName(hit) : '') +
        ' | dans fenêtre ' + (!dialog || dialog.contains(el)) +
        ' | cliquable ' + el.matches(CLICKABLE) + '/' + looksLikeButton(el) + '/' + hasJqueryClick(el) + '/' + isColoredLabel(el) +
        ' | onclick ' + (typeof el.onclick === 'function' || (el.parentElement && typeof el.parentElement.onclick === 'function')) + ']';
    }).join(' ');
  }

  // ---------- Télécommande ----------
  function onKey(e) {
    var code = e.keyCode;
    var focused = document.activeElement;
    var typing = isTextField(focused);

    if (DIRECTIONS[code]) {
      // Dans un champ, gauche/droite déplacent le curseur du texte.
      if (typing && (code === KEYS.LEFT || code === KEYS.RIGHT)) return;
      if (focused && focused.tagName === 'SELECT' && (code === KEYS.UP || code === KEYS.DOWN)) return;
      e.preventDefault();
      e.stopPropagation();
      if (typing) focused.blur();
      move(DIRECTIONS[code]);
      return;
    }
    if (code === KEYS.ENTER) {
      if (typing) return; // l'OK valide le formulaire normalement
      if (current && current.alive()) {
        e.preventDefault();
        e.stopPropagation(); // sinon le lecteur bascule en plein écran
        current.activate();
        setTimeout(drawRing, 300);
      }
      return;
    }
    if (code === KEYS.BACK) {
      if (typing) { e.preventDefault(); focused.blur(); return; }
      if (closePopup()) { e.preventDefault(); return; }
      if (document.getElementById('auth-form')) return; // laisse la TV quitter l'appli
      e.preventDefault();
      history.back();
      return;
    }
    if (code === KEYS.PLAY_PAUSE || code === KEYS.PLAY || code === KEYS.PAUSE) {
      if (playPause()) e.preventDefault();
      return;
    }
    if (code === KEYS.RED) {
      e.preventDefault();
      forgetCreds();
    }
    if (code === KEYS.GREEN) {
      e.preventDefault();
      describeSelection();
    }
  }

  function start() {
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', drawRing, true);
    window.addEventListener('resize', drawRing);
    document.addEventListener('fullscreenchange', drawRing);
    document.addEventListener('webkitfullscreenchange', drawRing);
    // Le lecteur bouge tout seul, et une fenêtre peut recouvrir la sélection :
    // dans ce cas, on saute sur le premier bouton encore accessible.
    setInterval(function () {
      if (current && !current.alive()) {
        current = null;
        move('down');
      }
      drawRing();
    }, 300);
    handleLoginPage();
    if (!current) move('down');
    if (!document.getElementById('revision-code-tv-banner')) banner('Révision Code v' + VERSION);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
