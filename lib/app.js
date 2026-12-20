(function () {
  'use strict';

  /* =====================================================================
     CONFIG — Semua URL, path aset, nama file suara, dan konstanta Rive
     ===================================================================== */
  var CONFIG = {
    baseUrl: 'https://vichess-assets.visora.my.id',
    paths: {
      botsAvatars: '/bots_avatars/',
      coachesAvatars: '/coaches_avatars/',
      coachesIcons: '/coaches_icons/',
      coachesGreetings: '/coaches_greetings/',
      rawPieces: '/raw/'
    },
    sounds: {
      inGameBase: '/sounds/in_game/',
      brilliant: '/sounds/matches_review/brilliant.mp3',
      files: {
        move_self: 'move-self.mp3',
        move_opponent: 'move_opponent.mp3',
        crm_capture: 'crm_capture.mp3',
        castle: 'castle.mp3',
        move_check: 'move_check.mp3',
        promote: 'promote.mp3',
        game_end: 'game_end.mp3',
        illegal: 'illegal.mp3',
        warn60: 'event-warning-60s.mp3',
        warn10: 'tenseconds.mp3'
      }
    },
    rive: {
      supported: ['levy', 'magnus', 'hikaru', 'mittens'],
      stateMachineName: 'State Machine 1',
      visemeInputName: 'viseme'
    }
  };

  var $ = function (id) { return document.getElementById(id); };
  var profile = null, guest = false, G = null;
  var PROV = 5;

  /* ---------- Manajer Audio ---------- */
  var MUTE_KEY = 'vichess.muted.v1';
  var isMuted = lsGet(MUTE_KEY) === '1';
  var audioUnlocked = false;
  var SFX = {};
  var brilliantPlayedIds = {};

  function soundUrl(key) {
    if (key === 'brilliant') return CONFIG.baseUrl + CONFIG.sounds.brilliant;
    var f = CONFIG.sounds.files[key];
    return f ? (CONFIG.baseUrl + CONFIG.sounds.inGameBase + f) : '';
  }
  function preloadAllSounds() {
    var keys = Object.keys(CONFIG.sounds.files).concat(['brilliant']);
    keys.forEach(function (k) {
      try {
        var a = new Audio();
        a.preload = 'auto';
        a.src = soundUrl(k);
        a.onerror = function () {};
        SFX[k] = a;
      } catch (e) {}
    });
  }
  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
    } catch (e) {}
  }
  document.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
  document.addEventListener('keydown', unlockAudio, { once: true, passive: true });

  function playSfx(key) {
    if (isMuted) return;
    var base = SFX[key];
    if (!base) return;
    try {
      var a = base.cloneNode(true);
      a.volume = 1;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  function playMoveSound(m, san, isSelf) {
    if (san && san.indexOf('#') >= 0) { playSfx('game_end'); return; }
    if (san && san.indexOf('+') >= 0) { playSfx('move_check'); return; }
    if (m && m.promo) { playSfx('promote'); return; }
    if (m && (m.flag === 'K' || m.flag === 'Q')) { playSfx('castle'); return; }
    if (m && m.cap) { playSfx('crm_capture'); return; }
    playSfx(isSelf ? 'move_self' : 'move_opponent');
  }
  function updateMuteIcons() {
    var path = isMuted
      ? '<path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>'
      : '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>';
    document.querySelectorAll('[data-mute]').forEach(function (b) {
      b.classList.toggle('muted', isMuted);
      b.setAttribute('aria-label', isMuted ? 'Aktifkan suara' : 'Bisukan suara');
      var s = b.querySelector('svg');
      if (s) s.innerHTML = path;
    });
  }
  document.addEventListener('click', function (e) {
    var mb = e.target.closest ? e.target.closest('[data-mute]') : null;
    if (!mb) return;
    isMuted = !isMuted;
    lsSet(MUTE_KEY, isMuted ? '1' : '0');
    updateMuteIcons();
    if (isMuted) stopCoachGreeting();
  });

  /* ---------- Daftar Pelatih + Data Rive & Viseme ---------- */
  var COACHES = [
    { id: 'david', name: 'David', file: 'David.png', say: 'Selamat datang! Ayo kita bermain sembari saya mengajari Anda strategi. Jika sudah siap, pilih warna dan kita mulai.' },
    {
  id: 'magnus', name: 'Magnus', file: 'Magnus.png',
  say: "Now’s your chance to tell people Magnus Carlsen is your chess coach.",
  rive: true,
  msPerSound: 50,
  vo: 'https://text-and-audio.chess.com/prod/released/Magnus_coach/en-US/3800c857c7898c2a98cb73c2bc5847fe828a0124b8472c6a571fccc79cb11a1f.mp3'
},
{
  id: 'hikaru', name: 'Hikaru', file: 'Hikaru.png',
  say: "Hi, I’m 5-time US Champion Hikaru Nakamura. Ready to learn some chess?",
  rive: true,
  msPerSound: 55,
  vo: CONFIG.baseUrl + '/sounds/coaches/Hikaru-1_voice.mp3'
},
    {
      id: 'mittens', name: 'Mittens', file: 'Mittens.png',
      say: "I must guide you on your chess journey. Do not click away again.",
      rive: true,
      vo: CONFIG.baseUrl + '/sounds/coaches/Mittens-3_voice.mp3',
      visemes: [[9,0],[3,60],[2,100],[1,140],[3,220],[2,290],[1,350],[5,430],[2,590],[6,660],[5,1080],[3,1150],[5,1220],[2,1360],[3,1570],[2,1640],[5,1780],[2,1990],[9,2200],[2,3020],[5,3110],[6,3320],[2,3390],[8,3530],[3,3600],[6,3810],[3,3880],[2,3950],[3,4020],[9,4370]]
    },
    {
      id: 'levy', name: 'Levy', file: 'Levy.png',
      say: '',
      rive: true,
      vo: '',
      visemes: []
    },
    { id: 'vishy', name: 'Vishy', file: 'Vishy.png', say: 'Salam! Aku Vishy. Kita akan belajar membaca pola taktik dengan tenang dan akurat.' },
    { id: 'anna', name: 'Anna', file: 'Anna.png', say: 'Hai! Aku Anna. Belajar catur itu seru, ayo kita latihan langkah terbaik bersama!' },
    { id: 'judit', name: 'Judit', file: 'Judit.png', say: 'Halo! Aku Judit. Aku suka permainan menyerang — siap mencari taktik brilian?' },
    { id: 'tania', name: 'Tania', file: 'Tania.png', say: 'Hai! Tania di sini. Mari kita analisis setiap langkahmu dan tingkatkan permainanmu!' },
    { id: 'danny', name: 'Danny', file: 'Danny.png', say: 'Selamat datang! Aku Danny, siap menemani latihan caturmu setiap hari.' },
    { id: 'ben', name: 'Ben', file: 'Ben.png', say: 'Halo! Aku Ben. Jangan takut salah, yang penting kita belajar dari setiap langkah.' },
    { id: 'botez', name: 'Botez Sisters', file: 'Botez Sisters.png', say: 'Hai! Kami Botez Sisters. Ayo main catur dengan santai tapi tetap kompetitif!' },
    { id: 'canty', name: 'Canty', file: 'Canty.png', say: 'Ayo! Canty di sini. Fokus pada prinsip pembukaan dan kendalikan pusat papan!' },
    { id: 'dante', name: 'Dante', file: 'Dante.png', say: 'Salam! Aku Dante. Mari kita pelajari cara merencanakan strategi jangka panjang.' },
    { id: 'mae', name: 'Mae', file: 'Mae.png', say: 'Hai, aku Mae! Kita akan mulai dari dasar yang kuat agar kamu makin percaya diri.' },
    { id: 'nadia', name: 'Nadia', file: 'Nadia.png', say: 'Halo! Aku Nadia. Siap berlatih taktik dan pertahanan solid hari ini?' }
  ];
  var COACH_LEVELS = [
    { id: 'baru', name: 'Baru Bermain Catur', elo: 100, depth: 1, noise: 350, rand: 0.75, q: 0 },
    { id: 'pemula', name: 'Tingkat Pemula', elo: 400, depth: 1, noise: 220, rand: 0.40, q: 0 },
    { id: 'amatir', name: 'Amatir', elo: 600, depth: 1, noise: 140, rand: 0.22, q: 0 },
    { id: 'menengah', name: 'Tingkat Menengah', elo: 900, depth: 2, noise: 70, rand: 0.08, q: 0 },
    { id: 'lanjut', name: 'Tingkat Lanjut', elo: 1300, depth: 2, noise: 15, rand: 0, q: 2 },
    { id: 'ahli', name: 'Ahli', elo: 1800, depth: 3, noise: 5, rand: 0, q: 2 },
    { id: 'master', name: 'Master', elo: 2200, depth: 3, noise: 0, rand: 0, q: 3 },
    { id: 'gm', name: 'Grandmaster', elo: 2850, depth: 3, noise: 0, rand: 0, q: 4 }
  ];
  var COACH_KEY = 'vichess.coach.v1';
  var coachSelId = lsGet(COACH_KEY) || 'david';
  var coachReturn = 'home';
  var vscLvId = 'pemula';
  var vscCol = 'w';

/* Controller Rive + Lip-sync (scan teks -> viseme, gaya tester) */
var activeRive = null, activeVo = null;
var lipToken = 0, lipTimer = 0, lipPrev = null, lipReuse = [], lipFake = null;

var LIPSYNC_ENABLED = true;
var VISEMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'X'];

var GREET_ANIM = {
  magnus: 'greetings',
  levy: 'greeting',
  mittens: 'greeting',
  hikaru: 'greeting_happy'
};

// bentuk mulut palsu (relatif ke lebar kanvas)
var MOUTH_SHAPES = {
  A: { w: 0.10, h: 0.015 }, B: { w: 0.11, h: 0.030 }, C: { w: 0.13, h: 0.050 },
  D: { w: 0.16, h: 0.085 }, E: { w: 0.09, h: 0.070 }, F: { w: 0.07, h: 0.055 },
  G: { w: 0.11, h: 0.025 }, H: { w: 0.12, h: 0.040 }, X: { w: 0.10, h: 0.010 }
};
var MOUTH_Y = 62;   // posisi Y mulut palsu (%)
var MOUTH_S = 1;    // skala mulut palsu

/* ----- teks -> urutan viseme [{v, w}] ----- */
function textToVisemes(text) {
  var s = String(text || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z\s.,!?;:\-]/g, ' ');
  var out = [], i = 0;
  function push(v, w) {
    var last = out[out.length - 1];
    if (last && last.v === v) { last.w += w * 0.6; return; }
    out.push({ v: v, w: w });
  }
  var single = {
    a: ['D', 1.5], e: ['C', 1.3], i: ['B', 1.3], o: ['E', 1.4], u: ['F', 1.3],
    p: ['A', 1], b: ['A', 1], m: ['A', 1],
    f: ['G', 1], v: ['G', 1],
    l: ['H', 1],
    w: ['F', 1], q: ['F', 1]
  };
  while (i < s.length) {
    var c = s.charAt(i), two = s.substr(i, 2);
    if (/\s/.test(c)) { push('X', 1.2); i++; continue; }
    if (/[.,!?;:]/.test(c)) { push('X', 2.5); i++; continue; }
    if (c === '-') { i++; continue; }
    if (two === 'th') { push('H', 1); i += 2; continue; }
    if (two === 'ph') { push('G', 1); i += 2; continue; }
    if (two === 'ng' || two === 'ny' || two === 'sh' || two === 'ch' || two === 'sy' || two === 'kh') { push('B', 1); i += 2; continue; }
    if (two === 'oo' || two === 'ou' || two === 'ow' || two === 'uw') { push('F', 1.5); i += 2; continue; }
    if (two === 'ee' || two === 'ie') { push('B', 1.5); i += 2; continue; }
    if (two === 'ai' || two === 'ay') { push('D', 1.3); push('B', 1); i += 2; continue; }
    if (single[c]) { push(single[c][0], single[c][1]); i++; continue; }
    push('B', 0.9); i++;
  }
  if (!out.length || out[0].v !== 'X') out.unshift({ v: 'X', w: 0.8 });
  if (out[out.length - 1].v !== 'X') out.push({ v: 'X', w: 1.5 });
  return out;
}

/* ----- mulut palsu (overlay DOM) ----- */
function fakeMouthShow(v) {
  if (!lipFake) return;
  if (v === 'X') { lipFake.classList.remove('open'); return; }
  var sh = MOUTH_SHAPES[v] || MOUTH_SHAPES.B;
  lipFake.style.top = MOUTH_Y + '%';
  lipFake.style.width = (sh.w * 100 * MOUTH_S) + '%';
  lipFake.style.height = (sh.h * 100 * MOUTH_S) + '%';
  lipFake.classList.add('open');
}
function fakeMouthHide() { if (lipFake) lipFake.classList.remove('open'); }

/* ----- tampilkan satu viseme: animasi asli -> reuse -> mulut palsu ----- */
function showViseme(inst, v) {
  if (!inst) return;
  var names = inst.animationNames || [];
  var name = 'visemes_' + v;

  if (names.indexOf(name) >= 0) {                 // layer 1: animasi visemes_* asli
    fakeMouthHide();
    try {
      if (lipPrev && lipPrev !== name) inst.stop(lipPrev);
      inst.play(name);
      lipPrev = name;
    } catch (e) {}
    return;
  }
  if (lipReuse.length) {                          // layer 2: reuse animasi mulut lain
    fakeMouthHide();
    if (v === 'X') {
      try { if (lipPrev) inst.stop(lipPrev); } catch (e) {}
      lipPrev = null;
      return;
    }
    var pick = lipReuse[v.charCodeAt(0) % lipReuse.length];
    try {
      if (lipPrev && lipPrev !== pick) inst.stop(lipPrev);
      inst.play(pick);
      lipPrev = pick;
    } catch (e) {}
    return;
  }
  fakeMouthShow(v);                               // layer 3: mulut palsu
}

/* ----- jalankan urutan viseme (setTimeout per langkah = msPer x bobot) ----- */
function runLipSync(coach, inst, container) {
  if (!LIPSYNC_ENABLED || !coach.msPerSound || !coach.say) return;
  var names = inst.animationNames || [];
  lipReuse = names.filter(function (n) {
    return /mouth|talk|speak|lip|mimic|speech/i.test(n) && !/^visemes_/.test(n);
  });
  // siapkan mulut palsu kalau tidak ada animasi visemes_* sama sekali
  var haveViseme = VISEMES.some(function (v) { return names.indexOf('visemes_' + v) >= 0; });
  if (!haveViseme && !lipReuse.length) {
    lipFake = document.createElement('div');
    lipFake.className = 'fakemouth';
    container.appendChild(lipFake);
  }
  var seq = textToVisemes(coach.say);
  var token = ++lipToken, base = coach.msPerSound, idx = 0;
  console.log('[Lip]', coach.id, seq.map(function (x) { return x.v; }).join(''),
    haveViseme ? '(visemes_*)' : lipReuse.length ? '(reuse)' : '(mulut palsu)');

  function step() {
    if (token !== lipToken || activeRive !== inst) return;
    if (idx >= seq.length) { showViseme(inst, 'X'); return; }
    var st = seq[idx++];
    showViseme(inst, st.v);
    lipTimer = setTimeout(step, Math.round(base * st.w));
  }
  step();
}

function stopCoachGreeting() {
  lipToken++;
  if (lipTimer) { clearTimeout(lipTimer); lipTimer = 0; }
  lipPrev = null; lipReuse = []; lipFake = null;
  if (activeVo) { try { activeVo.pause(); activeVo.src = ''; } catch (e) {} activeVo = null; }
  if (activeRive) { try { activeRive.cleanup(); } catch (e) {} activeRive = null; }
}

function coachById(id) { return COACHES.filter(function (c) { return c.id === id; })[0] || COACHES[0]; }
function coachImgUrl(c) { return CONFIG.baseUrl + CONFIG.paths.coachesAvatars + encodeURIComponent(c.file); }
function coachIconUrl(c) { return CONFIG.baseUrl + CONFIG.paths.coachesIcons + encodeURIComponent(c.file); }
function coachRivUrl(c) { return CONFIG.baseUrl + CONFIG.paths.coachesGreetings + 'coach_' + c.id.toLowerCase() + '_greeting.riv'; }

function syncCoachUI() {
  var c = coachById(coachSelId);
  var av = $('ngCoachAv');
  if (av) { av.src = coachIconUrl(c); av.alt = c.name; }
}

function pickGreetAnim(coach, names) {
  var want = GREET_ANIM[coach.id.toLowerCase()];
  if (want && names.indexOf(want) >= 0) return want;
  for (var i = 0; i < names.length; i++) {
    if (/^greeting/i.test(names[i])) return names[i];
  }
  return null;
}

function playCoachRive(coach, container) {
  stopCoachGreeting();
  var fallback = function () {
    container.innerHTML = '<img src="' + coachImgUrl(coach) + '" alt="' + esc(coach.name) + '">';
  };
  var useRive = coach.rive && CONFIG.rive.supported.indexOf(coach.id.toLowerCase()) >= 0 && window.rive && window.rive.Rive;
  if (!useRive) { fallback(); return; }

  var canvas = document.createElement('canvas');
  canvas.width = 392; canvas.height = 392;
  container.innerHTML = '';
  container.appendChild(canvas);

  var inst = null, greetName = null;

  try {
    inst = activeRive = new window.rive.Rive({
      src: coachRivUrl(coach),
      canvas: canvas,
      autoplay: false,

      // animasi viseme boleh loop; yang dihentikan hanya animasi sapaan
      onLoop: function (ev) {
        if (activeRive !== inst) return;
        var d = ev && ev.data, nm = d && (d.animation || d);
        if (greetName && nm === greetName) { try { inst.stop(greetName); } catch (e) {} }
      },

      onLoad: function () {
        if (activeRive !== inst) return;
        try { inst.resizeDrawingSurfaceToCanvas(); } catch (e) {}

        var names = inst.animationNames || [];
        var anim = pickGreetAnim(coach, names);
        if (!anim) {
          console.error('[Rive] animasi sapaan tidak ditemukan untuk', coach.id, names);
          stopCoachGreeting();
          fallback();
          return;
        }
        greetName = anim;
        inst.play(anim);
        console.log('[Rive]', coach.id, 'play animasi:', anim);

        startCoachVo(coach);
        runLipSync(coach, inst, container);
      },

      onLoadError: function (err) {
        console.error('[Rive] gagal load', coachRivUrl(coach), err);
        stopCoachGreeting();
        fallback();
      }
    });
  } catch (e) {
    console.error('[Rive] constructor error', e);
    fallback();
  }
}

function startCoachVo(coach) {
  if (!coach.vo || isMuted) return;
  if (activeVo) { try { activeVo.pause(); } catch (e) {} }
  try {
    var audio = new Audio(coach.vo);
    activeVo = audio;
    audio.onerror = function () {};
    var p = audio.play();
    if (p && p.catch) p.catch(function () {});
  } catch (e) {}
}

  function openCoachScreen(from) {
    coachReturn = from || 'home';
    renderCoachScreen();
    show('coach');
  }
  function renderCoachScreen() {
    var cur = coachById(coachSelId);
    $('chMsg').textContent = cur.say || (cur.name + ' (sapaan segera hadir)');
    $('chMsg').hidden = !cur.say;
    playCoachRive(cur, $('chAv'));
    $('coachGrid').innerHTML = COACHES.map(function (c) {
      return '<button class="ccard' + (c.id === coachSelId ? ' on' : '') + '" data-cid="' + c.id + '">' +
        '<div class="ccard-img"><img src="' + coachImgUrl(c) + '" alt="' + esc(c.name) + '" loading="lazy"></div>' +
        '<b>' + esc(c.name) + '</b></button>';
    }).join('');
    $('coachGrid').querySelectorAll('[data-cid]').forEach(function (b) {
      b.onclick = function () {
        coachSelId = b.dataset.cid;
        renderCoachScreen();
      };
    });
  }
  $('chBack').onclick = function () { stopCoachGreeting(); show(coachReturn === 'settings' ? 'settings' : 'home'); };
  $('chSaveBtn').onclick = function () {
    stopCoachGreeting();
    lsSet(coachKey(), coachSelId);
    syncCoachUI();
    toast('Pelatih dipilih: ' + coachById(coachSelId).name);
    show(coachReturn === 'settings' ? 'settings' : coachReturn === 'vscoach' ? 'vscoach' : 'home');
    if (coachReturn === 'vscoach') renderVsCoach();
  };

  /* Pop-up & Layar Bermain vs Pelatih */
  function openCoachPop() { $('cpop').hidden = false; $('cpopStart').focus(); }
  function closeCoachPop() { $('cpop').hidden = true; }
  $('cpopX').onclick = $('cpopBack').onclick = closeCoachPop;
  $('cpopStart').onclick = function () { closeCoachPop(); openVsCoach(); };
  $('ngCoach').onclick = openCoachPop;

  function openVsCoach() {
    renderVsCoach();
    show('vscoach');
  }
  function renderVsCoach() {
    var c = coachById(coachSelId);
    var url = coachImgUrl(c);
    $('vscHdrAv').src = coachIconUrl(c);
    $('vscAv').innerHTML = '<img class="avsvg" src="' + url + '" alt="' + esc(c.name) + '">';
    $('vscMsg').textContent = c.say || ('Halo, aku ' + c.name + '!');

    var mb = fromFEN(START_FEN).board, h = '', r, f, p;
    for (r = 0; r < 4; r++) {
      for (f = 0; f < 8; f++) {
        p = mb[r * 8 + f];
        h += '<div class="sq ' + (((r + f) & 1) ? 'd' : 'l') + '">' + (p ? pcSvg(p) : '') + '</div>';
      }
    }
    $('vscMiniBoard').innerHTML = h;

    var curLv = COACH_LEVELS.filter(function (l) { return l.id === vscLvId; })[0] || COACH_LEVELS[0];
    $('vscCurLvName').textContent = curLv.name;
    $('vscLvList').innerHTML = COACH_LEVELS.map(function (l) {
      return '<button class="vsc-lv-btn' + (l.id === vscLvId ? ' on' : '') + '" data-lv="' + l.id + '">' +
        '<b>' + esc(l.name) + '</b><span>(' + l.elo + ')</span></button>';
    }).join('');
    $('vscLvList').querySelectorAll('[data-lv]').forEach(function (b) {
      b.onclick = function () { vscLvId = b.dataset.lv; renderVsCoach(); };
    });

    document.querySelectorAll('#vscCols .cb').forEach(function (x) {
      var on = x.dataset.c === vscCol;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', String(on));
    });
  }
  $('vscBack').onclick = function () { show('new'); };
  $('vscChangeCoach').onclick = function () { openCoachScreen('vscoach'); };
  $('vscCols').addEventListener('click', function (e) {
    var k = e.target.closest ? e.target.closest('.cb') : null;
    if (k) { vscCol = k.dataset.c; renderVsCoach(); }
  });
  $('vscPlayBtn').onclick = function () {
    var c = coachById(coachSelId);
    var lv = COACH_LEVELS.filter(function (l) { return l.id === vscLvId; })[0] || COACH_LEVELS[0];
    var coachBot = {
      id: 'coach_' + c.id + '_' + lv.id,
      name: 'Pelatih ' + c.name,
      elo: lv.elo,
      depth: lv.depth,
      noise: lv.noise,
      rand: lv.rand,
      q: lv.q,
      coachUrl: coachImgUrl(c)
    };
    startGame({ mode: 'bot', lv: coachBot, you: vscCol === 'r' ? null : vscCol });
  };

  /* ---------- daftar bot ---------- */
  var CATS = [
    { id: 'pemula', name: 'Pemula' }, { id: 'menengah', name: 'Menengah' },
    { id: 'lanjutan', name: 'Lanjutan' }, { id: 'master', name: 'Pemain papan atas' },
    { id: 'kreator', name: 'Kreator' }, { id: 'mesin', name: 'Mesin' }
  ];
  function B(id, name, elo, cat, say, depth, noise, rand, q, av) {
    return { id: id, name: name, elo: elo, cat: cat, flag: '🇮🇩', say: say, depth: depth, noise: noise, rand: rand, q: q, av: av };
  }
  function ext(b, p) { for (var k in p) b[k] = p[k]; return b; }
  var BOTS = [
    ext(B('clown', 'The Clown', 300, 'pemula', 'Honk honk! Siap-siap tertawa!', 1, 300, 0.6, 0, {}), { file: 'The_Clown', flag: '', norate: true }),
    B('bima', 'Bima', 400, 'pemula', 'Hai, aku Bima! Ayo main!', 1, 220, 0.40, 0, {}),
    B('sari', 'Sari', 500, 'pemula', 'Halo, aku Sari. Semoga beruntung!', 1, 180, 0.30, 0, {}),
    B('dito', 'Dito', 600, 'pemula', 'Aku Dito. Jangan terburu-buru ya.', 1, 140, 0.22, 0, {}),
    B('lina', 'Lina', 700, 'pemula', 'Hai, aku Lina! Siap bermain?', 1, 110, 0.12, 0, {}),
    B('raka', 'Raka', 800, 'pemula', 'Aku Raka. Ayo seru-seruan!', 1, 80, 0.05, 0, {}),
    B('nia', 'Nia', 900, 'menengah', 'Aku Nia. Aku mulai paham taktik, lho.', 2, 70, 0.08, 0, {}),
    { id: 'prabowo', name: 'Prabowo S.', avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Prabowo.png', elo: 875, cat: 'menengah', flag: '🇮🇩', say: 'HEYYYY ANTEK-ANTEK ASINGG!!', depth: 2, noise: 80, rand: 0.08, q: 0 },
    B('joko', 'Joko', 1000, 'menengah', 'Joko di sini. Awas jebakanku!', 2, 30, 0, 1, {}),
    B('maya', 'Maya', 1100, 'menengah', 'Aku Maya. Pikirkan langkahmu baik-baik.', 2, 15, 0, 1, {}),
    B('andi', 'Andi', 1200, 'menengah', 'Andi siap. Mari bermain serius.', 2, 10, 0, 2, {}),
    B('putri', 'Putri', 1300, 'menengah', 'Aku Putri. Jangan remehkan aku.', 2, 0, 0, 3, {}),
    B('rafi', 'Rafi', 1400, 'lanjutan', 'Aku Rafi. Aku sudah berpengalaman.', 3, 0, 0, 2, {}),
    B('zahra', 'Zahra', 1500, 'lanjutan', 'Zahra di sini. Bersiaplah menghadapi taktikku.', 3, 0, 0, 4, {}),
    ext(B('turk', 'Turk', 1600, 'lanjutan', 'Aku Turk, sang automaton catur. Mari bermain.', 3, 0, 0, 6, {}), { file: 'Turk', flag: '🇹🇷', norate: true }),
    { id: 'fischer', name: 'Robert James Fischer', file: 'Bobby', elo: 2785, cat: 'master', engine: 'sf', sfElo: 2785, flag: '🇺🇸', sub: 'Grandmaster · mesin dibatasi',
      say: 'Aku percaya pada langkah yang bagus. Ayo bermain!' },
    { id: 'volen', name: 'Volen Dyulgerov', file: 'Witty', elo: 2100, cat: 'lanjutan', engine: 'sf', sfElo: 2100, flag: '🇧🇬', sub: 'Master · mesin dibatasi',
      say: 'Siap menghadapi gaya bermain yang unik dan penuh kejutan?' },
    { id: 'hikaru', name: 'Hikaru', file: 'Hikaru', elo: 2800, cat: 'master', engine: 'sf', sfElo: 2800, flag: '🇺🇸', sub: 'Grandmaster · mesin dibatasi',
      say: 'Hikaru di sini. Cepat dan tajam, siap?' },
    { id: 'magnus', name: 'Magnus Carlsen', file: 'Magnus_Carlsen', elo: 2850, cat: 'master', engine: 'sf', sfElo: 2850, flag: '🇳🇴', sub: 'Grandmaster · mesin dibatasi',
      say: 'Magnus Carlsen. Tunjukkan permainan terbaikmu.' },
    { id: 'mikhail-tal', name: 'Mikhail Tal', avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Mikhail.png', elo: 2705, cat: 'master', engine: 'sf', sfElo: 2705, flag: '', sub: 'Pemain papan atas · mesin dibatasi',
      say: 'There are two types of sacrifices: correct ones, and mine.' },
    { id: 'garry-kasparov', name: 'Garry Kasparov', avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Garry.png', elo: 2851, cat: 'master', engine: 'sf', sfElo: 2851, flag: '', sub: 'Pemain papan atas · mesin dibatasi',
      say: 'To become good at anything you have to know how to apply basic principles. To become great at it, you have to know when to violate those principles.' },
    { id: 'gotham-chess', name: 'Gotham Chess', avatarUrl: 'https://vichess-assets.visora.my.id/bots_avatars/Levy.png', elo: 2500, cat: 'kreator', engine: 'sf', sfElo: 2500, flag: '🇺🇸', sub: 'Kreator · mesin dibatasi',
      say: "I'm just a chill guy who can improve your chess game. Pick me!" },
    { id: 'stockfish', name: 'Stockfish 19', file: 'Stockfish-25', elo: 3400, cat: 'mesin', engine: 'sf', flag: '', level: 25, sub: 'Level 25 · NNUE',
      say: 'Stockfish 19 NNUE, level 25. Semoga berhasil!' }
  ];
  var LV = BOTS.filter(function (b) { return b.engine !== 'sf' && !b.norate; });

  /* ---------- avatar bot & mahkota ---------- */
  var AVURL = CONFIG.baseUrl + CONFIG.paths.botsAvatars;
  function avatarSvg(b) {
    var customUrl = b && (b.avatarUrl || b.coachUrl);
    if (customUrl) return '<img class="avsvg" src="' + esc(customUrl) + '" alt="' + esc(b.name) + '" draggable="false">';
    return '<img class="avsvg" src="' + AVURL + encodeURIComponent(b.file || b.name) + '.png" alt="' + esc(b.name) + '" draggable="false">';
  }
  function crownIcons(n) {
    var s = '', i;
    for (i = 0; i < n; i++) s += '<svg viewBox="0 0 60 50" fill="#f5c32c" stroke="#f5c32c" stroke-width="3" stroke-linejoin="round" aria-hidden="true"><use href="#crown"/></svg>';
    return s;
  }

  var SF = window.ViChessStockfish;
  var sfLoad = SF.load, sfAbort = SF.abort, sfBest = SF.best;
  var REASON = {
    mat: 'Skakmat', pat: 'Pat (tidak ada langkah sah)', material: 'Bidak tidak cukup untuk skakmat',
    '50': 'Aturan 50 langkah', ulang: 'Posisi berulang tiga kali', waktu: 'Waktu habis',
    menyerah: 'Menyerah', sepakat: 'Remis atas kesepakatan'
  };

  /* ---------- util ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function initial(n) { return (n || '?').trim().charAt(0).toUpperCase() || '?'; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function saveProfile() { if (guest || !profile || !VC.ok()) return; VC.saveCrowns(profile.crowns || {}); }
  function avInner(p) { return p && p.avatar ? '<img src="' + esc(p.avatar) + '" alt="">' : esc(initial(p ? p.name : '?')); }
  function fmtElo(p, gamesBefore) { var g = gamesBefore === undefined ? p.games : gamesBefore; return p.elo + (g < PROV ? '?' : ''); }
  function newProfile(email, name) { return { email: email, name: name, elo: 800, games: 0, w: 0, d: 0, l: 0, crowns: {} }; }
  var toastT = null;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, Math.max(2200, String(msg).length * 55));
  }

  /* Bidak Default dari /raw/color_piece_{warna}_{bidak}.svg */
  var PIECE_NAMES = { p: 'pawn', r: 'rook', n: 'knight', b: 'bishop', q: 'queen', k: 'king' };
  function pcSvg(ch) {
    var w = isW(ch), t = ch.toLowerCase();
    if (S.pcs === 'std') {
      var color = w ? 'white' : 'black';
      var url = CONFIG.baseUrl + CONFIG.paths.rawPieces + 'color_piece_' + color + '_' + PIECE_NAMES[t] + '.svg';
      return '<img class="pc ' + (w ? 'w' : 'b') + '" src="' + url + '" alt="" draggable="false">';
    }
    if (S.pcs === 'wood') {
      var side = w ? 'white_piece' : 'black_piece';
      var code = (w ? 'w' : 'b') + t;
      var woodUrl = CONFIG.baseUrl + '/raw/customable/in_game/piece/wood_texture/' + side + '/' + code + '.png';
      return '<img class="pc ' + (w ? 'w' : 'b') + '" src="' + woodUrl + '" alt="" draggable="false">';
    }
    return '<svg class="pc ' + (w ? 'w' : 'b') + '" viewBox="0 0 100 100" aria-hidden="true"><use href="#p-' + t + '"/></svg>';
  }

  /* ---------- layar & lembar ---------- */
  var SCREENS = ['welcome', 'email', 'coach', 'home', 'new', 'bot', 'vscoach', 'game', 'more', 'settings', 'splay', 'slive', 'corak', 'review', 'revplay', 'result'];
  function show(n) {
    if (n !== 'coach') stopCoachGreeting();
    SCREENS.forEach(function (s) { $('s-' + s).hidden = (s !== n); });
    /* FIX: navbar dirender DULU, lalu renderHome dibungkus try/catch
       supaya error di riwayat/dll tidak bisa membuat navbar hilang. */
    if (n === 'home') {
      renderNav('navHome', 'home');
      try { renderHome(); } catch (e) { console.error('renderHome', e); }
    }
    if (n === 'new') syncCoachUI();
    if (n === 'more') { renderNav('navMore', 'more'); try { renderMore(); } catch (e) { console.error('renderMore', e); } }
    if (n === 'settings') renderSettings();
    if (n === 'splay') renderSplay();
    if (n === 'slive') renderSlive();
    if (n === 'corak') renderCorak();
  }
  var sheetClose = null, sheetLock = false;
  function openSheet(html, opts) {
    opts = opts || {};
    $('sheetBody').innerHTML = html;
    $('sheet').hidden = false;
    sheetClose = opts.onClose || null; sheetLock = !!opts.lock;
    if (opts.bind) opts.bind($('sheetBody'));
  }
  function closeSheet() {
    $('sheet').hidden = true;
    var c = sheetClose; sheetClose = null; sheetLock = false;
    if (c) c();
  }
  $('sheetBack').addEventListener('click', function () { if (!sheetLock) closeSheet(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheet').hidden && !sheetLock) closeSheet(); });
  function confirmSheet(title, text, okLabel, onOk) {
    openSheet('<h3>' + esc(title) + '</h3><p class="sub">' + esc(text) + '</p><div class="btns"><div class="row2"><button class="btn ghost" data-a="no">Batal</button><button class="btn" data-a="ok">' + esc(okLabel) + '</button></div></div>', {
      bind: function (root) {
        root.querySelector('[data-a="no"]').onclick = closeSheet;
        root.querySelector('[data-a="ok"]').onclick = function () { closeSheet(); onOk(); };
      }
    });
  }

  /* ---------- masuk ---------- */
  function enterHome() { loadCoach(); syncCoachUI(); show('home'); }
  var authMode = 'login';
  function setMode(m) {
    authMode = m;
    $('nameWrap').hidden = (m !== 'signup');
    $('emTitle').textContent = m === 'signup' ? 'Daftar' : 'Masuk';
    $('emSubmit').textContent = m === 'signup' ? 'Daftar' : 'Masuk';
    $('modeTog').textContent = m === 'signup' ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar';
    $('inPass').autocomplete = m === 'signup' ? 'new-password' : 'current-password';
    $('emailErr').textContent = '';
  }
  $('btnLogin').onclick = function () { setMode('login'); show('email'); };
  $('btnEmail').onclick = function () { setMode('signup'); show('email'); };
  $('modeTog').onclick = function () { setMode(authMode === 'login' ? 'signup' : 'login'); };
  $('emBack').onclick = function () { show('welcome'); };
  $('btnGuest').onclick = function () { guest = true; profile = newProfile('', 'Tamu'); enterHome(); };
  $('pwTog').onclick = function () {
    var i = $('inPass'), sh = i.type === 'password';
    i.type = sh ? 'text' : 'password'; $('pwTog').textContent = sh ? 'Sembunyi' : 'Lihat';
  };
  $('emailForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var em = $('inEmail').value.trim().toLowerCase(), nm = $('inName').value.trim().slice(0, 18), pw = $('inPass').value;
    var err = $('emailErr'), btn = $('emSubmit');
    var isSignup = (authMode === 'signup');
    if (!VC.ok()) { err.textContent = 'Server belum terhubung. Kamu tetap bisa bermain sebagai Tamu.'; return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { err.textContent = 'Masukkan alamat email yang valid.'; return; }
    if (pw.length < 8) { err.textContent = 'Kata sandi minimal 8 karakter.'; return; }
    if (isSignup && !nm) { err.textContent = 'Isi nama pemain.'; return; }
    btn.disabled = true; err.textContent = '';
    var job = isSignup
      ? VC.signUp(em, pw, nm).then(function (r) { if (r.needsConfirm) { toast('Cek email untuk konfirmasi, lalu masuk.'); setMode('login'); return false; } return true; })
      : VC.signIn(em, pw).then(function () { return true; });
    job.then(function (go) {
      if (!go) return;
      return VC.getProfile().then(function (p) {
        guest = false; profile = p; $('inPass').value = '';
        if (isSignup) { loadCoach(); openCoachScreen('home'); }
        else enterHome();
      });
    }).catch(function (ex) { err.textContent = VC.errText(ex); }).then(function () { btn.disabled = false; });
  });

  /* ---------- beranda ---------- */
  function renderHome() {
    $('hAvatar').innerHTML = avInner(profile);
    $('rEloVal').textContent = fmtElo(profile);
    $('heroCard').innerHTML = '<span class="av">' + avInner(profile) + '</span><span class="hi"><span class="hn">' + chip(profile) + esc(profile.name) + '</span><span class="hs">' +
      (guest ? 'Tamu · rating tidak disimpan' : profile.games + ' main · ' + profile.w + 'M ' + profile.d + 'S ' + profile.l + 'K') + '</span></span>' +
      '<span class="hr"><b>' + fmtElo(profile) + '</b><span>Elo Cepat</span></span>';
    /* FIX: riwayat diamankan supaya error data lama tidak merusak beranda */
    try { renderHistory(); } catch (e) {
      console.error('renderHistory', e);
      var hb = $('histBox');
      if (hb) hb.innerHTML = '<div class="h-empty">Riwayat gagal dimuat.</div>';
    }
  }
  function chip(p) { return p && p.title ? '<span class="ttlchip t-' + esc(p.title) + '">' + esc(p.title) + '</span>' : ''; }
  function soon() { toast('Segera hadir di versi berikutnya.'); }
  $('cardPuzzle').onclick = soon;
  $('friendsAll').onclick = function () { toast('Fitur teman datang di versi berikutnya.'); };
  function openProfile() {
    openSheet(
      '<div class="ph"><span class="av lg">' + avInner(profile) + '</span><div><h3>' + chip(profile) + esc(profile.name) + '</h3><p class="muted">' + (guest ? 'Tamu · rating tidak disimpan' : esc(profile.email)) + '</p></div></div>' +
      '<div class="stats"><div><b>' + fmtElo(profile) + '</b><span>Elo Cepat</span></div><div><b>' + profile.games + '</b><span>Pertandingan</span></div><div><b>' + profile.w + '/' + profile.d + '/' + profile.l + '</b><span>Menang/Seri/Kalah</span></div></div>' +
      '<p class="hint">Tanda ? hilang setelah ' + PROV + ' pertandingan. ' + (guest ? 'Masuk dengan akun agar rating tersimpan.' : 'Rating dihitung dan disimpan oleh server.') + '</p>' +
      '<div class="btns">' + (guest ? '' : '<input type="file" id="picIn" accept="image/*" hidden><button class="btn ghost" data-a="pic">Ganti foto profil</button>') +
      '<button class="btn ghost" data-a="out">' + (guest ? 'Kembali ke awal' : 'Keluar') + '</button></div>',
      {
        bind: function (root) {
          root.querySelector('[data-a="out"]').onclick = function () { closeSheet(); VC.signOut(); profile = null; guest = false; show('welcome'); };
          var pic = root.querySelector('[data-a="pic"]'), inp = root.querySelector('#picIn');
          if (pic) {
            pic.onclick = function () { inp.click(); };
            inp.onchange = function () {
              var f = inp.files && inp.files[0]; if (!f) return;
              pic.disabled = true; pic.textContent = 'Mengunggah…';
              VC.uploadAvatar(f).then(function (url) {
                profile.avatar = url; toast('Foto profil diperbarui.'); closeSheet(); renderHome(); openProfile();
              }).catch(function (ex) { toast(VC.errText(ex)); pic.disabled = false; pic.textContent = 'Ganti foto profil'; });
            };
          }
        }
      }
    );
  }
  function openLeaderboard() {
    if (guest || !VC.ok()) { toast('Masuk dengan akun untuk melihat peringkat.'); return; }
    var close = function (root) { root.querySelector('[data-a="ok"]').onclick = closeSheet; };
    openSheet('<h3>Peringkat</h3><p class="sub">Memuat…</p><div class="btns"><button class="btn ghost" data-a="ok">Tutup</button></div>', { bind: close });
    VC.leaderboard(20).then(function (rows) {
      if ($('sheet').hidden) return;
      $('sheetBody').innerHTML = '<h3>Peringkat</h3><div class="lb">' + rows.map(function (r, i) {
        var pp = { name: r.name, avatar: r.avatar_url, title: r.title, elo: r.elo, games: r.games };
        return '<div class="lbr' + (profile && r.id === profile.id ? ' me' : '') + '"><span class="rk">' + (i + 1) + '</span><span class="av">' + avInner(pp) + '</span><span class="nm">' + chip(pp) + esc(r.name) + '</span><b>' + fmtElo(pp) + '</b></div>';
      }).join('') + '</div><div class="btns"><button class="btn ghost" data-a="ok">Tutup</button></div>';
      close($('sheetBody'));
    }, function (e) { toast(VC.errText(e)); closeSheet(); });
  }
  $('hAvatarBtn').onclick = openProfile;
  $('heroCard').onclick = openProfile;
  $('ratingAll').onclick = openLeaderboard;
  $('btnPlay').onclick = function () { show('new'); };

  /* ---------- pengaturan tersimpan ---------- */
  var SET_KEY = 'vichess.settings.v1';
  var SDEF = { premove: 'multi', hideRating: false, confirm: false, autoQueen: false, tSound: true, tHaptic: true, showLegal: false, hlLast: true, anim: 'dyn', haptic: false, allow: 'all', board: 'green', pcs: 'std', bg: 'def', snd: 'off', cMin: null, cMax: null, oMin: null, oMax: null };
  var S = (function () {
    var o = {}, r = {}, k;
    try { o = JSON.parse(lsGet(SET_KEY) || '{}') || {}; } catch (e) { o = {}; }
    for (k in SDEF) r[k] = (k in o) ? o[k] : SDEF[k];
    return r;
  })();
  function saveSet() { lsSet(SET_KEY, JSON.stringify(S)); }
  var AC = null;
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

  /* ---------- navigasi bawah ---------- */
  var NAVI = [
    ['home', 'Rumah', '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
    ['puzzle', 'Teka-Teki', '<path d="M9 3h3v2a1.5 1.5 0 0 0 3 0V3h4v5h-2a1.5 1.5 0 0 0 0 3h2v5h-5v-2a1.5 1.5 0 0 0-3 0v2H5v-5h2a1.5 1.5 0 0 0 0-3H5V3z"/>'],
    ['learn', 'Belajar', '<path d="M12 4L1 9l11 5 9-4.1V15h2V9z"/><path d="M5 12.5v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4l-7 3.2z"/>'],
    ['watch', 'Tonton', '<path d="M5 4h4l1 6H4zM15 4h4l1 6h-6z"/><circle cx="7" cy="16" r="4"/><circle cx="17" cy="16" r="4"/><rect x="10" y="9" width="4" height="5"/>'],
    ['more', 'Selengkapnya', '<rect x="3" y="5" width="18" height="3" rx="1.5"/><rect x="3" y="10.5" width="18" height="3" rx="1.5"/><rect x="3" y="16" width="18" height="3" rx="1.5"/>']
  ];
  function renderNav(id, active) {
    var box = $(id);
    box.innerHTML = '<nav class="nav" aria-label="Menu utama">' + NAVI.map(function (n) {
      return '<button' + (n[0] === active ? ' class="on"' : '') + ' data-nav="' + n[0] + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + n[2] + '</svg>' + n[1] + '</button>';
    }).join('') + '</nav>';
    box.querySelectorAll('[data-nav]').forEach(function (b) {
      b.onclick = function () {
        var n = b.dataset.nav;
        if (n === 'home' || n === 'more') { if (n !== active) show(n); } else soon();
      };
    });
  }

  function logout() {
    confirmSheet('Keluar?', guest ? 'Kamu akan kembali ke layar awal.' : 'Kamu akan keluar dari akun ini di perangkat ini.', 'Keluar', function () {
      VC.signOut(); profile = null; guest = false; show('welcome');
    });
  }
  function pickSheet(title, sub, opts, cur, onPick) {
    openSheet('<h3>' + esc(title) + '</h3>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') +
      '<div class="btns pick">' + opts.map(function (o, i) {
        return '<button class="opt c' + (o[0] === cur ? ' on' : '') + '" data-i="' + i + '">' + esc(o[1]) + '</button>';
      }).join('') + '</div>', {
      bind: function (root) {
        root.querySelectorAll('[data-i]').forEach(function (b) {
          b.onclick = function () { closeSheet(); onPick(opts[+b.dataset.i][0]); };
        });
      }
    });
  }
  function infoSheet(title, text) {
    openSheet('<h3>' + esc(title) + '</h3><p class="sub">' + esc(text) + '</p><div class="btns"><button class="btn" data-a="ok">Mengerti</button></div>',
      { bind: function (root) { root.querySelector('[data-a="ok"]').onclick = closeSheet; } });
  }
  var CHEV = '<svg class="ch" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- Selengkapnya ---------- */
  var I = {
    cal: '<svg viewBox="0 0 40 40"><rect x="4" y="7" width="32" height="29" rx="4" fill="#81b64c"/><rect x="4" y="7" width="32" height="7" rx="3" fill="#5b8a2f"/><rect x="10" y="3" width="3" height="7" rx="1.5" fill="#e9e8e4"/><rect x="27" y="3" width="3" height="7" rx="1.5" fill="#e9e8e4"/><text x="20" y="31" text-anchor="middle" font-size="13" font-weight="900" fill="#fff" font-family="Nunito,sans-serif">2026</text></svg>',
    gem: '<svg viewBox="0 0 40 40"><path d="M10 8h20l7 9-17 20L3 17z" fill="#37b4ec"/><path d="M3 17h34L20 37z" fill="#1e8fd0"/><path d="M10 8l5 9h10l5-9" fill="#8fdcf8"/></svg>',
    bars: '<svg viewBox="0 0 40 40"><rect x="4" y="22" width="9" height="14" rx="1.5" fill="#1e8fd0"/><rect x="16" y="14" width="9" height="22" rx="1.5" fill="#1e8fd0"/><rect x="28" y="5" width="9" height="31" rx="1.5" fill="#1e8fd0"/></svg>',
    brush: '<svg viewBox="0 0 40 40"><rect x="4" y="4" width="32" height="32" rx="4" fill="#e9e8e4"/><rect x="4" y="4" width="16" height="16" fill="#81b64c"/><rect x="20" y="20" width="16" height="16" fill="#d4d2cc"/><path d="M9 33l4-8 5 4z" fill="#8d5a3b"/><path d="M14 26L31 9l3 3-17 17z" fill="#37b4ec"/></svg>',
    star: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="5" fill="#f5c32c"/><path d="M20 8l3.6 8 8.4.8-6.4 5.6 1.9 8.3L20 26.2 12.5 30.7l1.9-8.3L8 16.8l8.4-.8z" fill="#fff3b0" stroke="#d99a10" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    people: '<svg viewBox="0 0 40 40"><circle cx="26" cy="12" r="6" fill="#e2b189"/><path d="M16 36c0-8 4-13 10-13s10 5 10 13z" fill="#8d8a84"/><circle cx="14" cy="15" r="6.5" fill="#5a3a26"/><path d="M3 38c0-9 5-14 11-14s11 5 11 14z" fill="#1e8fd0"/></svg>',
    mail: '<svg viewBox="0 0 40 40"><rect x="3" y="8" width="34" height="25" rx="3" fill="#d9e6f2"/><path d="M3 11l17 12 17-12" fill="none" stroke="#1e8fd0" stroke-width="3"/></svg>',
    gear: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="13" fill="none" stroke="#b8b6b2" stroke-width="7" stroke-dasharray="5.2 4.4"/><circle cx="20" cy="20" r="11" fill="#b8b6b2"/><circle cx="20" cy="20" r="5.5" fill="#2f2c2a"/></svg>',
    help: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#81b64c"/><text x="20" y="28" text-anchor="middle" font-size="24" font-weight="900" fill="#fff" font-family="Nunito,sans-serif">?</text></svg>'
  };
  function renderMore() {
    var items = [
      ['Tinjauan Catur', I.cal, function () { toast('Tinjauan Catur datang di versi berikutnya.'); }],
      ['Keanggotaan', I.gem, function () { toast('Keanggotaan tidak diperlukan di ViChess beta.'); }],
      ['Profil', '<span class="av sm">' + avInner(profile) + '</span>', openProfile],
      ['Statistik', I.bars, openProfile],
      ['Corak', I.brush, function () { openCorak('more'); }],
      ['Penghargaan', I.star, function () { toast('Penghargaan datang di versi berikutnya.'); }],
      ['Teman-teman', I.people, function () { toast('Fitur teman datang di versi berikutnya.'); }],
      ['Pesan', I.mail, soon],
      ['Pengaturan', I.gear, function () { show('settings'); }],
      ['Dukungan', I.help, function () { toast('Dukungan: hubungi panitia proyek ViChess.'); }]
    ];
    $('moreList').innerHTML = '<h4 class="msec">Akun</h4>' + items.map(function (it, i) {
      return '<button class="mrow" data-i="' + i + '"><span class="mic">' + it[1] + '</span><span>' + it[0] + '</span></button>';
    }).join('');
    $('moreList').querySelectorAll('[data-i]').forEach(function (b) { b.onclick = items[+b.dataset.i][2]; });
  }

  /* ---------- Pengaturan ---------- */
  var SI = {
    user: '<path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM3.5 21c0-4.6 3.8-7.5 8.5-7.5s8.5 2.9 8.5 7.5z"/>',
    lock: '<path d="M6 10V8a6 6 0 0 1 12 0v2h1a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1zm2.5 0h7V8a3.5 3.5 0 0 0-7 0z"/>',
    bell: '<path d="M12 2.5a6.5 6.5 0 0 0-6.5 6.5v4l-2 3.5h17l-2-3.5V9A6.5 6.5 0 0 0 12 2.5zM9.5 19a2.5 2.5 0 0 0 5 0z"/>',
    home: '<path d="M3 11l9-7.5 9 7.5v9.5a1 1 0 0 1-1 1h-5v-6.5H9V21.5H4a1 1 0 0 1-1-1z"/>',
    edit: '<path d="M5 3h8v2.4H5.4v13.2h13.2V11H21v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm13.3.4l2.3 2.3-8.5 8.5-3.2.9.9-3.2z"/>',
    board: '<path d="M3 3h18v18H3zm3 3v3h3V6zm6 0v3h3V6zm-3 3v3h3V9zm6 0v3h3V9zM6 12v3h3v-3zm6 0v3h3v-3zm-3 3v3h3v-3zm6 0v3h3v-3z" fill-rule="evenodd"/>',
    pawn: '<circle cx="12" cy="6.5" r="3.6"/><path d="M9.2 11.5h5.6l-.9 1.8c1.8 1.6 2.9 3.4 3.2 5.2H6.9c.3-1.8 1.4-3.6 3.2-5.2zM6 19.5h12V22H6z"/>',
    social: '<path d="M16 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM8.5 12a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM16 12.5c-3 0-6 1.6-6 4.5V20h12v-3c0-2.9-3-4.5-6-4.5zM8.5 13C5.5 13 2 14.3 2 17v3h6.5v-3c0-1.5.6-2.8 1.7-3.8A8 8 0 0 0 8.5 13z"/>',
    learn: '<path d="M12 4L1 9l11 5 9-4.1V15h2V9z"/><path d="M5 12.5v4c0 1.7 3.1 3 7 3s7-1.3 7-3v-4l-7 3.2z"/>',
    puzzle: '<path d="M9 3h3v2a1.5 1.5 0 0 0 3 0V3h4v5h-2a1.5 1.5 0 0 0 0 3h2v5h-5v-2a1.5 1.5 0 0 0-3 0v2H5v-5h2a1.5 1.5 0 0 0 0-3H5V3z"/>',
    scope: '<path d="M10.5 3a7.5 7.5 0 0 1 6 12l4.3 4.3-1.8 1.8-4.3-4.3A7.5 7.5 0 1 1 10.5 3zm0 2.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0 2.2l2.2 3.8h-4.4z" fill-rule="evenodd"/>',
    bt: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-.9 4.3l4.4 3.7-2.4 2 2.4 2-4.4 3.7v-4.6l-2.6 2.2-1-1.2L10.6 12 7.5 9.1l1-1.2 2.6 2.2z" fill-rule="evenodd"/>',
    star: '<path d="M12 2l3 6.9 7.5.7-5.7 5 1.7 7.4L12 18.1 5.5 22l1.7-7.4-5.7-5 7.5-.7z"/>',
    lang: '<path d="M3 4h9v2H9.5c-.5 2-1.5 3.8-2.8 5.3l2.1 1.8-1.1 1.5-2.2-1.9-2.4 2-1.1-1.5 2.4-2C3.6 8.2 3 7.2 3 7h2.3c.3.6.7 1.2 1 1.7 1-1.1 1.6-2.4 1.9-3.7H3zM16 9l5 12h-2.2l-1.1-2.9h-4.3L12.3 21H10zm0 3.3L14.2 17h3.6z"/>',
    out: '<path d="M4 3h8v2.5H6.5v13H12V21H4zm11.5 4l5 5-5 5-1.8-1.8 1.9-1.9H9.5v-2.6h6.1l-1.9-1.9z"/>'
  };
  function sIcon(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + SI[k] + '</svg>'; }
  function renderSettings() {
    var items = [
      ['Profil', 'user', openProfile],
      ['Akun', 'lock', soon],
      ['Pemberitahuan', 'bell', soon],
      ['Rumah', 'home', soon],
      ['Corak', 'edit', function () { openCorak('settings'); }],
      ['Papan', 'board', soon],
      ['Bermain', 'pawn', function () { show('splay'); }],
      ['Sosial', 'social', soon],
      ['Pelatihan', 'learn', function () { openCoachScreen('settings'); }],
      ['Teka-Teki', 'puzzle', soon],
      ['Analisis', 'scope', soon],
      ['Papan Terhubung', 'bt', soon],
      ['Berikan nilai untuk Aplikasi ini', 'star', function () { toast('Terima kasih! Masukanmu sangat membantu.'); }],
      ['Pengaturan Privasi', 'lock', soon],
      ['Bahasa', 'lang', function () { toast('Saat ini ViChess tersedia dalam Bahasa Indonesia.'); }],
      ['Keluar', 'out', logout]
    ];
    $('stList').innerHTML = items.map(function (it, i) {
      return '<button class="srow" data-i="' + i + '">' + sIcon(it[1]) + '<span>' + it[0] + '</span></button>';
    }).join('') + '<div class="sver">ViChess beta v0.3</div>';
    $('stList').querySelectorAll('[data-i]').forEach(function (b) { b.onclick = items[+b.dataset.i][2]; });
  }
  $('stBack').onclick = function () { show('more'); };

  /* ---------- Pengaturan > Bermain ---------- */
  var RNG = [[null, 'Tanpa batas (∞)'], [100, '100'], [200, '200'], [300, '300'], [400, '400'], [500, '500'], [600, '600'], [800, '800'], [1000, '1000']];
  var ALLOW = [['all', 'Setiap Orang'], ['friends', 'Hanya Teman'], ['none', 'Tidak Ada']];
  function rngTxt(k) { var v = S[k], lo = /Min$/.test(k); return v == null ? (lo ? '-∞' : '+∞') : (lo ? '-' : '+') + v; }
  function labOf(list, v) { var r = list.filter(function (o) { return o[0] === v; })[0]; return r ? r[1] : ''; }
  function renderSplay() {
    function rowR(label, key) {
      return '<div class="prow"><span class="pl">' + label + '</span><button class="ibtn" data-info="' + key + '" aria-label="Info">i</button>' +
        '<span class="rg"><button class="rv" data-r="' + key + 'Min">' + rngTxt(key + 'Min') + '</button><span>–</span><button class="rv" data-r="' + key + 'Max">' + rngTxt(key + 'Max') + '</button></span></div>';
    }
    $('spList').innerHTML =
      rowR('Rating tantangan masuk', 'c') + rowR('Tantangan Berating Terbuka', 'o') +
      '<button class="lrow" data-a="allow"><span class="lt">Izinkan Tantangan</span><span class="lv">' + labOf(ALLOW, S.allow) + '</span>' + CHEV + '</button>' +
      '<button class="lrow" data-a="live"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 2h6v2h-2v1.1a8 8 0 1 1-2 0V4H9zm3 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm-1 2h2v4h-2z" fill-rule="evenodd"/></svg><span class="lt">Permainan Langsung</span>' + CHEV + '</button>' +
      '<button class="lrow" data-a="daily"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.2 5.6l1.4-1.4 2.8 2.8-1.4 1.4zM15.6 17l1.4-1.4 2.8 2.8-1.4 1.4zM4.2 18.4L7 15.6 8.4 17l-2.8 2.8zM15.6 7L17 5.6l2.8 2.8-1.4 1.4z"/></svg><span class="lt">Permainan Harian</span>' + CHEV + '</button>';
    var L = $('spList');
    L.querySelectorAll('[data-r]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.r, lo = /Min$/.test(k);
        pickSheet(lo ? 'Selisih rating ke bawah' : 'Selisih rating ke atas', 'Batas rating lawan dibanding ratingmu.', RNG, S[k], function (v) { S[k] = v; saveSet(); renderSplay(); });
      };
    });
    L.querySelectorAll('[data-info]').forEach(function (b) {
      b.onclick = function () {
        if (b.dataset.info === 'c') infoSheet('Rating tantangan masuk', 'Hanya terima tantangan dari pemain yang ratingnya berada dalam rentang ini dibanding ratingmu.');
        else infoSheet('Tantangan Berating Terbuka', 'Rentang rating lawan yang boleh menerima tantangan terbukamu.');
      };
    });
    L.querySelector('[data-a="allow"]').onclick = function () {
      pickSheet('Izinkan Tantangan', 'Siapa yang boleh menantangmu.', ALLOW, S.allow, function (v) { S.allow = v; saveSet(); renderSplay(); });
    };
    L.querySelector('[data-a="live"]').onclick = function () { show('slive'); };
    L.querySelector('[data-a="daily"]').onclick = function () { toast('Permainan Harian datang di versi berikutnya.'); };
  }
  $('spBack').onclick = function () { show('settings'); };

  /* ---------- Bermain > Catur Langsung ---------- */
  var PRE = [['off', 'Tidak ada'], ['one', 'Satu'], ['multi', 'Banyak']];
  var ANIM = [['off', 'Tidak ada'], ['slow', 'Lambat'], ['dyn', 'Dinamis'], ['fast', 'Cepat']];
  var LIVE = [
    { k: 'premove', t: 'Langkah antisipasi', o: PRE, sub: 'Gerakkan bidak saat giliran lawan. Satu: hanya satu langkah. Banyak: beberapa langkah berurutan.' },
    { k: 'hideRating', t: 'Sembunyikan Rating Selama Bermain' },
    { k: 'confirm', t: 'Konfirmasikan Tiap Langkah' },
    { k: 'autoQueen', t: 'Promosi Menjadi Menteri secara Otomatis', d: 'Hemat waktu dengan menyetel promosi otomatis menjadi Menteri; kamu tak perlu lagi memilih perwira tiap kali promosi.' },
    { k: 'tSound', t: 'Peringatan Waktu dengan Suara' },
    { k: 'tHaptic', t: 'Umpan Balik Haptik Waktu' },
    { k: 'showLegal', t: 'Tunjukkan Langkah yang Sah' },
    { k: 'hlLast', t: 'Sorot Langkah Terakhir' },
    { k: 'anim', t: 'Animasi Buah Catur', o: ANIM, d: 'Mengendalikan kecepatan dan cara gerakan buah di papan', sub: 'Kecepatan gerak buah di papan.' },
    { k: 'haptic', t: 'Umpan Balik Haptik' }
  ];
  function renderSlive() {
    $('slList').innerHTML = LIVE.map(function (it, i) {
      var right = it.o ? '<span class="lv">' + labOf(it.o, S[it.k]) + '</span>' + CHEV : '<span class="sw' + (S[it.k] ? ' on' : '') + '"></span>';
      return '<button class="lrow" data-i="' + i + '"' + (it.o ? '' : ' role="switch" aria-checked="' + (S[it.k] ? 'true' : 'false') + '"') + '><span class="lt">' + it.t + (it.d ? '<span class="ld">' + it.d + '</span>' : '') + '</span>' + right + '</button>';
    }).join('');
    $('slList').querySelectorAll('[data-i]').forEach(function (b) {
      b.onclick = function () {
        var it = LIVE[+b.dataset.i];
        if (it.o) pickSheet(it.t, it.sub, it.o, S[it.k], function (v) { S[it.k] = v; saveSet(); renderSlive(); });
        else { S[it.k] = !S[it.k]; saveSet(); renderSlive(); }
      };
    });
  }
  $('slBack').onclick = function () { show('splay'); };

  /* ---------- Corak ---------- */
  var BOARDS = [['green', 'Hijau', '#eeeed2', '#769656'], ['wood', 'Kayu 1', '#e6c690', '#9a6535'], ['wood2', 'Kayu 2', '#e6c690', '#9a6535'], ['wood3', 'Kayu 3', '#e6c690', '#9a6535'], ['brown', 'Cokelat', '#f0d9b5', '#b58863'], ['ice', 'Biru Es', '#dee3e6', '#8ca2ad'], ['purple', 'Ungu', '#f0f0f0', '#8877b7'], ['blue', 'Biru', '#eaf0fb', '#4f93f5'], ['pink', 'Merah Muda', '#f5eff0', '#ec91a5']];
  var PCS = [['std', 'Standar'], ['wood', 'Kayu']];
  var BGS = [['def', 'Bawaan', '#262421', '#1b1a18'], ['black', 'Hitam', '#171717', '#0c0c0c'], ['green', 'Hijau Tua', '#202b1e', '#141c12'], ['blue', 'Biru Malam', '#1f2631', '#141a22'], ['brown', 'Cokelat', '#2b2420', '#1d1815']];
  var SNDS = [['off', 'Tanpa Bunyi'], ['std', 'Bunyi Langkah']];
  function pick(list, id) { return list.filter(function (x) { return x[0] === id; })[0] || list[0]; }
  function applyLook() {
    var bd = pick(BOARDS, S.board), bg = pick(BGS, S.bg);
    ['board', 'cvBoard', 'rpBoard'].forEach(function (id) {
      var el = $(id); if (!el) return;
      el.className = 'board bd-' + bd[0] + ' pcs-' + S.pcs;
      el.style.setProperty('--sq-l', bd[2]); el.style.setProperty('--sq-d', bd[3]);
    });
    document.documentElement.style.setProperty('--bg', bg[2]);
    document.documentElement.style.setProperty('--bg-deep', bg[3]);
  }
  var ckTab = 'board', ckBack = 'more';
  function openCorak(from) { ckBack = from; show('corak'); }
  $('ckBack').onclick = function () { show(ckBack); };
  function renderCorak() {
    var b = fromFEN(START_FEN).board, h = '', s, r, f, p;
    for (r = 0; r < 8; r++) for (f = 0; f < 8; f++) {
      s = r * 8 + f; p = b[s];
      h += '<div class="sq ' + (((f + r) & 1) ? 'd' : 'l') + '">' + (p ? pcSvg(p) : '') + '</div>';
    }
    $('cvBoard').innerHTML = h;
    applyLook();
    var tabs = [['board', 'Papan'], ['pcs', 'Buah catur'], ['bg', 'Latar Belakang'], ['snd', 'Bunyi']];
    $('ckTabs').innerHTML = tabs.map(function (t) { return '<button class="ct' + (t[0] === ckTab ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('');
    $('ckTabs').querySelectorAll('[data-t]').forEach(function (x) { x.onclick = function () { ckTab = x.dataset.t; renderCorak(); }; });
    var L = $('ckList'), html = '';
    var tile = function (id, cur, inner, name) { return '<button class="cop' + (id === cur ? ' on' : '') + '" data-v="' + id + '" aria-label="' + name + '">' + inner + '</button>'; };
    if (ckTab === 'board') {
      html = '<h5 class="csec">STANDAR</h5><div class="cgrid">' + BOARDS.map(function (x) {
        return tile(x[0], S.board, '<span class="swb bd-' + x[0] + '" style="--sq-l:' + x[2] + ';--sq-d:' + x[3] + '"><i class="sq l"></i><i class="sq d"></i><i class="sq d"></i><i class="sq l"></i></span>', x[1]);
      }).join('') + '</div>';
    } else if (ckTab === 'pcs') {
      html = '<h5 class="csec">GAYA BIDAK</h5><div class="cgrid wide">' + PCS.map(function (x) {
        var oldP = S.pcs; S.pcs = x[0];
        var inner = '<span class="swp pcs-' + x[0] + '" style="--sq-l:#eeeed2;--sq-d:#769656"><i class="sq l">' + pcSvg('N') + '</i><i class="sq d">' + pcSvg('n') + '</i></span>';
        S.pcs = oldP;
        return '<div>' + tile(x[0], S.pcs, inner, x[1]) + '<div class="cnm">' + x[1] + '</div></div>';
      }).join('') + '</div>';
    } else if (ckTab === 'bg') {
      html = '<h5 class="csec">LATAR BELAKANG</h5><div class="cgrid wide">' + BGS.map(function (x) {
        return '<div>' + tile(x[0], S.bg, '<span class="swb" style="display:block;background:linear-gradient(135deg,' + x[2] + ' 55%,' + x[3] + ' 55%);aspect-ratio:2/1.25"></span>', x[1]) + '<div class="cnm">' + x[1] + '</div></div>';
      }).join('') + '</div>';
    } else {
      html = '<h5 class="csec">BUNYI</h5>' + SNDS.map(function (x) {
        return '<button class="lrow" data-v="' + x[0] + '"><span class="lt">' + x[1] + '</span>' + (x[0] === S.snd ? '<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '') + '</button>';
      }).join('');
    }
    L.innerHTML = html;
    L.querySelectorAll('[data-v]').forEach(function (x) {
      x.onclick = function () {
        var v = x.dataset.v;
        if (ckTab === 'board') S.board = v; else if (ckTab === 'pcs') S.pcs = v; else if (ckTab === 'bg') S.bg = v; else { S.snd = v; if (v === 'std') playSfx('move_self'); }
        saveSet(); renderCorak();
      };
    });
  }

  /* ---------- permainan baru ---------- */
  $('ngBack').onclick = function () { show('home'); };
  $('timeBtn').onclick = function () {
    var open = $('timeBtn').getAttribute('aria-expanded') === 'true';
    $('timeBtn').setAttribute('aria-expanded', String(!open)); $('timeMenu').hidden = open;
  };
  function nearestLevel() {
    var best = LV[0];
    LV.forEach(function (l) { if (Math.abs(l.elo - profile.elo) < Math.abs(best.elo - profile.elo)) best = l; });
    return best;
  }
  function startRated() { startGame({ mode: 'rated', lv: nearestLevel() }); }
  $('ngStart').onclick = pvpSearch;
  $('ngFriend').onclick = function () { startGame({ mode: 'friend' }); };

  /* ---------- pilih bot ---------- */
  var botSel = null, botCol = 'w', botDlgSeen = false;
  function botById(id) { return BOTS.filter(function (b) { return b.id === id; })[0]; }
  function recommended() {
    var e = profile ? profile.elo : 800;
    return LV.slice().sort(function (a, b) { return Math.abs(a.elo - e) - Math.abs(b.elo - e) || a.elo - b.elo; })
      .slice(0, 5).sort(function (a, b) { return a.elo - b.elo; });
  }
  function crownsOf(b) { return (profile && profile.crowns && profile.crowns[b.id]) || 0; }
  function botCell(b) {
    var n = crownsOf(b);
    return '<button class="bc' + (botSel && botSel.id === b.id ? ' on' : '') + '" data-b="' + b.id + '" aria-label="' + esc(b.name) + ', ' + b.elo + '">' +
      avatarSvg(b) + (n ? '<span class="crowns">' + crownIcons(n) + '</span>' : '') + '</button>';
  }
  function updatePlayBtn() {
    var el = $('bPlay'); if (!el) return;
    if (botSel && botSel.engine === 'sf' && SF.state === 'loading') { el.textContent = 'Memuat Stockfish 19…'; el.disabled = true; }
    else if (botSel && botSel.engine === 'sf' && SF.state === 'error') { el.textContent = 'Muat ulang Stockfish'; el.disabled = false; }
    else { el.textContent = 'Bermain'; el.disabled = false; }
  }
  SF.setOnStateChange(updatePlayBtn);
  function renderBotScreen() {
    var b = botSel;
    $('bhAv').innerHTML = avatarSvg(b); $('bhMsg').textContent = b.say;
    $('bhName').textContent = b.name; $('bhElo').textContent = b.elo; $('bhFlag').textContent = b.flag || '';
    $('bhSub').textContent = b.sub || ''; $('bhSub').hidden = !b.sub;
    $('botTop').innerHTML = recommended().map(botCell).join('');
    $('botCats').innerHTML = CATS.map(function (c) {
      var list = BOTS.filter(function (x) { return x.cat === c.id; });
      return '<div class="bcat"><b>' + c.name + '</b><span>' + list.length + '</span></div><div class="bgrid">' + list.map(botCell).join('') + '</div>';
    }).join('');
    document.querySelectorAll('#bCols .cb').forEach(function (x) {
      var on = x.dataset.c === botCol; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on));
    });
    updatePlayBtn();
  }
  function selectBot(b, scroll) {
    botSel = b; renderBotScreen();
    if (scroll) { var sc = $('botScroll'); if (sc.scrollTo) sc.scrollTo({ top: 0, behavior: 'smooth' }); else sc.scrollTop = 0; }
    if (b.engine === 'sf' && SF.state !== 'ready') sfLoad().catch(function () {});
  }
  function openDlg() { $('dlg').hidden = false; $('dlgOk').focus(); }
  function closeDlg() { $('dlg').hidden = true; }
  $('dlgOk').onclick = $('dlgX').onclick = $('dlgBack').onclick = closeDlg;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('dlg').hidden) closeDlg(); });
  function openBotScreen() {
    if (!profile.crowns) profile.crowns = {};
    if (!botSel) botSel = recommended().filter(function (b) { return b.elo <= profile.elo; }).pop() || recommended()[0];
    renderBotScreen(); show('bot'); $('botScroll').scrollTop = 0;
    if (!botDlgSeen) { botDlgSeen = true; openDlg(); }
  }
  $('ngBot').onclick = openBotScreen;
  $('bBack').onclick = function () { show('new'); };
  $('s-bot').addEventListener('click', function (e) {
    var c = e.target.closest ? e.target.closest('.bc') : null;
    if (c) { selectBot(botById(c.dataset.b), true); return; }
    var k = e.target.closest ? e.target.closest('.cb') : null;
    if (k) { botCol = k.dataset.c; renderBotScreen(); }
  });
  $('bTime').onclick = function () {
    openSheet('<h3>Waktu</h3><div class="seg"><button class="on">Cepat<small>10 mnt</small></button></div><p class="hint" style="margin-top:14px">Pilihan waktu lain menyusul.</p><div class="btns"><button class="btn ghost" data-a="ok">Tutup</button></div>',
      { bind: function (root) { root.querySelector('[data-a="ok"]').onclick = closeSheet; } });
  };
  $('bPlay').onclick = function () {
    var b = botSel; if (!b) return;
    if (b.engine === 'sf' && SF.state !== 'ready') {
      if (SF.state !== 'loading') sfLoad().catch(function () {});
      return;
    }
    startGame({ mode: 'bot', lv: b, you: botCol === 'r' ? null : botCol });
  };

  /* ---------- permainan ---------- */
  function botTurn() { return G && !G.over && G.mode !== 'friend' && G.mode !== 'online' && G.pos.turn !== G.you; }
  function startGame(o) {
    var you = o.you || (Math.random() < 0.5 ? 'w' : 'b'), names = {}, elos = {};
    if (o.mode === 'friend') { you = 'w'; names = { w: 'Pemain 1', b: 'Pemain 2' }; elos = { w: 'Putih', b: 'Hitam' }; }
    else if (o.mode === 'online') { names = o.names; elos = o.elos; }
    else {
      var oc = you === 'w' ? 'b' : 'w';
      names[you] = (profile.title ? profile.title + ' ' : '') + profile.name; elos[you] = fmtElo(profile);
      names[oc] = o.mode === 'rated' ? 'ViBot ' + o.lv.name : o.lv.name; elos[oc] = String(o.lv.elo);
    }
    var pos = fromFEN(START_FEN);
    if (G && G.timer) clearTimeout(G.timer);
    G = {
      mode: o.mode, lv: o.lv || null, you: you, pos: pos, legal: legalMoves(pos), hist: [], keys: [posKey(pos)],
      clocks: { w: 600000, b: 600000 }, last: Date.now(), over: null, sel: -1, targets: [], thinking: false, promo: false,
      token: 0, helps: 0, crowns: 0, timer: null, names: names, elos: elos, flip: o.mode !== 'friend' && you === 'b',
      pre: [], pend: -1, anim: null,
      w60: { w: false, b: false },
      w10: { w: false, b: false }
    };
    $('gKind').textContent = o.mode === 'online' ? 'Online · Dinilai' : o.mode === 'rated' ? 'Dinilai' : 'Tidak dinilai';
    $('acUndo').hidden = o.mode === 'rated' || o.mode === 'online';
    show('game'); renderGame();
    if (o.mode === 'online') { G.mid = o.mid; G.oppAv = o.oppAv; onlineBoot(o.row); return; }
    if (botTurn()) scheduleBot();
  }

  function fmtClock(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }
  function renderClocks() {
    if (!G) return;
    var top = G.flip ? 'w' : 'b', bot = G.flip ? 'b' : 'w';
    [['tClock', top], ['bClock', bot]].forEach(function (p) {
      var el = $(p[0]), c = p[1];
      el.textContent = fmtClock(G.clocks[c]);
      el.className = 'clock' + (!G.over && G.pos.turn === c ? ' on' : '') + (G.clocks[c] < 30000 ? ' low' : '');
      if (el.parentNode) el.parentNode.classList.toggle('turn', !G.over && G.pos.turn === c);
    });
  }
  function setAv(id, side) {
    var el = $(id);
    if (G.mode === 'online') { el.className = 'av sm'; el.innerHTML = side === G.you ? avInner(profile) : (G.oppAv ? '<img src="' + esc(G.oppAv) + '" alt="">' : esc(initial(G.names[side]))); return; }
    if (G.mode !== 'friend' && side !== G.you) { el.className = 'av sm bot'; el.innerHTML = avatarSvg(G.lv); }
    else { el.className = 'av sm'; if (G.mode !== 'friend') el.innerHTML = avInner(profile); else el.textContent = initial(G.names[side]); }
  }
  function renderBars() {
    var top = G.flip ? 'w' : 'b', bot = G.flip ? 'b' : 'w';
    var hide = S.hideRating && G.mode !== 'friend';
    $('tName').textContent = G.names[top]; $('tElo').textContent = hide ? '••••' : G.elos[top]; setAv('tAv', top);
    $('bName').textContent = G.names[bot]; $('bElo').textContent = hide ? '••••' : G.elos[bot]; setAv('bAv', bot);
  }
  function renderBoard() {
    var b = G.pos.board, vb = G.pre.length ? vboard() : b, pms = {}, lm = G.hist.length ? G.hist[G.hist.length - 1].m : null, html = '', r, f, x, y, s, p, cls;
    G.pre.forEach(function (m) { pms[m.from] = 1; pms[m.to] = 1; });
    var chkSq = inCheck(G.pos) ? findKing(b, G.pos.turn === 'w') : -1;
    for (r = 0; r < 8; r++) {
      for (f = 0; f < 8; f++) {
        x = G.flip ? 7 - f : f; y = G.flip ? 7 - r : r; s = y * 8 + x; p = vb[s];
        cls = 'sq ' + (((x + y) & 1) ? 'd' : 'l');
        if (lm && S.hlLast && (s === lm.from || s === lm.to)) cls += ' lm';
        if (s === G.sel) cls += ' sel';
        if (s === chkSq) cls += ' chk';
        if (pms[s]) cls += ' pm';
        if (G.pend && (s === G.pend.from || s === G.pend.to)) cls += ' pend';
        if (S.showLegal && G.targets.indexOf(s) >= 0) cls += ' t' + (p ? ' hp' : '');
        html += '<button class="' + cls + '" data-s="' + s + '" aria-label="' + sqn(s) + (p ? ' ' + p : '') + '">' +
          (f === 0 ? '<span class="co r">' + (8 - y) + '</span>' : '') +
          (r === 7 ? '<span class="co f">' + FILES[x] + '</span>' : '') +
          (p ? pcSvg(p) : '') + '</button>';
      }
    }
    $('board').innerHTML = html;
    applyLook();
    var an = G.anim;
    if (an) {
      G.anim = null;
      var dur = { off: 0, slow: 380, dyn: 200, fast: 90 }[S.anim] || 0;
      if (dur) {
        var fel = $('board').querySelector('[data-s="' + an.from + '"]'), tel = $('board').querySelector('[data-s="' + an.to + '"]');
        var pc = tel && tel.querySelector('.pc');
        if (fel && tel && pc) {
          var a = fel.getBoundingClientRect(), z = tel.getBoundingClientRect();
          tel.classList.add('anim');
          pc.style.transform = 'translate(' + (a.left - z.left) + 'px,' + (a.top - z.top) + 'px)';
          pc.style.transition = 'none'; pc.getBoundingClientRect();
          pc.style.transition = 'transform ' + dur + 'ms cubic-bezier(.2,.7,.2,1)'; pc.style.transform = '';
          setTimeout(function () { if (tel.classList) tel.classList.remove('anim'); }, dur + 40);
        }
      }
    }
  }
  function renderMoves() {
    var html = '', i;
    for (i = 0; i < G.hist.length; i++) {
      if (i % 2 === 0) html += '<span class="mn">' + (i / 2 + 1) + '.</span>';
      html += '<span class="mv' + (i === G.hist.length - 1 ? ' cur' : '') + '">' + esc(G.hist[i].san) + '</span>';
    }
    var el = $('gMoves'); el.innerHTML = html; el.scrollLeft = el.scrollWidth;
  }
  function renderStatus() {
    var el = $('gStatus'); el.className = 'status';
    if (G.over) { el.textContent = ''; return; }
    if (G.thinking) { el.textContent = (G.mode === 'online' ? 'Giliran ' + G.names[G.pos.turn] + '…' : G.names[G.pos.turn] + ' sedang berpikir…'); return; }
    if (inCheck(G.pos)) { el.textContent = 'Skak!'; el.className = 'status warn'; return; }
    if (G.mode === 'friend') el.textContent = 'Giliran ' + (G.pos.turn === 'w' ? 'Putih' : 'Hitam');
    else el.textContent = G.pos.turn === G.you ? 'Giliranmu' : '';
  }
  function renderGame() { renderBars(); renderBoard(); renderMoves(); renderClocks(); renderStatus(); }

  /* ---------- sentuhan & interaksi papan ---------- */
  var drag = null;
  function clearSel() { if (G && (G.sel >= 0 || G.targets.length)) { G.sel = -1; G.targets = []; renderBoard(); } }
  function sqAt(x, y) { var el = document.elementFromPoint(x, y); el = el && el.closest ? el.closest('#board .sq') : null; return el ? +el.dataset.s : -1; }
  function vboard() { var b = G.pos.board.slice(); G.pre.forEach(function (m) { b[m.to] = b[m.from]; b[m.from] = ''; }); return b; }
  function canAct() { return G && !G.over && !G.promo; }
  function myPieceAt(s) {
    if (botTurn()) { if (S.premove === 'off') return false; var q = vboard()[s]; return !!q && isW(q) === (G.you === 'w'); }
    var p = G.pos.board[s]; return !!p && isW(p) === (G.pos.turn === 'w');
  }
  function setSel(s) {
    G.sel = s; G.targets = [];
    if (botTurn()) {
      var q = vboard()[s];
      if (q && isW(q) === (G.you === 'w')) {
        for (var i = 0; i < 64; i++) if (i !== s && (!vboard()[i] || isW(vboard()[i]) !== (G.you === 'w'))) G.targets.push(i);
      }
    } else G.legal.forEach(function (m) { if (m.from === s && G.targets.indexOf(m.to) < 0) G.targets.push(m.to); });
  }
  function actSquare(s) {
    if (G.pend) { G.pend = -1; renderBoard(); }
    if (botTurn()) {
      if (S.premove === 'off') return;
      if (G.sel < 0) { if (myPieceAt(s)) { setSel(s); renderBoard(); } return; }
      if (s === G.sel) { G.sel = -1; G.targets = []; renderBoard(); return; }
      if (myPieceAt(s)) { setSel(s); renderBoard(); return; }
      if (S.premove === 'one') G.pre = [];
      G.pre.push({ from: G.sel, to: s }); G.sel = -1; G.targets = []; renderBoard();
      toast('Langkah antisipasi disimpan.'); return;
    }
    if (G.sel < 0) { if (myPieceAt(s)) { setSel(s); renderBoard(); } return; }
    if (s === G.sel) { G.sel = -1; G.targets = []; renderBoard(); return; }
    var ms = G.legal.filter(function (m) { return m.from === G.sel && m.to === s; });
    if (!ms.length) {
      if (myPieceAt(s)) { setSel(s); renderBoard(); }
      else {
        playSfx('illegal');
        G.sel = -1; G.targets = []; renderBoard();
      }
      return;
    }
    if (ms.length > 1) {
      if (S.autoQueen) {
        var q = ms.filter(function (m) { return m.promo === 'q'; })[0] || ms[0];
        if (S.confirm) askConfirm(q); else applyMove(q);
      } else askPromo(ms);
    } else if (S.confirm) askConfirm(ms[0]); else applyMove(ms[0]);
  }
  function askConfirm(m) {
    G.pend = m; G.sel = -1; G.targets = []; renderBoard();
    openSheet('<h3>Konfirmasi langkah</h3><p class="sub">' + esc(toSAN(G.pos, m, G.legal)) + '</p><div class="btns"><div class="row2"><button class="btn ghost" data-a="no">Batal</button><button class="btn" data-a="ok">Kirim</button></div></div>', {
      onClose: function () { if (G && G.pend) { G.pend = -1; renderBoard(); } },
      bind: function (root) {
        root.querySelector('[data-a="no"]').onclick = closeSheet;
        root.querySelector('[data-a="ok"]').onclick = function () { G.pend = -1; closeSheet(); applyMove(m); };
      }
    });
  }
  function runPremove() {
    if (!G || G.over || botTurn() || !G.pre.length) return;
    var pm = G.pre.shift();
    var ms = G.legal.filter(function (m) { return m.from === pm.from && m.to === pm.to; });
    if (!ms.length) { G.pre = []; toast('Langkah antisipasi dibatalkan.'); return; }
    var m = ms.length > 1 ? (ms.filter(function (x) { return x.promo === 'q'; })[0] || ms[0]) : ms[0];
    applyMove(m);
  }
  $('board').addEventListener('pointerdown', function (e) {
    if (!canAct()) return;
    var b = e.target.closest ? e.target.closest('.sq') : null; if (!b) return;
    var s = +b.dataset.s;
    if (G.sel >= 0 && G.sel !== s && !myPieceAt(s)) { actSquare(s); return; }
    if (!myPieceAt(s)) {
      if (G.sel >= 0) { playSfx('illegal'); clearSel(); }
      return;
    }
    var r = b.getBoundingClientRect();
    drag = { id: e.pointerId, from: s, x0: e.clientX, y0: e.clientY, size: r.width, moved: false, el: b };
    try { $('board').setPointerCapture(e.pointerId); } catch (er) {}
  });
  $('board').addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) {
      drag.moved = true;
      var q = (botTurn() ? vboard() : G.pos.board)[drag.from];
      if (!q) { drag = null; return; }
      setSel(drag.from); renderBoard();
      var g = $('ghost'); g.innerHTML = pcSvg(q); g.className = 'pcs-' + S.pcs; g.style.width = g.style.height = drag.size + 'px'; g.hidden = false;
      var src = $('board').querySelector('[data-s="' + drag.from + '"]'); if (src) src.classList.add('lift');
    }
    if (drag.moved) { var g2 = $('ghost'); g2.style.left = (e.clientX - drag.size / 2) + 'px'; g2.style.top = (e.clientY - drag.size / 2) + 'px'; }
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null; $('ghost').hidden = true;
    var src = $('board').querySelector('[data-s="' + d.from + '"]'); if (src) src.classList.remove('lift');
    if (d.moved) {
      var to = sqAt(e.clientX, e.clientY);
      if (to >= 0 && to !== d.from) actSquare(to); else renderBoard();
    } else actSquare(d.from);
  }
  $('board').addEventListener('pointerup', endDrag);
  $('board').addEventListener('pointercancel', endDrag);

  function askPromo(ms) {
    G.promo = true;
    var col = G.pos.turn === 'w';
    var html = '<h3>Pilih promosi</h3><div class="promo">' + ['q', 'r', 'b', 'n'].map(function (p) {
      return '<button data-p="' + p + '" aria-label="' + ({ q: 'Menteri', r: 'Benteng', b: 'Gajah', n: 'Kuda' })[p] + '">' + pcSvg(col ? p.toUpperCase() : p) + '</button>';
    }).join('') + '</div>';
    openSheet(html, {
      lock: true,
      bind: function (root) {
        root.querySelectorAll('[data-p]').forEach(function (b) {
          b.onclick = function () {
            var ch = ms.filter(function (m) { return m.promo === b.dataset.p; })[0];
            G.promo = false; closeSheet(); applyMove(ch);
          };
        });
      }
    });
  }

  function applyMove(m, fromNet) {
    var san = toSAN(G.pos, m, G.legal), isSelf = (G.mode === 'friend') || (G.pos.turn === G.you);
    G.hist.push({ pos: G.pos, m: m, san: san, clocks: { w: G.clocks.w, b: G.clocks.b } });
    G.pos = makeMove(G.pos, m);
    G.keys.push(posKey(G.pos));
    G.legal = legalMoves(G.pos);
    G.sel = -1; G.targets = []; G.last = Date.now(); G.anim = { from: m.from, to: m.to };
    playMoveSound(m, san, isSelf);
    if (S.haptic) buzz(15);
    var st = gameStatus(G.pos, G.keys);
    renderGame();
    if (G.mode === 'online' && !fromNet) {
      VC.pvpMove(G.mid, uciOf(m), san).then(function (d) { if (d && d.w_ms != null) { G.clocks.w = d.w_ms; G.clocks.b = d.b_ms; G.last = Date.now(); renderClocks(); } })
        .catch(function (e) { toast(VC.errText(e)); });
    }
    if (st.over) { finishGame(st.result, st.reason); return; }
    if (botTurn()) scheduleBot(); else if (G.pre.length) setTimeout(runPremove, 140);
  }

  function scheduleBot() {
    G.thinking = true; renderStatus();
    var tk = ++G.token;
    if (G.lv.engine === 'sf') {
      var ucis = G.hist.map(function (h) { return uciOf(h.m); });
      sfBest(ucis, 1000, G.lv.sfElo).then(function (u) {
        if (!G || tk !== G.token || G.over) return;
        G.thinking = false;
        var mv = G.legal.filter(function (m) { return uciOf(m) === u; })[0];
        if (mv) applyMove(mv); else { toast('Langkah mesin tidak valid.'); renderStatus(); }
      }, function () {
        if (!G || tk !== G.token || G.over) return;
        G.thinking = false; toast('Stockfish tidak merespons. Coba lagi.'); renderStatus();
      });
      return;
    }
    G.timer = setTimeout(function () {
      if (!G || tk !== G.token || G.over) return;
      var m = pickBotMove(G.pos, G.lv);
      G.thinking = false;
      if (m) applyMove(m);
    }, 320 + Math.floor(Math.random() * 240));
  }

  /* ---------- jam + peringatan waktu ---------- */
  setInterval(function () {
    if (!G || G.over || $('s-game').hidden) return;
    var now = Date.now(), dt = now - G.last; G.last = now;
    var turn = G.pos.turn;
    var left = Math.max(0, G.clocks[turn] - dt);
    G.clocks[turn] = left;
    var sec = left / 1000;
    if (sec <= 60 && !G.w60[turn]) {
      G.w60[turn] = true;
      if (S.tSound) playSfx('warn60');
      if (S.tHaptic) buzz(40);
    }
    if (sec <= 10 && !G.w10[turn]) {
      G.w10[turn] = true;
      if (S.tSound) playSfx('warn10');
      if (S.tHaptic) buzz(60);
    }
    renderClocks();
    if (left <= 0) {
      if (G.mode === 'online') { if (!G.toSent) { G.toSent = true; VC.pvpAct(G.mid, 'timeout').catch(function () { G.toSent = false; }); } return; }
      finishGame(turn === 'w' ? 'b' : 'w', 'waktu');
    }
  }, 200);

  /* ---------- tombol aksi ---------- */
  $('acUndo').onclick = function () {
    if (!G || G.over || G.mode === 'rated' || G.mode === 'online') return;
    if (!G.hist.length) { toast('Belum ada langkah untuk dibatalkan.'); return; }
    if (G.timer) clearTimeout(G.timer);
    G.token++; G.thinking = false; sfAbort();
    var steps = (G.mode === 'bot' && G.pos.turn === G.you && G.hist.length >= 2) ? 2 : 1;
    var h;
    for (var i = 0; i < steps; i++) {
      h = G.hist.pop(); G.keys.pop(); G.pos = h.pos; G.clocks = h.clocks;
    }
    G.legal = legalMoves(G.pos); G.sel = -1; G.targets = []; G.last = Date.now(); G.pre = [];
    if (G.mode === 'bot') G.helps++;
    renderGame();
    if (botTurn()) scheduleBot();
  };
  $('acDraw').onclick = function () {
    if (!G || G.over) return;
    if (G.mode === 'online') {
      if (G.hist.length < 4) { toast('Terlalu awal untuk menawarkan remis.'); return; }
      confirmSheet('Tawarkan remis?', 'Lawan harus menyetujuinya.', 'Kirim', function () {
        VC.pvpAct(G.mid, 'draw_offer').then(function () { toast('Tawaran remis dikirim.'); }).catch(function (e) { toast(VC.errText(e)); });
      });
      return;
    }
    if (G.mode === 'friend') { confirmSheet('Sepakat remis?', 'Permainan berakhir seri.', 'Ya, remis', function () { finishGame('d', 'sepakat'); }); return; }
    if (G.hist.length < 4) { toast('Terlalu awal untuk menawarkan remis.'); return; }
    var sc = evalPos(G.pos) * (G.pos.turn === G.you ? -1 : 1);
    if (sc < 80) finishGame('d', 'sepakat');
    else toast(G.names[G.you === 'w' ? 'b' : 'w'] + ' menolak remis.');
  };
  $('acResign').onclick = function () {
    if (!G || G.over) return;
    if (G.mode === 'online') { confirmSheet('Menyerah?', 'Kamu akan kalah dan ratingmu disesuaikan.', 'Menyerah', function () { VC.pvpAct(G.mid, 'resign').catch(function (e) { toast(VC.errText(e)); }); }); return; }
    var w = G.mode === 'friend' ? (G.pos.turn === 'w' ? 'b' : 'w') : (G.you === 'w' ? 'b' : 'w');
    confirmSheet('Menyerah?', 'Permainan akan berakhir dan kamu dinyatakan kalah.', 'Menyerah', function () { finishGame(w, 'menyerah'); });
  };
  $('gBack').onclick = function () {
    if (!G || G.over) { show('home'); return; }
    confirmSheet('Keluar dari permainan?', 'Permainan yang belum selesai akan dianggap berhenti dan tidak dihitung.', 'Keluar', function () {
      if (G.mode === 'online') { VC.pvpAct(G.mid, 'resign').catch(function () {}); VC.unwatch(G.mid); G = null; show('home'); return; }
      if (G.timer) clearTimeout(G.timer);
      G.token++; sfAbort(); G = null; show('home');
    });
  };

  /* ---------- catatan langkah ---------- */
  function moveText() {
    var s = '', i;
    for (i = 0; i < G.hist.length; i++) {
      if (i % 2 === 0) s += (i / 2 + 1) + '. ';
      s += G.hist[i].san + ' ';
    }
    return s.trim() || '(belum ada langkah)';
  }
  function pgnText(res) {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    var tag = res === 'w' ? '1-0' : res === 'b' ? '0-1' : '1/2-1/2';
    return '[Event "ViChess ' + (G.mode === 'online' ? 'Online' : G.mode === 'rated' ? 'Cepat' : G.mode === 'bot' ? 'Latihan' : 'Teman') + '"]\n' +
      '[Date "' + d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate()) + '"]\n' +
      '[White "' + G.names.w + '"]\n[Black "' + G.names.b + '"]\n' +
      '[Result "' + tag + '"]\n\n' + moveText() + ' ' + tag;
  }

  /* ---------- selesai ---------- */
  var lastSavedGame = null, lastRes = null;

  function finishGame(res, reason, skipNet) {
    if (G.over) return;
    if (G.mode === 'online' && !skipNet) { VC.pvpAct(G.mid, 'end', res, reason).catch(function () {}); return; }
    if (G.timer) clearTimeout(G.timer);
    G.token++; G.thinking = false; G.over = { res: res, reason: reason }; sfAbort();
    if (reason !== 'mat') playSfx('game_end');
    renderGame();
    if (G.mode === 'online') {
      VC.unwatch(G.mid);
      var me = G.you, s0 = res === 'd' ? 0.5 : (res === me ? 1 : 0);
      var mine = { old: profile.elo, ne: profile.elo, delta: 0, g0: profile.games };
      profile.games++; if (s0 === 1) profile.w++; else if (s0 === 0) profile.l++; else profile.d++;
      lastSavedGame = saveMatchRecord(res, reason, mine.old, mine.ne, mine.delta);
      VC.getProfile().then(function (p) {
        if (!p) return;
        mine.ne = p.elo; mine.delta = p.elo - mine.old; profile = p;
        if (lastSavedGame) { lastSavedGame.eloAfter = p.elo; lastSavedGame.eloDelta = mine.delta; saveHistoryAll(); }
        if (!$('s-result').hidden && lastRes) showResult(lastRes.res, lastRes.reason, lastRes.ec, lastRes.cr, lastRes.gv);
      }).catch(function () {});
      showResult(res, reason, mine, 0, lastSavedGame);
      return;
    }
    var ec = null, cr = 0;
    if (G.mode === 'bot' && res === G.you && !G.lv.norate) {
      cr = G.helps === 0 ? 3 : G.helps <= 3 ? 2 : 1;
      if (!profile.crowns) profile.crowns = {};
      if (cr > (profile.crowns[G.lv.id] || 0)) { profile.crowns[G.lv.id] = cr; saveProfile(); }
    }
    if (G.mode === 'rated' && !guest && VC.ok()) {
      var sr = res === 'd' ? 'd' : (res === G.you ? 'w' : 'l');
      var ucis = G.hist.map(function (h) { return uciOf(h.m); }).join(' ');
      var gv = saveMatchRecord(res, reason, profile.elo, profile.elo, 0);
      lastSavedGame = gv;
      ec = { old: profile.elo, ne: profile.elo, delta: 0, g0: profile.games, pending: true };
      VC.submitBotGame(G.lv.id, sr, G.you, ucis).then(function (d) {
        ec = { old: d.old_elo, ne: d.new_elo, delta: d.delta, g0: d.games - 1 };
        profile.elo = d.new_elo; profile.games = d.games; profile.w = d.wins; profile.d = d.draws; profile.l = d.losses;
        if (gv) { gv.eloBefore = d.old_elo; gv.eloAfter = d.new_elo; gv.eloDelta = d.delta; saveHistoryAll(); }
        if (!$('s-result').hidden && lastRes) showResult(lastRes.res, lastRes.reason, ec, cr, gv);
      }).catch(function (ex) {
        ec = { err: VC.errText(ex) };
        if (!$('s-result').hidden && lastRes) showResult(lastRes.res, lastRes.reason, ec, cr, gv);
      });
      showResult(res, reason, ec, cr, gv);
      return;
    }
    var saved = saveMatchRecord(res, reason, profile ? profile.elo : 800, profile ? profile.elo : 800, 0);
    lastSavedGame = saved;
    showResult(res, reason, ec, cr, saved);
  }

  function showResult(res, reason, ec, cr, gv) {
    lastRes = { res: res, reason: reason, ec: ec, cr: cr, gv: gv };
    var you = G.you, me = G.mode !== 'friend', won = me && res === you, draw = res === 'd';
    $('resTitle').textContent = !me ? (draw ? 'Remis' : (res === 'w' ? 'Putih Menang' : 'Hitam Menang')) : (draw ? 'Remis' : won ? 'Anda Menang!' : 'Anda Kalah');
    $('resSub').textContent = REASON[reason] || '';
    var opp = you === 'w' ? 'b' : 'w';
    function box(s, label) {
      var av;
      if (me && s === you) av = '<span class="ltr">' + avInner(profile) + '</span>';
      else if (G.mode === 'online') av = G.oppAv ? '<img src="' + esc(G.oppAv) + '" alt="">' : '<span class="ltr">' + esc(initial(G.names[s])) + '</span>';
      else if (me) av = avatarSvg(G.lv);
      else av = '<svg class="res-pawn" viewBox="0 0 100 100"><use href="#p-p"/></svg>';
      return '<div class="res-pl"><div class="res-av' + (res === s ? ' win' : draw ? '' : ' lose') + '">' + av + '</div><div class="res-nm">' + esc(label) + '</div></div>';
    }
    $('resVs').innerHTML = box(you, G.names[you]) + '<div class="res-vt">vs.</div>' + box(opp, G.names[opp]);
    $('resNew').textContent = G.mode === 'online' ? 'Baru 10 mnt' : 'Lawan Baru';
    var rt = $('resRt');
    if (ec && ec.err) rt.innerHTML = '<p class="hint">' + esc(ec.err) + '</p>';
    else if (ec && ec.pending) rt.innerHTML = '<p class="hint">Menyimpan rating ke server…</p>';
    else if (ec) {
      var d = ec.delta;
      rt.innerHTML = '<svg class="tm" viewBox="0 0 48 48"><rect x="19" y="3" width="10" height="6" rx="2" fill="#6aa23a"/><circle cx="24" cy="27" r="17" fill="#81b64c"/><circle cx="24" cy="27" r="13" fill="#f4f2ee"/><path d="M24 27L21 16" stroke="#2f2d2a" stroke-width="3" stroke-linecap="round"/></svg>' +
        '<b>' + ec.ne + (ec.g0 + 1 < PROV ? '?' : '') + '<i class="' + (d >= 0 ? 'up' : 'dn') + '">' + (d >= 0 ? '+' : '') + d + '</i></b><p>Cepat</p>';
    } else if (cr) rt.innerHTML = '<div class="crwres">' + crownIcons(cr) + '</div><p class="hint">' + cr + ' mahkota' + (G.helps ? ' · ' + G.helps + ' batal langkah' : ' tanpa bantuan') + '</p>';
    else rt.innerHTML = '';
    var c = coachById(coachSelId);
    $('resCoachAv').innerHTML = '<img class="avsvg" src="' + coachImgUrl(c) + '" alt="' + esc(c.name) + '">';
    $('resCoachMsg').textContent = draw ? 'Permainan berakhir imbang! Mari kita lihat langkah mana yang bisa ditingkatkan.' : won ? 'Anda menang! Kerja bagus. Mari kita ulas permainannya bersama.' : 'Tidak apa-apa, ini kesempatan belajar! Ayo kita ulas bersama.';
    var rv = $('resReview'), st = $('resSt');
    rv.hidden = !(gv && gv.moves && gv.moves.length);
    if (gv && gv.review) {
      var k = you === 'w' ? 'w' : 'b', ct = gv.review.counts[k];
      st.innerHTML = [['#5bc0be', '!', ct.great, 'Luar biasa'], ['#4e9f50', '★', ct.best, 'Terbaik'], ['#a0c850', '✓', ct.good, 'Bagus']].map(function (x) {
        return '<div><div class="rw"><span class="ci" style="background:' + x[0] + '">' + x[1] + '</span>' + x[2] + '</div><span class="lb" style="color:' + x[0] + '">' + x[3] + '</span></div>';
      }).join('');
      st.hidden = false;
    } else st.hidden = true;
    show('result');
  }
  $('resClose').onclick = function () { show('home'); };
  $('resAgain').onclick = function () {
    if (G.mode === 'online') { pvpSearch(); return; }
    if (G.mode === 'rated') startRated();
    else if (G.mode === 'bot') startGame({ mode: 'bot', lv: G.lv, you: G.you === 'w' ? 'b' : 'w' });
    else startGame({ mode: 'friend' });
  };
  $('resNew').onclick = function () { if (G.mode === 'online') pvpSearch(); else if (G.mode === 'bot') show('bot'); else show('new'); };
  $('resShare').onclick = function () {
    var txt = pgnText(lastRes ? lastRes.res : 'd');
    if (navigator.share) navigator.share({ text: txt }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast('PGN disalin.'); }, function () { toast('Gagal menyalin.'); });
    else toast('Fitur berbagi tidak didukung browser ini.');
  };
  $('resReview').onclick = function () { if (lastSavedGame) openReview(lastSavedGame); };

  /* ---------- online 1v1 ---------- */
  var pvpT = null, pvpBusy = false;
  function pvpSearch() {
    if (guest || !VC.ok()) { toast('Masuk dengan akun untuk bermain melawan pemain lain.'); setMode('login'); show('email'); return; }
    if (pvpBusy) return; pvpBusy = true;
    openSheet('<h3>Mencari lawan…</h3><p class="sub">Menunggu pemain lain menekan Memulai permainan (10 mnt, berating).</p><div class="btns"><button class="btn ghost" data-a="x">Batal</button></div>', {
      lock: true,
      bind: function (r) { r.querySelector('[data-a="x"]').onclick = function () { pvpStop(); closeSheet(); }; }
    });
    function poll() {
      if (!pvpBusy) return;
      VC.pvpFind().then(function (d) {
        if (!pvpBusy) return;
        if (d.status === 'matched') { pvpStop(); closeSheet(); pvpEnter(d.match_id); return; }
        pvpT = setTimeout(poll, 2000);
      }).catch(function (e) { pvpStop(); closeSheet(); toast(VC.errText(e)); });
    }
    poll();
  }
  function pvpStop() { pvpBusy = false; clearTimeout(pvpT); VC.pvpCancel(); }
  function pvpEnter(id) {
    VC.pvpGet(id).then(function (m) {
      var you = m.white_id === profile.id ? 'w' : 'b', oppId = you === 'w' ? m.black_id : m.white_id;
      return VC.oppProfile(oppId).then(function (op) {
        var names = {}, elos = {};
        names[you] = profile.name; elos[you] = fmtElo(profile);
        names[you === 'w' ? 'b' : 'w'] = op.name; elos[you === 'w' ? 'b' : 'w'] = fmtElo({ elo: op.elo, games: 9 });
        startGame({ mode: 'online', mid: id, you: you, names: names, elos: elos, oppAv: op.avatar_url, row: m });
      });
    }).catch(function (e) { toast(VC.errText(e)); });
  }
  function onlineBoot(m) {
    G.netN = 0; G.drawAsked = false; onlineSync(m);
    VC.watch(G.mid, onlineSync);
    G.poll = setInterval(function () { if (!G || G.mode !== 'online' || G.over) { clearInterval(G.poll); return; } VC.pvpGet(G.mid).then(onlineSync).catch(function () {}); }, 4000);
  }
  function onlineSync(m) {
    if (!G || G.mode !== 'online' || !m) return;
    var list = m.moves ? m.moves.trim().split(/\s+/) : [];
    while (G.netN < list.length && !G.over) {
      var u = list[G.netN++], mv = G.legal.filter(function (x) { return uciOf(x) === u; })[0];
      if (!mv) break; applyMove(mv, true);
    }
    G.clocks.w = m.w_ms; G.clocks.b = m.b_ms; G.last = Date.now(); renderClocks();
    var other = G.you === 'w' ? 'b' : 'w';
    if (m.draw_offer === other && !G.drawAsked && !G.over) {
      G.drawAsked = true;
      openSheet('<h3>Lawan menawarkan remis</h3><div class="btns"><div class="row2"><button class="btn ghost" data-a="no">Tolak</button><button class="btn" data-a="ok">Terima</button></div></div>', {
        lock: true,
        bind: function (r) {
          r.querySelector('[data-a="no"]').onclick = function () { closeSheet(); G.drawAsked = false; VC.pvpAct(G.mid, 'draw_no').catch(function () {}); };
          r.querySelector('[data-a="ok"]').onclick = function () { closeSheet(); VC.pvpAct(G.mid, 'draw_yes').catch(function (e) { toast(VC.errText(e)); }); };
        }
      });
    } else if (!m.draw_offer) G.drawAsked = false;
    if (m.status === 'done' && !G.over) { clearInterval(G.poll); finishGame(m.result, m.reason, true); }
  }

  /* =====================================================================
     RIWAYAT PERMAINAN & ULASAN PERMAINAN
     ===================================================================== */
  var HIST_KEY = 'vichess.history.v1';
  var HIST = (function () {
    try { var a = JSON.parse(lsGet(HIST_KEY) || '[]'); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  })();
  var histFilter = 'all', histShowAll = false;
  var curReviewGame = null, rpIdx = 0;

  function saveHistoryAll() { lsSet(HIST_KEY, JSON.stringify(HIST.slice(0, 60))); }

  function saveMatchRecord(res, reason, eloBefore, eloAfter, eloDelta) {
    if (!G || (!G.hist.length && reason !== 'menyerah')) return null;
    var you = G.you, opp = you === 'w' ? 'b' : 'w';
    var myRes = res === 'd' ? 'd' : (res === you ? 'w' : 'l');
    var oppIsBot = G.mode === 'bot' || G.mode === 'rated';
    var item = {
      id: Date.now() + '_' + Math.floor(Math.random() * 10000),
      ts: Date.now(),
      mode: G.mode,
      you: you,
      res: res,
      myRes: myRes,
      reason: reason,
      oppName: G.names[opp],
      oppElo: G.elos[opp],
      oppBotId: oppIsBot && G.lv ? G.lv.id : null,
      oppBotFile: oppIsBot && G.lv ? (G.lv.file || G.lv.name) : null,
      oppCoachUrl: oppIsBot && G.lv && G.lv.coachUrl ? G.lv.coachUrl : null,
      oppAv: G.oppAv || null,
      myName: G.names[you],
      myElo: fmtElo(profile),
      myAv: profile ? profile.avatar : null,
      eloBefore: eloBefore,
      eloAfter: eloAfter,
      eloDelta: eloDelta,
      moves: G.hist.map(function (h) { return { uci: uciOf(h.m), san: h.san }; }),
      moveCount: G.hist.length,
      review: null
    };
    HIST.unshift(item);
    saveHistoryAll();
    return item;
  }

  function oppAvHtml(g) {
    if (g.oppCoachUrl) return '<img src="' + esc(g.oppCoachUrl) + '" alt="">';
    if (g.oppBotFile) return '<img src="' + AVURL + encodeURIComponent(g.oppBotFile) + '.png" alt="">';
    if (g.oppAv) return '<img src="' + esc(g.oppAv) + '" alt="">';
    return esc(initial(g.oppName));
  }
  function modeIconHtml(mode) {
    if (mode === 'bot') return '<svg viewBox="0 0 24 24" fill="#9fb2c7"><rect x="3" y="4" width="18" height="13" rx="2"/><circle cx="9" cy="10" r="1.5" fill="#1d1c1a"/><circle cx="15" cy="10" r="1.5" fill="#1d1c1a"/><rect x="8" y="18" width="8" height="2" rx="1"/></svg>';
    if (mode === 'friend') return '<svg viewBox="0 0 24 24" fill="#bfbab0"><circle cx="9" cy="8" r="3.5"/><path d="M2 19c0-4 3-6.5 7-6.5s7 2.5 7 6.5z"/><circle cx="16.5" cy="9" r="3"/><path d="M13 19c0-3 2-5 5-5s4 2 4 5z"/></svg>';
    return '<svg viewBox="0 0 48 48"><rect x="19" y="3" width="10" height="6" rx="2" fill="#6aa23a"/><circle cx="24" cy="27" r="17" fill="#81b64c"/><circle cx="24" cy="27" r="13" fill="#f4f2ee"/><path d="M24 27L21 16" stroke="#2f2d2a" stroke-width="3" stroke-linecap="round"/></svg>';
  }

  function renderHistory() {
    var box = $('histBox'), allBtn = $('histAllBtn'), cnt = $('histCount');
    if (!box) return;
    cnt.textContent = HIST.length;
    var list = HIST.filter(function (g) { return histFilter === 'all' || g.myRes === histFilter; });
    if (!list.length) {
      box.innerHTML = '<div class="h-empty">Belum ada riwayat permainan' + (histFilter !== 'all' ? ' untuk filter ini' : '') + '.</div>';
      allBtn.hidden = true;
      return;
    }
    var shown = histShowAll ? list : list.slice(0, 5);
    box.innerHTML = '<div class="hist-list">' + shown.map(function (g) {
      var myK = g.you === 'w' ? 'w' : 'b';
      var acc = g.review ? (g.review.acc[myK] + '%') : '-';
      var badge = g.myRes === 'w' ? '+' : (g.myRes === 'l' ? '−' : '=');
      var lbl = g.mode === 'online' ? 'Online' : g.mode === 'rated' ? 'Cepat' : g.mode === 'bot' ? 'Bot' : 'Lokal';
      var movesFull = Math.ceil(g.moveCount / 2);
      return '<button class="hrow" data-gid="' + esc(g.id) + '">' +
        '<span class="hmode">' + modeIconHtml(g.mode) + '</span>' +
        '<span class="hav">' + oppAvHtml(g) + '</span>' +
        '<span class="hinfo"><div class="hname-row"><b>' + esc(g.oppName) + '</b><span>(' + esc(g.oppElo) + ')</span></div>' +
        '<div class="hsub">' + lbl + ' · ' + movesFull + ' langkah · ' + esc(REASON[g.reason] || '') + '</div></span>' +
        '<span class="hbadge ' + g.myRes + '">' + badge + '</span>' +
        '<span class="hacc' + (g.review ? '' : ' un') + '">' + acc + '</span>' +
        '</button>';
    }).join('') + '</div>';
    allBtn.hidden = list.length <= 5;
    allBtn.textContent = histShowAll ? 'Tampilkan Lebih Sedikit' : 'Lihat Semua Partai (' + list.length + ')';
    box.querySelectorAll('[data-gid]').forEach(function (btn) {
      btn.onclick = function () {
        var g = HIST.filter(function (x) { return x.id === btn.dataset.gid; })[0];
        if (g) openReview(g);
      };
    });
  }
  $('histTabs').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.htab') : null;
    if (!b) return;
    histFilter = b.dataset.f;
    $('histTabs').querySelectorAll('.htab').forEach(function (x) { x.classList.toggle('on', x === b); });
    try { renderHistory(); } catch (er) { console.error(er); }
  });
  $('histAllBtn').onclick = function () { histShowAll = !histShowAll; try { renderHistory(); } catch (er) { console.error(er); } };

  var CAT_INFO = [
    ['brilliant', 'Brilian', '#1baca6', '!!'],
    ['great', 'Luar Biasa', '#5bc0be', '!'],
    ['best', 'Terbaik', '#4e9f50', '★'],
    ['excellent', 'Bagus Sekali', '#81b64c', '✓'],
    ['good', 'Bagus', '#a0c850', '•'],
    ['book', 'Teori', '#c49b63', '📖'],
    ['inaccuracy', 'Kurang Tepat', '#f5c32c', '?!'],
    ['mistake', 'Kesalahan', '#e68a2e', '?'],
    ['miss', 'Terlewat', '#e06c53', '×'],
    ['blunder', 'Blunder', '#d1544a', '??']
  ];

  function evalWhite(pos) {
    var e = evalPos(pos);
    return pos.turn === 'w' ? e : -e;
  }
  function winProb(cp) { return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); }

  function runAnalysis(g, onDone) {
    var pos = fromFEN(START_FEN);
    var total = g.moves.length;
    var evals = [evalWhite(pos)];
    var steps = [];
    var counts = {
      w: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, miss: 0, blunder: 0 },
      b: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, miss: 0, blunder: 0 }
    };
    var accList = { w: [], b: [] };
    var phaseSum = { w: { open: [], mid: [], end: [] }, b: { open: [], mid: [], end: [] } };
    var idx = 0;

    openSheet(
      '<div class="scan-box"><h3>Memindai Permainan…</h3><p id="scanTxt">0 / ' + total + ' langkah</p><div class="scan-bar"><i id="scanBar"></i></div></div>',
      { lock: true }
    );

    function stepBatch() {
      var batch = 0;
      while (idx < total && batch < 3) {
        var mvObj = g.moves[idx];
        var side = pos.turn;
        var legal = legalMoves(pos);
        var m = legal.filter(function (x) { return uciOf(x) === mvObj.uci; })[0];
        if (!m) { idx++; continue; }

        var bestCp = -Infinity, bestMove = legal[0];
        var playedCp = 0;
        var depth = total > 60 ? 1 : 2;
        for (var j = 0; j < legal.length; j++) {
          var np = makeMove(pos, legal[j]);
          var sc = -search(np, depth - 1, -Infinity, Infinity, 1, 0);
          if (sc > bestCp) { bestCp = sc; bestMove = legal[j]; }
          if (legal[j].from === m.from && legal[j].to === m.to && legal[j].promo === m.promo) playedCp = sc;
        }
        var cpLoss = Math.max(0, bestCp - playedCp);
        var wpBefore = winProb(side === 'w' ? bestCp : -bestCp);
        var wpAfter = winProb(side === 'w' ? playedCp : -playedCp);
        var wpLoss = Math.max(0, side === 'w' ? (wpBefore - wpAfter) : (wpAfter - wpBefore));
        var moveAcc = Math.max(10, Math.min(100, 103.1668 * Math.exp(-0.04354 * wpLoss) - 3.1669));
        accList[side].push(moveAcc);

        var moveNo = Math.floor(idx / 2) + 1;
        var cat = 'good';
        var isSac = m.piece.toLowerCase() !== 'p' && m.piece.toLowerCase() !== 'k' && isAtt(makeMove(pos, m).board, m.to, side === 'w' ? 'b' : 'w') && !m.cap;
        if (moveNo <= 5 && cpLoss < 35) cat = 'book';
        else if (cpLoss <= 10 && bestCp > 120 && isSac) cat = 'brilliant';
        else if (cpLoss <= 10 && bestCp > 150) cat = 'great';
        else if (cpLoss <= 15 || (bestMove && uciOf(bestMove) === mvObj.uci)) cat = 'best';
        else if (cpLoss <= 35) cat = 'excellent';
        else if (cpLoss <= 70) cat = 'good';
        else if (cpLoss <= 130) cat = 'inaccuracy';
        else if (cpLoss <= 240) cat = 'mistake';
        else if (bestCp >= 200 && playedCp < 50) cat = 'miss';
        else cat = 'blunder';

        counts[side][cat]++;
        if (moveNo <= 10) phaseSum[side].open.push(moveAcc);
        else if (moveNo <= 25) phaseSum[side].mid.push(moveAcc);
        else phaseSum[side].end.push(moveAcc);

        var nextPos = makeMove(pos, m);
        var evW = evalWhite(nextPos);
        evals.push(evW);
        steps.push({
          idx: idx,
          side: side,
          san: mvObj.san,
          bestSan: bestMove ? toSAN(pos, bestMove, legal) : mvObj.san,
          cat: cat,
          cpLoss: Math.round(cpLoss),
          evalW: evW,
          fen: null
        });
        pos = nextPos;
        idx++;
        batch++;
      }
      var pct = total ? Math.round((idx / total) * 100) : 100;
      if ($('scanBar')) $('scanBar').style.width = pct + '%';
      if ($('scanTxt')) $('scanTxt').textContent = idx + ' / ' + total + ' langkah';

      if (idx < total) setTimeout(stepBatch, 20);
      else {
        var avg = function (arr) { return arr.length ? Math.round((arr.reduce(function (a, b) { return a + b; }, 0) / arr.length) * 10) / 10 : 75; };
        var accW = avg(accList.w), accB = avg(accList.b);
        var estElo = function (acc) { return Math.max(400, Math.min(2850, Math.round(400 + (acc / 100) * 2000))); };
        g.review = {
          acc: { w: accW, b: accB },
          est: { w: estElo(accW), b: estElo(accB) },
          counts: counts,
          evals: evals,
          steps: steps,
          phase: {
            open: { w: Math.round(avg(phaseSum.w.open)), b: Math.round(avg(phaseSum.b.open)) },
            mid: { w: Math.round(avg(phaseSum.w.mid)), b: Math.round(avg(phaseSum.b.mid)) },
            end: { w: Math.round(avg(phaseSum.w.end)), b: Math.round(avg(phaseSum.b.end)) }
          }
        };
        saveHistoryAll();
        closeSheet();
        onDone(g);
      }
    }
    setTimeout(stepBatch, 40);
  }

  function openReview(g) {
    curReviewGame = g;
    function maybePlayBrilliant(game) {
      if (!game || !game.review || brilliantPlayedIds[game.id]) return;
      var myKey = game.you === 'w' ? 'w' : 'b';
      if (game.review.counts[myKey] && game.review.counts[myKey].brilliant > 0) {
        brilliantPlayedIds[game.id] = true;
        playSfx('brilliant');
      }
    }
    if (!g.review) runAnalysis(g, function (res) { renderReview(res); show('review'); maybePlayBrilliant(res); });
    else { renderReview(g); show('review'); maybePlayBrilliant(g); }
  }

  function renderEvalGraph(evals) {
    var w = 480, h = 74, mid = h / 2;
    if (!evals || evals.length < 2) return '';
    var pts = ['0,' + mid];
    for (var i = 0; i < evals.length; i++) {
      var x = (i / (evals.length - 1)) * w;
      var clamped = Math.max(-700, Math.min(700, evals[i]));
      var y = mid - (clamped / 700) * (mid - 4);
      pts.push(x.toFixed(1) + ',' + y.toFixed(1));
    }
    pts.push(w + ',' + mid);
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
      '<line x1="0" y1="' + mid + '" x2="' + w + '" y2="' + mid + '" stroke="#5a5750" stroke-width="1"/>' +
      '<polygon points="' + pts.join(' ') + '" fill="#f2f1ed"/>' +
      '</svg>';
  }

  function renderReview(g) {
    var r = g.review;
    $('rvGraph').innerHTML = renderEvalGraph(r.evals);
    var myName = g.you === 'w' ? g.myName : g.oppName;
    var blName = g.you === 'b' ? g.myName : g.oppName;
    var wAv = g.you === 'w' ? (g.myAv ? '<img src="' + esc(g.myAv) + '">' : esc(initial(g.myName))) : oppAvHtml(g);
    var bAv = g.you === 'b' ? (g.myAv ? '<img src="' + esc(g.myAv) + '">' : esc(initial(g.myName))) : oppAvHtml(g);
    var wWin = g.res === 'w', bWin = g.res === 'b';

    var rowsHtml = CAT_INFO.map(function (c) {
      var key = c[0], label = c[1], color = c[2], sym = c[3];
      return '<div class="rv-row">' +
        '<span class="rn">' + label + '</span>' +
        '<span class="rc" style="color:' + (r.counts.w[key] ? color : 'var(--ink-3)') + '">' + r.counts.w[key] + '</span>' +
        '<span class="rv-ic" style="background:' + color + '">' + sym + '</span>' +
        '<span class="rc" style="color:' + (r.counts.b[key] ? color : 'var(--ink-3)') + '">' + r.counts.b[key] + '</span>' +
        '</div>';
    }).join('');

    var phaseRow = function (lbl, k) {
      var pv = r.phase[k];
      return '<div class="rv-adv-row"><span class="l">' + lbl + '</span><span></span><span class="r">' + pv.w + '% · ' + pv.b + '%</span></div>';
    };

    $('rvBody').innerHTML =
      '<div class="rv-players">' +
        '<span class="rv-pl-lbl">Pemain</span>' +
        '<div class="rv-p"><div class="rv-pav ' + (wWin ? 'win' : 'lose') + '">' + wAv + '</div><b>' + esc(myName) + '</b></div>' +
        '<div class="rv-p"><div class="rv-pav ' + (bWin ? 'win' : 'lose') + '">' + bAv + '</div><b>' + esc(blName) + '</b></div>' +
      '</div>' +
      '<div class="rv-acc-row">' +
        '<span class="rv-pl-lbl">Akurasi</span>' +
        '<div class="rv-acc w">' + r.acc.w + '</div>' +
        '<div class="rv-acc b">' + r.acc.b + '</div>' +
      '</div>' +
      '<div class="rv-table">' + rowsHtml + '</div>' +
      '<div class="rv-rating-row">' +
        '<span class="rv-pl-lbl">Estimasi Rating</span>' +
        '<div class="rv-acc w">' + r.est.w + '</div>' +
        '<div class="rv-acc b">' + r.est.b + '</div>' +
      '</div>' +
      '<div class="rv-adv"><h4>Fase Permainan</h4>' +
        phaseRow('Pembukaan', 'open') +
        phaseRow('Babak Tengah', 'mid') +
        phaseRow('Babak Akhir', 'end') +
      '</div>';
  }
  $('rvBack').onclick = function () { show('home'); };
  $('rvNew').onclick = function () { show('new'); };
  $('rvShare').onclick = function () {
    if (!curReviewGame) return;
    var s = curReviewGame.moves.map(function (m, i) { return (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + m.san; }).join(' ');
    toast('Notasi disalin!');
    try { navigator.clipboard.writeText(s); } catch (e) {}
  };
  $('rvStartBtn').onclick = function () {
    if (!curReviewGame) return;
    rpIdx = 0;
    renderRevPlay();
    show('revplay');
  };

  /* Mode Mulai Ulasan (Langkah demi Langkah) */
  function renderRevPlay() {
    var g = curReviewGame, r = g.review;
    var pos = fromFEN(START_FEN), lastM = null;
    for (var i = 0; i < rpIdx; i++) {
      var u = g.moves[i].uci;
      var leg = legalMoves(pos);
      var m = leg.filter(function (x) { return uciOf(x) === u; })[0];
      if (!m) break;
      lastM = m; pos = makeMove(pos, m);
    }
    var flip = g.you === 'b';
    var html = '', row, f, x, y, s, p, cls;
    for (row = 0; row < 8; row++) {
      for (f = 0; f < 8; f++) {
        x = flip ? 7 - f : f; y = flip ? 7 - row : row; s = y * 8 + x; p = pos.board[s];
        cls = 'sq ' + (((x + y) & 1) ? 'd' : 'l');
        if (lastM && (s === lastM.from || s === lastM.to)) cls += ' lm';
        html += '<div class="' + cls + '">' +
          (f === 0 ? '<span class="co r">' + (8 - y) + '</span>' : '') +
          (row === 7 ? '<span class="co f">' + FILES[x] + '</span>' : '') +
          (p ? pcSvg(p) : '') + '</div>';
      }
    }
    $('rpBoard').innerHTML = html;
    applyLook();

    var evW = r.evals[rpIdx] || 0;
    var pct = Math.max(5, Math.min(95, winProb(evW)));
    $('rpEvalFill').style.width = pct + '%';
    $('rpSub').textContent = 'Langkah ' + rpIdx + ' / ' + g.moves.length;

    if (rpIdx === 0) {
      $('rpNote').innerHTML = '<span class="rv-ic" style="background:#81b64c">★</span><div><b>Posisi awal</b><span>Tekan &gt; untuk menelusuri langkah.</span></div>';
    } else {
      var st = r.steps[rpIdx - 1];
      var ci = CAT_INFO.filter(function (c) { return c[0] === st.cat; })[0] || CAT_INFO[4];
      var desc = st.cat === 'best' || st.cat === 'great' || st.cat === 'book' || st.cat === 'brilliant'
        ? 'Langkah yang sangat baik! Evaluasi: ' + (st.evalW >= 0 ? '+' : '') + (st.evalW / 100).toFixed(2)
        : 'Alternatif lebih baik: ' + st.bestSan + ' (selisih ' + (st.cpLoss / 100).toFixed(2) + ' pion)';
      $('rpNote').innerHTML = '<span class="rv-ic" style="background:' + ci[2] + '">' + ci[3] + '</span><div><b>' + esc(st.san) + ' — ' + ci[1] + '</b><span>' + esc(desc) + '</span></div>';
    }

    var mvHtml = '';
    for (var j = 0; j < g.moves.length; j++) {
      if (j % 2 === 0) mvHtml += '<span class="mn">' + (j / 2 + 1) + '.</span>';
      mvHtml += '<button class="mv' + (j === rpIdx - 1 ? ' cur' : '') + '" data-i="' + (j + 1) + '">' + esc(g.moves[j].san) + '</button>';
    }
    var mvEl = $('rpMoves');
    mvEl.innerHTML = mvHtml;
    mvEl.querySelectorAll('[data-i]').forEach(function (b) {
      b.onclick = function () { rpIdx = +b.dataset.i; renderRevPlay(); };
    });
  }
  $('rpBack').onclick = function () { show('review'); };
  $('rpFirst').onclick = function () { rpIdx = 0; renderRevPlay(); };
  $('rpPrev').onclick = function () { if (rpIdx > 0) { rpIdx--; renderRevPlay(); } };
  $('rpNext').onclick = function () { if (curReviewGame && rpIdx < curReviewGame.moves.length) { rpIdx++; renderRevPlay(); } };
  $('rpLast').onclick = function () { if (curReviewGame) { rpIdx = curReviewGame.moves.length; renderRevPlay(); } };

  /* ---------- awal ---------- */
  function coachKey() { return COACH_KEY + (profile && !guest && profile.id ? '.' + profile.id : ''); }
  function loadCoach() { coachSelId = lsGet(coachKey()) || lsGet(COACH_KEY) || 'david'; }
  preloadAllSounds();
  updateMuteIcons();
  applyLook();
  syncCoachUI();
  VC.init().then(function (ok) { return ok ? VC.restore() : null; }).then(function (p) {
    if (p) { profile = p; guest = false; enterHome(); } else show('welcome');
  });
})();
