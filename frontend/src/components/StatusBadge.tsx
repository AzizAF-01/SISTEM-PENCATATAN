interface StatusBadgeProps {
  label: string
  tone: 'neutral' | 'success' | 'warning' | 'danger' | 'brand'
}

const toneClasses: Record<StatusBadgeProps['tone'], string> = {
  neutral: 'border-rule bg-paper-2 text-ink-2',
  success: 'border-ok-rule bg-ok-soft text-ok-ink',
  warning: 'border-warn-rule bg-warn-soft text-warn-ink',
  danger: 'border-danger-rule bg-danger-soft text-danger-ink',
  brand: 'border-accent-soft-rule bg-accent-soft text-accent-soft-ink'
}

export function StatusBadge({ label, tone }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-xs font-medium ${toneClasses[tone]}`}
    >
      {label}
    </span>
  )
}
