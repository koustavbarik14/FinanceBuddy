import React from 'react'
const { useState, useCallback, useEffect } = React
import { DndContext, PointerSensor, useSensor, useSensors, DragOverlay } from '@dnd-kit/core'
import Papa from 'papaparse'
import UploadPDF from './components/UploadPDF'
import TransactionItem from './components/TransactionItem'
import CategoryColumn from './components/CategoryColumn'
import Dashboard from './components/Dashboard'
// ...existing imports consolidated above

export default function App() {
  const [transactions, setTransactions] = useState([])
  const [activeTransaction, setActiveTransaction] = useState(null)
  const [categories, setCategories] = useState({
    Groceries: [],
    'Eat out': [],
    Drinks: [],
    Sports: [],
    Shopping: [],
    Travel: [],
    Leisure: [],
    Incoming: [],
  })
  const [view, setView] = useState('categorize') // 'categorize' | 'dashboard'
  const initialCategories = {
    Groceries: [],
    'Eat out': [],
    Drinks: [],
    Sports: [],
    Shopping: [],
    Travel: [],
    Leisure: [],
    Incoming: [],
  }

  // do NOT persist any state between sessions: start fresh every load
  useEffect(() => {
    try {
      localStorage.removeItem('categories')
      localStorage.removeItem('categoryColors')
    } catch (e) {
      // ignore
    }
  }, [])

  const [categoryColors, setCategoryColors] = useState({})

  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [availableFrom, setAvailableFrom] = useState('')
  const [availableTo, setAvailableTo] = useState('')

  const pointerSensor = useSensor(PointerSensor)
  const sensors = useSensors(pointerSensor)

  const handleDrop = useCallback((event) => {
    const tx = event.active?.data?.current
    const overId = event.over?.id
    // clear active overlay
    setActiveTransaction(null)
    if (!tx || !overId) return

    // remove from all categories
    const updated = { ...categories }
    Object.keys(updated).forEach((key) => {
      updated[key] = updated[key].filter((i) => i.id !== tx.id)
    })

    // add to target
    updated[overId] = [...(updated[overId] || []), tx]
    setCategories(updated)
  }, [categories, setCategories])

  const handleDragStart = (event) => {
    const tx = event.active?.data?.current
    setActiveTransaction(tx || null)
  }

  // ensure color exists for each category
  useEffect(() => {
    const updated = { ...categoryColors }
    Object.keys(categories).forEach((c) => {
      if (!updated[c]) {
        // pick a color deterministically
        const seed = Array.from(c).reduce((s, ch) => s + ch.charCodeAt(0), 0)
        const palette = ['#4f46e5', '#06b6d4', '#ef4444', '#f97316', '#a855f7', '#10b981', '#f59e0b']
        updated[c] = palette[Math.abs(seed) % palette.length]
      }
    })
    setCategoryColors(updated)
  }, [categories])

  // if categories is empty or missing keys (from previous localStorage), ensure defaults
  useEffect(() => {
    const keys = Object.keys(categories || {})
    const shouldSet = Object.keys(initialCategories).some((k) => !keys.includes(k)) || keys.length === 0
    if (shouldSet) {
      // merge existing categories into defaults so we don't lose user data
      const merged = { ...initialCategories }
      Object.keys(categories || {}).forEach((k) => {
        if (categories[k] && categories[k].length) merged[k] = categories[k]
      })
      setCategories(merged)
    }
  }, [])

  const resetAssignments = () => {
    // clear all category arrays
    const cleared = {}
    Object.keys(categories).forEach((k) => { cleared[k] = [] })
    setCategories(cleared)
  }

  const addCategory = (name) => {
    if (!name) return
    const updated = { ...categories }
    if (updated[name]) return
    updated[name] = []
    setCategories(updated)
  }

  const removeCategory = (name) => {
    // prevent removing mandatory categories
    const mandatory = Object.keys(initialCategories)
    if (mandatory.includes(name)) return
    const updated = { ...categories }
    delete updated[name]
    setCategories(updated)
  }

  const unassignItem = (cat, id) => {
    const updated = { ...categories }
    updated[cat] = updated[cat].filter((i) => i.id !== id)
    setCategories(updated)
  }

  const exportCategories = (format = 'json') => {
    const data = categories
    const blob = new Blob([
      format === 'json' ? JSON.stringify(data, null, 2) : Papa.unparse({ fields: ['category','Date','Type','Details','Amount'], data: Object.entries(data).flatMap(([cat,items]) => items.map(it=>({category:cat,...it}))) })
    ], { type: 'application/octet-stream' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `categories.${format}`
    a.click()
    URL.revokeObjectURL(url)
  }

  const SAMPLE_PATH = '/src/data/sample.csv'

  // Upload handler from backend
  const handleUploadedData = (data, date_min, date_max) => {
    // ensure Date is first column logically by mapping
    const mapped = data.map((r, i) => ({ id: r.id || `t-${Date.now()}-${i}`, ...r }))
    // sort by Date (attempt to parse ISO-like date strings)
    mapped.sort((a, b) => {
      if (!a.Date) return 1
      if (!b.Date) return -1
      return new Date(a.Date) - new Date(b.Date)
    })
    setTransactions(mapped)
    if (date_min) setAvailableFrom(date_min)
    if (date_max) setAvailableTo(date_max)
    // reset date pickers to bounds
    setDateFrom(date_min || '')
    setDateTo(date_max || '')
    // Auto-assign credit transactions (Type === 'CR') to the Incoming category
    try {
      const updated = { ...categories }
      if (!updated['Incoming']) updated['Incoming'] = []
      mapped.forEach((tx) => {
        const t = (tx.Type || tx.type || '').toString().toUpperCase()
        if (t === 'CR') {
          // avoid duplicates
          if (!updated['Incoming'].find((it) => it.id === tx.id)) updated['Incoming'].push(tx)
        }
      })
      setCategories(updated)
    } catch (e) {
      // swallow errors to avoid breaking upload
      console.error('Failed to auto-assign Incoming category:', e)
    }
  }

  return (
    <div className="min-h-screen text-gray-800">
      <header className="app-hero">
        <div className="hero-inner">
          <div>
            <h1 className="hero-title">Finance Categorizer</h1>
            <p className="text-sm text-white/80 mt-2">Drag transactions into categories. Use the dashboard to analyze spending.</p>
          </div>

          <div className="top-nav nav-right">
            <div className="flex items-center gap-3">
              <button className="nav-btn" onClick={() => { setView('categorize') }}>Categorize</button>
              <button className="nav-btn" onClick={() => { setView('dashboard') }}>Dashboard</button>
            </div>
            <div className="ml-4">
              <button className="nav-btn" title="Reset assignments" onClick={resetAssignments}>
                {/* svg reset icon */}
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 .49-6"></path></svg>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="container">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-200">From</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="px-2 py-1 border rounded bg-[rgba(255,255,255,0.03)] text-gray-100" min={availableFrom || undefined} max={availableTo || undefined} />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-200">To</label>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="px-2 py-1 border rounded bg-[rgba(255,255,255,0.03)] text-gray-100" min={availableFrom || undefined} max={availableTo || undefined} />
          </div>
        </div>
      </div>

      {view === 'dashboard' ? (
        <Dashboard categories={categories} transactions={transactions} dateFrom={dateFrom} dateTo={dateTo} categoryColors={categoryColors} />
      ) : (
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDrop} onDragCancel={() => setActiveTransaction(null)}>
        <div className="flex gap-6">
          <div className="w-1/3">
            <div className="flex items-center gap-2 mb-3">
              <h2 className="font-semibold">Transactions</h2>
            </div>

            <UploadPDF onData={handleUploadedData} />

            <div className="mt-4 space-y-2 transactions-list">
              {transactions.map((t) => (
                <TransactionItem key={t.id} transaction={t} />
              ))}
            </div>
          </div>

          <div className="w-2/3">
            <div className="flex items-center gap-3 mb-3">
              <h2 className="font-semibold">Categories</h2>
              <div className="ml-auto flex items-center gap-2">
                <input id="newcat" placeholder="New category" className="px-2 py-1 border rounded" />
                <button className="btn bg-green-500 text-white px-3 py-1 rounded" onClick={() => { const v = document.getElementById('newcat').value; addCategory(v); document.getElementById('newcat').value = '' }}>Add</button>
                <button className="btn bg-gray-200 px-3 py-1 rounded" onClick={() => exportCategories('json')}>Export JSON</button>
                <button className="btn bg-gray-200 px-3 py-1 rounded" onClick={() => exportCategories('csv')}>Export CSV</button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {Object.keys(categories).map((cat) => (
                <CategoryColumn
                  key={cat}
                  category={cat}
                  items={categories[cat]}
                  onRemoveCategory={() => removeCategory(cat)}
                  onUnassign={(id) => unassignItem(cat, id)}
                />
              ))}
            </div>
          </div>
        </div>

        <DragOverlay>{activeTransaction ? <TransactionItem transaction={activeTransaction} /> : null}</DragOverlay>
      </DndContext>
      )}
    </div>
  )
}
