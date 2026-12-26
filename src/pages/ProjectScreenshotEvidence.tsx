import { useEffect, useId, useRef, useState } from 'react'
import { Camera, Download, FileImage, ImagePlus, ShieldAlert, X } from 'lucide-react'

type Evidence = { blob: Blob; name: string; method: 'Tab capture' | 'Imported screenshot'; target: string | null; width?: number; height?: number }

export default function ProjectScreenshotEvidence({ targetUrl }: { targetUrl: string | null }) {
  const [evidence, setEvidence] = useState<Evidence | null>(null)
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const activeStream = useRef<MediaStream | null>(null)
  const mounted = useRef(false)
  const headingId = useId()
  const supported = typeof navigator.mediaDevices?.getDisplayMedia === 'function'

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; activeStream.current?.getTracks().forEach(track => track.stop()) }
  }, [])
  useEffect(() => {
    if (!evidence) { setUrl(''); return }
    const objectUrl = URL.createObjectURL(evidence.blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [evidence])

  async function capture() {
    if (!targetUrl || !supported || busy) return
    setBusy(true); setError('')
    let stream: MediaStream | null = null
    let video: HTMLVideoElement | null = null
    let timer: number | undefined
    try {
      // A user-selected browser tab only, with no audio or continuous recording.
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'browser' }, audio: false })
      if (!mounted.current) return
      activeStream.current = stream
      const track = stream.getVideoTracks()[0]
      if (!track || track.getSettings().displaySurface !== 'browser') throw new Error('Choose a browser tab, not a window or entire screen. If tab sharing is unavailable, import a screenshot.')
      video = document.createElement('video')
      video.muted = true; video.playsInline = true; video.srcObject = stream
      await Promise.race([
        video.play(),
        new Promise<never>((_, reject) => { timer = window.setTimeout(() => reject(new Error('No screenshot frame was received. Try again or import an image.')), 10000) }),
      ])
      if (!mounted.current) return
      if (!video.videoWidth || !video.videoHeight || track.readyState !== 'live') throw new Error('No screenshot frame was received. Try again or import an image.')
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 4096 / Math.max(video.videoWidth, video.videoHeight))
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Screenshot rendering is unavailable in this browser.')
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      // Stop sharing immediately after copying the single frame.
      stream.getTracks().forEach(item => item.stop())
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('Unable to create a screenshot.')
      if (mounted.current) setEvidence({ blob, name: 'project-screenshot.png', method: 'Tab capture', target: targetUrl, width: canvas.width, height: canvas.height })
    } catch (e) {
      if (mounted.current) setError(e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'AbortError') ? 'Tab sharing was cancelled or blocked. You can import a screenshot instead.' : e instanceof Error ? e.message : 'Screenshot capture failed. Import an image instead.')
    } finally {
      if (timer !== undefined) window.clearTimeout(timer)
      if (video) { video.pause(); video.srcObject = null }
      stream?.getTracks().forEach(track => track.stop())
      if (activeStream.current === stream) activeStream.current = null
      if (mounted.current) setBusy(false)
    }
  }

  function importImage(file?: File) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || !file.size || file.size > 20 * 1024 * 1024) {
      setError('Choose a PNG, JPEG or WEBP screenshot no larger than 20 MB.'); return
    }
    setError(''); setEvidence({ blob: file, name: file.name, method: 'Imported screenshot', target: targetUrl })
  }

  return <section className="project-screenshot-evidence" aria-labelledby={headingId}>
    <header><span className="project-evidence-icon"><Camera size={21}/></span><div><h4 id={headingId}>Current screenshot evidence</h4><p>{evidence ? evidence.method+' / Local only' : 'Capture the running app or import an image.'}</p></div></header>
    {evidence && url ? <figure className="project-evidence-preview"><img src={url} alt="User-provided project screenshot evidence" onError={()=>{setError('The selected image could not be displayed.');setEvidence(null)}}/><figcaption><strong title={evidence.name}>{evidence.name}</strong><span>{evidence.width&&evidence.height ? `${evidence.width} × ${evidence.height} px` : evidence.method}</span></figcaption></figure> : <div className="project-evidence-empty"><FileImage size={30}/><span>No screenshot captured yet</span></div>}
    {evidence?.target&&<p className="project-evidence-target"><span>URL reference (not verified)</span><strong title={evidence.target}>{evidence.target}</strong></p>}
    <input ref={input} className="sr-only" tabIndex={-1} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Import screenshot evidence" onChange={e=>{importImage(e.target.files?.[0]);e.target.value=''}}/>
    <div className="project-evidence-actions">
      <button type="button" className="project-capture-btn" disabled={!targetUrl||!supported||busy} onClick={capture}><Camera size={16}/> {busy?'Waiting for tab…':evidence?'Capture again':'Capture tab'}</button>
      <button type="button" disabled={busy} onClick={()=>input.current?.click()}><ImagePlus size={16}/> Import screenshot</button>
      {evidence&&url&&<><a href={url} download={evidence.name} aria-label="Download screenshot"><Download size={16}/></a><button type="button" aria-label="Remove screenshot" disabled={busy} onClick={()=>{setEvidence(null);setError('')}}><X size={16}/></button></>}
    </div>
    {error&&<p className="project-file-error" role="alert">{error}</p>}
    <p className="project-evidence-help" role="status">{busy?'Select your authorized localhost tab in the browser sharing dialog.':!supported?'Browser tab capture is unavailable here. Import a screenshot instead.':!targetUrl?'Enter a valid localhost URL above to enable tab capture.':'Open the local site, then choose that browser tab when capturing. Only one frame is saved.'}</p>
    <p className="project-evidence-help"><ShieldAlert size={14}/> Screenshots remain in this browser view. No automated defect analysis or credential masking is performed; capture only non-sensitive test content.</p>
  </section>
}
