'use strict';
/* Pencampur ekspresi pelatih: semua animasi dilapis per frame dengan bobot yang naik/turun halus.
   Urutan lapisan: diam -> ekspresi -> kedip -> mulut (viseme). */
var REACT = {
  /* kategori: [ekspresi, lama (ms), kekuatan] */
  me: {
    brilliant: [['shocked', 700], ['impressed_2', 2200]], great: [['surprised', 600], ['impressed_1', 2000]],
    best: [['happy_1', 1800]], excellent: [['happy_2', 1500]], good: [['happy_1', 1200, 0.55]],
    book: [['thinking_1', 1600, 0.7]], inaccuracy: [['unsure', 1800]], mistake: [['concerned', 2200]],
    miss: [['surprised', 600], ['disappointed', 2000]], blunder: [['shocked', 800], ['sad', 2400]]
  },
  opponent: {
    brilliant: [['shocked', 800], ['concerned', 2000]], great: [['surprised', 600], ['thinking_2', 1800]],
    best: [['thinking_1', 1500, 0.8]], excellent: [['thinking_1', 1200, 0.6]], good: [['bored', 1200, 0.5]],
    book: [['thinking_1', 1400, 0.6]], inaccuracy: [['unsure', 1500, 0.7]], mistake: [['happy_1', 1800]],
    miss: [['surprised', 600], ['happy_1', 1600]], blunder: [['surprised', 800], ['happy_2', 2200]]
  }
};

function coachMixer(rt, ab, names) {
  var keys = {};
  /* "angry_r3_v2_2", "surprised_eyes_r3 2" -> "angry", "surprised_eyes" */
  names.forEach(function (n) {
    var k = n.toLowerCase().replace(/ \d+$/, '').replace(/_r\d+(_v\d+)?(_\d+)?$/, '');
    if (!keys[k]) keys[k] = n;
  });
  /* kalau satu pelatih tidak punya ekspresi itu, pakai yang paling mirip */
  var ALT = {
    shocked: ['surprised'], surprised: ['shocked'], impressed_2: ['impressed_1', 'happy_2'], impressed_1: ['impressed_2', 'happy_1'],
    happy_1: ['happy_2', 'happy'], happy_2: ['happy_1', 'happy'], concerned: ['unsure', 'sad'], sad: ['disappointed', 'concerned'],
    disappointed: ['sad'], thinking_1: ['thinking_2', 'thinking'], thinking_2: ['thinking_1', 'thinking']
  };
  function find(expr) {
    var tries = [expr].concat(ALT[expr] || []);
    for (var i = 0; i < tries.length; i++) {
      var e = tries[i];
      if (keys[e]) return [keys[e]];
      var parts = [keys[e + '_eyes'], keys[e + '_mouth']].filter(Boolean);
      if (parts.length) return parts;
    }
    return [];
  }
  function make(n) { return new rt.LinearAnimationInstance(ab.animationByName(n), ab); }
  function ease(x) { return x * x * (3 - 2 * x); }

  function channel(fadeIn, fadeOut) {
    var list = [], level = 0, target = 0;
    function drop(l) { l.parts.forEach(function (p) { p.delete(); }); }
    return {
      show: function (parts, strength) {
        if (!parts.length) { target = 0; return; }
        var id = parts.join('|'), top = list[list.length - 1];
        if (!top || top.id !== id) list.push({ id: id, parts: parts.map(make), k: list.length ? 0 : 1 });
        if (list.length > 3) drop(list.shift());
        target = strength || 1;
      },
      hide: function () { target = 0; },
      tick: function (dt) {
        level = target > level ? Math.min(target, level + dt / fadeIn) : Math.max(target, level - dt / fadeOut);
        if (!target && !level) { list.forEach(drop); list = []; return; }
        list.forEach(function (l) {
          l.k = Math.min(1, l.k + dt / fadeIn);
          l.parts.forEach(function (p) { p.advance(dt); p.apply(ease(level) * ease(l.k)); });
        });
        while (list.length > 1 && list[list.length - 1].k === 1) drop(list.shift());
      }
    };
  }

  var base = [keys.idle_loop || keys.idle, keys.idle_eyes, keys.idle_mouth].filter(Boolean);
  var layers = base.map(make);
  var face = channel(0.3, 0.55), mouth = channel(0.07, 0.18);
  var blink = null, blinkAge = 0, nextBlink = 3, timers = [], restTimer = 0;

  function tick(dt) {
    layers.forEach(function (p) { p.advance(dt); p.apply(1); });
    face.tick(dt);
    nextBlink -= dt;
    if (nextBlink <= 0 && keys.blink && !blink) { blink = make(keys.blink); blinkAge = 0; }
    if (blink) {
      blinkAge += dt; blink.advance(dt); blink.apply(1);
      if (blinkAge > 0.4) { blink.delete(); blink = null; nextBlink = 2.5 + Math.random() * 3.5; }
    }
    mouth.tick(dt);
  }

  function stopTimers() { timers.forEach(clearTimeout); timers = []; }
  return {
    tick: tick,
    find: find,
    show: function (expr) { stopTimers(); face.show(find(expr)); timers.push(setTimeout(face.hide, 2500)); },
    react: function (cat, isMe) {
      stopTimers();
      var seq = cat && REACT[isMe ? 'me' : 'opponent'][cat];
      if (!seq) { face.hide(); return; }
      var at = 150;
      seq.forEach(function (s) {
        timers.push(setTimeout(function () { face.show(find(s[0]), s[2]); }, at));
        at += s[1];
      });
      timers.push(setTimeout(face.hide, at));
    },
    viseme: function (v) {
      var re = new RegExp('^visemes?_?' + v + '$', 'i');
      var n = names.filter(function (x) { return re.test(x); })[0];
      if (!n) return;
      if (v !== 'X') { clearTimeout(restTimer); restTimer = 0; mouth.show([n]); return; }
      mouth.show([n]);
      /* selesai bicara: mulut dikembalikan ke ekspresi */
      if (!restTimer) restTimer = setTimeout(function () { restTimer = 0; mouth.hide(); }, 350);
    },
    destroy: function () {
      stopTimers(); clearTimeout(restTimer);
      layers.forEach(function (p) { p.delete(); });
      if (blink) blink.delete();
      layers = []; blink = null;
      face.hide(); mouth.hide(); face.tick(9); mouth.tick(9);
    }
  };
}

/* Runtime resmi tingkat rendah Rive: render loop kita sendiri, tanpa bagian internal. */
var RIVE_VER = '@rive-app/canvas-advanced@2.17.3', riveRt = null;
function riveRuntime() {
  if (riveRt) return riveRt;
  var base = 'https://unpkg.com/' + RIVE_VER + '/';
  riveRt = import(base + 'canvas_advanced.mjs')
    .catch(function () { return import('https://cdn.jsdelivr.net/npm/' + RIVE_VER + '/+esm'); })
    .then(function (m) { return m.default({ locateFile: function () { return base + 'rive.wasm'; } }); });
  riveRt.catch(function () { riveRt = null; });
  return riveRt;
}
function coachFace(canvas, bytes) {
  return riveRuntime().then(function (rt) {
    return Promise.resolve(rt.load(new Uint8Array(bytes))).then(function (file) {
      var ab = file.defaultArtboard(), names = [], i;
      for (i = 0; i < ab.animationCount(); i++) names.push(ab.animationByIndex(i).name);
      var mix = coachMixer(rt, ab, names), r = rt.makeRenderer(canvas), raf = 0, last = 0, dead = false;
      function frame(t) {
        if (dead) return;
        var dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
        last = t;
        if (mix) mix.tick(dt);
        ab.advance(dt);
        /* tidak menggambar saat layarnya tersembunyi, hemat baterai */
        if (canvas.offsetParent === null) { raf = rt.requestAnimationFrame(frame); return; }
        r.clear(); r.save();
        r.align(rt.Fit.contain, rt.Alignment.center, { minX: 0, minY: 0, maxX: canvas.width, maxY: canvas.height }, ab.bounds);
        ab.draw(r); r.restore();
        raf = rt.requestAnimationFrame(frame);
      }
      raf = rt.requestAnimationFrame(frame);
      return {
        names: names, mix: mix,
        destroy: function () {
          dead = true; rt.cancelAnimationFrame(raf);
          if (mix) mix.destroy();
          try { r.delete(); ab.delete(); } catch (e) {}
        }
      };
    });
  });
}
