interface StatusBadgeProps {
  label: string
  tone: 'neutral' | 'success' | 'warning' | 'danger' | 'brand'
}

const toneClasses: Record<StatusBadgeProps['tone'], string> = {
  neutral: 'border-line bg-paper text-muted',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  danger: 'border-red-200 bg-red-50 text-red-800',
  brand: 'border-teal-200 bg-brand-soft text-brand'
}

export function StatusBadge({ label, tone }: StatusBadgeProps) {
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${toneClasses[tone]}`}>
      {label}
    </span>
  )
}
