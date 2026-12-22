import { useQuery } from '@tanstack/react-query';
import { operations } from '@starter/contracts/health';
import { api, ApiError } from '#shared/api/client.ts';
import { Loading, ErrorState } from '#shared/ui/feedback.tsx';
import { Button } from '#shared/ui/button.tsx';
import { Page } from '#app/layouts/layout.tsx';
import styles from './examples.module.css';

function Probe({
  operation,
  title,
}: {
  operation: (typeof operations)[keyof typeof operations];
  title: string;
}) {
  const query = useQuery({
    queryKey: ['system', operation.operationId],
    queryFn: ({ signal }) => api(operation, { body: undefined, query: {}, params: {} }, signal),
    staleTime: 0,
  });
  const refresh = () => {
    if (!query.isFetching) void query.refetch();
  };
  const message =
    query.error instanceof ApiError ? query.error.message : 'Unable to check this endpoint.';
  return (
    <section className={styles.panel}>
      <h2>{title}</h2>
      <code>GET {operation.path}</code>
      {query.isPending && query.isFetching ? (
        <Loading label="Checking…" />
      ) : query.isError ? (
        <ErrorState message={message} />
      ) : query.data ? (
        <strong role="status">{query.data.status === 'ok' ? 'Online' : 'Ready'}</strong>
      ) : (
        <p>Waiting for a network connection.</p>
      )}
      {query.isFetched && (
        <div className={styles.row}>
          <Button variant="secondary" aria-disabled={query.isFetching} onClick={refresh}>
            {query.isError ? 'Try again' : 'Check again'}
          </Button>
          {!query.isPending && query.isFetching && <Loading label="Checking…" />}
        </div>
      )}
    </section>
  );
}
export function Status() {
  return (
    <Page
      title="API status"
      description="Check the application server and its database connection."
    >
      <div className={styles.grid}>
        <Probe title="Server health" operation={operations.health} />
        <Probe title="Database readiness" operation={operations.readiness} />
      </div>
    </Page>
  );
}
