import type { Plugin } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { parseLocalProjectUrl } from '../src/pages/projectLocal.ts'
import { browserPath, scanLocalPage } from './localScan.ts'

const endpoint = '/__smartui/local-scan'
const localAddress = (value?: string) => ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(value || '')
const localHost = (value?: string) => /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(value || '')
function json(res: ServerResponse, code: number, value: unknown) {
  if (res.destroyed || res.writableEnded) return
  res.writeHead(code, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' });res.end(JSON.stringify(value))
}
async function body(req: IncomingMessage) {
  let value = ''
  for await (const chunk of req) { value += chunk.toString(); if(value.length>4096)throw new Error('Request too large.') }
  return JSON.parse(value)
}

export function localScanPlugin(): Plugin {
  const configured = parseLocalProjectUrl(process.env.SMARTUI_LOCAL_TARGET || '')
  const allowedOrigin = configured && new URL(configured).protocol==='http:' ? new URL(configured).origin : null
  let busy = false
  return {
    name: 'smartui-local-scan', apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req,res,next)=>{
        if (req.url?.split('?')[0] !== endpoint) return next()
        if (!localAddress(req.socket.remoteAddress) || !localHost(req.headers.host)) { json(res,403,{error:'Local scanner is available only on this computer.'}); return }
        const browser = browserPath()
        if (req.method === 'GET') { json(res,200,{ available:Boolean(allowedOrigin&&browser), allowedOrigin, browserAvailable:Boolean(browser) });return }
        if (req.method !== 'POST') { json(res,405,{error:'Unsupported request method.'});return }
        if (!allowedOrigin || !browser) { json(res,503,{error:'Start SmartUI QA with an authorized SMARTUI_LOCAL_TARGET and Chrome or Edge.'});return }
        const host = req.headers.host
        if (![ `http://${host}`, `https://${host}` ].includes(req.headers.origin || '') || !req.headers['content-type']?.startsWith('application/json')) { json(res,403,{error:'Only same-origin browser requests are accepted.'});return }
        if (busy) { json(res,409,{error:'A local scan is already running.'}); return }
        busy = true
        const controller = new AbortController()
        res.on('close',()=>{if(!res.writableEnded)controller.abort()})
        const timeout = setTimeout(()=>controller.abort(),90000)
        void (async()=>{
          try {
            const input = await body(req)
            const url = typeof input?.url === 'string' ? parseLocalProjectUrl(input.url) : null
            if (!url || new URL(url).origin !== allowedOrigin || input.authorized !== true) {json(res,400,{error:'Use the authorized localhost origin configured when starting SmartUI QA.'});return}
            // Never scan the SmartUI server itself, which could recursively call this endpoint.
            if (new URL(url).port === String(server.config.server.port)) {json(res,400,{error:'Choose the separate development server running your project, not SmartUI QA itself.'});return}
            const result = await scanLocalPage(url,browser,controller.signal)
            json(res,200,result)
          } catch(error) { json(res,500,{error:controller.signal.aborted?'Local scan stopped or timed out.':error instanceof Error?error.message:'Local scan failed.'}) }
          finally { clearTimeout(timeout);busy=false }
        })()
      })
    },
  }
}
