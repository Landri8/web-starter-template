import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '#shared/api/client.ts';

export function retryRead(failures: number, error: unknown) {
  if (failures >= 1 || !(error instanceof ApiError) || error.method !== 'get') return false;
  return (
    error.kind === 'network' ||
    error.kind === 'timeout' ||
    [502, 503, 504].includes(error.status ?? 0)
  );
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30000, gcTime: 300000, retry: retryRead },
      mutations: { retry: false },
    },
  });
}
