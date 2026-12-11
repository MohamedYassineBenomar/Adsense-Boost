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

// "Pick your day" planner on area pages: one job, one day and one time, saved to a calendar with reminders.
(function () {
  'use strict';
  var form = document.querySelector('form[data-planner]');
  var src = document.querySelector('script[data-plan-data]');
  if (!form || !src) return;
  var data;
  try { data = JSON.parse(src.textContent); } catch (e) { return; }
  var task = form.querySelector('[data-plan-task]');
  var day = form.querySelector('[data-plan-day]');
  var time = form.querySelector('[data-plan-time]');
  var gLink = form.querySelector('[data-plan-google]');
  var iLink = form.querySelector('[data-plan-ics]');
  var city = form.getAttribute('data-city');
  var url = form.getAttribute('data-url');
  var blobUrl = null;

  function grass() {
    var on = document.querySelector('[data-grass-switch] button[aria-pressed="true"]');
    return on ? on.getAttribute('data-grass') : data.grass;
  }
  function list() { return data.plans[grass()] || []; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayIso() { var t = new Date(); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
  function addDays(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function weekday(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); }
  // The first Saturday still inside the window, counting from today or the window's first day.
  function bestDay(p) {
    var from = p.s > todayIso() ? p.s : todayIso();
    for (var d = from; d <= p.e; d = addDays(d, 1)) if (weekday(d) === 6) return d;
    return from <= p.e ? from : p.e;
  }
  // Local ("floating") date and time as YYYYMMDDTHHMMSS, plus some minutes.
  function stamp(iso, hhmm, plus) {
    var p = hhmm.split(':');
    var d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), +p[0] || 0, +p[1] || 0) + (plus || 0) * 60000);
    return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + '00';
  }
  function icsText(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function fold(line) {
    var out = [];
    while (line.length > 70) { out.push(line.slice(0, 70)); line = ' ' + line.slice(70); }
    out.push(line);
    return out.join('\r\n');
  }
  function current() { return list()[Number(task.value)] || null; }
  function update() {
    var p = current();
    if (!p || !day.value) return;
    var title = p.t + ' · ' + city;
    var details = 'Your day for ' + p.t.toLowerCase() + ' in ' + city + ' (window ' + p.l + '). Latest dates: ' + url;
    var start = stamp(day.value, time.value || '09:00', 0);
    var end = stamp(day.value, time.value || '09:00', 60);
    gLink.href = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) + '&dates=' + start + '/' + end + '&details=' + encodeURIComponent(details);
    var now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//lawn-timing//planner//EN', 'BEGIN:VEVENT',
      'UID:plan-' + start + '-' + Math.random().toString(36).slice(2) + '@lawn-timing',
      'DTSTAMP:' + now, 'DTSTART:' + start, 'DTEND:' + end,
      'SUMMARY:' + icsText(title), 'DESCRIPTION:' + icsText(details), 'URL:' + url,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText('Tomorrow: ' + title), 'TRIGGER:-P1D', 'END:VALARM',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText('In 1 hour: ' + title), 'TRIGGER:-PT1H', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    iLink.href = blobUrl;
  }
  function pick() {
    var p = current();
    if (!p) return;
    day.min = p.s > todayIso() ? p.s : todayIso();
    day.max = p.e;
    day.value = bestDay(p);
    update();
  }
  function fill() {
    var items = list();
    task.innerHTML = '';
    items.forEach(function (p, i) {
      var o = document.createElement('option');
      o.value = String(i);
      o.textContent = p.t + ' (' + p.l + ')';
      task.appendChild(o);
    });
    form.hidden = !items.length;
    if (items.length) pick();
  }
  task.addEventListener('change', pick);
  day.addEventListener('change', update);
  time.addEventListener('change', update);
  Array.prototype.forEach.call(document.querySelectorAll('[data-grass-switch] button'), function (b) {
    b.addEventListener('click', function () { setTimeout(fill, 0); });
  });
  fill();
})();
