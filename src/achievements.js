// Small things to come across. Nothing says where they are; a line at the top notes each one the first time it happens.
export const FOUND = {
  dog: ['Good Company', 'Petted the dog'], cat: ['Trust, Slowly', 'The stray let you stroke it'], fetch: ['Again', 'The dog brought the ball back'], bowl: ['Dinner Is Served', 'The cat ate from the bowl'],
  robot: ['Colleagues', 'Shook hands with the survey robot'], otter: ['Keep Your Distance', 'Watched the otter without disturbing it'], otterland: ['Dry Sand', 'Saw the otter roll to dry its coat'], heron: ['Patience', 'Saw the heron strike'],
  king: ['Fast Blue', 'Saw a kingfisher dive'], lens: ['Long Lens', 'Framed a bird through the telephoto'], fire: ['By the Fire', 'Sat at the camp fire after dark'], chair: ['Front Row', 'Took the chair that faces the sea'],
  room: ['Mind Your Head', 'Crouched into the drowned room'], jetty: ['End of the Line', 'Walked the jetty to its end'], tide: ['Growing Slowly', 'Ran the tide in the tanks'], lamp: ['Night Shift', 'Switched the hut lamp back on after dark'],
  flies: ['Small Lights', 'Stood among the fireflies'], sleep: ['Shh', 'Found the otter asleep'], journal: ['Field Notes', 'Read a field journal'], pages: ['Every Page', 'Read all five journals'], places: ['Full Survey', 'Opened every collection'],
  share: ['Enough for Everyone', 'Shared a fish by the fire'], skip: ['Flat Stone', 'Skipped a stone five times'], bell: ['Far Bell', 'Rang the pier bell, and something answered'], ask: ['Field Assistant', 'Had the robot dog survey something for you'], sea: ['Worth the Wait', 'Saw what comes by the red chair'], light: ['Not Alone', 'Saw the light in the far ruins'],
  model: ['One Floor Up', 'Let the rain into the small town'], old: ['The One Before', 'Woke the robot in the mangroves'], words: ['Low Water at Six', 'Heard someone on the radio']
}
const KEY = 'shoreline-found'
export function createAchievements(root, { sound } = {}) {
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
  let got = new Set(); try { got = new Set(JSON.parse(localStorage.getItem(KEY) || '[]').filter(k => FOUND[k])) } catch {}
  const all = Object.keys(FOUND), note = el('p', 'found glass'), queue = []; note.setAttribute('role', 'status'); root.append(note); let busy = false
  const list = el('section', 'finds glass'), head = el('h2'), items = el('ul'), shut = el('button', '', 'Close'); shut.type = 'button'; list.hidden = true; list.tabIndex = -1; list.setAttribute('aria-label', 'Achievements'); list.append(head, items, shut); root.append(list)
  const draw = () => { head.textContent = `Achievements  ${got.size} of ${all.length}`; items.replaceChildren(...all.filter(k => got.has(k)).map(k => { const li = el('li'); li.append(el('b', '', FOUND[k][0]), el('span', '', FOUND[k][1])); return li })); if (!got.size) items.append(el('li', 'none', 'Nothing yet. Look around, and be gentle.')) }
  const next = () => { const k = queue.shift(); if (!k) { busy = false; return } busy = true; note.replaceChildren(el('b', '', FOUND[k][0]), el('span', '', FOUND[k][1])); note.classList.add('on'); sound?.found?.(); setTimeout(() => note.classList.remove('on'), 4200); setTimeout(next, 4900) }
  const api = { onChange: null, get count() { return got.size }, total: all.length, has: k => got.has(k), get open() { return !list.hidden },
    find(k) { if (got.has(k) || !FOUND[k]) return false; got.add(k); try { localStorage.setItem(KEY, JSON.stringify([...got])) } catch {} queue.push(k); if (!busy) next(); if (!list.hidden) draw(); api.onChange?.(); return true },
    show(v = list.hidden) { list.hidden = !v; if (v) { draw(); list.focus({ preventScroll: true }) } api.onShow?.(v) } }
  shut.onclick = () => api.show(false); return api
}
