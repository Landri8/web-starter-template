import { problemSchema, problems, type Operation } from '@starter/contracts/http';
import type { z } from 'zod';

const messages = {
  invalid_input: 'The request does not match its contract.',
  invalid_response: 'The server returned an unexpected response.',
  authentication: 'Could not complete the authentication check.',
  network: 'Could not reach the server.',
  timeout: 'The request timed out.',
  cancelled: 'The request was cancelled.',
  http: 'The request failed.',
};

export class ApiError extends Error {
  readonly kind: keyof typeof messages;
  readonly method: Operation['method'];
  readonly status?: number;
  readonly requestId?: string;
  readonly code?: keyof typeof problems;

  constructor(
    kind: keyof typeof messages,
    method: Operation['method'],
    status?: number,
    data?: unknown,
  ) {
    const result = problemSchema.safeParse(data);
    const problem =
      result.success && result.data.status === status && problems[result.data.code][0] === status
        ? result.data
        : undefined;
    super(problem ? problems[problem.code][1] : messages[kind]);
    this.kind = kind;
    this.method = method;
    if (status !== undefined) this.status = status;
    if (problem) {
      this.requestId = problem.requestId;
      this.code = problem.code;
    }
  }
}

type Input<T extends Operation> = {
  params: z.input<T['params']>;
  query: z.input<T['query']>;
  body: z.input<T['body']>;
};
type Options = {
  timeoutMs?: number;
  authHeaders?: () => Record<string, string>;
  onUnauthorized?: () => void;
};

function scalar(value: unknown) {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  throw new TypeError('Expected a scalar URL value.');
}

function urlFor(
  operation: Operation,
  params: Record<string, unknown>,
  query: Record<string, unknown>,
) {
  const path = operation.path.replace(/:(\w+)/g, (_, key: string) => {
    const segment = scalar(params[key]);
    if (!segment || segment === '.' || segment === '..')
      throw new TypeError('Invalid path segment.');
    return encodeURIComponent(segment);
  });
  if (!/^\/api\/v\d+\//.test(path) || new URL(path, 'https://app.invalid').pathname !== path)
    throw new TypeError('Invalid API path.');
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) for (const item of value) search.append(key, scalar(item));
    else search.set(key, scalar(value));
  }
  return search.size ? path + '?' + search.toString() : path;
}

function prepare(operation: Operation, input: Input<Operation>) {
  try {
    const params = operation.params.parse(input.params);
    const query = operation.query.parse(input.query);
    const body: unknown = operation.body.parse(input.body);
    if (operation.method === 'get' && body !== undefined)
      throw new TypeError('GET cannot have a body.');
    return { url: urlFor(operation, params, query), body: JSON.stringify(body) };
  } catch {
    throw new ApiError('invalid_input', operation.method);
  }
}

function runAuthHook<T>(hook: (() => T) | undefined, method: Operation['method']) {
  try {
    return hook?.();
  } catch {
    throw new ApiError('authentication', method);
  }
}

export function createApiClient(options: Options = {}) {
  return async function request<T extends Operation>(
    operation: T,
    input: Input<NoInfer<T>>,
    signal?: AbortSignal,
  ): Promise<z.output<T['response']>> {
    const { method } = operation;
    const { url, body } = prepare(operation, input);
    const timeout = AbortSignal.timeout(options.timeoutMs ?? 10000);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    try {
      combined.throwIfAborted();
      const response = await fetch(url, {
        method: method.toUpperCase(),
        credentials: 'same-origin',
        mode: 'same-origin',
        redirect: 'error',
        headers: {
          Accept: 'application/json, application/problem+json',
          ...runAuthHook(options.authHeaders, method),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body }),
        signal: combined,
      });
      const data: unknown = await response.json().catch(() => undefined);
      combined.throwIfAborted();
      if (response.status === 401) runAuthHook(options.onUnauthorized, method);
      if (!response.ok) throw new ApiError('http', method, response.status, data);
      const schema: T['response'] = operation.response;
      const result = schema.safeParse(data);
      if (response.status !== 200 || !result.success || data === undefined)
        throw new ApiError('invalid_response', method, response.status);
      return result.data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (combined.aborted) throw new ApiError(timeout.aborted ? 'timeout' : 'cancelled', method);
      throw new ApiError('network', method);
    }
  };
}

export const api = createApiClient();
