import React, { useState } from 'react'

export default function UploadPDF({ onData }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    setLoading(true)
    setError(null)
    try {
      const fd = new FormData()
      files.forEach((f) => fd.append('files', f))
      const res = await fetch('http://localhost:5000/api/upload', { method: 'POST', body: fd })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Upload failed')
      // Map records to ensure Date is first property when shown
      const txs = (json.transactions || []).map((r, i) => ({ id: r.id || `t-${Date.now()}-${i}`, ...r }))
      onData(txs, json.date_min, json.date_max)
    } catch (err) {
      console.error(err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <label className="block text-sm mb-1">Upload PDF statement(s)</label>
      <input type="file" accept="application/pdf" multiple onChange={handleFiles} />
      {loading && <div className="text-sm text-gray-300 mt-2">Processing...</div>}
      {error && <div className="text-sm text-red-400 mt-2">{error}</div>}
    </div>
  )
}
