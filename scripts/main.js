/* =========================================================
   Happy Birthday Wish - behaviour
   Two modes, decided by the URL:
     no ?to=  -> "create" mode (form that builds a share link)
     ?to=Name -> "wish" mode (gift box, then the celebration)
   Everything the visitor types lives in the link itself. No server, no storage.
   All user text is written with textContent only, never as HTML.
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

/* Short link: the whole wish is squeezed into one ?c= value (deflate + base64url), nothing is stored on a server.
   Fields are joined with a control character that cannot be typed into the form: to, from, age, theme number, message. */
const SEP = "\u0001";
const THEME_IDS = ["aurora", "sunset", "ocean", "garden", "rose", "gold"];
const canZip = typeof CompressionStream === "function" && typeof DecompressionStream === "function";
async function pipeBytes(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}
const toB64url = (bytes) => {
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64url = (txt) => Uint8Array.from(atob(txt.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function packWish(w) {
  const text = [w.to, w.from, w.age, Math.max(0, THEME_IDS.indexOf(w.theme)), w.msg].join(SEP);
  const bytes = new TextEncoder().encode(text);
  return toB64url(await pipeBytes(bytes, new CompressionStream("deflate-raw")));
}
async function unpackWish(code) {
  const bytes = await pipeBytes(fromB64url(code), new DecompressionStream("deflate-raw"));
  const [to, from, age, theme, msg] = new TextDecoder().decode(bytes).split(SEP);
  const p = new URLSearchParams();
  p.set("to", to || "");
  if (from) p.set("from", from);
  if (age) p.set("age", age);
  if (msg) p.set("msg", msg);
  p.set("theme", THEME_IDS[Number(theme)] || "aurora");
  return p;
}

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

/* ---------------- Music (Happy Birthday as a music box, synthesised, no audio file) ---------------- */
const NOTES = {
  G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99,
};
const HAPPY_BIRTHDAY = [
  ["G4", 0.75], ["G4", 0.25], ["A4", 1], ["G4", 1], ["C5", 1], ["B4", 2],
  ["G4", 0.75], ["G4", 0.25], ["A4", 1], ["G4", 1], ["D5", 1], ["C5", 2],
  ["G4", 0.75], ["G4", 0.25], ["G5", 1], ["E5", 1], ["C5", 1], ["B4", 1], ["A4", 2],
  ["F5", 0.75], ["F5", 0.25], ["E5", 1], ["C5", 1], ["D5", 1], ["C5", 2],
];
// wave: oscillator shape, beat: seconds per beat, mul: pitch multiplier, ring: how long a note rings
const TUNE = { notes: HAPPY_BIRTHDAY, wave: "sine", beat: 0.62, mul: 2, ring: 2.2 };
let audio = null;
let master = null;
let session = null; // gain node of the tune that is playing now, so it can be cut when another one starts
let muted = false;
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
  const tune = TUNE;
  session = audio.createGain();
  session.connect(master);
  let t = audio.currentTime + 0.1;
  for (const [n, d] of tune.notes) {
    [[tune.wave, NOTES[n] * tune.mul, 0.9]].forEach(([type, freq, vol]) => {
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
    if (open) slider.focus();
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
  let allOut = false;

  const blow = () => {
    if (allOut) return;
    allOut = true;
    candles.forEach((c, i) => setTimeout(() => c.classList.add("out"), i * 160));
    setTimeout(() => {
      hint.textContent = "Your wish is on its way. Happy birthday!";
      cake.classList.add("dark");
      burst(innerWidth / 2, innerHeight * 0.4, 200);
    }, 520 + candles.length * 40);
    blowBtn.hidden = true;
  };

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
    allOut = false;
    cake.classList.remove("dark");
    candles.forEach((c) => c.classList.remove("out"));
    hint.textContent = "Make a wish, then blow out the candles.";
    blowBtn.hidden = false;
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

  async function buildLink() {
    const fd = new FormData(form);
    const url = new URL(location.href);
    url.pathname = "/"; // always the home page, even when this form is shown on a /w/... page
    url.search = "";
    url.hash = "";
    const wish = {
      to: clean(fd.get("to"), LIMITS.name),
      from: clean(fd.get("from"), LIMITS.name),
      age: cleanAge(fd.get("age")) || "",
      theme: fd.get("theme"),
      msg: cleanMsg(fd.get("msg")),
    };
    // Only the names go in the link. A theme or age adds a few characters. A message of your own is packed (?c=).
    if (wish.msg && canZip) {
      try {
        url.searchParams.set("c", await packWish(wish));
        return url.toString();
      } catch { /* fall back to the plain link below */ }
    }
    url.searchParams.set("to", wish.to);
    if (wish.from) url.searchParams.set("from", wish.from);
    if (wish.age) url.searchParams.set("age", wish.age);
    if (wish.theme && wish.theme !== "aurora") url.searchParams.set("theme", wish.theme);
    if (wish.msg) url.searchParams.set("msg", wish.msg);
    return url.toString();
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameEl = $("#f-to");
    const err = $("#f-to-err");
    if (!clean(nameEl.value, LIMITS.name)) {
      err.hidden = false;
      nameEl.focus();
      return;
    }
    err.hidden = true;
    const link = await buildLink();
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
/* Saved wishes: https://site/w/<name> loads /wishes/<name>.json (to, from, age, theme, msg) and shows it like a long link would. */
async function startSavedWish(slug) {
  try {
    const res = await fetch(`/wishes/${slug}.json`, { cache: "no-cache" });
    if (!res.ok) throw new Error("not found");
    const w = await res.json();
    const p = new URLSearchParams();
    ["to", "from", "age", "theme", "msg"].forEach((k) => w[k] !== undefined && w[k] !== null && p.set(k, String(w[k])));
    if (!clean(p.get("to"), LIMITS.name)) throw new Error("no name");
    startWishMode(p);
  } catch {
    startCreateMode();
    $("#wish-missing").hidden = false;
  }
}

async function startPackedWish(code) {
  try {
    if (!canZip || code.length > 1500) throw new Error("cannot open");
    const p = await unpackWish(code);
    if (!clean(p.get("to"), LIMITS.name)) throw new Error("no name");
    startWishMode(p);
  } catch {
    startCreateMode();
    $("#wish-missing").hidden = false;
  }
}

const params = new URLSearchParams(location.search);
const savedSlug = (location.pathname.match(/^\/w\/([a-z0-9-]{1,40})\/?$/i) || [])[1];
if (savedSlug) startSavedWish(savedSlug.toLowerCase());
else if (params.get("c")) startPackedWish(params.get("c"));
else if (clean(params.get("to"), LIMITS.name)) startWishMode(params);
else startCreateMode();
$("#year").textContent = new Date().getFullYear();
