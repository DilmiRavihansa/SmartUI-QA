import { describe, expect, it } from 'vitest'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { restrictedProxy, scanLocalPage } from './localScan.ts'

describe('local scan worker boundaries (no browser launch)', () => {
  it('rejects public and encrypted targets before launching a browser', async () => {
    await expect(scanLocalPage('https://localhost:5173/', 'unused')).rejects.toThrow('HTTP loopback')
    await expect(scanLocalPage('http://example.com/', 'unused')).rejects.toThrow('HTTP loopback')
  })
  it('forwards only read requests to the configured loopback origin', async () => {
    const server=http.createServer((_req,res)=>res.end('fixture'))
    await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
    const origin=`http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const proxy=await restrictedProxy(origin)
    const request=(url:string,method='GET')=>new Promise<number>((resolve,reject)=>{
      const req=http.request({hostname:'127.0.0.1',port:proxy.port,path:url,method},res=>{res.resume();res.on('end',()=>resolve(res.statusCode||0))})
      req.on('error',reject);req.end()
    })
    try {
      expect(await request(origin+'/')).toBe(200)
      expect(await request(origin+'/','POST')).toBe(403)
      expect(await request('http://127.0.0.1:1/')).toBe(403)
      expect(await request('http://example.com/')).toBe(403)
    } finally { proxy.close();server.close() }
  })
})
