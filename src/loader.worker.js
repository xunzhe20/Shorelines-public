// Runs the loading picture on a thread of its own, so it keeps moving while the page is busy building the shore.
import { createDrawing } from './loader-draw.js'
let d = null
onmessage = async ({ data: m }) => {
  if (m.canvas) { d = createDrawing(m.canvas, { calm: m.calm, done: () => postMessage('done') }); d.size(...m.size); d.progress(m.to || 0); d.start(); postMessage('up'); try { const f = new FontFace('IBM Plex Mono', `url(${m.font})`); await f.load(); self.fonts.add(f) } catch {} return }
  d?.[m.do]?.(...m.with)
}
