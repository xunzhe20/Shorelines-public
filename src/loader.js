// The screen seen while the shore loads. The drawing itself is in loader-draw.js.
import { createDrawing, GRID } from './loader-draw.js'
import font from '../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2?url'
export function createLoader(root) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, [N, M] = GRID, size = () => [innerWidth, innerHeight, Math.min(1.5, devicePixelRatio || 1)]; let send = null, worker = null, shown = false, to = 0; const said = []
  const canvas = () => { const c = document.createElement('canvas'); c.className = 'draw'; c.setAttribute('aria-hidden', 'true'); root.querySelector('.draw')?.remove(); root.prepend(c); return c }
  // Where a browser cannot draw from a second thread, the same picture is drawn here.
  const here = () => { worker?.terminate(); worker = null; const d = createDrawing(canvas(), { calm, done: () => { shown = true } }); d.size(...size()); d.progress(to); for (const [k, a] of said) d[k](...a); d.start(); send = (k, ...a) => d[k](...a) }
  // The Safari engine used for testing crashed when a second thread drew this, so Safari and every iPhone browser draw it here.
  if (/apple/i.test(navigator.vendor || '')) here(); else try {
    worker = new Worker(new URL('./loader.worker.js', import.meta.url), { type: 'module' }); const off = canvas().transferControlToOffscreen(); let up = false
    worker.onmessage = e => { if (e.data === 'up') up = true; if (e.data === 'done') shown = true }; worker.onerror = () => { if (!up) here() }
    worker.postMessage({ canvas: off, size: size(), calm, font: new URL(font, document.baseURI).href }, [off]); send = (k, ...a) => worker.postMessage({ do: k, with: a })
  } catch { here() }
  const fit = () => send('size', ...size()); addEventListener('resize', fit); const say = (k, ...a) => { said.push([k, a]); send(k, ...a) }; let real = null
  return {
    progress(v) { v = Math.min(1, v); if (v <= to || v < 1 && v - to < .004) return; to = v; send('progress', v) },
    // The real ground replaces the made-up one as soon as it has arrived.
    ground(at, x0, z0, W, D) { real = new Float32Array(N * M); for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) real[j * N + i] = Math.max(-.8, Math.min(2.2, at(x0 + W * i / (N - 1), z0 + D * j / (M - 1)))) * 1.25; say('ground', real) },
    places(list, x0, z0, W, D) { say('places', list.map(p => { const i = (p.x - x0) / W * (N - 1), j = (p.z - z0) / D * (M - 1); return { name: p.name, i, j, y: real?.[Math.max(0, Math.min(M - 1, Math.round(j))) * N + Math.max(0, Math.min(N - 1, Math.round(i)))] || .6 } })) },
    get shape() { return real }, get shown() { return shown }, stop() { removeEventListener('resize', fit); send('stop'); worker?.terminate() }
  }
}
