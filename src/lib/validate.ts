/** Client-side mirror of the server's target rules. The server must re-validate, including redirects and subresources. */
export function validateTarget(raw: string): string | null {
  let u: URL
  try { u = new URL(raw.trim()) } catch { return 'Enter a full URL such as https://example.com/page.' }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return 'Only http and https pages can be scanned.'
  if (u.username || u.password) return 'URLs with embedded credentials are not allowed.'
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || h === 'metadata.google.internal') return 'Blocked target: local and internal hostnames are not scanned.'
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (m) {
    const [a, b] = [+m[1], +m[2]]
    if (a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127)) return 'Blocked target: private, loopback, link-local and metadata addresses are not scanned.'
  }
  // Only global-unicast IPv6 literals are eligible; this also rejects mapped IPv4,
  // unspecified, loopback, link-local, multicast, and unique-local addresses.
  if (h.includes(':') && (!/^[23][0-9a-f]{3}:/.test(h) || h.startsWith('2001:db8:'))) return 'Blocked target: non-public IPv6 addresses are not scanned.'
  return null
}

export type Viewport = { w: number; h: number; on: boolean }

export function parseViewports(raw: string): Viewport[] | null {
  const values = raw.split(',').map((item) => item.trim())
  const dimensions = values.map((item) => {
    const match = /^(\d+)\s*[x×]\s*(\d+)$/i.exec(item)
    return match ? { w: Number(match[1]), h: Number(match[2]), on: true } : null
  })
  if (!dimensions.length || dimensions.some((item) => !item || item.w < 200 || item.w > 4000 || item.h < 200 || item.h > 4000)) return null
  const parsed = dimensions as Viewport[]
  return new Set(parsed.map(({ w, h }) => `${w}x${h}`)).size === parsed.length ? parsed : null
}
const SENSITIVE = /token|key|secret|session|auth|pass|code|sig|jwt|otp|email|sid/i
export function sanitizeUrl(raw: string): { url: string; removed: string[] } {
  try {
    const u = new URL(raw); const removed: string[] = []
    for (const k of [...u.searchParams.keys()]) if (SENSITIVE.test(k)) { removed.push(k); u.searchParams.delete(k) }
    u.hash = ''; u.username = ''; u.password = ''
    return { url: u.toString(), removed }
  } catch { return { url: '', removed: [] } }
}
