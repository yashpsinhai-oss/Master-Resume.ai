import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, BriefcaseBusiness, Check, FileText, Layers, Menu, Plus, UserRound, X } from 'lucide-react'
import '@fontsource-variable/dm-sans/wght.css'
import './styles.css'
import { ProfileEditor, JobEditor } from './Editors'
import { Application } from './Application'
import { SavedAnswers } from './SavedAnswers'

import { request } from './request'

function App() {
  const [profile, setProfile] = useState(null)
  const [jobs, setJobs] = useState([])
  const [page, setPage] = useState('profile')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [menu, setMenu] = useState(false)
  const job = jobs.find(item => item.id === page)

  useEffect(() => {
    Promise.all([request('/profile'), request('/applications')]).then(([saved, applications]) => {
      setProfile(saved)
      setJobs(applications)
      setPage(applications[0]?.id ?? (saved.content ? 'new' : 'profile'))
    }).catch(reason => setError(reason.message))
  }, [])

  useEffect(() => {
    if (!dirty) return
    function beforeUnload(event) {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [dirty])

  function navigate(next) {
    if (busy || next === page) return
    if (dirty && !window.confirm('Discard your unsaved edits?')) return
    setDirty(false)
    setMenu(false)
    setError('')
    setMessage('')
    setPage(next)
    window.scrollTo(0, 0)
  }

  async function perform(action) {
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await action()
    } catch (reason) {
      setError(reason.message)
    } finally {
      setBusy(false)
    }
  }

  function updateJob(saved) {
    setJobs(current => current.some(item => item.id === saved.id)
      ? current.map(item => item.id === saved.id ? saved : item)
      : [saved, ...current])
  }

  if (!profile) return <main>{error || 'Opening your workspace…'}</main>

  return <div className="workspace">
    <header>
      <button className="mobile icon" aria-label="Toggle navigation" onClick={() => setMenu(!menu)}>
        {menu ? <X /> : <Menu />}
      </button>
      <div className="brand"><span><Layers size={22} /></span>Master Resume</div>
      <button className="primary" onClick={() => navigate('new')} disabled={busy}>
        <Plus size={18} />New application
      </button>
    </header>
    <aside className={menu ? 'visible' : ''}>
      <button className={page === 'profile' ? 'active' : ''} onClick={() => navigate('profile')}>
        <UserRound /> Master profile
      </button>
      <div className="sidebar-title"><BriefcaseBusiness size={16} /> Applications <span>{jobs.length}</span></div>
      {jobs.length === 0 && <p className="empty">Your saved jobs will appear here.</p>}
      {jobs.map(item => <button key={item.id} className={page === item.id ? 'active job' : 'job'}
        onClick={() => navigate(item.id)}>
        <FileText />
        <span>{item.company}<small>{item.title}</small></span>
        {item.appliedOn && <Check className="sent" aria-label="Submitted" />}
      </button>)}
    </aside>
    <main>
      {error && <div className="notice error" role="alert">{error}</div>}
      {message && <div className="notice" role="status"><Check size={17} />{message}</div>}
      {page === 'profile' && <ProfileEditor profile={profile} busy={busy} onEdit={() => setDirty(true)}
        onSave={content => perform(async () => {
          const saved = await request('/profile', 'PUT', { revision: profile.revision, content })
          setProfile(saved)
          setDirty(false)
          setMessage('Master profile saved.')
        })} />}
      {page === 'new' && <JobEditor busy={busy} onEdit={() => setDirty(true)}
        onSave={input => perform(async () => {
          const saved = await request('/applications', 'POST', input)
          if (jobs.some(item => item.id === saved.id)) setMessage('Reopened the application saved for this link.')
          updateJob(saved)
          setDirty(false)
          setPage(saved.id)
          window.scrollTo(0, 0)
        })} />}
      {job && <Application key={job.id} {...{ job, profile, busy, perform, updateJob, setMessage, setError }}
        answers={<SavedAnswers jobId={job.id} busy={busy} perform={perform} onEdit={setDirty} />}
        profileLink={<button onClick={() => navigate('profile')}>Create a master profile to prepare your resume <ArrowRight /></button>} />}
    </main>
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
