import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const game = new URL('../Play AAYUX.html', import.meta.url)
const port = Number(process.env.PORT || 38177)
const server = createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end()
  if (req.url?.split('?')[0] !== '/') return res.writeHead(404).end()
  try {
    const html = await readFile(game)
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': html.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    })
    res.end(req.method === 'HEAD' ? undefined : html)
  } catch {
    res.writeHead(503).end('Build AAYUX with npm run build first.')
  }
})
server.listen(port, '127.0.0.1', () => console.log('Play AAYUX at http://127.0.0.1:' + port + '/'))
