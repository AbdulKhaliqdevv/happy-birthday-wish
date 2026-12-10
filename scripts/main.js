/* =========================================================
   Happy Birthday Wish - behaviour
   Two modes, decided by the URL:
     no ?to=  -> "create" mode (form that builds a share link)
     ?to=Name -> "wish" mode (gift box, then the celebration)
   Everything the visitor types lives in the link itself. No server, no storage.
   All user text is written with textContent only (never innerHTML).
   ========================================================= */

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const THEMES = ["aurora", "sunset", "ocean", "garden", "rose", "gold"];
const LIMITS = { name: 40, msg: 240 };

// Age: whole number 1 to 120, otherwise ignored (the value comes from a link anyone can craft).
const cleanAge = (v) => {
  const n = /^\d{1,3}$/.test((v || "").trim()) ? Number((v || "").trim()) : 0;
  return n >= 1 && n <= 120 ? n : 0;
};

// Used when the sender does not write their own message. Picked by the name, so it stays the same on every open.
const DEFAULT_WISHES = [
  "May this year bring you joy that lasts, health that holds, and dreams that finally come true.",
  "Another year of you is a gift to everyone around you. Enjoy every single moment of today.",
  "Wishing you laughter, love and all the little things that make you smile. Have a wonderful birthday!",
  "May your day be full of warm hugs, good food and the people who matter most to you.",
  "Here's to new adventures, big wins and quiet moments of happiness. Happy birthday!",
  "You deserve all the happiness in the world, today and every day after. Celebrate big!",
];

const clean = (v, max) => (v || "").replace(/\s+/g, " ").trim().slice(0, max);
const cleanMsg = (v) => (v || "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, LIMITS.msg);

function setTheme(theme) {
  const t = THEMES.includes(theme) ? theme : "aurora";
  document.body.className = "theme-" + t;
  return t;
}

/* ---------------- Confetti (canvas, no library) ---------------- */
const canvas = $("#confetti");
const ctx = canvas.getContext("2d");
let pieces = [];
let raf = 0;
function sizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
sizeCanvas();
addEventListener("resize", sizeCanvas);

function palette() {
  const cs = getComputedStyle(document.body);
  return [cs.getPropertyValue("--a1"), cs.getPropertyValue("--a2"), "#fbbf24", "#ffffff", "#f9a8d4"].map((c) => c.trim());
}
function burst(x = innerWidth / 2, y = innerHeight / 3, count = 140) {
  if (reduceMotion) return;
  const colors = palette();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 4 + Math.random() * 9;
    pieces.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 6,
      w: 6 + Math.random() * 6, h: 4 + Math.random() * 5,
      r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: colors[(Math.random() * colors.length) | 0], life: 0,
    });
  }
  if (!raf) raf = requestAnimationFrame(tick);
}
function tick() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  pieces = pieces.filter((p) => p.y < innerHeight + 30 && p.life < 260);
  for (const p of pieces) {
    p.vy += 0.22; p.vx *= 0.992; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life++;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.r);
    ctx.globalAlpha = Math.max(0, 1 - p.life / 260);
    ctx.fillStyle = p.c;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
  raf = pieces.length ? requestAnimationFrame(tick) : 0;
  if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
}

/* ---------------- Balloons ---------------- */
function makeBalloons(n = 14) {
  const host = $("#balloons");
  host.textContent = "";
  if (reduceMotion) return;
  const colors = palette();
  for (let i = 0; i < n; i++) {
    const b = document.createElement("i");
    b.className = "balloon";
    b.style.cssText =
      `left:${Math.random() * 96}%;--s:${46 + Math.random() * 38}px;--c:${colors[i % colors.length]};` +
      `--t:${12 + Math.random() * 10}s;--dl:${-Math.random() * 18}s;--sw:${(Math.random() - 0.5) * 80}px`;
    host.appendChild(b);
  }
}

/* ---------------- Music (three public-domain tunes, synthesised, no audio file) ---------------- */
const NOTES = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23,
  G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99,
};
const HAPPY_BIRTHDAY = [
  ["G4", 0.75], ["G4", 0.25], ["A4", 1], ["G4", 1], ["C5", 1], ["B4", 2],
  ["G4", 0.75], ["G4", 0.25], ["A4", 1], ["G4", 1], ["D5", 1], ["C5", 2],
  ["G4", 0.75], ["G4", 0.25], ["G5", 1], ["E5", 1], ["C5", 1], ["B4", 1], ["A4", 2],
  ["F5", 0.75], ["F5", 0.25], ["E5", 1], ["C5", 1], ["D5", 1], ["C5", 2],
];
const ODE_TO_JOY = [
  ["E4", 1], ["E4", 1], ["F4", 1], ["G4", 1], ["G4", 1], ["F4", 1], ["E4", 1], ["D4", 1],
  ["C4", 1], ["C4", 1], ["D4", 1], ["E4", 1], ["E4", 1.5], ["D4", 0.5], ["D4", 2],
  ["E4", 1], ["E4", 1], ["F4", 1], ["G4", 1], ["G4", 1], ["F4", 1], ["E4", 1], ["D4", 1],
  ["C4", 1], ["C4", 1], ["D4", 1], ["E4", 1], ["D4", 1.5], ["C4", 0.5], ["C4", 2],
];
// wave: oscillator shape, beat: seconds per beat, mul: pitch multiplier, ring: how long a note rings, bass: soft octave below
const TUNES = {
  classic: { label: "Classic", notes: HAPPY_BIRTHDAY, wave: "triangle", beat: 0.5, mul: 1, ring: 1, bass: true },
  box: { label: "Music box", notes: HAPPY_BIRTHDAY, wave: "sine", beat: 0.62, mul: 2, ring: 2.2, bass: false },
  joy: { label: "Celebration", notes: ODE_TO_JOY, wave: "triangle", beat: 0.4, mul: 1, ring: 1, bass: true },
};
let audio = null;
let master = null;
let session = null; // gain node of the tune that is playing now, so it can be cut when another one starts
let muted = false;
let tuneKey = "classic";
let volume = 70; // slider value, 0 to 100
const volGain = () => (muted ? 0 : (volume / 100) * 0.5);
const musicBtn = $("#music-btn");

function stopTune() {
  if (!session) return;
  session.gain.setTargetAtTime(0, audio.currentTime, 0.03);
  const old = session;
  setTimeout(() => old.disconnect(), 300);
  session = null;
}

function playTune() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audio = audio || new AC();
  if (audio.state === "suspended") audio.resume();
  if (!master) {
    master = audio.createGain();
    master.connect(audio.destination);
  }
  master.gain.value = volGain();
  stopTune();
  const tune = TUNES[tuneKey];
  session = audio.createGain();
  session.connect(master);
  document.body.dataset.tune = tuneKey;
  let t = audio.currentTime + 0.1;
  for (const [n, d] of tune.notes) {
    const voices = [[tune.wave, NOTES[n] * tune.mul, 0.9]];
    if (tune.bass) voices.push(["sine", (NOTES[n] * tune.mul) / 2, 0.45]);
    voices.forEach(([type, freq, vol]) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = type;
      o.frequency.value = freq;
      const len = d * tune.beat * tune.ring;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(session);
      o.start(t);
      o.stop(t + len + 0.05);
    });
    t += d * tune.beat;
  }
}

function setMuted(on) {
  muted = on;
  if (master) master.gain.value = volGain();
  musicBtn.setAttribute("aria-pressed", String(!muted));
  musicBtn.setAttribute("aria-label", muted ? "Unmute music" : "Mute music");
  $("i", musicBtn).className = muted ? "bi bi-volume-mute-fill" : "bi bi-volume-up-fill";
}
musicBtn.addEventListener("click", () => setMuted(!muted));

// Music settings panel: tune choice and volume
(function setupMusicPanel() {
  const btn = $("#music-settings-btn");
  const panel = $("#music-panel");
  const slider = $("#vol");
  const out = $("#vol-out");
  const toggle = (open) => {
    panel.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) $('input[name="tune"]:checked', panel).focus();
  };
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggle(panel.hidden);
  });
  document.addEventListener("click", (e) => {
    if (!panel.hidden && !panel.contains(e.target)) toggle(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) {
      toggle(false);
      btn.focus();
    }
  });
  $$('input[name="tune"]', panel).forEach((r) =>
    r.addEventListener("change", () => {
      tuneKey = r.value;
      if (muted) setMuted(false);
      playTune();
    })
  );
  slider.addEventListener("input", () => {
    volume = Number(slider.value);
    out.textContent = volume + "%";
    if (muted && volume > 0) setMuted(false);
    if (master) master.gain.value = volGain();
  });
  $("#tune-replay").addEventListener("click", playTune);
})();

/* ---------------- Wish mode ---------------- */
function startWishMode(p) {
  const to = clean(p.get("to"), LIMITS.name);
  const from = clean(p.get("from"), LIMITS.name);
  const msg = cleanMsg(p.get("msg"));
  setTheme(p.get("theme"));
  document.body.dataset.mode = "wish";
  document.title = `Happy Birthday, ${to}!`;
  const robots = document.createElement("meta"); // personal pages should not be indexed
  robots.name = "robots";
  robots.content = "noindex, nofollow";
  document.head.appendChild(robots);
  $("#create").hidden = true;
  $("#gift").hidden = false;
  $("#gift-name").textContent = to;
  $("#wish-name").textContent = to;
  const age = cleanAge(p.get("age"));
  if (age) {
    $("#wish-age-num").textContent = age;
    $("#wish-age").hidden = false;
  }

  // headline, letter by letter
  const title = $("#hb-title");
  title.textContent = "";
  [..."Happy Birthday"].forEach((ch, i) => {
    const s = document.createElement("span");
    s.textContent = ch === " " ? " " : ch;
    if (ch === " ") s.className = "sp";
    s.style.setProperty("--i", i);
    s.setAttribute("aria-hidden", "true");
    title.appendChild(s);
  });

  // message
  const hash = [...to].reduce((a, c) => a + c.charCodeAt(0), 0);
  $("#wish-message").textContent = msg || DEFAULT_WISHES[hash % DEFAULT_WISHES.length];
  if (from) {
    const f = $("#wish-from");
    f.textContent = "With love, " + from;
    f.hidden = false;
  }

  let opened = false;
  const open = () => {
    if (opened) return;
    opened = true;
    $("#open-btn").classList.add("opening");
    playTune();
    $("#music-tools").hidden = false;
    makeBalloons();
    setTimeout(() => {
      $("#gift").hidden = true;
      $("#wish").hidden = false;
      burst(innerWidth / 2, innerHeight * 0.35, 180);
      setTimeout(() => burst(innerWidth * 0.2, innerHeight * 0.45, 90), 450);
      setTimeout(() => burst(innerWidth * 0.8, innerHeight * 0.45, 90), 800);
      window.scrollTo(0, 0);
    }, reduceMotion ? 0 : 650);
  };
  $("#open-btn").addEventListener("click", open);
  $("#open-btn-text").addEventListener("click", open);

  // cake: one candle per year up to 10, then number candles ("2" "5") for bigger ages
  const cake = $("#cake");
  const candleHost = $("#candles");
  const candleCount = age > 10 ? String(age).length : age || 3;
  candleHost.textContent = "";
  const candleFace = age > 10 ? [...String(age)] : Array(candleCount).fill("");
  candleFace.forEach((digit) => {
    const c = document.createElement("i");
    c.className = "candle" + (digit ? " digit" : "");
    if (digit) c.textContent = digit;
    const f = document.createElement("b");
    f.className = "flame";
    c.appendChild(f);
    candleHost.appendChild(c);
  });
  cake.classList.toggle("many", age > 10 ? candleCount > 2 : candleCount > 5);
  candleHost.style.setProperty("--gap", age > 10 ? "14px" : candleCount > 5 ? "8px" : candleCount > 3 ? "14px" : "22px");
  cake.setAttribute(
    "aria-label",
    `Birthday cake with ${age ? age + (age === 1 ? " candle" : " candles") : "3 candles"}. Tap to blow them out`
  );
  const candles = $$(".candle", cake);
  const hint = $("#wish-hint");
  const blowBtn = $("#blow-btn");
  const micBtn = $("#mic-btn");
  const meter = $("#mic-meter");
  const bars = $$("span", meter);
  let allOut = false;

  const blow = () => {
    if (allOut) return;
    allOut = true;
    stopMic();
    candles.forEach((c, i) => setTimeout(() => c.classList.add("out"), i * 160));
    setTimeout(() => {
      hint.textContent = "Your wish is on its way. Happy birthday!";
      cake.classList.add("dark");
      burst(innerWidth / 2, innerHeight * 0.4, 200);
    }, 520 + candles.length * 40);
    blowBtn.hidden = true;
    micBtn.hidden = true;
  };

  /* Blow into the microphone: the flames lean as you blow and go out after about a second.
     The sound is only measured on this device and is never recorded or sent anywhere. */
  let micStream = null;
  let micCtx = null;
  let micRaf = 0;
  let micTimer = 0;
  function stopMic() {
    cancelAnimationFrame(micRaf);
    clearTimeout(micTimer);
    micRaf = 0;
    if (micStream) micStream.getTracks().forEach((t) => t.stop());
    if (micCtx) micCtx.close().catch(() => {});
    micStream = micCtx = null;
    cake.style.setProperty("--blow", 0);
    meter.hidden = true;
    micBtn.setAttribute("aria-pressed", "false");
    micBtn.lastChild.textContent = " Blow with mic";
    if (!allOut) hint.textContent = "Make a wish, then blow out the candles.";
  }
  async function startMic() {
    if (micStream) return stopMic();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      hint.textContent = "This browser cannot use the microphone. Tap the cake instead.";
      micBtn.hidden = true;
      return;
    }
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch {
      hint.textContent = "No microphone access. No problem: tap the cake or the button to blow the candles.";
      micBtn.hidden = true;
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    micCtx = new AC();
    if (micCtx.state === "suspended") micCtx.resume();
    const analyser = micCtx.createAnalyser();
    analyser.fftSize = 1024;
    micCtx.createMediaStreamSource(micStream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    micBtn.setAttribute("aria-pressed", "true");
    micBtn.lastChild.textContent = " Stop listening";
    meter.hidden = false;
    hint.textContent = "Listening... take a breath and blow into your microphone.";
    let baseline = 0;
    let blowTime = 0;
    let last = performance.now();
    const start = last;
    const tickMic = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
      const level = Math.sqrt(sum / samples.length);
      if (now - start < 700) baseline = Math.max(baseline, level); // measure the room first
      const threshold = Math.max(Math.min(baseline, 0.05) * 3, 0.06);
      blowTime = level > threshold ? Math.min(1, blowTime + dt) : Math.max(0, blowTime - dt * 0.8);
      const lit = Math.round(Math.min(1, level / (threshold * 2.5)) * bars.length);
      bars.forEach((b, i) => b.classList.toggle("on", i < lit));
      cake.style.setProperty("--blow", blowTime);
      if (blowTime >= 0.8) return blow();
      micRaf = requestAnimationFrame(tickMic);
    };
    micRaf = requestAnimationFrame(tickMic);
    micTimer = setTimeout(stopMic, 25000); // stop listening after 25 seconds
  }
  micBtn.addEventListener("click", startMic);

  blowBtn.addEventListener("click", blow);
  cake.addEventListener("click", blow);
  cake.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); blow(); }
  });

  // Tap an empty spot on the celebration screen for a small confetti pop
  $("#wish").addEventListener("click", (e) => {
    if (e.target.closest("button, a, .cake")) return;
    burst(e.clientX, e.clientY, 40);
  });

  $("#replay-btn").addEventListener("click", () => {
    stopMic();
    allOut = false;
    cake.classList.remove("dark");
    candles.forEach((c) => c.classList.remove("out"));
    hint.textContent = "Make a wish, then blow out the candles.";
    blowBtn.hidden = false;
    micBtn.hidden = !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    makeBalloons();
    burst(innerWidth / 2, innerHeight * 0.35, 180);
    playTune();
  });
}

/* ---------------- Create mode ---------------- */
function startCreateMode() {
  const form = $("#wish-form");
  const msgBox = $("#f-msg");
  const count = $("#msg-count");
  const result = $("#result");
  const linkBox = $("#share-link");
  const status = $("#copy-status");

  const makeBtn = $("#make-btn");
  const makeHint = $("#make-hint");
  const nameInput = $("#f-to");
  const ageInput = $("#f-age");

  // The button stays disabled until there is a name (and the age, if typed, is a real number)
  function updateMakeBtn() {
    const ageText = ageInput.value.trim();
    const ageBad = ageText !== "" && !cleanAge(ageText);
    const ok = clean(nameInput.value, LIMITS.name) !== "" && !ageBad;
    makeBtn.disabled = !ok;
    $("#pv-name").textContent = clean(nameInput.value, LIMITS.name) || "Their name";
    const pvAge = $("#pv-age");
    pvAge.hidden = !cleanAge(ageText);
    pvAge.textContent = cleanAge(ageText) ? ` is turning ${cleanAge(ageText)}` : "";
    makeHint.hidden = ok;
    makeHint.textContent = ageBad ? "Age must be a number from 1 to 120." : "Type a name to create the wish.";
  }
  ageInput.addEventListener("input", () => {
    ageInput.value = ageInput.value.replace(/\D/g, "").slice(0, 3); // digits only
  });
  form.addEventListener("input", updateMakeBtn);
  updateMakeBtn();

  makeBalloons(8);
  msgBox.addEventListener("input", () => (count.textContent = msgBox.value.length));
  $$('input[name="theme"]').forEach((r) =>
    r.addEventListener("change", () => { setTheme(r.value); makeBalloons(8); })
  );

  function buildLink() {
    const fd = new FormData(form);
    const url = new URL(location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("to", clean(fd.get("to"), LIMITS.name));
    const from = clean(fd.get("from"), LIMITS.name);
    const msg = cleanMsg(fd.get("msg"));
    const age = cleanAge(fd.get("age"));
    if (from) url.searchParams.set("from", from);
    if (age) url.searchParams.set("age", age);
    if (msg) url.searchParams.set("msg", msg);
    url.searchParams.set("theme", fd.get("theme"));
    return url.toString();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const nameEl = $("#f-to");
    const err = $("#f-to-err");
    if (!clean(nameEl.value, LIMITS.name)) {
      err.hidden = false;
      nameEl.focus();
      return;
    }
    err.hidden = true;
    const link = buildLink();
    const to = clean(nameEl.value, LIMITS.name);
    const from = clean($("#f-from").value, LIMITS.name);
    linkBox.value = link;
    const text = `${from ? from + " has" : "Someone has"} a birthday surprise for ${to}! Open your gift: ${link}`;
    $("#wa-btn").href = "https://wa.me/?text=" + encodeURIComponent(text);
    $("#preview-btn").href = link;
    result.hidden = false;
    status.textContent = "";
    result.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    burst(innerWidth / 2, innerHeight / 2, 120);
  });

  $("#copy-btn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(linkBox.value);
    } catch {
      linkBox.select();
      document.execCommand("copy");
    }
    status.textContent = "Link copied. Paste it in any chat.";
  });

  if (navigator.share) {
    const nb = $("#native-share");
    nb.hidden = false;
    nb.addEventListener("click", () =>
      navigator.share({ title: "A birthday surprise for you", url: linkBox.value }).catch(() => {})
    );
  }
}

/* ---------------- Boot ---------------- */
const params = new URLSearchParams(location.search);
if (clean(params.get("to"), LIMITS.name)) startWishMode(params);
else startCreateMode();
$("#year").textContent = new Date().getFullYear();
