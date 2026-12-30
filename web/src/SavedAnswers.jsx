import React, { useEffect, useState } from 'react'
import { Check, Copy, MessageSquareText, Pencil, Plus } from 'lucide-react'
import { request } from './request'

function AnswerEditor({ answer, busy, save, cancel, onEdit }) {
  const [draft, setDraft] = useState({ question: answer.question, response: answer.response })
  function change(field, value) {
    setDraft({ ...draft, [field]: value })
    onEdit(true)
  }
  return <form onSubmit={event => { event.preventDefault(); save(draft) }}>
    <fieldset disabled={busy}>
      <label>Question
        <input required maxLength={250} value={draft.question} placeholder="What is your notice period?"
          onChange={event => change('question', event.target.value)} />
      </label>
      <label>Approved answer
        <textarea rows={3} required maxLength={4000} value={draft.response}
          onChange={event => change('response', event.target.value)} />
      </label>
      <div className="actions end">
        <button type="button" onClick={cancel}>Cancel</button>
        <button className="primary" disabled={!draft.question.trim() || !draft.response.trim()}>Save answer</button>
      </div>
    </fieldset>
  </form>
}

export function SavedAnswers({ jobId, busy, perform, onEdit }) {
  const [items, setItems] = useState(null)
  const [editing, setEditing] = useState(null)
  const [search, setSearch] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let active = true
    request('/answers').then(result => {
      if (active) setItems(result)
    }).catch(() => { if (active) setLoadError(true) })
    return () => { active = false }
  }, [])

  function update(saved) {
    setItems(current => [saved, ...current.filter(item => item.id !== saved.id)]
      .sort((a, b) => b.applications - a.applications || b.id - a.id))
  }

  function closeEditor() {
    onEdit(false)
    setEditing(null)
  }

  function save(draft) {
    perform(async () => {
      const saved = editing.id
        ? await request('/answers/' + editing.id, 'PUT', { draft, revision: editing.revision })
        : await request('/answers', 'POST', draft)
      update(saved)
      closeEditor()
      setSearch('')
      setFeedback({ id: saved.id, message: 'Answer saved.' })
    })
  }

  function copy(item) {
    perform(async () => {
      try {
        await navigator.clipboard.writeText(item.response)
      } catch {
        setFeedback({ id: item.id, message: 'Select the answer text and copy it manually.' })
        return
      }
      setFeedback({ id: item.id, message: 'Copied. Paste into the employer’s form.' })
      try {
        const saved = await request('/applications/' + jobId + '/answers/' + item.id, 'PUT', { revision: item.revision })
        update(saved)
      } catch {
        setFeedback({ id: item.id, message: 'Copied, but usage was not confirmed. Reload to check the answer.' })
      }
    })
  }

  const visible = items?.filter(item => item.question.toLowerCase().includes(search.trim().toLowerCase()))
  return <section className="answers">
    <h2><MessageSquareText />Saved answers</h2>
    {loadError && <p role="alert">Could not load answers. Refresh to try again.</p>}
    {!items && !loadError && <p>Loading answers…</p>}
    {editing && <AnswerEditor answer={editing} {...{ busy, save, onEdit }} cancel={closeEditor} />}
    {items && !editing && <>
      {!items.length && <p>Save a common form answer once and copy it for any job.</p>}
      {items.length > 3 && <input type="search" aria-label="Search questions" placeholder="Search questions"
        value={search} onChange={event => setSearch(event.target.value)} />}
      {!!items.length && !visible.length && <p>No matching questions.</p>}
      {visible.map(item => <article key={item.id}>
        <h3>{item.question}</h3>
        <p>{item.response}</p>
        <small>Reviewed {new Date(item.reviewedAt).toLocaleDateString()}</small>
        <small>Copied for {item.applications} {item.applications === 1 ? 'application' : 'applications'}</small>
        <div className="actions">
          <button className="secondary" disabled={busy} onClick={() => copy(item)}>
            {feedback?.id === item.id && feedback.message.startsWith('Copied.') ? <Check size={16} /> : <Copy size={16} />}
            Copy answer
          </button>
          <button className="icon" aria-label={'Edit ' + item.question} disabled={busy}
            onClick={() => { setFeedback(null); setEditing(item) }}><Pencil /></button>
        </div>
        {feedback?.id === item.id && <small role="status">{feedback.message}</small>}
      </article>)}
      <button className="text" disabled={busy} onClick={() => setEditing({ question: '', response: '' })}>
        <Plus size={16} />Add answer
      </button>
    </>}
  </section>
}
