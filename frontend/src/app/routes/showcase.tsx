import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  MousePointer2,
  Palette,
  PanelsTopLeft,
  RotateCcw,
  MessageSquare,
} from 'lucide-react';
import { Page } from '#app/layouts/layout.tsx';
import { Button } from '#shared/ui/button.tsx';
import { Dialog } from '#shared/ui/dialog.tsx';
import { EmptyState, ErrorState, Loading, Notification } from '#shared/ui/feedback.tsx';
import { Pagination, Table } from '#shared/ui/table.tsx';
import { SampleForm } from './sample-form.tsx';
import styles from './examples.module.css';

function Actions({ notify }: { notify: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <section className={styles.panel}>
      <h2>
        <MousePointer2 />
        Actions
      </h2>
      <div className={styles.row}>
        <Button onClick={() => notify('Primary action selected.')}>
          Primary
          <ArrowRight size={16} />
        </Button>
        <Button variant="secondary" onClick={() => notify('Secondary action selected.')}>
          Secondary
        </Button>
        <Button disabled>Disabled</Button>
      </div>
      <div className={styles.divider} />
      <div className={styles.row}>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          <PanelsTopLeft size={16} />
          Open dialog
        </Button>
        <Button variant="secondary" onClick={() => notify('This is a sample notification.')}>
          <Bell size={16} />
          Show notification
        </Button>
      </div>
      <Dialog open={open} onDismiss={() => setOpen(false)} title="Example dialog">
        <p>Press Escape or use the close button to return to the page.</p>
        <Button onClick={() => setOpen(false)}>Done</Button>
      </Dialog>
    </section>
  );
}

const colors = ['Accent', 'Success', 'Warning', 'Danger', 'Text', 'Muted', 'Border', 'Surface'];
function Tokens() {
  const [page, setPage] = useState(1);
  const size = 4;
  return (
    <section className={styles.panel}>
      <h2>
        <Palette />
        Color tokens
      </h2>
      <Table caption="Theme colors" columns={['Color', 'CSS variable']}>
        {colors.slice((page - 1) * size, page * size).map((color) => {
          const token = '--color-' + color.toLowerCase();
          return (
            <tr key={color}>
              <th scope="row">
                <span className={styles.swatch} style={{ background: 'var(' + token + ')' }} />
                {color}
              </th>
              <td>
                <code>{token}</code>
              </td>
            </tr>
          );
        })}
      </Table>
      <Pagination page={page} total={colors.length} pageSize={size} onChange={setPage} />
    </section>
  );
}

function Feedback() {
  const [state, setState] = useState('Empty');
  return (
    <section className={styles.panel}>
      <div className={styles.toolbar}>
        <h2>
          <MessageSquare />
          Feedback states
        </h2>
        <div className={styles.row}>
          {['Empty', 'Loading', 'Error'].map((label) => (
            <Button
              key={label}
              variant={label === state ? 'primary' : 'secondary'}
              aria-pressed={label === state}
              onClick={() => setState(label)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      {state === 'Empty' ? (
        <EmptyState title="No items yet" />
      ) : state === 'Loading' ? (
        <Loading />
      ) : (
        <ErrorState message="Unable to load items." onRetry={() => setState('Empty')} />
      )}
    </section>
  );
}
export function Showcase() {
  const [version, setVersion] = useState(0);
  const [message, notify] = useState('');
  return (
    <Page
      title="Component library"
      description="Try the shared controls, design tokens, and feedback states."
      action={
        <Button
          variant="secondary"
          onClick={() => {
            setVersion(version + 1);
            notify('Examples reset.');
          }}
        >
          <RotateCcw size={15} />
          Reset examples
        </Button>
      }
    >
      <div className={styles.stack} key={version}>
        <div className={styles.grid}>
          <SampleForm notify={notify} />
          <div className={styles.stack}>
            <Actions notify={notify} />
            <Tokens />
          </div>
        </div>
        <Feedback />
      </div>
      <Notification message={message} onDismiss={() => notify('')} />
    </Page>
  );
}
