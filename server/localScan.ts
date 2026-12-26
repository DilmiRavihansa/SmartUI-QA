import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import net from 'node:net'
import { parseLocalProjectUrl } from '../src/pages/projectLocal.ts'

export type LocalRect = { x: number; y: number; w: number; h: number }
export type LocalFinding = { category: 'overflow' | 'clipping' | 'overlap' | 'runtime'; title: string; detail: string; rect: LocalRect | null }
export type LocalCapture = { width: number; height: number; screenshot: string | null; findings: LocalFinding[]; error?: string }
export type LocalScanResult = { url: string; captures: LocalCapture[]; blockedRequests: number }

export const LOCAL_VIEWPORTS = [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }] as const
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

export function browserPath(): string | null {
  const candidates = [process.env.SMARTUI_BROWSER_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe') : undefined,
    '/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ]
  return candidates.find((candidate): candidate is string => Boolean(candidate && existsSync(candidate))) ?? null
}

// The fresh browser uses this ephemeral loopback proxy even for localhost traffic.
// Only the explicitly authorized origin can be reached; every other destination is refused.
export async function restrictedProxy(origin: string) {
  if (!parseLocalProjectUrl(origin) || new URL(origin).protocol !== 'http:' || new URL(origin).origin !== origin) throw new Error('Only an explicit HTTP loopback origin can be proxied.')
  const target = new URL(origin)
  const hostname = target.hostname === 'localhost' ? '127.0.0.1' : target.hostname.replace(/^\[|\]$/g, '')
  const port = Number(target.port || (target.protocol === 'https:' ? 443 : 80))
  const sockets = new Set<net.Socket>()
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url || '')
      if (url.origin !== origin || url.protocol !== 'http:' || url.username || url.password || !['GET','HEAD'].includes(req.method || '')) { res.writeHead(403); res.end(); return }
      const headers = { ...req.headers, host: target.host }
      for (const key of ['proxy-authorization','proxy-connection','authorization','cookie','connection','upgrade']) delete headers[key as keyof typeof headers]
      const upstream = http.request({ hostname, port, method: req.method, path: url.pathname+url.search, headers, timeout: 10000 }, incoming => {
        res.writeHead(incoming.statusCode || 502, incoming.headers); incoming.pipe(res)
      })
      upstream.on('timeout',()=>upstream.destroy()); upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end()})
      req.on('aborted',()=>upstream.destroy()); res.on('close',()=>upstream.destroy()); req.pipe(upstream)
    } catch { res.writeHead(403); res.end() }
  })
  server.on('connection', socket => { sockets.add(socket); socket.on('close',()=>sockets.delete(socket)); socket.setTimeout(20000,()=>socket.destroy()) })
  // Do not permit encrypted tunnels: the local worker must be able to enforce read-only HTTP requests.
  server.on('connect', (_req, socket) => socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'))
  await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
  const address=server.address() as net.AddressInfo
  let closed=false
  return { port: address.port, close:()=>{if(closed)return;closed=true;for(const socket of sockets)socket.destroy();server.close()} }
}

class DevTools {
  private id = 0
  private socket: WebSocket
  private pending = new Map<number, { resolve: (result: any) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>()
  onEvent: (message: any) => void = () => {}
  constructor(socket: WebSocket) {
    this.socket=socket
    socket.addEventListener('message', event => {
      try {
        const message = JSON.parse(String(event.data))
        const waiting = this.pending.get(message.id)
        if (waiting) {
          clearTimeout(waiting.timer); this.pending.delete(message.id)
          if (message.error) waiting.reject(new Error(message.error.message || 'Browser command failed.'))
          else waiting.resolve(message.result)
        } else if (message.method) this.onEvent(message)
      } catch { /* ignore malformed DevTools messages */ }
    })
    socket.addEventListener('close', () => this.failPending())
  }
  static async connect(endpoint: string) {
    const socket = new WebSocket(endpoint)
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => { socket.close(); reject(new Error('Browser connection timed out.')) }, 10000)
      socket.addEventListener('open', () => { clearTimeout(timer); resolve() }, { once: true })
      socket.addEventListener('error', () => { clearTimeout(timer); reject(new Error('Unable to connect to the local browser.')) }, { once: true })
    })
    return new DevTools(socket)
  }
  command(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<any> {
    if (this.socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error('Browser connection closed.'))
    const id = ++this.id
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`Browser command timed out: ${method}`)) }, 15000)
      this.pending.set(id, { resolve, reject, timer })
      try { this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })) }
      catch { clearTimeout(timer); this.pending.delete(id); reject(new Error('Browser connection closed.')) }
    })
  }
  private failPending() { for (const entry of this.pending.values()) { clearTimeout(entry.timer); entry.reject(new Error('Browser connection closed.')) }; this.pending.clear() }
  close() { this.failPending(); this.socket.close() }
}

const INSPECT_SCRIPT = String.raw`(() => {
  const findings = [], width = innerWidth, height = innerHeight;
  const visible = e => {const r=e.getBoundingClientRect(), s=getComputedStyle(e);return r.width>1&&r.height>1&&r.bottom>0&&r.top<height&&s.visibility==='visible'&&s.display!=='none'&&Number(s.opacity)>0;};
  const rect = r => {const x=Math.max(0,r.left),y=Math.max(0,r.top),w=Math.min(width,r.right)-x,h=Math.min(height,r.bottom)-y;return w>0&&h>0?{x,y,w,h}:null;};
  const name = e => e.tagName.toLowerCase() + (e.id&&/^[a-zA-Z0-9_-]{1,40}$/.test(e.id)?'#'+e.id:'');
  const add = (category,title,detail,r) => {if(findings.length<30)findings.push({category,title,detail,rect:r});};
  const elements = [...document.querySelectorAll('body *')].slice(0,5000).filter(visible);
  const scrollWidth = Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth||0);
  if(scrollWidth>width+3){
    const offender=elements.find(e=>e.getBoundingClientRect().right>width+3||e.getBoundingClientRect().left< -3);
    add('overflow','Horizontal page overflow','Page content exceeds the viewport by '+Math.round(scrollWidth-width)+' px'+(offender?' near '+name(offender):'')+'.',offender?rect(offender.getBoundingClientRect()):null);
  }
  for(const e of elements){
    if(findings.length>=20)break;
    if(!e.childNodes.length||!e.textContent?.trim()||e.matches('input,textarea,select,script,style,svg,canvas'))continue;
    const s=getComputedStyle(e), clippedX=/^(hidden|clip)$/.test(s.overflowX)&&e.clientWidth>0&&e.scrollWidth>e.clientWidth+3, clippedY=/^(hidden|clip)$/.test(s.overflowY)&&e.clientHeight>0&&e.scrollHeight>e.clientHeight+3;
    if(clippedX||clippedY){const box=rect(e.getBoundingClientRect());if(box)add('clipping','Possible clipped content',name(e)+' has content extending beyond its clipped container.',box);}
  }
  const controls=[...document.querySelectorAll('button,a[href],input,select,textarea,[role="button"],[role="link"]')].slice(0,300).filter(visible);
  for(const e of controls){
    if(findings.length>=30)break;
    const r=e.getBoundingClientRect(), box=rect(r);if(!box||box.w<6||box.h<6)continue;
    const x=box.x+box.w/2,y=box.y+box.h/2,cover=document.elementFromPoint(x,y);
    if(cover&&cover!==e&&!e.contains(cover)&&!cover.contains(e)){
      const c=cover.getBoundingClientRect(),ix=Math.max(0,Math.min(r.right,c.right)-Math.max(r.left,c.left)),iy=Math.max(0,Math.min(r.bottom,c.bottom)-Math.max(r.top,c.top));
      if(ix*iy/(r.width*r.height)>=0.15)add('overlap','Possible obstructed control',name(e)+' is covered at its center by '+name(cover)+'.',box);
    }
  }
  return findings;
})()`

const MASK_SCRIPT = String.raw`(() => {
  for(const e of document.querySelectorAll('input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]),textarea,[contenteditable="true"]')){
    const r=e.getBoundingClientRect();if(r.width<=0||r.height<=0||r.bottom<0||r.top>innerHeight)continue;
    const mask=document.createElement('div');mask.setAttribute('aria-hidden','true');
    mask.style.cssText='position:fixed!important;z-index:2147483647!important;pointer-events:none!important;background:#183044!important;left:'+r.left+'px!important;top:'+r.top+'px!important;width:'+r.width+'px!important;height:'+r.height+'px!important;margin:0!important;border:0!important;padding:0!important';document.documentElement.appendChild(mask);
  }
})()`

export async function scanLocalPage(url: string, browser: string, signal?: AbortSignal): Promise<LocalScanResult> {
  if (!parseLocalProjectUrl(url) || new URL(url).protocol !== 'http:') throw new Error('The automated scanner requires an authorized HTTP loopback URL.')
  const origin = new URL(url).origin
  const tempRoot = path.resolve(os.tmpdir())
  const profile = await mkdtemp(path.join(tempRoot, 'smartui-local-scan-'))
  let child: ChildProcess | undefined
  let cdp: DevTools | undefined
  let proxy: Awaited<ReturnType<typeof restrictedProxy>> | undefined
  let launchError: Error | undefined
  let blockedRequests = 0
  let runtimeErrors = 0
  let documentStatus: number | undefined
  const captures: LocalCapture[] = []
  const abort = () => { cdp?.close(); child?.kill(); proxy?.close() }
  signal?.addEventListener('abort', abort, { once: true })
  try {
    if (signal?.aborted) throw new Error('Scan cancelled.')
    proxy = await restrictedProxy(origin)
    if (signal?.aborted) throw new Error('Scan cancelled.')
    child = spawn(browser, ['--headless=new','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1',`--user-data-dir=${profile}`,`--proxy-server=http://127.0.0.1:${proxy.port}`,'--proxy-bypass-list=<-loopback>','--disable-quic','--force-webrtc-ip-handling-policy=disable_non_proxied_udp','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--disable-extensions','--disable-default-apps','--disable-breakpad','--disable-crash-reporter','--metrics-recording-only','--disable-component-update','--disable-domain-reliability','--no-pings','--disable-features=Translate,MediaRouter,OptimizationHints,AutofillServerCommunication','about:blank'], { windowsHide: true, stdio: 'ignore' })
    child.once('error', error => { launchError = error })
    let portFile = ''
    for (let i = 0; i < 60; i++) {
      if (signal?.aborted || launchError || child.exitCode !== null) throw new Error('The local browser could not start. Check the configured Chrome or Edge installation.')
      try { portFile = await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8'); if (portFile) break } catch { /* wait for startup */ }
      await sleep(150)
    }
    const [port, endpoint] = portFile.trim().split(/\r?\n/)
    if (!/^\d+$/.test(port || '') || !/^\/devtools\/browser\/[\w-]+$/.test(endpoint || '')) throw new Error('The local browser did not expose its automation endpoint.')
    cdp = await DevTools.connect(`ws://127.0.0.1:${port}${endpoint}`)
    const client = cdp
    const { targetId } = await client.command('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await client.command('Target.attachToTarget', { targetId, flatten: true })
    const send = (method: string, params: Record<string, unknown> = {}) => client.command(method, params, sessionId)
    client.onEvent = message => {
      if (message.sessionId !== sessionId) return
      if (message.method === 'Runtime.exceptionThrown') runtimeErrors++
      if (message.method === 'Network.responseReceived' && message.params.type === 'Document') documentStatus = message.params.response.status
      if (message.method === 'Fetch.requestPaused') {
        const { requestId, request } = message.params
        let allowed = false
        try { const parsed = new URL(request.url); allowed = parsed.origin === origin && !parsed.username && !parsed.password && ['GET','HEAD'].includes(request.method) } catch { /* block malformed targets */ }
        if (!allowed) blockedRequests++
        void send(allowed ? 'Fetch.continueRequest' : 'Fetch.failRequest', allowed ? { requestId } : { requestId, errorReason: 'BlockedByClient' }).catch(()=>{})
      }
    }
    await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable')
    await send('Network.setBypassServiceWorker', { bypass: true })
    await send('Network.setCacheDisabled', { cacheDisabled: true })
    await send('Network.setBlockedURLs', { urls: ['ws://*','wss://*','file://*','ftp://*'] })
    await send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] })
    await client.command('Browser.setDownloadBehavior', { behavior: 'deny' }).catch(()=>{})
    for (const viewport of LOCAL_VIEWPORTS) {
      if (signal?.aborted) throw new Error('Scan cancelled.')
      runtimeErrors = 0; documentStatus = undefined
      const capture: LocalCapture = { ...viewport, screenshot: null, findings: [] }
      try {
        await send('Page.navigate', { url: 'about:blank' })
        runtimeErrors = 0; documentStatus = undefined
        await send('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 1, mobile: false })
        const navigation = await send('Page.navigate', { url })
        if (navigation.errorText) throw new Error('Unable to load the localhost page. Check that the development server is running.')
        // Check settled document state without submitting forms or clicking page elements.
        let ready = false
        for (let i = 0; i < 20; i++) {
          if (signal?.aborted) throw new Error('Scan cancelled.')
          const state = await send('Runtime.evaluate', { expression: 'document.readyState', returnByValue: true }).catch(()=>null)
          if (state?.result?.value === 'complete' || state?.result?.value === 'interactive') { ready = true; break }
          await sleep(250)
        }
        if (!ready) throw new Error('The localhost page did not finish loading.')
        await sleep(650)
        const world = await send('Page.createIsolatedWorld', { frameId: navigation.frameId, worldName: 'smartui-inspection' })
        const evaluate = (expression: string) => send('Runtime.evaluate', { expression, contextId: world.executionContextId, returnByValue: true })
        const actual = await evaluate('location.origin')
        if (actual.result.value !== origin) throw new Error('Navigation left the authorized localhost origin.')
        const inspection = await evaluate(INSPECT_SCRIPT)
        if (inspection.exceptionDetails || !Array.isArray(inspection.result.value)) throw new Error('Unable to inspect page geometry.')
        capture.findings = inspection.result.value
        if (runtimeErrors) capture.findings.push({ category: 'runtime', title: 'JavaScript exception observed', detail: `${runtimeErrors} exception(s) during page load. Inspect the browser console to verify.`, rect: null })
        if (typeof documentStatus === 'number' && documentStatus >= 400) capture.findings.push({ category: 'runtime', title: 'Page HTTP error', detail: `Document returned HTTP ${documentStatus}.`, rect: null })
        await evaluate(MASK_SCRIPT)
        const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82, captureBeyondViewport: false, fromSurface: true })
        if (typeof shot.data !== 'string' || !shot.data) throw new Error('Screenshot capture failed.')
        capture.screenshot = shot.data
      } catch (error) { capture.error = error instanceof Error ? error.message : 'Viewport scan failed.' }
      captures.push(capture)
    }
    return { url, captures, blockedRequests }
  } finally {
    signal?.removeEventListener('abort', abort)
    if (cdp) { await Promise.race([cdp.command('Browser.close').catch(()=>{}),sleep(1000)]); cdp.close() }
    child?.kill()
    proxy?.close()
    // Only remove the fresh temporary browser profile created for this scan.
    const resolved = path.resolve(profile)
    if (path.dirname(resolved) === tempRoot && path.basename(resolved).startsWith('smartui-local-scan-')) {
      await rm(resolved, { recursive: true, force: true, maxRetries: 2, retryDelay: 150 }).catch(()=>{})
    }
  }
}
