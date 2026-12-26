/** Local browser navigation only. Never pass this URL to the capture worker. */
export function parseLocalProjectUrl(raw: string): string | null {
  const value = raw.trim()
  if (/[\u0000-\u001f\u007f]/.test(value) || !/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?(?:[/?#]|$)/i.test(value)) return null
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.username || url.password) return null
    return url.href
  } catch { return null }
}
