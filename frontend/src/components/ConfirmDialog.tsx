import { Modal } from './Modal'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  busy?: boolean
  tone?: 'danger' | 'primary'
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Ya, Lanjutkan',
  busy = false,
  tone = 'danger',
  onConfirm,
  onCancel
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md" preventClose={busy}>
      <div className="space-y-5">
        <p className="text-sm text-ink-2">{description}</p>
        <div className="flex flex-wrap justify-end gap-2 border-t border-rule pt-4">
          <button type="button" onClick={onCancel} disabled={busy} className="btn-secondary">
            Batal
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={busy}
            className={tone === 'primary' ? 'btn-primary whitespace-nowrap' : 'confirm-danger whitespace-nowrap'}
          >
            {busy ? 'Memproses…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}
