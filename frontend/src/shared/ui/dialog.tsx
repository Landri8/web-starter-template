import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './button.tsx';
import styles from './ui.module.css';

export function Dialog({
  open,
  onDismiss,
  title,
  children,
}: {
  open: boolean;
  onDismiss: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const node = ref.current;
    if (!open || !node) return;
    node.showModal();
    return () => node.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
    >
      <header>
        <h2 id={id}>{title}</h2>
        <Button variant="quiet" aria-label="Close dialog" onClick={onDismiss}>
          <X size={18} />
        </Button>
      </header>
      {children}
    </dialog>
  );
}
