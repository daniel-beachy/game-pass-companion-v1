import fs from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { split, type Source } from './src/lib/split.ts'

const BASE = '/game-pass-companion-v1/'

function readSource(): Source {
  const read = <T,>(f: string, fallback: T): T => (fs.existsSync(`public/data/${f}`) ? JSON.parse(fs.readFileSync(`public/data/${f}`, 'utf8')) : fallback)
  const catalog = read<Source['catalog'] | null>('catalog.json', null)
  if (!catalog?.games?.length) throw new Error('public/data/catalog.json is missing or has no games')
  return { catalog, blurbs: read('blurbs.json', {}), backloggd: read('backloggd.json', null), blurbStatus: read('blurbs-status.json', null) }
}

/** Writes data/list.json and data/games/<id>.json from the nightly catalog, so the job itself needs no change. */
function splitCatalog(): Plugin {
  return {
    name: 'split-catalog',
    generateBundle() {
      const { list, details } = split(readSource())
      this.emitFile({ type: 'asset', fileName: 'data/list.json', source: JSON.stringify(list) })
      for (const [id, d] of details) this.emitFile({ type: 'asset', fileName: `data/games/${id}.json`, source: JSON.stringify(d) })
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = req.url?.replace(BASE, '/').match(/^\/data\/(?:list|games\/(\w+))\.json$/)
        if (!file) return next()
        const { list, details } = split(readSource())
        const body = file[1] ? details.get(file[1]) : list
        res.statusCode = body ? 200 : 404
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify(body ?? null))
      })
    },
  }
}

// Served from https://daniel-beachy.github.io/game-pass-companion-v1/
export default defineConfig({
  base: BASE,
  plugins: [react(), splitCatalog()],
  // The build writes a line per file otherwise, one for each game.
  build: { reportCompressedSize: false },
})
