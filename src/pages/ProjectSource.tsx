import { useEffect, useId, useRef, useState, type DragEvent } from 'react'
import { ArrowUpRight, CheckCircle2, CloudUpload, FileArchive, FileImage, Globe2, HardDrive, ShieldAlert, X } from 'lucide-react'
import { parseLocalProjectUrl } from './projectLocal'

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}
function readSavedPath(key: string) {
  try { return sessionStorage.getItem(key) ?? '' } catch { return '' }
}
function pathKind(value: string) {
  if (/^[a-z]:[\\/]/i.test(value)) return 'Windows absolute path'
  if (/^\\\\[^\\]+\\[^\\]+/.test(value)) return 'Network path reference'
  if (value.startsWith('/')) return 'Absolute path'
  return 'Relative path'
}

export type ProjectSourceSelection = { fileName: string | null; fileKind: "archive" | "screenshot" | null; path: string; localUrl: string | null }
export default function ProjectSource({ scope, onSourceChange }: { scope?: string; onSourceChange: (selection: ProjectSourceSelection) => void }) {
  const key = `smartui.project-path.${scope ?? 'unassigned'}`
  const id = useId()
  const [savedPath, setSavedPath] = useState(() => scope ? readSavedPath(key) : '')
  const [path, setPath] = useState(savedPath)
  const [localUrl, setLocalUrl] = useState('')
  const [urlTouched, setUrlTouched] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [dragging, setDragging] = useState(false)
  const [fileError, setFileError] = useState('')
  const [pathError, setPathError] = useState('')
  const [pathStatus, setPathStatus] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const image = !!file && /\.(png|jpe?g|webp)$/i.test(file.name)
  const pathValue = path.trim()
  const validLocalUrl = parseLocalProjectUrl(localUrl)
  const invalidLocalUrl = urlTouched && Boolean(localUrl.trim()) && !validLocalUrl
  const isInvalidPath = !pathValue || /[\u0000-\u001f\u007f]/.test(pathValue) || /^(?:[a-z][a-z\d+.-]*:\/\/|file:)/i.test(pathValue)
  useEffect(() => {
    if (!file || !image) { setPreviewUrl(''); return }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file, image])
  useEffect(() => { onSourceChange({ fileName: file?.name ?? null, fileKind: file ? image ? 'screenshot' : 'archive' : null, path: savedPath, localUrl: validLocalUrl }) }, [file, image, savedPath, validLocalUrl, onSourceChange])
  function chooseFile(f?: File) {
    if (!f) return
    if (!/\.(zip|rar|7z|png|jpe?g|webp)$/i.test(f.name)) { setFileError('Choose a ZIP, RAR, 7z, PNG, JPG or WEBP file.'); return }
    if (f.size === 0) { setFileError('This file is empty. Choose a different file.'); return }
    setFile(f); setFileError('')
  }
  function drop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault(); setDragging(false)
    if (e.dataTransfer.files.length !== 1) { setFileError('Select one archive or screenshot at a time.'); return }
    chooseFile(e.dataTransfer.files[0])
  }
  function savePath() {
    if (isInvalidPath) { setPathError('Enter a local folder or file path, not a web URL.'); return }
    setPathError(''); setSavedPath(pathValue); setPath(pathValue)
    if (!scope) { setPathStatus('Path added for this view.'); return }
    try { sessionStorage.setItem(key, pathValue); setPathStatus('Saved for this browser tab session.') }
    catch { setPathStatus('Saved for this view only; session storage is unavailable.') }
  }
  function clearPath() {
    setPath(''); setSavedPath(''); setPathError('')
    if (!scope) { setPathStatus('Path cleared.'); return }
    try { sessionStorage.removeItem(key); setPathStatus('Path cleared.') }
    catch { setPathStatus('Path cleared from this view.') }
  }
  return <div className="project-source-import">
    <section className="project-source-option project-upload-option" aria-labelledby={id+'-upload-title'}>
      <header className="project-source-option-head"><span className="project-source-option-icon"><CloudUpload size={23}/></span><div><h4 id={id+'-upload-title'}>Upload project</h4><p>Select a compressed project or screenshot.</p></div></header>
      <div className={`project-dropzone ${dragging?'is-dragging':''} ${file?'has-attachment':''}`} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={drop}>
        <input ref={input} type="file" accept=".zip,.rar,.7z,.png,.jpg,.jpeg,.webp" className="sr-only" tabIndex={-1} aria-label="Select project archive or screenshot" onChange={e=>{chooseFile(e.target.files?.[0]);e.target.value=''}}/>
        {file ? <div className="project-attachment">
          {previewUrl && image ? <img src={previewUrl} alt="Local screenshot preview"/> : <span className="project-upload-icon">{image?<FileImage size={27}/>:<FileArchive size={27}/>}</span>}
          <strong title={file.name}>{file.name}</strong><span>{formatBytes(file.size)} / {file.name.split('.').pop()?.toUpperCase()}</span>
          <span className="project-source-check" role="status"><CheckCircle2 size={15}/> File selected locally</span>
          <div className="project-attachment-actions"><button type="button" onClick={()=>input.current?.click()}>Replace file</button><button type="button" onClick={()=>{setFile(null);setFileError('')}}><X size={15}/> Remove</button></div>
        </div> : <button type="button" onClick={()=>input.current?.click()} className="project-drop-action"><span className="project-upload-icon"><CloudUpload size={30}/></span><strong>Drop your file here</strong><small>ZIP, RAR, 7z, PNG, JPG or WEBP</small><span className="project-browse-cta"><CloudUpload size={17}/> Browse files</span></button>}
      </div>
      {fileError&&<p className="project-file-error" role="alert">{fileError}</p>}
      <div className="project-local-url-card">
        <label htmlFor={id+'-url'}><Globe2 size={17}/> Running localhost URL</label>
        <div className={`project-path-input ${invalidLocalUrl?'project-local-invalid':''}`}><Globe2 size={17}/><input id={id+'-url'} type="url" inputMode="url" placeholder="http://localhost:5173" value={localUrl} onChange={e=>setLocalUrl(e.target.value)} onBlur={()=>setUrlTouched(true)} aria-invalid={invalidLocalUrl} aria-describedby={id+'-url-help'} spellCheck={false} autoComplete="off"/></div>
        <p id={id+'-url-help'} className={invalidLocalUrl?'project-file-error':'project-path-example'}>{invalidLocalUrl?'Enter an HTTP or HTTPS localhost, 127.0.0.1 or [::1] URL.':'Start your development server separately, then paste its local URL. Automatic scanning uses HTTP; HTTPS sites can be opened and captured manually.'}</p>
        {validLocalUrl ? <a className="project-open-local" href={validLocalUrl} target="_blank" rel="noopener noreferrer"><Globe2 size={17}/> Open local site <ArrowUpRight size={17}/></a> : <button className="project-open-local" type="button" disabled><Globe2 size={17}/> Open local site <ArrowUpRight size={17}/></button>}
        <small>Opens in a new tab; SmartUI QA stays on this page.</small>
      </div>
      <p className="project-source-note"><ShieldAlert size={15}/> Files stay in your browser. Archives are not extracted or sent to a server.</p>
    </section>
    <section className="project-source-option project-path-option" aria-labelledby={id+'-path-title'}>
      <header className="project-source-option-head"><span className="project-source-option-icon"><HardDrive size={23}/></span><div><h4 id={id+'-path-title'}>Enter local path</h4><p>Save a reference to a project on your computer.</p></div></header>
      <div className="project-path-card">
        <label htmlFor={id+'-path'}>Project path</label>
        <div className="project-path-input"><HardDrive size={18}/><input id={id+'-path'} placeholder="C:\Projects\MyApp" value={path} maxLength={1024} spellCheck={false} autoComplete="off" onChange={e=>{setPath(e.target.value);setPathError('');setPathStatus('')}} aria-invalid={!!pathError} aria-describedby={id+'-path-help'} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();savePath()}}}/></div>
        <p id={id+'-path-help'} className="project-path-example">Paste your project folder or file location.</p>
        {pathValue&&!isInvalidPath&&<span className="project-path-kind">{pathKind(pathValue)}</span>}
        <div className="project-path-actions"><button type="button" onClick={savePath} disabled={isInvalidPath}><CheckCircle2 size={17}/> Save path</button>{(path||savedPath)&&<button type="button" onClick={clearPath}><X size={15}/> Clear</button>}</div>
        {savedPath&&<div className="project-saved-path"><CheckCircle2 size={16}/><div><strong>Saved reference</strong><span>{savedPath}</span></div></div>}
        {pathError&&<p className="project-file-error" role="alert">{pathError}</p>}
        <p className="project-path-status" role="status">{pathStatus || (!scope?'Path can be added without creating a saved project.':'Stored for this browser tab session.')}</p>
      </div>
      <p className="project-source-note"><ShieldAlert size={15}/> Reference only. Saving a path does not grant file access or start a local server.</p>
    </section>
  </div>
}
