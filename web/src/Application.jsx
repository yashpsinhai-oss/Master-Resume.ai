import React, { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Download, ExternalLink, Eye, FileText, History, X } from 'lucide-react'
import { request } from './request'

function matches(description, tag) {
  const literal = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp('(?<![\\p{L}\\p{N}_])' + literal + '(?![\\p{L}\\p{N}_])', 'iu').test(description)
}

function initialSelection(bullets, description) {
  const matching = bullets.filter(bullet => bullet.tags.some(tag => matches(description, tag)))
  return (matching.length ? matching : bullets).map(bullet => bullet.id)
}

function Bullets({ title, items, selected, setSelected, description }) {
  if (!items.length) return null
  const included = selected.filter(id => items.some(item => item.id === id))
  const ordered = [
    ...included.map(id => items.find(item => item.id === id)),
    ...items.filter(item => !included.includes(item.id))
  ]

  function move(index, direction) {
    const next = [...selected]
    const current = next.indexOf(included[index])
    const target = next.indexOf(included[index + direction])
    next[current] = included[index + direction]
    next[target] = included[index]
    setSelected(next)
  }

  return <div className="group">
    <h3>{title}</h3>
    {ordered.map((item, index) => {
      const checked = included.includes(item.id)
      return <div className="bullet" key={item.id}>
        <label>
          <input type="checkbox" checked={checked} onChange={() => setSelected(checked
            ? selected.filter(id => id !== item.id) : [...selected, item.id])} />
          <span>{item.text}
            <span className="tags">{item.tags.map(tag =>
              <span key={tag} className={matches(description, tag) ? 'match' : ''}>{tag}</span>)}</span>
          </span>
        </label>
        {checked && <div className="actions">
          <button className="icon" disabled={index === 0} aria-label="Move up" onClick={() => move(index, -1)}><ArrowUp /></button>
          <button className="icon" disabled={index === included.length - 1} aria-label="Move down" onClick={() => move(index, 1)}><ArrowDown /></button>
        </div>}
      </div>
    })}
  </div>
}

function today() {
  const now = new Date()
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function HistoryPanel({ job, versions, submit, busy }) {
  const [version, setVersion] = useState(job.submittedVersion ?? versions[0]?.id ?? '')
  const [date, setDate] = useState(job.appliedOn || today())
  const base = '/api/applications/' + job.id + '/versions/'
  return <section>
    <h2><History />Resume history</h2>
    {versions.length === 0 ? <p>Export a PDF to save a version for this job.</p> : <>
      {versions.map(item => <div className="version" key={item.id}>
        <div>Version {item.id}
          <small>{new Date(item.exportedAt).toLocaleString()}</small>
        </div>
        <a href={base + item.id + '/pdf'} download aria-label={'Download version ' + item.id}><Download size={17} /></a>
      </div>)}
      <form onSubmit={event => { event.preventDefault(); submit({ version: Number(version), date }) }}>
        <label>Resume sent
          <select value={version} onChange={event => setVersion(event.target.value)}>
            {versions.map(item => <option key={item.id} value={item.id}>Version {item.id}</option>)}
          </select>
        </label>
        <label>Submission date
          <input type="date" max={today()} value={date} required onChange={event => setDate(event.target.value)} />
        </label>
        <button className="secondary" disabled={busy}><Check size={17} />{job.appliedOn ? 'Update submission' : 'Mark submitted'}</button>
      </form>
    </>}
  </section>
}

export function Application({ job, profile, busy, perform, updateJob, setMessage, setError, answers, profileLink }) {
  const { bullets = [], role, project } = profile.content ?? {}
  const [selected, setSelected] = useState(() => initialSelection(bullets, job.description))
  const [versions, setVersions] = useState([])
  const [preview, setPreview] = useState('')
  const path = '/applications/' + job.id
  const ids = ['ROLE', 'PROJECT'].flatMap(section => selected.filter(id =>
    bullets.some(item => item.id === id && item.section === section)))
  const selection = { revision: profile.revision, ids }

  useEffect(() => {
    let active = true
    request(path + '/versions').then(items => {
      if (active) setVersions(items)
    }).catch(reason => { if (active) setError(reason.message) })
    return () => { active = false }
  }, [path, setError])

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview)
  }, [preview])

  function exportPdf() {
    perform(async () => {
      const saved = await request(path + '/versions', 'POST', selection)
      setVersions(current => [saved, ...current])
      setPreview('')
      setMessage('Version ' + saved.id + ' saved to resume history.')
      const link = document.createElement('a')
      link.href = '/api' + path + '/versions/' + saved.id + '/pdf'
      link.download = 'resume-' + saved.id + '.pdf'
      link.click()
    })
  }

  function submit(data) {
    perform(async () => {
      updateJob(await request(path + '/submission', 'PUT', data))
      setMessage('Submission saved.')
    })
  }

  const group = { selected, setSelected, description: job.description }
  return <>
    <div className="heading">
      <div><h1>{job.title}</h1><p>{job.company} · {job.appliedOn
        ? 'Submitted ' + job.appliedOn + ' with version ' + job.submittedVersion : 'Draft'}</p></div>
      <a className="secondary" target="_blank" rel="noreferrer" href={job.url}>Open job <ExternalLink size={16} /></a>
    </div>
    <div className="columns">
      {profile.content ? <section>
        <h2><FileText />Tailor resume</h2>
        <p>Highlighted skills appear in the job description. Choose and order your achievements within each section.</p>
        <fieldset disabled={busy}>
          <Bullets {...group} title={role} items={bullets.filter(item => item.section === 'ROLE')} />
          <Bullets {...group} title={project} items={bullets.filter(item => item.section === 'PROJECT')} />
          <div className="actions end">
            <span>{ids.length} selected</span>
            <button className="primary" disabled={!ids.length} onClick={() => perform(async () => {
              const pdf = await request('/preview', 'POST', selection)
              setPreview(URL.createObjectURL(pdf))
            })}><Eye size={18} />Preview PDF</button>
          </div>
        </fieldset>
      </section> : profileLink}
      <div className="side">
        {answers}
        <HistoryPanel key={versions[0]?.id} {...{ job, versions, submit, busy }} />
        <details><summary>Job description</summary><p>{job.description}</p></details>
      </div>
    </div>
    {preview && <div className="overlay">
      <div className="preview" role="dialog" aria-label="Resume preview" aria-modal="true">
        <div className="actions">
          <h2>Resume preview</h2>
          <button className="primary" onClick={exportPdf} disabled={busy}><Download size={17} />Export PDF</button>
          <button className="icon" aria-label="Close preview" disabled={busy} onClick={() => setPreview('')}><X /></button>
        </div>
        {busy && <p>Saving your PDF…</p>}
        <iframe title="Resume preview" src={preview} />
      </div>
    </div>}
  </>
}
