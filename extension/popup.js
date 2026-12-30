const status = document.querySelector('#status')
const list = document.querySelector('main')

// This function runs in the tab's isolated world. Only the chosen response enters the page.
function inspectForm(expectedUrl, choice) {
  if (location.href !== expectedUrl) return []
  const normalize = value => value.trim().replace(/\s+/g, ' ').toLowerCase()
  const fields = Array.from(document.querySelectorAll('form input, form textarea'))
    .filter(field => (field.type === 'text' || field.type === 'textarea') &&
      !field.matches(':disabled') && !field.readOnly && !field.value && field.getClientRects().length &&
      getComputedStyle(field).visibility === 'visible')
    .map(field => {
      const label = field.getAttribute('aria-label') || (field.labels.length === 1 && field.labels[0].textContent)
      return { field, label: label ? normalize(label) : '' }
    })
  const unique = fields.filter(item => item.label && fields.filter(other => other.label === item.label).length === 1)
  if (!choice) return unique.map(item => item.label)

  const target = unique.find(item => item.label === choice.label)?.field
  if (!target || (target.maxLength >= 0 && choice.response.length > target.maxLength) ||
      (target.type === 'text' && /[\r\n]/.test(choice.response))) return false
  const prototype = target.type === 'text' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
  Object.getOwnPropertyDescriptor(prototype, 'value').set.call(target, choice.response)
  target.dispatchEvent(new Event('input', { bubbles: true }))
  target.dispatchEvent(new Event('change', { bubbles: true }))
  return target.value === choice.response
}

async function open() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const origin = tab?.url && new URL(tab.url).origin
  if (!['https://job-boards.greenhouse.io', 'https://boards.greenhouse.io'].includes(origin)) {
    status.textContent = 'Open a public Greenhouse form, or copy answers manually in Master Resume.'
    return
  }

  async function inspect(choice) {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id }, func: inspectForm, args: [tab.url, choice]
    })
    return result.result
  }

  const labels = await inspect(null)
  const response = await fetch('http://127.0.0.1:8080/api/answers')
  if (!response.ok) throw new Error('Cannot load answers')
  const answers = await response.json()
  const matches = answers.filter(item => labels.includes(item.question.toLowerCase()))
  status.textContent = matches.length
    ? 'Review the answer before filling. Check the form and submit it yourself.'
    : 'No exact matches in empty text fields. Review the form manually.'

  for (const item of matches) {
    const row = document.createElement('article')
    const question = document.createElement('strong')
    question.textContent = item.question
    const text = document.createElement('p')
    text.textContent = item.response
    const button = document.createElement('button')
    button.textContent = 'Fill field'
    button.onclick = async () => {
      button.disabled = true
      try {
        const filled = await inspect({ label: item.question.toLowerCase(), response: item.response })
        button.textContent = filled ? 'Filled' : 'Check field manually'
      } catch {
        button.textContent = 'Reopen the form'
      }
    }
    row.append(question, text, button)
    list.append(row)
  }
}

open().catch(() => {
  status.textContent = 'Check that Master Resume is running and reopen the extension on the form.'
})
