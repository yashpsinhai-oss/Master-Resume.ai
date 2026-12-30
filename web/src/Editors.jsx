import React, { useState } from 'react'
import { ArrowRight, BriefcaseBusiness, Code2, Contact, Plus, Save, Trash2 } from 'lucide-react'

function Field({ label, name, data, change, type = 'text', required = true, ...props }) {
  return <label>{label}
    <input {...props} type={type} required={required} value={data[name]}
      onChange={event => change({ ...data, [name]: event.target.value })} />
  </label>
}

function newBullet(section) {
  return { id: crypto.randomUUID(), section, text: '', tags: '' }
}

function initialProfile(content) {
  if (content) {
    return { ...content, bullets: content.bullets.map(item => ({ ...item, tags: item.tags.join(', ') })) }
  }
  return {
    name: '', email: '', location: '', phone: '', education: '', role: '', project: '',
    bullets: [newBullet('ROLE'), newBullet('PROJECT')]
  }
}

export function ProfileEditor({ profile, onSave, onEdit, busy }) {
  const [data, setData] = useState(() => initialProfile(profile.content))
  function change(next) {
    setData(next)
    onEdit()
  }

  function save(event) {
    event.preventDefault()
    const bullets = data.bullets.map(item => ({
      ...item, text: item.text.trim(),
      tags: [...new Set(item.tags.split(',').map(tag => tag.trim()).filter(Boolean))]
    }))
    onSave({ ...data, bullets })
  }

  function section(name, title, Icon, kind, placeholder) {
    const items = data.bullets.filter(item => item.section === kind)
    return <section>
      <h2><Icon />{title}</h2>
      <Field {...{ data, change, name, placeholder }} label={name === 'role' ? 'Role, company and dates' : 'Project name'} maxLength={180} />
      {items.map((item, index) => {
        function edit(patch) {
          change({ ...data, bullets: data.bullets.map(bullet => bullet.id === item.id ? { ...item, ...patch } : bullet) })
        }
        return <div className="achievement" key={item.id}>
          <label>Achievement {index + 1}
            <textarea required maxLength={700} rows={2} value={item.text}
              placeholder="Describe what you did and the result"
              onChange={event => edit({ text: event.target.value })} />
          </label>
          <label>Skill tags
            <input value={item.tags} placeholder="Java, Spring Boot, PostgreSQL"
              onChange={event => edit({ tags: event.target.value })} />
          </label>
          {data.bullets.length > 1 && <button className="icon remove" type="button" aria-label={`Remove ${title} achievement ${index + 1}`}
            onClick={() => change({ ...data, bullets: data.bullets.filter(bullet => bullet.id !== item.id) })}>
            <Trash2 size={16} />
          </button>}
        </div>
      })}
      <button className="text" type="button" disabled={data.bullets.length >= 50}
        onClick={() => change({ ...data, bullets: [...data.bullets, newBullet(kind)] })}>
        <Plus size={16} />Add achievement
      </button>
    </section>
  }

  return <form onSubmit={save}>
    <div className="heading">
      <div><h1>Master profile</h1><p>Save your experience once and choose what to include for each job.</p></div>
      <button className="primary" disabled={busy}><Save size={17} />Save profile</button>
    </div>
    <fieldset disabled={busy}>
      <section>
        <h2><Contact />Personal details</h2>
        <div className="grid">
          <Field {...{ data, change }} name="name" label="Full name" autoComplete="name" maxLength={100} />
          <Field {...{ data, change }} name="email" label="Email address" type="email" autoComplete="email" maxLength={160} />
          <Field {...{ data, change }} name="phone" label="Phone (optional)" type="tel" required={false} maxLength={50} />
          <Field {...{ data, change }} name="location" label="Location (optional)" required={false} maxLength={100} />
        </div>
        <Field {...{ data, change }} name="education" label="Education (optional)" required={false} maxLength={200} />
      </section>
      {section('role', 'Experience', BriefcaseBusiness, 'ROLE', 'Backend Developer · Company · 2023–Present')}
      {section('project', 'Project', Code2, 'PROJECT', 'Project name and brief description')}
      <button className="primary end"><Save size={17} />Save profile</button>
    </fieldset>
  </form>
}

export function JobEditor({ onSave, onEdit, busy }) {
  const [data, setData] = useState({ url: '', company: '', title: '', description: '' })
  function change(next) {
    setData(next)
    onEdit()
  }

  return <form onSubmit={event => { event.preventDefault(); onSave(data) }}>
    <div className="heading"><div><h1>New application</h1><p>Paste a job posting to find matching skills in your profile.</p></div></div>
    <fieldset disabled={busy}>
      <section>
        <h2><BriefcaseBusiness />Job details</h2>
        <Field {...{ data, change }} name="url" label="Job URL" placeholder="https://…" type="url" maxLength={2048} />
        <div className="grid">
          <Field {...{ data, change }} name="company" label="Company" maxLength={200} />
          <Field {...{ data, change }} name="title" label="Job title" maxLength={200} />
        </div>
        <label>Job description
          <textarea rows={10} required maxLength={100000} value={data.description}
            onChange={event => change({ ...data, description: event.target.value })} />
        </label>
        <button className="primary end">Save and review <ArrowRight size={17} /></button>
      </section>
    </fieldset>
  </form>
}
