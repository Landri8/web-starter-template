import { CircleAlert, CircleCheck, Inbox, LoaderCircle, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './button.tsx';
import styles from './ui.module.css';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className={styles.state} role="status">
      <LoaderCircle className={styles.spinner} aria-hidden="true" />
      {label}
    </div>
  );
}
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={styles.state}>
      <Inbox aria-hidden="true" />
      <strong>{title}</strong>
      {children}
    </div>
  );
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={styles.state}>
      <CircleAlert aria-hidden="true" />
      <span role="alert">{message}</span>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
export function Notification({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div role="status" aria-atomic="true" className={styles.notice}>
      {message && (
        <>
          <CircleCheck size={20} aria-hidden="true" />
          {message}
          <Button variant="quiet" aria-label="Dismiss notification" onClick={onDismiss}>
            <X size={17} />
          </Button>
        </>
      )}
    </div>
  );
}
