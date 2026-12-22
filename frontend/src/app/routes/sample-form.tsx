import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, SlidersHorizontal } from 'lucide-react';
import { Button } from '#shared/ui/button.tsx';
import { TextInput, PasswordInput, Select, TextArea, Checkbox, Radio } from '#shared/ui/fields.tsx';
import styles from './examples.module.css';

const schema = z.strictObject({
  text: z.string().trim().min(1, 'Enter some text.'),
  password: z.string().min(4, 'Use at least four characters.'),
  selection: z.enum(['First option', 'Second option', 'Third option']),
  notes: z.string().max(200, 'Use up to 200 characters.'),
  choice: z.enum(['One', 'Two']),
  checked: z.boolean(),
});
export function SampleForm({ notify }: { notify: (text: string) => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      text: '',
      password: '',
      notes: '',
      selection: 'First option',
      choice: 'One',
      checked: true,
    },
  });
  const validate = handleSubmit(() => notify('All fields are valid. Nothing was sent.'));
  return (
    <section className={styles.panel}>
      <h2>
        <SlidersHorizontal />
        Form controls
      </h2>
      <form
        className={styles.form}
        noValidate
        autoComplete="off"
        onSubmit={(event) => {
          void validate(event);
        }}
      >
        <TextInput
          {...register('text')}
          label="Text input"
          placeholder="Enter text"
          error={errors.text?.message}
        />
        <PasswordInput
          {...register('password')}
          label="Password"
          autoComplete="new-password"
          placeholder="Use a test value only"
          error={errors.password?.message}
        />
        <Select {...register('selection')} label="Select" error={errors.selection?.message}>
          {schema.shape.selection.options.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </Select>
        <TextArea
          {...register('notes')}
          label="Text area"
          rows={3}
          placeholder="Add a note…"
          error={errors.notes?.message}
        />
        <div className={styles.choices}>
          <Checkbox {...register('checked')} label="Checkbox" />
          <fieldset>
            <legend className={styles.hidden}>Choose one option</legend>
            <Radio {...register('choice')} value="One" label="Option 1" />
            <Radio {...register('choice')} value="Two" label="Option 2" />
          </fieldset>
        </div>
        <div className={styles.row}>
          <Button type="submit">
            <Check size={17} />
            Validate form
          </Button>
        </div>
      </form>
    </section>
  );
}
