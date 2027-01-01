'use strict';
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
    volume: 0.5, // rekaman Levy lebih kencang dari pelatih lain (1 = penuh)
    say: "Hey, it's Levy, GothamChess! Ready to play? Pick your color and let's go.",
    msPerSound: 55,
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

function coachKey() { return COACH_KEY; }
function loadCoach() {
  var v = lsGet(coachKey());
  if (v && COACHES.some(function (c) { return c.id === v; })) coachSelId = v;
}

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

var MOUTH_SHAPES = {
  A: { w: 0.10, h: 0.015 }, B: { w: 0.11, h: 0.030 }, C: { w: 0.13, h: 0.050 },
  D: { w: 0.16, h: 0.085 }, E: { w: 0.09, h: 0.070 }, F: { w: 0.07, h: 0.055 },
  G: { w: 0.11, h: 0.025 }, H: { w: 0.12, h: 0.040 }, X: { w: 0.10, h: 0.010 }
};
var MOUTH_Y = 62;
var MOUTH_S = 1;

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

function showViseme(inst, v) {
  if (!inst) return;
  if (inst.mixer) { inst.mixer.viseme(v); return; }
  var names = inst.animationNames || [];
  var name = visemeName(names, v);

  if (name) {
    fakeMouthHide();
    try {
      if (lipPrev && lipPrev !== name) inst.stop(lipPrev);
      inst.play(name);
      lipPrev = name;
    } catch (e) {}
    return;
  }
  if (lipReuse.length) {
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
  fakeMouthShow(v);
}

function runLipSync(coach, inst, container) {
  if (!LIPSYNC_ENABLED || !coach.msPerSound || !coach.say) return;
  var names = inst.animationNames || [];
  lipReuse = names.filter(function (n) {
    return /mouth|talk|speak|lip|mimic|speech/i.test(n) && !/^viseme/i.test(n);
  });
  var haveViseme = VISEMES.some(function (v) { return !!visemeName(names, v); });
  if (!haveViseme && !lipReuse.length) {
    lipFake = document.createElement('div');
    lipFake.className = 'fakemouth';
    container.appendChild(lipFake);
  }
  var seq = textToVisemes(coach.say);
  var words = seq.filter(function (x) { return x.v !== 'X'; });
  var total = seq.reduce(function (n, x) { return n + x.w; }, 0);
  var token = ++lipToken, begin = Date.now(), shown = 'X', changed = 0;

  function step() {
    if (token !== lipToken || activeRive !== inst) return;
    var a = activeVo, v = 'X', done = false, now = Date.now();
    if (a) {
      var env = a.src ? voiceEnvelope(a.src) : null, t = a.currentTime;
      if (a.ended) done = true;
      else if (!a.paused && t > 0 && env !== 'wait') {
        if (env) {
          var i = Math.floor(t / LIP_FRAME);
          if (env.cum[i] > (env.cum[i - 1] || 0)) v = pickViseme(words, (env.cum[i] - 0.5) / env.total);
        } else if (isFinite(a.duration) && a.duration) v = pickViseme(seq, t / a.duration);
      }
    } else if (isMuted || now - begin > 6000) {
      /* tanpa suara: gerak pelan mengikuti teks */
      var part = (now - begin) / (total * 130);
      if (part >= 1) done = true; else v = pickViseme(seq, part);
    }
    if (done) { showViseme(inst, 'X'); return; }
    /* tahan tiap bentuk mulut sebentar supaya halus */
    if (v !== shown && now - changed >= 90) { showViseme(inst, v); shown = v; changed = now; }
    lipTimer = setTimeout(step, 30);
  }
  step();
}

var LIP_FRAME = 0.04, lipEnv = {};

/* bentuk mulut pada posisi frac (0 sampai 1) dari urutan berbobot */
function pickViseme(seq, frac) {
  var sum = seq.reduce(function (n, x) { return n + x.w; }, 0), at = frac * sum, i;
  for (i = 0; i < seq.length; i++) { at -= seq[i].w; if (at < 0) return seq[i].v; }
  return 'X';
}

/* hitung bagian mana yang bersuara; cum = jumlah bingkai bersuara sampai titik itu */
function loudness(data, rate) {
  var size = Math.round(rate * LIP_FRAME), rms = [], i, j, sum, max = 0, cum = [], total = 0;
  for (i = 0; i < data.length; i += size) {
    for (sum = 0, j = i; j < i + size && j < data.length; j++) sum += data[j] * data[j];
    rms.push(Math.sqrt(sum / size));
    max = Math.max(max, rms[rms.length - 1]);
  }
  for (i = 0; i < rms.length; i++) { if (rms[i] > max * 0.08) total++; cum.push(total); }
  return total ? { cum: cum, total: total } : null;
}

/* 'wait' = sedang dibaca, null = tidak bisa dibaca (mis. ditolak CORS) */
function voiceEnvelope(src) {
  if (src in lipEnv) return lipEnv[src];
  lipEnv[src] = 'wait';
  var Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Ctx) return (lipEnv[src] = null);
  fetch(src).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
    .then(function (buf) { return new Promise(function (ok, no) { new Ctx(1, 1, 44100).decodeAudioData(buf, ok, no); }); })
    .then(function (au) { lipEnv[src] = loudness(au.getChannelData(0), au.sampleRate); })
    .catch(function (e) { console.warn('[Lip] suara tidak bisa dibaca', e); lipEnv[src] = null; });
  return 'wait';
}

var VOICED = ['magnus', 'hikaru', 'mittens', 'levy'], voiceSeq = 0, lineCache = {};

function apiCoach(body) {
  return fetch('/api/coach/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined
  }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
}
function playVoice(src) {
  if (isMuted) return;
  if (activeVo) { try { activeVo.pause(); } catch (e) {} }
  activeVo = new Audio(src);
  activeVo.volume = coachById(coachSelId).volume || 1;
  var p = activeVo.play();
  if (p && p.catch) p.catch(function (e) { console.warn('voice', e); });
}
  function speakLine(coach, line) {
  if (isMuted || VOICED.indexOf(coach.id) < 0) return;
  var clip = nextClip(coach.id, line);
  if (clip) { playVoice(clip.src); return; }
  var seq = voiceSeq, k = coach.id + ':' + line;
  lineCache[k] = lineCache[k] || apiCoach({ coach: coach.name, line: line });
  lineCache[k].then(function (d) {
    var src = d.audioUrl || (d.audio ? 'data:audio/mpeg;base64,' + d.audio : '');
    if (seq === voiceSeq && src) playVoice(src);
  }).catch(function (e) { delete lineCache[k]; console.error('voice', e); });
}

function stopCoachGreeting() {
  voiceSeq++;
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

/* rig lengkap untuk layar ulasan */
function coachReviewRivUrl(c) { return CONFIG.baseUrl + '/coaches_rive/coach_' + c.id.toLowerCase() + '.riv'; }
/* nama di tiap file beda: visemes_A, viseme_X, visemeA */
function visemeName(names, v) {
  var re = new RegExp('^visemes?_?' + v + '$', 'i');
  return names.filter(function (n) { return re.test(n); })[0];
}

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
  if (coach.vo) playVoice(coach.vo);
  else speakLine(coach, 'greet');
}

function openCoachScreen(from) {
  coachReturn = from || 'home';
  renderCoachScreen();
  show('coach');
}
function renderCoachScreen() {
  var cur = coachById(coachSelId);
  var hi = nextClip(cur.id, 'greet');
  if (hi) cur = Object.assign({}, cur, { say: hi.text, vo: hi.src });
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
