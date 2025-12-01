import { useDroppable } from '@dnd-kit/core'

export default function CategoryColumn({ category, items, onRemoveCategory, onUnassign }) {
  const { setNodeRef, isOver } = useDroppable({ id: category })

  const total = (items || []).reduce((s, it) => s + (parseFloat(it.Amount) || 0), 0)

  return (
    <div className="category-panel" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.02), rgba(0,0,0,0.08))' }}>
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-bold">{category} ({items.length})</h2>
        <div className="text-sm text-gray-300">£{total.toFixed(2)}</div>
      </div>
      <div
        ref={setNodeRef}
        className={`space-y-2 min-h-[120px] p-2 rounded ${isOver ? 'ring-2 ring-indigo-600/30' : ''}`}
      >
        {items.map((tx) => (
          <div key={tx.id} className="p-2 bg-[rgba(255,255,255,0.02)] rounded shadow-sm text-sm flex items-start justify-between">
            <div>
              <div className="font-medium text-white/90">{tx.Details}</div>
              <div className="text-xs text-gray-400">{tx.Date} • £{tx.Amount}</div>
            </div>
            <div className="flex flex-col items-end gap-1 ml-3">
              <button className="text-xs text-indigo-300" onClick={() => onUnassign && onUnassign(tx.id)}>Unassign</button>
            </div>
          </div>
        ))}
      </div>
      {onRemoveCategory && (
        <div className="mt-2 text-right">
          <button className="text-sm text-red-400" onClick={() => onRemoveCategory(category)}>Remove category</button>
        </div>
      )}
    </div>
  )
}
