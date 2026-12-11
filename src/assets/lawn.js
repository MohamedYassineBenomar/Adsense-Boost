// ZIP finder and "use my location" for the lawn timing site. No dependencies, no cookies.
(function () {
  'use strict';
  var forms = document.querySelectorAll('form[data-zip-finder]');
  if (!forms.length) return;

  function msg(form, text) {
    var out = form.querySelector('[data-zip-msg]');
    if (out) out.textContent = text;
  }

  function go(slug, zip) {
    window.location.href = '/' + slug + '/' + (zip ? '?zip=' + zip : '');
  }

  function byZip(form, zip) {
    msg(form, 'Looking up ' + zip + '…');
    fetch('/zip/' + zip.slice(0, 3) + '.json')
      .then(function (r) { if (!r.ok) throw new Error('none'); return r.json(); })
      .then(function (map) {
        var hit = map[zip];
        if (!hit) throw new Error('none');
        go(hit[0], zip);
      })
      .catch(function () {
        msg(form, 'No covered area within 75 miles of ' + zip + ' yet. Try the nearest larger city, or pick your state below.');
      });
  }

  function km(a, b) {
    var r = Math.PI / 180;
    var h = Math.pow(Math.sin((b[0] - a[0]) * r / 2), 2) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.pow(Math.sin((b[1] - a[1]) * r / 2), 2);
    return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function byLocation(form) {
    if (!navigator.geolocation) return msg(form, 'Your browser does not share location. Enter your ZIP code instead.');
    msg(form, 'Finding your area…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var me = [pos.coords.latitude, pos.coords.longitude];
      fetch('/zip/areas.json').then(function (r) { return r.json(); }).then(function (areas) {
        var best = null;
        areas.forEach(function (a) {
          var d = km(me, [a[1], a[2]]);
          if (!best || d < best.d) best = { slug: a[0], d: d };
        });
        if (best && best.d <= 120) go(best.slug);
        else msg(form, 'No covered area near you yet. Pick your state below.');
      });
    }, function () {
      msg(form, 'Location was not shared. Enter your ZIP code instead.');
    }, { timeout: 10000, maximumAge: 3600000 });
  }

  Array.prototype.forEach.call(forms, function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var zip = (form.querySelector('input[name="zip"]').value || '').replace(/\D/g, '');
      if (zip.length !== 5) return msg(form, 'Enter a 5-digit US ZIP code.');
      byZip(form, zip);
    });
    var loc = form.querySelector('[data-geo]');
    if (loc) loc.addEventListener('click', function () { byLocation(form); });
  });
})();

// Lawn care map: the job buttons recolour the dots and update the legend counts.
(function () {
  'use strict';
  var root = document.querySelector('[data-map-switch]');
  var map = document.querySelector('[data-map]');
  if (!root || !map) return;
  var data = { counts: [], names: [] };
  try { data = JSON.parse(document.querySelector('[data-map-counts]').textContent); } catch (e) { /* keep server colours */ }
  var label = map.querySelector('[data-map-task]');
  var buttons = root.querySelectorAll('button[data-task]');
  var dots = map.querySelectorAll('circle[data-s]');
  function show(i) {
    Array.prototype.forEach.call(dots, function (d) { d.setAttribute('data-st', d.getAttribute('data-s').charAt(i)); });
    Array.prototype.forEach.call(buttons, function (b) { b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-task')) === i)); });
    var c = data.counts[i] || {};
    if (label && data.names[i]) label.textContent = data.names[i];
    Array.prototype.forEach.call(map.querySelectorAll('[data-count]'), function (el) { el.textContent = c[el.getAttribute('data-count')] || 0; });
  }
  Array.prototype.forEach.call(buttons, function (b) {
    b.addEventListener('click', function () { show(Number(b.getAttribute('data-task'))); });
  });
  // On narrow screens the buttons scroll sideways: bring the selected one into view.
  var on = root.querySelector('button[aria-pressed="true"]');
  if (on && root.scrollWidth > root.clientWidth) root.scrollLeft = Math.max(0, on.offsetLeft - root.offsetLeft - 16);
})();

// Grass-type switch on area pages: shows the schedule for cool-season or warm-season grass.
(function () {
  'use strict';
  var root = document.querySelector('[data-grass-switch]');
  if (!root) return;
  var buttons = root.querySelectorAll('button[data-grass]');
  function show(type) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-grass-panel]'), function (p) {
      p.hidden = p.getAttribute('data-grass-panel') !== type;
    });
    Array.prototype.forEach.call(buttons, function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-grass') === type));
    });
    try { localStorage.setItem('grass', type); } catch (e) { /* storage blocked */ }
  }
  Array.prototype.forEach.call(buttons, function (b) {
    b.addEventListener('click', function () { show(b.getAttribute('data-grass')); });
  });
  var saved = null;
  try { saved = localStorage.getItem('grass'); } catch (e) { /* storage blocked */ }
  if (saved && root.querySelector('button[data-grass="' + saved + '"]')) show(saved);
})();
