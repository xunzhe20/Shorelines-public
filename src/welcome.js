// The card that greets everyone: what this is, and the choice between walking here and going to the website.
import { lead } from './site.js'
const TITLE = 'Shorelines', MARKS = '~-=+*:.'
export function createWelcome(root, { calm, onExplore }) {
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n }
  const box = el('section', 'welcome glass'), head = el('h1'), go = el('button', 'go', 'Explore'), web = lead(el('a', 'web', 'To Web Portfolio')), row = el('div', 'row'); go.type = 'button'; box.hidden = true; box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', TITLE); head.setAttribute('aria-label', TITLE)
  row.append(go, web); box.append(head, el('p', 'sub', 'An Interactive Portfolio by Glen Ang'), el('p', '', 'A small coast that holds my portfolio and research. Every place keeps a tablet that opens my work, and a field journal about the coast itself. Wander off the path and get close to things. Most of them do something.'), row); root.append(box)
  // The title settles out of the same typed marks as the loading screen.
  const type = () => { if (calm) { head.textContent = TITLE; return } let n = 0; head.textContent = MARKS[1].repeat(TITLE.length); const id = setInterval(() => { n++; const k = Math.floor(n / 2.4); head.textContent = [...TITLE].map((c, i) => i < k ? c : MARKS[(i * 5 + n * 3) % 5]).join(''); if (k >= TITLE.length) clearInterval(id) }, 42) }
  const close = () => { if (box.hidden) return; box.hidden = true; document.body.classList.remove('welcoming'); onExplore() }
  go.onclick = close
  return { get open() { return !box.hidden }, close, show() { box.hidden = false; document.body.classList.add('welcoming'); type(); box.focus({ preventScroll: true }) } }
}
