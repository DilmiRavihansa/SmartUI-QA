import { useEffect, useState } from 'react'
import { CheckCircle2, CircleHelp, Loader2, ShieldAlert, Undo2 } from 'lucide-react'
import type { Decision, Finding } from '../lib/fixtures'
import { useApp } from '../lib/store'

type D = Exclude<Decision, 'unreviewed'>
const OPTS: { v: D; label: string; key: string }[] = [{ v: 'harmful', label: 'Harmful', key: '1' }, { v: 'harmless', label: 'Harmless', key: '2' }, { v: 'uncertain', label: 'Uncertain', key: '3' }]
export interface Draft { decision: D | null; note: string }
export const needsReason = (f: Finding, d: D | null) => d === 'uncertain' || (d !== null && f.prediction !== 'uncertain' && d !== f.prediction)

export default function DecisionForm({ f, draft, setDraft, onSaved, last }: { f: Finding; draft: Draft; setDraft: (d: Draft) => void; onSaved: () => void; last: boolean }) {
  const { saveReview, undoReview, statusOf, say } = useApp()
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const status = statusOf(f.id)
  useEffect(() => setErr(''), [f.id])
  const reason = needsReason(f, draft.decision)
  const missing = reason && !draft.note.trim()
  const submit = async () => {
    if (busy || !draft.decision || missing) return
    setBusy(true); setErr('')
    try {
      await saveReview(f, { decision: draft.decision, note: draft.note.trim(), reason: reason ? draft.note.trim() : undefined })
      setDraft({ decision: null, note: '' }); say(last ? `${f.id} saved. End of queue.` : `${f.id} saved. Moving to next.`); onSaved()
    } catch { setErr('Save failed. Your draft is preserved; try again.') } finally { setBusy(false) }
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit() }} className="review-decision-form" aria-label="Decision">
      <div className="review-decision-heading"><span className="review-pane-icon"><CheckCircle2 size={18}/></span><div><h2>Human decision</h2><p>Verify the prediction and save your judgment.</p></div></div><fieldset>
        <legend className="review-decision-label">Your decision <span className="font-normal">(currently: {status === 'unreviewed' ? 'unreviewed' : status})</span></legend>
        <div className="review-decision-options">
          {OPTS.map((o) => (
            <label key={o.v} className={`review-decision-option review-option-${o.v} ${draft.decision===o.v?'review-option-selected':''}`}>
              <input type="radio" className="sr-only" name={`d-${f.id}`} checked={draft.decision === o.v} onChange={() => setDraft({ ...draft, decision: o.v })} />
              {o.v==='harmful'?<ShieldAlert size={16}/>:o.v==='harmless'?<CheckCircle2 size={16}/>:<CircleHelp size={16}/>}<span>{o.label}</span><kbd aria-hidden>{o.key}</kbd>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="note" className="meta font-medium text-ink">Evidence note{reason ? ' (reason required)' : ' (optional)'}</label>
        <textarea id="note" rows={2} className="field review-note" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} aria-invalid={missing || undefined} aria-describedby="note-help" />
        <p id="note-help" className={`meta ${missing ? 'text-harm' : ''}`}>{missing ? 'Add a reason: uncertainty or disagreeing with the prediction needs one.' : 'Notes are saved with the decision.'}</p>
      </div>
      {err && <p role="alert" className="text-[13px] text-harm">{err}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary flex-1 review-save" disabled={busy || !draft.decision || missing} aria-busy={busy}>{busy && <Loader2 size={16} className="animate-spin" aria-hidden />}{last?'Save decision':'Save and next'}</button>
        <button type="button" className="btn" disabled={busy || status === 'unreviewed'} onClick={() => void undoReview(f)}><Undo2 size={16} aria-hidden />Undo</button>
      </div>
      <p className="review-keyboard-hints"><kbd>J</kbd> / <kbd>K</kbd> next / previous · <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> choose · Save is explicit</p>
    </form>
  )
}
