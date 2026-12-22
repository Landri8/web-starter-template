import type { ComponentProps } from 'react';
import styles from './ui.module.css';

type ButtonProps = ComponentProps<'button'> & { variant?: 'primary' | 'secondary' | 'quiet' };
export function Button({
  variant = 'primary',
  type = 'button',
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[styles.button, styles[variant], className].join(' ')}
      {...props}
    />
  );
}
