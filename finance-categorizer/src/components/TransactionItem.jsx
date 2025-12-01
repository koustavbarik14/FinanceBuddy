import { useDraggable } from '@dnd-kit/core'

export default function TransactionItem({ transaction, className }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: transaction.id,
    data: transaction,
  })

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined

  // When used inside DragOverlay we don't want the original to render as dragged
  const rootClass = `p-2 bg-[rgba(255,255,255,0.02)] rounded shadow-sm my-1 cursor-grab ${className || ''}`

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={rootClass}
      style={style}
      aria-hidden={isDragging}
    >
      <div className="font-medium text-sm text-white/90">{transaction.Details}</div>
      <div className="text-xs text-gray-400">{transaction.Date} • £{transaction.Amount}</div>
    </div>
  )
}
