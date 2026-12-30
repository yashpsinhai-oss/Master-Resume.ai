export async function request(path, method = 'GET', body) {
  const response = await fetch('/api' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: JSON.stringify(body)
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(error.detail || 'Could not complete the request. Check your connection and try again.')
  }
  return response.headers.get('content-type')?.includes('application/pdf')
    ? response.blob() : response.json()
}
