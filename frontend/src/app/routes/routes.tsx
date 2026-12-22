import { AccessDenied } from './access.ts';
import { isRouteErrorResponse, Link, useRouteError, type RouteObject } from 'react-router';
import { Loading, ErrorState } from '#shared/ui/feedback.tsx';
import { AppLayout, Page } from '#app/layouts/layout.tsx';

function RouteError() {
  const error = useRouteError();
  const denied =
    error instanceof AccessDenied || (isRouteErrorResponse(error) && error.status === 403);
  return (
    <Page title={denied ? 'Access denied' : 'Page unavailable'}>
      {denied ? (
        <p>You do not have access to this page.</p>
      ) : (
        <ErrorState message="This page could not load." onRetry={() => window.location.reload()} />
      )}
      <Link to="/">Back home</Link>
    </Page>
  );
}
function NotFound() {
  return (
    <Page title="Page not found">
      <Link to="/">Back home</Link>
    </Page>
  );
}

// Each router resolves its own mutable lazy route definitions.
export function createRoutes(): RouteObject[] {
  return [
    {
      path: '/',
      Component: AppLayout,
      HydrateFallback: Loading,
      ErrorBoundary: RouteError,
      children: [
        {
          index: true,
          lazy: { Component: async () => (await import('./showcase.tsx')).Showcase },
          ErrorBoundary: RouteError,
        },
        {
          path: 'status',
          lazy: { Component: async () => (await import('./status.tsx')).Status },
          ErrorBoundary: RouteError,
        },
        { path: '*', Component: NotFound },
      ],
    },
  ];
}
