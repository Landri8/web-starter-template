import { Component, useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ErrorState } from '#shared/ui/feedback.tsx';
import { createQueryClient } from './query.ts';

class AppBoundary extends Component<{ children: ReactNode }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? (
      <main>
        <ErrorState
          message="The application could not load."
          onRetry={() => window.location.reload()}
        />
      </main>
    ) : (
      this.props.children
    );
  }
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  return (
    <AppBoundary>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </AppBoundary>
  );
}
