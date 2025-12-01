import React, { useMemo, useState, useEffect } from 'react'
import { Bar, Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, Title, Tooltip, Legend)

function parseAmount(v) {
  if (v == null) return 0
  const s = String(v).replace(/[^0-9.-]+/g, '')
  const n = parseFloat(s)
  return Number.isFinite(n) ? n : 0
}

const DEFAULT_PALETTE = ['#4f46e5', '#06b6d4', '#ef4444', '#f97316', '#a855f7', '#10b981', '#f59e0b']

function colorForCategory(cat) {
  // deterministic pick based on hash
  let h = 0
  for (let i = 0; i < cat.length; i++) h = (h << 5) - h + cat.charCodeAt(i)
  const idx = Math.abs(h) % DEFAULT_PALETTE.length
  return DEFAULT_PALETTE[idx]
}

export default function Dashboard({ categories = {}, transactions = [], dateFrom, dateTo, categoryColors = {} }) {
  const [selected, setSelected] = useState(null)
  const [visible, setVisible] = useState({})

  useEffect(() => {
    const v = {}
    Object.keys(categories).forEach((c) => { v[c] = true })
    setVisible(v)
  }, [categories])

  const totals = useMemo(() => {
    const out = {}
    Object.keys(categories).forEach((k) => {
      out[k] = (categories[k] || []).reduce((s, it) => s + parseAmount(it.Amount || it.amount || 0), 0)
    })
    return out
  }, [categories])

  const labels = Object.keys(totals)
  const dataVals = labels.map((l) => Math.abs(totals[l] || 0))

  const barData = {
    labels,
    datasets: [
      {
        label: 'Spending (GBP)',
        data: dataVals,
        backgroundColor: labels.map((l) => categoryColors[l] || colorForCategory(l)),
        borderRadius: 8,
      },
    ],
  }

  const commonOptions = {
    responsive: true,
    plugins: {
      legend: { display: false },
      title: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const v = ctx.raw || 0
            return v.toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })
          },
        },
      },
    },
    scales: {
      y: {
        ticks: {
          stepSize: 50,
          callback: (v) => v.toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })
        }
      }
    }
  }

  // Time-series: build labels (date strings) between dateFrom and dateTo or from transactions
  const { tsLabels, tsDatasets } = useMemo(() => {
    const allDates = []
    const parseKey = (d) => {
      const date = new Date(d)
      if (isNaN(date)) return null
      return date.toISOString().slice(0, 10)
    }

    let min = null, max = null
    transactions.forEach((t) => {
      const k = parseKey(t.Date)
      if (!k) return
      if (!min || k < min) min = k
      if (!max || k > max) max = k
    })

    if (dateFrom) min = dateFrom
    if (dateTo) max = dateTo
    if (!min || !max) return { tsLabels: [], tsDatasets: [] }

    // build date range
    const start = new Date(min)
    const end = new Date(max)
    const dates = []
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      dates.push(d.toISOString().slice(0, 10))
    }

    // aggregate per category per date
    const perCat = {}
    Object.keys(categories).forEach((c) => { perCat[c] = {} })
    transactions.forEach((t) => {
      const k = parseKey(t.Date)
      if (!k) return
      if (k < dates[0] || k > dates[dates.length - 1]) return
      Object.keys(categories).forEach((c) => {
        if ((categories[c] || []).find((it) => it.id === t.id)) {
          perCat[c][k] = (perCat[c][k] || 0) + parseAmount(t.Amount || t.amount || 0)
        }
      })
    })

    const datasets = Object.keys(perCat).map((c) => ({
      label: c,
      data: dates.map((d) => Math.abs(perCat[c][d] || 0)),
      borderColor: categoryColors[c] || colorForCategory(c),
      backgroundColor: (categoryColors[c] || colorForCategory(c)) + '33',
      tension: 0.2,
      hidden: visible[c] === false,
    }))

    return { tsLabels: dates, tsDatasets: datasets }
  }, [transactions, categories, dateFrom, dateTo, categoryColors, visible])

  return (
    <div className="p-4 bg-white rounded-lg shadow-sm card">
      <h2 className="text-xl font-semibold mb-4">Spending by Category</h2>

      {labels.length === 0 ? (
        <div className="text-sm text-gray-500">No categories yet — add some and drag transactions into them.</div>
      ) : (
        <>
          <Bar
            data={barData}
            options={{
              ...commonOptions,
              scales: {
                x: { grid: { display: false } },
                y: {
                  ticks: {
                    stepSize: 50,
                    callback: (v) => v.toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })
                  }
                }
              }
            }}
          />

          <div className="mt-4 grid grid-cols-2 gap-3">
            {labels.map((cat) => (
              <div key={cat} className="flex items-center gap-3 p-2 rounded-md bg-gray-50">
                <div style={{ width: 12, height: 12, background: categoryColors[cat] || colorForCategory(cat), borderRadius: 4 }} />
                <div className="flex-1">
                  <div className="font-medium">{cat}</div>
                  <div className="text-sm text-gray-500">{(totals[cat] || 0).toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })}</div>
                </div>
                <button className="text-sm text-indigo-600" onClick={() => setVisible((s) => ({ ...s, [cat]: !s[cat] }))}>{visible[cat] ? 'Hide' : 'Show'}</button>
              </div>
            ))}
          </div>

          <div className="mt-6">
            <h3 className="font-semibold mb-2">Spending over time</h3>
            {tsLabels.length === 0 ? (
              <div className="text-sm text-gray-500">No time series available. Ensure transactions have valid Date values.</div>
            ) : (
              <Line
                data={{ labels: tsLabels, datasets: tsDatasets }}
                options={{
                  ...commonOptions,
                  scales: {
                    y: {
                      ticks: {
                        stepSize: 50,
                        callback: (v) => v.toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })
                      }
                    }
                  }
                }}
              />
            )}
          </div>

          {selected && (
            <div className="mt-6">
              <h3 className="font-semibold">Transactions in {selected}</h3>
              <div className="mt-2 space-y-2">
                {(categories[selected] || []).map((t) => (
                  <div key={t.id} className="p-2 border rounded bg-gray-50 flex justify-between">
                    <div className="text-sm">
                      <div className="font-medium">{t.Details || t.details || t.Type || ''}</div>
                      <div className="text-xs text-gray-500">{t.Date || ''}</div>
                    </div>
                    <div className="font-medium">{parseAmount(t.Amount).toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
