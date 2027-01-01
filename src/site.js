// Where the rest of the portfolio lives. Inside the Framer page the browser says which site is showing the game, so links keep working after a change of domain. ?site= does the same by hand.
const HOME = 'https://glenang.com'
let asked = new URLSearchParams(location.search).get('site') || (parent !== window && document.referrer) || ''
let origin = HOME
try { const u = new URL(asked || HOME); if (u.protocol === 'https:' && /\.framer\.(app|website|ai|media|photos|wiki)$|(^|\.)glenang\.(com|sg)$/.test(u.hostname)) origin = u.origin; else asked = '' } catch { asked = '' }
export const SITE = origin, WEB = `${origin}/landing-page`
// Inside the Framer page a link replaces the whole page. Opened by itself, the game stays open.
export const lead = a => { a.href = WEB; a.target = asked ? '_top' : '_blank'; a.rel = 'noopener'; return a }
