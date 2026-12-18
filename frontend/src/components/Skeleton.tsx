export function StatStripSkeleton() {
  return (
    <div className="surface-panel grid grid-cols-1 divide-y divide-rule md:grid-cols-4 md:divide-x md:divide-y-0" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="space-y-2 p-4">
          <div className="h-3 w-28 rounded-input bg-paper-3" />
          <div className="h-7 w-24 rounded-input bg-paper-3" />
          <div className="h-3 w-36 rounded-input bg-paper-2" />
        </div>
      ))}
    </div>
  )
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="surface-panel divide-y divide-rule" aria-hidden="true">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="h-4 w-48 rounded-input bg-paper-3" />
        <div className="h-4 w-24 rounded-input bg-paper-2" />
      </div>
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 px-4 py-3.5">
          <div className="h-4 w-24 rounded-input bg-paper-3" />
          <div className="h-4 w-20 rounded-input bg-paper-2" />
          <div className="h-4 w-36 rounded-input bg-paper-2" />
          <div className="h-6 w-24 rounded-pill bg-paper-3" />
        </div>
      ))}
    </div>
  )
}

export function SplitPanelSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3" aria-hidden="true">
      <div className="lg:col-span-2">
        <TableSkeleton rows={5} />
      </div>
      <div className="space-y-4">
        <div className="surface-well space-y-3 p-4">
          <div className="h-4 w-40 rounded-input bg-paper-3" />
          <div className="h-10 w-full rounded-input bg-surface" />
          <div className="h-10 w-full rounded-input bg-surface" />
        </div>
      </div>
    </div>
  )
}
