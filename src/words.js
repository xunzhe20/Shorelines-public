// Capitals for every important word on labels and buttons. Full sentences are left as they are written.
const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'from', 'with'])
export const cap = t => String(t ?? '').split(' ').map((w, i) => i && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w.replace(/^([^\p{L}]*)(\p{Ll})/u, (m, a, b) => a + b.toUpperCase())).join(' ')
