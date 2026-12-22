import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from './button.tsx';
import styles from './ui.module.css';

type Label = {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  id?: string | undefined;
};
type Control = { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true };
type TextProps = Label & Omit<ComponentProps<'input'>, 'type'>;

export function Field({
  label,
  error,
  hint,
  id,
  children,
}: Label & { children: (control: Control) => ReactNode }) {
  const generated = useId();
  const key = id ?? generated;
  const message = error || hint;
  const control: Control = { id: key };
  if (message) control['aria-describedby'] = key + '-message';
  if (error) control['aria-invalid'] = true;
  return (
    <div className={styles.field}>
      <label htmlFor={key}>{label}</label>
      {children(control)}
      {message && (
        <span
          id={key + '-message'}
          className={error ? styles.invalid : styles.hint}
          role={error ? 'alert' : undefined}
        >
          {message}
        </span>
      )}
    </div>
  );
}

export function TextInput({
  label,
  error,
  hint,
  id,
  type = 'text',
  ...props
}: TextProps & { type?: 'text' | 'email' | 'url' | 'tel' | 'search' }) {
  return (
    <Field {...{ label, error, hint, id }}>
      {(control) => <input {...props} type={type} {...control} />}
    </Field>
  );
}

export function PasswordInput({ label, error, hint, id, ...props }: TextProps) {
  const [visible, setVisible] = useState(false);
  return (
    <Field {...{ label, error, hint, id }}>
      {(control) => (
        <div className={styles.password}>
          <input {...props} {...control} type={visible ? 'text' : 'password'} />
          <Button
            variant="quiet"
            disabled={props.disabled}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-controls={control.id}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
          </Button>
        </div>
      )}
    </Field>
  );
}

export function TextArea({ label, error, hint, id, ...props }: Label & ComponentProps<'textarea'>) {
  return (
    <Field {...{ label, error, hint, id }}>
      {(control) => <textarea {...props} {...control} />}
    </Field>
  );
}

export function Select({ label, error, hint, id, ...props }: Label & ComponentProps<'select'>) {
  return (
    <Field {...{ label, error, hint, id }}>{(control) => <select {...props} {...control} />}</Field>
  );
}

function Choice({
  label,
  ...props
}: Omit<TextProps, 'hint' | 'error'> & { type: 'radio' | 'checkbox' }) {
  return (
    <label className={styles.choice}>
      <input {...props} />
      {label}
    </label>
  );
}
export function Checkbox(props: Omit<TextProps, 'hint' | 'error'>) {
  return <Choice {...props} type="checkbox" />;
}
export function Radio(props: Omit<TextProps, 'hint' | 'error'> & { name: string }) {
  return <Choice {...props} type="radio" />;
}
