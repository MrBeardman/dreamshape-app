import type { ConfirmOptions } from '../hooks/useConfirm'
import Button from './ui/Button'
import Sheet from './ui/Sheet'

interface ConfirmDialogProps extends ConfirmOptions {
  onConfirm: () => void
  onCancel: () => void
}

/** Render inside <AnimatePresence> so it leaves the way it came. */
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Sheet
      onClose={onCancel}
      title={title}
      role="alertdialog"
      zIndex={320}
      className="confirm-sheet"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={danger ? 'danger' : 'primary'} solid={danger} onClick={onConfirm}>{confirmLabel}</Button>
        </>
      }
    >
      {message && <p className="confirm-message">{message}</p>}
    </Sheet>
  )
}
