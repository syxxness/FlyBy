import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { createApi } from './api.mjs'

const api = createApi('/data', process.env.FLYBY_SECURE_COOKIE !== 'false')
const root = resolve('dist')
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
}
createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  const path = req.url.split('?')[0]
  if (path.length > 2048 || path.includes('..')) return res.writeHead(400).end()
  if (path.startsWith('/api/')) return api.handle(req, res, path.slice(5))
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end()
  let file = resolve(root, '.' + path)
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) {
    if (path.startsWith('/assets/')) return res.writeHead(404).end()
    file = root + '/index.html'
  }
  res.setHeader('Cache-Control', path.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache')
  res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream')
  createReadStream(file).on('error', () => res.destroy()).pipe(res)
}).listen(8080)
