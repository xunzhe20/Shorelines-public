// Every sound is made in code, so nothing has to be downloaded and nothing loops audibly.
// How it is balanced, quietest first: the background (waves, wind, trees), the soft music, distant life (birds, a cricket now and then), steps, and on top whatever the visitor does.
// Calm comes before realism: water, wind and birdsong are what people find restful, a wall of insects or a humming motor is not, so those are rare and far away.
// tools/loudness.py measures every sound the way a laptop speaker plays it. Run it after changing a level.
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = l => l[Math.floor(Math.random() * l.length)]
const MASTER = 1.6, LEVEL = { wind: .034, canopy: .023, surf: .112, life: .75, fire: .11, fan: .007, pump: .020, radio: .006, music: .30 }
// What the visitor does is evened out here, so that a page, a switch and a tin of cat food are equally easy to hear.
const TRIM = { link: 2.4, unlink: 2.4, probe: 2.4, page: 1.9, click: 3.3, scoop: 4.2, kibble: 4.3, bowl: 3, found: 1.5, pat: 1, brush: 1, voice: 3, woof: 1.55, hello: 2.6, survey: 2.4, servo: 4, tide: 2.4, ball: 3.1, whoosh: 1.8, land: .8, otter: 1.8, splash: 1.7, wings: 2.5, munch: 5, log: 2, breath: 1.6, glow: .45, answer: .75, stir: 1.4, bell: .7, dial: 2.4, skip: 2.6, tap: 2.4, plink: 4, floor: 1.2, ding: 1.05, frame: 3.2 }
// These hush the background for a moment.
const HUSH = new Set(['link', 'unlink', 'page', 'probe', 'click', 'munch', 'log', 'bell', 'dial', 'skip', 'scoop', 'kibble', 'found', 'hello', 'pat', 'voice', 'brush', 'tide', 'scan'])
// Everything with a pitch shares the notes of D major, so no chime, buoy or radio ever rubs against the music. Numbers are piano keys: 62 is the D above middle C.
const note = m => 440 * 2 ** ((m - 69) / 12)
const CHORDS = {
  day: [[50, 57, 62, 64, 66], [43, 50, 59, 64, 69], [45, 52, 57, 62, 64], [43, 50, 57, 62, 66]],
  sunset: [[43, 50, 59, 66, 69], [50, 57, 61, 64, 66], [40, 52, 59, 62, 66], [45, 52, 59, 62, 64]],
  dusk: [[47, 54, 57, 62, 64], [43, 50, 59, 62, 66], [40, 52, 59, 62, 66], [42, 50, 57, 62, 64]],
  night: [[47, 54, 59, 62], [43, 50, 59, 66], [40, 47, 59, 62], [42, 50, 57, 64]],
  'after rain': [[40, 52, 59, 62, 66], [43, 50, 59, 62, 69], [47, 54, 57, 64], [45, 52, 57, 62]]
}
const HIGH = [69, 71, 74, 76, 78, 81, 83, 86]

export function createSound({ make = () => new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }), points = {} } = {}) {
  let ctx = null, out, dry, near, act, life, music, hushed, wet, hall, white, pink, mode = 'on', heard = false, reading = false, under = 0, mul = 1, route = null, chord = null, side = 1, set = null, tuned = 0, said = 0
  const beds = {}, at = { x: 0, z: 0, yaw: 0 }, next = { rustle: 5, hollow: 2, buoy: 22, swell0: .5, swell1: 6, drip: 4, bird: 5, crackle: 0, bubble: 1, clip: 3, rope: 5, frog: 9, lap: 2, cricket: 8, chord: 2, phrase: 7 }
  try { const m = localStorage.getItem('shoreline-sound'); if (m === 'off' || m === 'nature') mode = m } catch {}

  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g }
  const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b }
  const pan = (v, to) => { if (!ctx.createStereoPanner) return to; const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(to); return p }
  const buffer = (sec, fill, ch = 1) => { const b = ctx.createBuffer(ch, Math.floor(sec * ctx.sampleRate), ctx.sampleRate); for (let c = 0; c < ch; c++) fill(b.getChannelData(c), c); return b }
  // Blends the run-on of a noise back into its start, so it can go round for ever without a seam.
  const endless = (d, fill) => { const n = 6000, x = new Float32Array(d.length + n); fill(x); d.set(x.subarray(0, d.length)); for (let i = 0; i < n; i++) { const k = i / n; d[i] = x[i] * Math.sqrt(k) + x[d.length + i] * Math.sqrt(1 - k) } }
  const loop = (buf, to, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * buf.duration); return s }
  const slide = (param, v, t = .4) => param.setTargetAtTime(v, ctx.currentTime, t)

  function build() {
    ctx = make()
    // Only the loudest moments are held back. Rumble below 55 Hz muddies small speakers, so it is taken out at the end.
    const top = ctx.createDynamicsCompressor(); top.threshold.value = -10; top.knee.value = 8; top.ratio.value = 9; top.attack.value = .003; top.release.value = .2; top.connect(ctx.destination)
    out = gain(0, filter('highpass', 55, .7, top)); hushed = gain(1, out); dry = gain(1, hushed); life = gain(LEVEL.life, hushed); music = gain(mode === 'on' ? LEVEL.music : 0, hushed); near = gain(1, out); act = gain(1, out); route = near
    white = buffer(3, d => endless(d, x => { for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1 }))
    pink = buffer(7, d => endless(d, x => { let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { const w = Math.random() * 2 - 1; a = .99765 * a + w * .0990460; b = .96300 * b + w * .2965164; c = .57000 * c + w * 1.0526913; x[i] = (a + b + c + w * .1848) * .16 } }), 2)
    // Two spaces: a small one for things nearby, and a wide dark one for the music and whatever is far off.
    const space = (sec, dull, to) => { const c = ctx.createConvolver(); c.buffer = buffer(sec, d => { let p = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; p += ((Math.random() * 2 - 1) - p) * (.5 - dull * t); d[i] = p * (1 - t) ** 3.2 * (i < 900 ? i / 900 : 1) * .5 } }, 2); c.connect(to); return c }
    wet = gain(.55, space(2.2, .40, out)); hall = gain(.80, space(4.2, .44, hushed)); music.connect(gain(.85, hall)) // the music and its echo share one level

    // Wind: a low body that swells with each gust, and a soft rustle where there are trees.
    beds.wind = gain(0, dry); beds.windTone = filter('lowpass', 420, .4, beds.wind); loop(pink, filter('highpass', 90, .3, beds.windTone), .8)
    beds.canopy = gain(0, dry); loop(pink, filter('highpass', 700, .3, filter('lowpass', 3400, .3, beds.canopy)), 1.1)
    // The sea: a low far line that is always there, and two shores of slow waves that take turns. Each wave rises, breaks, and draws back with a little foam.
    beds.surfPan = pan(0, dry); beds.surf = gain(0, beds.surfPan); loop(pink, filter('lowpass', 260, .4, gain(.16, beds.surf)), .5)
    beds.waves = [-.38, .38].map((p, i) => { const side = pan(p, beds.surf), g = gain(.012, side), t = filter('lowpass', 700, .2, g), f = gain(0, side); loop(pink, t, .85 + i * .13); loop(pink, filter('highpass', 2300, .3, filter('lowpass', 6200, .3, f)), 1 + i * .1); return { g, t, f } })
    // Things that hum or bubble at the stations.
    const spot = (name, to = near) => { const p = pan(0, to), g = gain(0, p); beds[name] = g; beds[name + 'Pan'] = p; return g }
    { const g = spot('fire'); loop(pink, filter('lowpass', 420, .3, g), .7); loop(pink, filter('bandpass', 1500, .4, gain(.25, g)), 1.1) }
    { const g = spot('fan'); const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 98; o.connect(gain(.5, g)); o.start(); const o2 = ctx.createOscillator(); o2.frequency.value = 196.4; o2.connect(gain(.18, g)); o2.start(); loop(pink, filter('bandpass', 620, .6, gain(1.1, g)), 1) }
    { const g = spot('pump'); const o = ctx.createOscillator(); o.frequency.value = 52; const sway = gain(.30, g), l = ctx.createOscillator(); l.frequency.value = 1.6; l.connect(gain(.12, sway.gain)); l.start(); o.connect(sway); o.start(); loop(pink, filter('bandpass', 900, 1.2, gain(.30, g)), .9) }
  }

  // The radio on the porch, through its small speaker. Three stations: a tune, the tide, and someone talking, too far off to follow.
  const STATIONS = ['off', 'music', 'tide', 'voice']
  function broadcast(dt, s) {
    if (!points.radio) return
    if (!set) { const speaker = filter('bandpass', 1150, .55, set = gain(0, near)); set.in = filter('highpass', 320, .5, speaker); set.hiss = gain(.010, set.in); loop(pink, set.hiss, 1.2) }
    const c = points.radio, h = place(c[0], c[1], 9); slide(set.gain, tuned ? 1.5 * h.v : 0, .15); if (!tuned || h.v < .03 || (said -= dt) > 0) return; const t = ctx.currentTime
    if (STATIONS[tuned] === 'music') {
      const l = [74, 76, 78, 81, 78, 76, 74, 71, 69, 71, 74, 78], from = Math.floor(rand(0, 6)), n = Math.floor(rand(4, 7)); let w = 0
      for (let i = 0; i < n; i++) { const f = note(l[(from + i) % l.length]), d = pick([.5, .5, .75, 1]); tone({ v: .11, f, type: 'triangle', a: .02, d: d * 1.7, when: w, bus: set.in }); tone({ v: .05, f: f / 2, a: .02, d: d * 1.9, when: w, bus: set.in }); w += d } said = w + rand(.8, 2)
    } else if (STATIONS[tuned] === 'tide') { const f = note(69 + Math.round(clamp(s.tide / .26, 0, 1) * 12)); for (let i = 0; i < 3; i++) tone({ v: .07, f: 1175, a: .003, d: .06, when: i * .34, bus: set.in }); tone({ v: .09, f, a: .01, d: .75, when: 1.05, bus: set.in }); said = 4.4 }
    else {
      const o = ctx.createOscillator(), g = gain(0, set.in), a = filter('bandpass', 500, 4, gain(1.3, g)), b = filter('bandpass', 1500, 5, gain(.8, g)), low = rand(108, 132), n = Math.floor(rand(7, 15)); o.type = 'sawtooth'; o.connect(a); o.connect(b); let w = .05
      for (let i = 0; i < n; i++) { const d = rand(.10, .23), q = t + w; o.frequency.setTargetAtTime(low * (1.14 - i / n * .26) * rand(.95, 1.07), q, .04); a.frequency.setTargetAtTime(rand(320, 760), q, .03); b.frequency.setTargetAtTime(rand(950, 2100), q, .03); g.gain.setTargetAtTime(rand(.12, .20), q, .018); g.gain.setTargetAtTime(.012, q + d * .72, .025); w += d + (Math.random() < .16 ? .22 : 0) } g.gain.setTargetAtTime(0, t + w, .05); o.start(t); o.stop(t + w + .5); said = w + rand(.9, 2.6)
    }
  }

  // Where something is, as heard from here.
  const place = (x, z, reach) => { const dx = x - at.x, dz = z - at.z, d = Math.hypot(dx, dz), side = d > .2 ? (dx * Math.cos(at.yaw) - dz * Math.sin(at.yaw)) / d : 0; return { v: clamp(1 - d / reach, 0, 1) ** 1.7, p: clamp(side, -1, 1) * Math.min(.8, d / 3), d } }
  const ready = () => ctx && heard && mode !== 'off' && ctx.state !== 'closed'
  // Short sounds are built from one of two parts: a puff of filtered noise, or a tone that bends.
  function puff({ v = .2, p = 0, f = 800, to, q = .8, type = 'bandpass', a = .004, d = .09, when = 0, echo = 0, rate = 1, bus = route }) {
    v *= mul
    const t = ctx.currentTime + when, s = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter(); s.buffer = white; s.playbackRate.value = rate; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + a + d)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); const n = pan(p, bus); s.connect(b); b.connect(g); g.connect(n); if (echo) { const e = gain(echo, bus === life ? hall : wet); g.connect(e) } s.start(t, Math.random() * 2.4, a + d + .05)
  }
  function tone({ v = .1, p = 0, f = 440, to, type = 'sine', a = .004, d = .2, when = 0, echo = 0, bus = route }) {
    v *= mul
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); const n = pan(p, bus); o.connect(g); g.connect(n); if (echo) { const e = gain(echo, bus === life ? hall : wet); g.connect(e) } o.start(t); o.stop(t + a + d + .05)
  }

  const STEP = {
    sand: (v, p) => { v *= 1.25; puff({ v: .13 * v, p, f: rand(420, 620), to: 260, type: 'lowpass', d: .13, a: .026 }); puff({ v: .050 * v, p, f: rand(2100, 3200), q: .5, d: .10, when: .02, a: .030 }) },
    litter: (v, p) => { STEP.sand(v * .75, p); v *= 1.5; for (let i = 0; i < 4; i++) puff({ v: rand(.03, .08) * v, p, f: rand(2200, 5200), q: 1.6, d: rand(.012, .035), when: rand(0, .10) }) },
    wood: (v, p) => { tone({ v: .13 * v, p, f: rand(128, 160), to: 88, d: .13, a: .010 }); tone({ v: .040 * v, p, f: rand(300, 380), to: 230, d: .06, a: .006 }); puff({ v: .06 * v, p, f: 760, d: .045, a: .010, echo: .05 }); if (Math.random() < .10) creak(p, .35) },
    stone: (v, p) => { v *= 2.2; puff({ v: .12 * v, p, f: rand(800, 1150), to: 460, type: 'lowpass', d: .08, a: .010, echo: .10 }); puff({ v: .035 * v, p, f: rand(2300, 3300), q: .8, d: .030, a: .006 }); if (Math.random() < .4) puff({ v: .03 * v, p, f: rand(3000, 5200), q: 1.2, d: .02, when: rand(.03, .09) }) },
    water: (v, p) => { v *= 1.35; puff({ v: .13 * v, p, f: rand(500, 800), to: rand(1500, 2300), q: .7, a: .03, d: .20, echo: .08 }); for (let i = 0; i < 3; i++) { const f = rand(500, 1100); tone({ v: .022 * v, p, f, to: f * 1.7, d: .05, when: rand(.05, .24) }) } }
  }
  function creak(p, v = 1) { const f = rand(150, 240), n = Math.floor(rand(7, 13)); for (let i = 0; i < n; i++) puff({ v: .055 * v * Math.sin((i + 1) / (n + 1) * Math.PI), p, f: f * (1 + i * .02), q: 11, d: .035, when: i * rand(.018, .034), echo: .1 }) }
  const bubble = (p, v) => { const f = rand(320, 720); tone({ v, p, f, to: f * rand(1.4, 2), d: rand(.04, .08) }) }
  // Birds sing short, clear phrases, high and far off, one at a time.
  function bird() {
    const p = rand(-.8, .8), v = rand(.016, .030), kind = Math.random(), bus = life
    if (kind < .34) for (let i = 0, t = 0, n = 3 + Math.random() * 3; i < n; i++) { const f = note(pick([98, 100, 102, 105])) * rand(.99, 1.01); tone({ v, p, f, to: f * rand(.84, 1.19), d: rand(.08, .15), a: .02, when: t, echo: 1.2, bus }); t += rand(.16, .30) }
    else if (kind < .62) { const f = note(pick([83, 86])); for (let i = 0; i < 2; i++) tone({ v: v * 1.1, p, f: f * (i ? 1.122 : 1), to: f * (i ? 1.0 : 1.26), d: .5, a: .09, when: i * .8, echo: 1.5, bus }) }
    else if (kind < .84) { const f = note(pick([90, 93])); for (let i = 0; i < 6; i++) tone({ v: v * .7, p, f: f * (1 - i * .035), to: f * (.94 - i * .035), d: .09, a: .015, when: i * .14, echo: 1.2, bus }) }
    else { const l = [93, 98, 95, 90]; l.forEach((m, i) => tone({ v: v * .8, p, f: note(m), to: note(m) * 1.02, d: .22, a: .03, when: i * .24, echo: 1.4, bus })) }
  }
  // One bell cricket somewhere in the trees: a soft shimmer that comes up, fades and leaves a long quiet behind it.
  function cricket(k) {
    const t = ctx.currentTime, d = rand(1.1, 1.9), o = ctx.createOscillator(), am = ctx.createGain(), l = ctx.createOscillator(), g = ctx.createGain(), soft = filter('lowpass', 3000, .3, g), n = pan(rand(-.85, .85), life); o.frequency.value = note(pick([98, 100, 102])); am.gain.value = .5; l.frequency.value = rand(17, 22); l.connect(gain(.5, am.gain)); o.connect(am); am.connect(soft)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.010 * k, t + d * .45); g.gain.linearRampToValueAtTime(0, t + d); g.connect(gain(.5, n)); g.connect(gain(1.1, hall)); o.start(t); l.start(t); o.stop(t + d + .05); l.stop(t + d + .05)
  }
  // The music has no beat and no tune: a chord that slowly turns into the next, and now and then a few notes over it.
  function pad(notes, long) {
    const t = ctx.currentTime, soft = filter('lowpass', 950, .2, music)
    notes.forEach((m, i) => { const g = ctx.createGain(), v = .0135 * (m < 48 ? 1.25 : 1) * (1 - i * .08), up = t + i * .5, side = pan((i % 2 ? .4 : -.4) * Math.min(1, i / 2), soft); g.gain.setValueAtTime(0, up); g.gain.linearRampToValueAtTime(v, up + rand(4, 6)); g.gain.setTargetAtTime(0, t + long, 2.6); g.connect(side); for (const [type, det, k] of [['sine', -3, 1], ['triangle', 4, .42]]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = note(m); o.detune.value = det; o.connect(gain(k, g)); o.start(up); o.stop(t + long + 14) } })
  }
  function drop(m, v, when, p) {
    const f = note(m), t = ctx.currentTime + when, g = ctx.createGain(), n = pan(p, music); g.gain.value = 1; g.connect(gain(.75, n))
    for (const [k, a, d] of [[1, 1, 3.0], [2, .20, 1.3], [3.01, .055, .5]]) { const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.value = f * k; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * a, t + .014); e.gain.exponentialRampToValueAtTime(.00004, t + d); o.connect(e); e.connect(g); o.start(t); o.stop(t + d + .05) }
  }
  function phrase(many) {
    const n = Math.round(rand(1, many ? 5 : 3.4)), p = rand(-.35, .35); let i = Math.floor(rand(1, HIGH.length - 1)), t = 0
    for (let k = 0; k < n; k++) { const fits = chord?.some(c => c % 12 === HIGH[i] % 12); drop(HIGH[i], rand(.026, .042) * (k ? .85 : 1) * (fits ? 1 : .75), t, clamp(p + rand(-.15, .15), -1, 1)); i = clamp(i + pick([-2, -1, -1, 1, 1, 2]), 0, HIGH.length - 1); t += rand(.42, 1.05) }
  }
  // While something is being done the background steps back, and returns slowly.
  function hush(long = .5, depth = .50) { const t = ctx.currentTime, g = hushed.gain; g.cancelScheduledValues(t); g.setTargetAtTime(depth, t, .05); g.setTargetAtTime(1, t + long, .9) }

  const api = {
    get mode() { return mode }, get on() { return mode !== 'off' }, get ctx() { return ctx }, beds,
    // Browsers only allow sound after a touch or a key press.
    wake() { if (heard || mode === 'off') return; try { if (!ctx) build(); ctx.resume?.(); heard = true; slide(out.gain, MASTER, 1.4) } catch (e) { console.warn('Sound is not available here', e); mode = 'off' } },
    // Everything, then without the music, then nothing.
    toggle() {
      mode = mode === 'on' ? 'nature' : mode === 'nature' ? 'off' : 'on'; try { localStorage.setItem('shoreline-sound', mode) } catch {}
      if (mode === 'off') { if (ctx) { slide(out.gain, 0, .12); setTimeout(() => { if (mode === 'off') ctx.suspend() }, 700) } } else if (!heard) api.wake(); else { ctx.resume(); slide(out.gain, MASTER, .3); slide(music.gain, mode === 'on' ? LEVEL.music : 0, .8); if (mode === 'on') next.chord = 0 }
      return mode
    },
    read(v) { reading = v; if (ctx) slide(near.gain, v ? .30 : 1, .5) },
    hide(v) { if (!ctx || !heard || mode === 'off') return; v ? ctx.suspend() : ctx.resume() },
    step(surface, v, person) { if (!ready()) return; side = -side; const p = side * .10 + rand(-.03, .03); v *= rand(.82, 1.12); if (person) STEP[surface]?.(v, p); else { STEP[surface]?.(v * .42, p); puff({ v: .018 * v, p, f: rand(2600, 3300), q: 5, d: .018 }); tone({ v: .010 * v, p, f: rand(560, 640), to: 480, d: .03 }) } },
    paw(x, z, surface) { if (!ready()) return; const s = place(x, z, 9); if (s.v > .05) puff({ v: .045 * s.v, p: s.p, f: surface === 'wood' ? 1400 : 900, type: 'lowpass', d: .035 }) },
    jump(surface) { if (ready()) STEP[surface]?.(.7, 0) },
    land(surface, k) { if (!ready()) return; STEP[surface]?.(1 + k, 0); if (surface === 'water') { puff({ v: .22 * k, f: 700, to: 2600, a: .02, d: .4, echo: .2 }); for (let i = 0; i < 6; i++) bubble(rand(-.4, .4), .03) } else tone({ v: .16 * k, f: 95, to: 52, d: .16 }) },
    pat(kind) { if (!ready()) return; if (kind === 'cat') { const t = ctx.currentTime, g = gain(0, act), k = .55, f = filter('lowpass', 520, .8, g), am = gain(.5, f), l = ctx.createOscillator(); l.type = 'sawtooth'; l.frequency.value = 25; l.connect(gain(.5, am.gain)); const s = loop(pink, am, .6), b = ctx.createOscillator(); b.type = 'sawtooth'; b.frequency.value = 25; b.connect(gain(.10, f)); b.start(); l.start(); for (let i = 0; i < 6; i++) { g.gain.setTargetAtTime(.34 * k, t + i, .16); g.gain.setTargetAtTime(.20 * k, t + i + .55, .12) } g.gain.setTargetAtTime(0, t + 6, .3); [s, b, l].forEach(n => n.stop(t + 7.5)) } else for (let i = 0; i < 9; i++) puff({ v: i % 2 ? .12 : .19, f: i % 2 ? 1250 : 1750, q: 1.4, a: .03, d: .11, when: i * .19 }) },
    // A palm over fur: a soft brush for every stroke, quick small ones for a scratch.
    brush(kind, scratch) { if (!ready()) return; const f = kind === 'cat' ? 2100 : 1500; if (scratch) for (let i = 0; i < 2; i++) puff({ v: .030, f: f * rand(1.1, 1.5), q: .9, a: .012, d: .05, when: i * .09 }); else { puff({ v: .052, f: f * .7, to: f * 1.15, q: .5, a: .22, d: .75 }); puff({ v: .022, f: 5200, to: 3600, q: .5, a: .18, d: .6 }) } },
    // What the animal has to say to it: a low contented hum and a breath out, or a small rolled greeting.
    voice(kind) {
      if (!ready()) return; if (kind === 'cat') { const f = rand(520, 600); for (let i = 0; i < 5; i++) tone({ v: .020, f: f * (1 + i * .07), to: f * (1.05 + i * .08), type: 'triangle', a: .010, d: .035, when: i * .045, echo: .2 }); return }
      if (Math.random() < .5) { tone({ v: .034, f: rand(165, 190), to: 128, type: 'triangle', a: .09, d: .42, echo: .15 }); puff({ v: .030, f: 520, to: 300, q: .8, a: .10, d: .42 }) } else for (let i = 0; i < 6; i++) puff({ v: i % 2 ? .020 : .032, f: i % 2 ? 1250 : 1700, q: 1.3, a: .035, d: .11, when: i * .2 })
    },
    // A dry page lifted and laid over.
    page() { if (!ready()) return; puff({ v: .045, f: 2600, to: 5200, q: .7, a: .10, d: .30 }); puff({ v: .030, f: 6200, to: 3400, q: .6, a: .05, d: .22, when: .22 }); puff({ v: .055, f: 900, to: 420, q: .8, a: .01, d: .10, when: .56 }) },
    scoop() { if (!ready()) return; for (let i = 0; i < 9; i++) puff({ v: rand(.02, .05), f: rand(1500, 3200), q: 1.1, d: rand(.02, .05), when: i * .035 }) },
    kibble(x, z, k) { if (!ready()) return; const s = place(x, z, 8), soft = 1 - k * .65; tone({ v: rand(.018, .034) * s.v * soft, p: s.p, f: rand(2300, 3900) * (1 - k * .35), d: rand(.018, .040), a: .001 }); puff({ v: .028 * s.v, p: s.p, f: rand(1100, 2000), q: 1.4, a: .001, d: .018 }) },
    // A tablet is pressed: a tick under the finger, a thread of tone that rises as its screen crosses over, and a soft stop. Closing runs it backwards.
    link(x, z) { if (!ready()) return; const s = place(x, z, 9); puff({ v: .13, p: s.p, f: 2500, q: 2.4, a: .001, d: .014 }); tone({ v: .020, f: note(64), to: note(81), type: 'triangle', a: .06, d: .34, when: .08, echo: .3 }); puff({ v: .030, f: 900, to: 4200, q: 2.2, a: .10, d: .26, when: .08 }); tone({ v: .026, f: note(81), a: .006, d: .22, when: .44, echo: .5 }); tone({ v: .022, f: note(86), a: .006, d: .42, when: .54, echo: .6 }) },
    // The robot hands over a picture: a few quick ticks up the scale, and one long soft note while the line of light passes.
    probe(x, z) { if (!ready()) return; const s = place(x, z, 9); [62, 69, 74, 78, 81].forEach((m, i) => { puff({ v: .05, p: s.p, f: 3000, q: 3, a: .001, d: .012, when: i * .055 }); tone({ v: .013, p: s.p, f: note(m + 12), a: .002, d: .06, when: i * .055, echo: .3 }) }); tone({ v: .020, f: note(62), to: note(74), type: 'triangle', a: .12, d: .75, when: .28, echo: .4 }); puff({ v: .020, f: 1400, to: 4200, q: 3, a: .3, d: .55, when: .28 }); tone({ v: .022, f: note(86), a: .006, d: .35, when: 1.05, echo: .6 }) },
    unlink() { if (!ready()) return; tone({ v: .022, f: note(86), a: .005, d: .12, echo: .4 }); tone({ v: .020, f: note(81), a: .005, d: .20, when: .08, echo: .4 }); tone({ v: .016, f: 740, to: 294, type: 'triangle', a: .02, d: .24, when: .04 }); puff({ v: .022, f: 3200, to: 700, q: 2, a: .02, d: .22, when: .03 }) },
    click(x, z) { if (!ready()) return; const s = place(x, z, 8); puff({ v: .22 * s.v, p: s.p, f: 2800, q: 2, d: .012 }); tone({ v: .06 * s.v, p: s.p, f: 1300, to: 700, d: .02, when: .012 }) },
    bowl(x, z) { if (!ready()) return; const s = place(x, z, 8); for (let i = 0; i < 16; i++) tone({ v: rand(.012, .035) * s.v, p: s.p, f: rand(1900, 3600), d: rand(.02, .05), when: i * .035 + rand(0, .03) }) },
    tide(x, z) { if (!ready()) return; const s = place(x, z, 12); for (let i = 0; i < 60; i++) { const f = rand(260, 700); tone({ v: rand(.012, .036) * s.v, p: s.p, f, to: f * 1.6, d: .07, when: rand(0, 13) }) } puff({ v: .05 * s.v, p: s.p, f: 500, to: 900, q: .7, a: 2, d: 9 }) },
    scan(x, z) { if (!ready()) return; const s = place(x, z, 12); tone({ v: .040 * s.v, p: s.p, f: 210, to: 330, a: .4, d: 2.4, type: 'triangle' }); tone({ v: .040 * s.v, p: s.p, f: 330, to: 210, a: .4, d: 2.4, when: 2.9, type: 'triangle' }); tone({ v: .03 * s.v, p: s.p, f: 1180, d: .18, when: 5.8, echo: .3 }) },
    ball(v) { if (!ready()) return; tone({ v: .10 * v, f: 210, to: 120, d: .09 }); puff({ v: .05 * v, f: 1200, d: .03 }) },
    splash(x, z, k = 1) { if (!ready()) return; const s = place(x, z, 20); if (s.v < .02) return; puff({ v: .13 * s.v * k, p: s.p, f: 620, to: 2300, q: .7, a: .02, d: .26, echo: .15 }); for (let i = 0; i < 4; i++) { const f = rand(420, 900); tone({ v: .026 * s.v * k, p: s.p, f, to: f * 1.7, d: .06, when: rand(.05, .35) }) } },
    // Thin and high: a rising whistle to keep in touch, or a short hard one when it is crowded.
    otter(x, z, sharp) { if (!ready()) return; const s = place(x, z, 24); for (let i = 0; i < (sharp ? 3 : 2); i++) { const f = sharp ? rand(2700, 3000) : rand(2100, 2400); tone({ v: .034 * s.v, p: s.p, f, to: sharp ? f * .74 : f * 1.32, type: 'triangle', a: .01, d: sharp ? .07 : .15, when: i * (sharp ? .11 : .28), echo: .4 }) } },
    // The collared kingfisher's loud, scolding call, heard here from a way off.
    kingfisher(x, z) { if (!ready() || Math.random() < .35) return; const s = place(x, z, 34); for (let i = 0; i < 4; i++) { tone({ v: .030 * s.v, p: s.p, f: 1980 - i * 40, to: 1560 - i * 40, type: 'triangle', a: .015, d: .11, when: i * .18, echo: 1.0, bus: life }) } },
    // Two soft notes when something is found.
    found() { if (!ready()) return; tone({ v: .035, f: 587, a: .02, d: .7, echo: .8 }); tone({ v: .028, f: 880, a: .02, d: 1.0, when: .16, echo: .9 }) },
    // One soft woof, not a loud one.
    woof(x, z) { if (!ready()) return; const s = place(x, z, 16); for (const w of Math.random() < .5 ? [0] : [0, .24]) { tone({ v: .13 * s.v, p: s.p, f: 330, to: 170, type: 'triangle', a: .012, d: .11, when: w, echo: .3 }); puff({ v: .11 * s.v, p: s.p, f: 820, to: 420, q: 1.1, a: .008, d: .09, when: w, echo: .2 }) } },
    hiss(x, z) { if (!ready()) return; const s = place(x, z, 9); puff({ v: .07 * s.v, p: s.p, f: 4300, to: 3200, q: .7, a: .05, d: .42 }) },
    hello(x, z) { if (!ready()) return; const s = place(x, z, 12); [[587, 880, 0], [880, 1175, .20], [1175, 1175, .46]].forEach(([f, to, when]) => tone({ v: .045 * s.v, p: s.p, f, to, a: .015, d: .15, when, echo: .4 })); puff({ v: .05 * s.v, p: s.p, f: 700, type: 'lowpass', a: .05, d: .5 }) },
    // Fireside, pier and sea.
    munch(x, z) { if (!ready()) return; const s = place(x, z, 8); for (let i = 0; i < 7; i++) puff({ v: rand(.03, .05) * s.v, p: s.p, f: rand(700, 1300), to: 420, q: 1.2, a: .012, d: .05, when: i * .23 + rand(0, .05) }) },
    log(x, z) { if (!ready()) return; const s = place(x, z, 14); tone({ v: .11 * s.v, p: s.p, f: 190, to: 110, d: .14, a: .004 }); puff({ v: .10 * s.v, p: s.p, f: 700, to: 300, d: .09 }); puff({ v: .10 * s.v, p: s.p, f: 420, to: 1300, q: .5, a: .25, d: 1.3, when: .06 }); for (let i = 0; i < 22; i++) puff({ v: rand(.02, .07) * s.v, p: s.p, f: rand(1400, 4200), q: 2, a: .001, d: rand(.008, .02), when: .1 + rand(0, 1) ** 2 * 3.4 }) },
    // A breath out over the water, short for a dolphin and long for something larger.
    breath(x, z, k) { if (!ready()) return; const s = place(x, z, 60), v = .06 + .06 * Math.min(1, k); puff({ v: v * s.v, p: s.p, f: 900 / Math.sqrt(k), to: 420 / Math.sqrt(k), q: .5, a: .05 * k, d: .34 * k, echo: .7, bus: life }); if (k > 1) tone({ v: .035 * s.v, p: s.p, f: 185, to: 147, type: 'triangle', a: .3, d: 1.6, echo: 1.2, bus: life }) },
    glow() { if (!ready()) return; [81, 86, 88, 93].sort(() => Math.random() - .5).slice(0, 3).forEach((m, i) => tone({ v: .011, p: rand(-.6, .6), f: note(m), a: .25, d: 1.8, when: i * .32, echo: 1.6, bus: life })) },
    answer() { if (!ready()) return; tone({ v: .030, f: note(74), a: .05, d: 1.6, echo: 1.6, bus: life }); tone({ v: .022, f: note(81), a: .08, d: 2.2, when: .18, echo: 1.6, bus: life }) },
    stir(x, z) { if (!ready()) return; const s = place(x, z, 50); puff({ v: .07 * s.v, p: s.p, f: 480, to: 1200, q: .6, a: .35, d: .9, echo: .6 }) },
    // Bronze: five partials that die away one after the other. The one from the ruins is lower, late, and mostly echo.
    bell(x, z, far) { if (!ready()) return; const s = place(x, z, far ? 90 : 30), f = note(far ? 69 : 74), v = far ? .016 : .055 * s.v; for (const [k, a, d] of [[.5, .55, 4.6], [1, 1, 3.4], [1.19, .42, 2.5], [1.5, .26, 1.8], [2, .5, 1.5], [2.74, .16, .7]]) tone({ v: v * a, p: s.p, f: f * k, a: far ? .05 : .002, d, echo: far ? 2.2 : .5, bus: far ? life : route }); if (!far) puff({ v: .05 * s.v, p: s.p, f: 3400, q: 2, a: .001, d: .02 }) },
    dial(x, z, to) { if (!ready()) return tuned; const s = place(x, z, 8); tuned = to ? STATIONS.indexOf(to) : (tuned + 1) % STATIONS.length; said = .9; puff({ v: .13 * s.v, p: s.p, f: 2100, q: 2.4, d: .012 }); if (tuned) for (let i = 0; i < 5; i++) tone({ v: .012 * s.v, p: s.p, f: rand(600, 2400), to: rand(600, 2400), d: .13, when: .05 + i * .13 }); puff({ v: .05 * s.v, p: s.p, f: 1500, q: .6, a: .05, d: .6 }) }, get station() { return STATIONS[tuned] },
    // Each touch a little higher and lighter than the last; the end is a small plop.
    skip(x, z, n) { if (!ready()) return; const s = place(x, z, 40); if (n) { puff({ v: .075 * s.v, p: s.p, f: 1500 + n * 130, to: 3000, q: .9, a: .003, d: .07, echo: .25 }); tone({ v: .040 * s.v, p: s.p, f: 520 + n * 55, to: 900 + n * 60, d: .05, echo: .2 }) } else { puff({ v: .06 * s.v, p: s.p, f: 600, to: 1800, a: .01, d: .16 }); tone({ v: .05 * s.v, p: s.p, f: 340, to: 640, d: .09, when: .03, echo: .2 }) } },
    // The model town: drops into a basin that sound higher as it fills, a low chord as each floor goes under, and four very small bells.
    plink(x, z, k) { if (!ready()) return; const s = place(x, z, 11), f = rand(520, 760) * (1 + k * .9); tone({ v: rand(.012, .030) * s.v, p: s.p + rand(-.1, .1), f, to: f * 1.55, a: .002, d: .055, echo: .35 }); if (Math.random() < .3) puff({ v: .018 * s.v, p: s.p, f: 1500, to: 2300, q: .7, a: .02, d: .16 }) },
    floor(x, z, n) { if (!ready()) return; const s = place(x, z, 12), m = [50, 54, 57, 59, 62][n] ?? 62; tone({ v: .035 * s.v, p: s.p, f: note(m), type: 'triangle', a: .12, d: 1.9, echo: .9 }); tone({ v: .022 * s.v, p: s.p, f: note(m + 12), a: .16, d: 1.6, when: .10, echo: 1 }) },
    ding(x, z, n) { if (!ready()) return; const s = place(x, z, 12), f = note([86, 81, 78, 83][n] ?? 86); for (const [k, a, d] of [[1, 1, 1.5], [2.02, .35, .8], [2.76, .18, .4]]) tone({ v: .032 * s.v * a, p: s.p, f: f * k, a: .002, d, echo: 1.1 }) },
    // One picture gives way to the next in a machine that has not done this for a long time.
    frame(x, z) { if (!ready()) return; const s = place(x, z, 11); puff({ v: .05 * s.v, p: s.p, f: 2300, q: 3, a: .001, d: .014 }); puff({ v: .035 * s.v, p: s.p, f: 900, to: 2600, q: 1.5, a: .10, d: .30, when: .03 }); tone({ v: .014 * s.v, p: s.p, f: 196, to: 220, type: 'triangle', a: .1, d: .9, echo: .5 }) },
    tap(x, z) { if (!ready()) return; const s = place(x, z, 8); puff({ v: .05 * s.v, p: s.p, f: 520, type: 'lowpass', a: .003, d: .05 }) },
    whoosh() { if (ready()) puff({ v: .09, f: 700, to: 2100, q: .7, a: .06, d: .16 }) },
    // The survey robot: small dry clicks as it walks, one breath of a motor and a tick when it measures.
    servo(x, z, f) { if (!ready()) return; const s = place(x, z, 10); if (s.v < .04) return; puff({ v: .030 * s.v, p: s.p, f: rand(2300, 2900), q: 5, d: .014 }); puff({ v: .06 * s.v, p: s.p, f: f ? 700 : 420, type: 'lowpass', d: .05 }) },
    survey(x, z, on) { if (!ready()) return; const s = place(x, z, 13); if (on) { tone({ v: .028 * s.v, p: s.p, f: 260, to: 390, a: .5, d: 4.2, type: 'triangle' }); tone({ v: .010 * s.v, p: s.p, f: 1040, to: 1180, a: .5, d: 4 }) } else { puff({ v: .16 * s.v, p: s.p, f: 3100, q: 3, d: .012 }); tone({ v: .05 * s.v, p: s.p, f: 880, d: .10, when: .05, echo: .3 }) } },
    wings(x, z, soft = 1) { if (!ready()) return; const s = place(x, z, 26); s.v *= soft; for (let i = 0; i < 9; i++) puff({ v: .09 * s.v * (1 - i / 12), p: s.p, f: 480, type: 'lowpass', a: .03, d: .12, when: i * .2 }) },

    // `s` describes the moment: position, gust strength, distance to trees and to the water, and the light.
    update(dt, s) {
      if (!ready()) return
      Object.assign(at, s.at); under = s.under || 0; const quiet = reading ? .62 : 1, open_ = 1 - .72 * under, breath = clamp((s.gust - .42) * 2.2, 0, 1), rain = s.rain, dark = s.dark
      slide(beds.wind.gain, LEVEL.wind * (.25 + breath * .75) * quiet * open_, 1.6); slide(beds.windTone.frequency, 280 + breath * 360, 1.6)
      slide(beds.canopy.gain, LEVEL.canopy * s.trees * (.06 + breath * .9) * quiet * open_, 1.4)
      slide(beds.surf.gain, LEVEL.surf * (.24 + .76 * s.sea) * quiet * (1 - .45 * under), 1); if (beds.surfPan.pan) slide(beds.surfPan.pan, place(s.seaAt[0], s.seaAt[1], 40).p * .7, .3)
      if (mode === 'on') slide(music.gain, LEVEL.music * (reading ? .55 : s.seated ? 1.25 : 1) * (1 - .3 * under), 1.5)
      for (const [name, reach] of [['fire', 15], ['fan', 6.5], ['pump', 8]]) { const c = points[name]; if (!c) continue; const h = place(c[0], c[1], reach); slide(beds[name].gain, LEVEL[name] * h.v * (name === 'fan' ? s.lamp : 1), .15); const q = beds[name + 'Pan']; if (q.pan) slide(q.pan, h.p, .08) }
      broadcast(dt, s)
      const due = (k, lo, hi) => { next[k] -= dt; if (next[k] > 0) return false; next[k] = rand(lo, hi); return true }
      for (const i of [0, 1]) if (due('swell' + i, 9, 15)) {
        const t = ctx.currentTime, k = rand(.45, 1), w = beds.waves[i], set = (q, v, when, c) => q.setTargetAtTime(v, t + when, c); for (const q of [w.g.gain, w.t.frequency, w.f.gain]) q.cancelScheduledValues(t)
        set(w.g.gain, .80 * k, 0, 1.5); set(w.g.gain, .012, 3.0, 2.1); set(w.t.frequency, 700 + 1300 * k, 0, 1.6); set(w.t.frequency, 520, 2.8, 1.9); set(w.f.gain, .10 * k, 1.9, .7); set(w.f.gain, 0, 3.6, 1.9)
      }
      // The next chord, and a few notes when it has settled. More of them for someone who has sat down.
      if (mode === 'on') {
        if (due('chord', 15, 19)) { const l = CHORDS[s.look] || CHORDS.dusk; let c = pick(l); if (c === chord) c = l[(l.indexOf(c) + 1) % l.length]; chord = c; pad(c, 15) }
        if (due('phrase', ...(s.seated ? [5, 10] : reading ? [16, 30] : [10, 21]))) phrase(s.seated)
      }
      if (dark && !reading && s.trees > .2 && due('cricket', 7, 18)) cricket(s.trees * (.6 + Math.random() * .6))
      // A few leaves turning over, then nothing for a while.
      if (due('rustle', 7, 18) && s.trees > .05) { const p = rand(-.8, .8), n = Math.floor(rand(9, 22)), len = rand(.7, 1.8); for (let i = 0; i < n; i++) { const k = i / n; puff({ v: rand(.008, .026) * s.trees * Math.sin((k + .04) * 3), p: clamp(p + rand(-.15, .15), -1, 1), f: rand(1700, 4200), q: 1.1, a: rand(.006, .02), d: rand(.02, .08), when: k * len, echo: .3, bus: life }) } }
      // Somewhere far out, a buoy.
      if (due('buoy', 40, 95)) { const f = 293.7, p = rand(-.5, .7); for (let k = 0; k < (Math.random() < .45 ? 2 : 1); k++) [[1, .015, 4.5], [2.01, .0065, 3], [2.76, .0042, 2], [4.07, .0018, 1.1]].forEach(([m, v, d]) => tone({ v: v * (1 - k * .4), p, f: f * m, d, a: .012, when: k * 2.3, echo: 1.6, bus: life })) }
      if (due('drip', ...(rain ? [.6, 2.4] : [6, 18]))) { const f = rand(900, 1900); tone({ v: rand(.008, .024), p: rand(-.9, .9), f, to: f * rand(1.25, 1.7), d: rand(.03, .07), echo: .9, bus: life }) }
      if (due('bird', ...(dark ? [18, 40] : [7, 18]))) bird()
      if (due('frog', 16, 38) && (dark || rain)) { const p = rand(-.8, .8), f = rand(160, 260), n = Math.floor(rand(2, 6)); for (let i = 0; i < n; i++) puff({ v: .022, p, f, q: 9, a: .03, d: .10, when: i * .24, echo: 1.0, bus: life }) }
      if (points.fire && due('crackle', .05, .42)) { const h = place(...points.fire, 15); if (h.v > .02) { const n = Math.random() < .2 ? 4 : 1; for (let i = 0; i < n; i++) puff({ v: rand(.05, .38) * h.v, p: h.p, f: rand(1200, 5200), q: 1.2, a: .001, d: rand(.005, .028), when: i * rand(.015, .05), echo: .06 }); if (Math.random() < .09) { tone({ v: .22 * h.v, p: h.p, f: 240, to: 85, d: .06 }); puff({ v: .30 * h.v, p: h.p, f: 1800, q: .7, a: .001, d: .03, echo: .1 }) } } }
      if (points.pump && due('bubble', .12, .9)) { const h = place(...points.pump, 8); if (h.v > .02) bubble(h.p, .030 * h.v) }
      if (points.clip && due('clip', 5, 16)) { const h = place(...points.clip, 9); if (h.v > .02) for (let i = 0; i < 1 + Math.random() * 3; i++) tone({ v: rand(.02, .05) * h.v, p: h.p, f: rand(1700, 2100), to: 1300, d: .025, when: i * rand(.09, .16) }) }
      // Water falling somewhere inside the ruin, and the swell breathing under it.
      if (points.ruin && due('hollow', under ? .45 : 1.0, under ? 2.0 : 4.2)) { const h = place(...points.ruin, 12); if (h.v > .02) { const f = rand(620, 1500); tone({ v: rand(.02, .05) * h.v, p: clamp(h.p + rand(-.5, .5), -1, 1), f, to: f * rand(1.2, 1.6), d: rand(.03, .08), echo: 2.4 }); if (Math.random() < (under ? .5 : .2) + (s.tide || 0)) puff({ v: (under ? .13 : .06) * h.v, p: h.p, f: 210, to: 330, q: .9, a: .5, d: 1.4, echo: 1.2 }) } }
      if (points.jetty && due('rope', 3, 9)) { const h = place(...points.jetty, 13); if (h.v > .02) creak(h.p, h.v) }
      if (points.jetty && due('lap', .8, 2.6)) { const h = place(...points.jetty, 13); if (h.v > .02) { puff({ v: .05 * h.v, p: h.p, f: 480, to: 850, q: .8, a: .08, d: .28 }); bubble(h.p, .02 * h.v) } }
    }
  }
  // Every one-off sound goes out through its own trim; what the visitor does also hushes the background.
  for (const k of Object.keys(api)) {
    if (['mode', 'on', 'ctx', 'beds', 'wake', 'toggle', 'read', 'hide', 'update', 'station'].includes(k)) continue; const fn = api[k]
    api[k] = (...a) => { if (!ready()) return; mul = TRIM[k] ?? 1; if (HUSH.has(k)) { route = act; hush(k === 'pat' ? 4 : k === 'tide' || k === 'scan' ? 2.5 : .5) } try { fn.apply(api, a) } finally { mul = 1; route = near } }
  }
  return api
}
