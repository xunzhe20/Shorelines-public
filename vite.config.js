import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

// The host does not compress model files by itself, so the build adds a squeezed copy of each ("kit.glb.z"). The page unpacks it, and takes the plain file if a browser cannot.
const WORLD = new URL('./public/world/', import.meta.url), small = Object.fromEntries(readdirSync(WORLD).filter(f => /\.(glb|bin)$/.test(f)).map(f => [f, gzipSync(readFileSync(new URL(f, WORLD)), { level: 9 })]))
const sizes = Object.fromEntries([...Object.entries(small).map(([f, b]) => [f, b.length]), ['layout.json', 100000], ['places.json', 5000]])

// Relative paths let the same build run on Cloudflare, or in any folder.
export default {
  base: './',
  define: { WORLD_SIZES: JSON.stringify(sizes) },
  plugins: [{ name: 'squeeze-world', apply: 'build', writeBundle({ dir }) { for (const [f, b] of Object.entries(small)) writeFileSync(`${dir}/world/${f}.z`, b) } }],
  build: { assetsDir: 'files', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 }
}
