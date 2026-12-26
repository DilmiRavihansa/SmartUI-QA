import { describe, expect, it } from 'vitest'
import { parseLocalProjectUrl } from './projectLocal'

describe('local project browser URL', () => {
  it('accepts explicit loopback HTTP and HTTPS URLs', () => {
    expect(parseLocalProjectUrl('http://localhost:5173/dashboard')).toBe('http://localhost:5173/dashboard')
    expect(parseLocalProjectUrl('https://127.0.0.1:8443')).toBe('https://127.0.0.1:8443/')
    expect(parseLocalProjectUrl('http://[::1]:3000')).toBe('http://[::1]:3000/')
  })
  it('rejects other hosts, credentials, invalid ports and non-web schemes', () => {
    for (const value of ['https://example.com', 'http://localhost.example.com', 'http://localhost@evil.test', 'http://user:pass@localhost', 'http://192.168.1.1', 'http://localhost:99999', 'file:///C:/index.html', 'javascript:alert(1)', 'http://localhost\\@evil.test', 'http://127.1']) {
      expect(parseLocalProjectUrl(value)).toBeNull()
    }
  })
})
