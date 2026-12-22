import { z } from 'zod';

export const problems = {
  invalid_request: [400, 'Invalid request'],
  unauthenticated: [401, 'Authentication required'],
  forbidden: [403, 'Access denied'],
  not_found: [404, 'Resource not found'],
  conflict: [409, 'Resource conflict'],
  payload_too_large: [413, 'Request body too large'],
  unsupported_media: [415, 'Unsupported media type'],
  rate_limited: [429, 'Too many requests'],
  internal_error: [500, 'Internal server error'],
  unavailable: [503, 'Service unavailable'],
  timeout: [504, 'Request timed out'],
} as const;

export type ProblemCode = keyof typeof problems;
export const problemSchema = z.strictObject({
  type: z.literal('about:blank'),
  title: z.string(),
  status: z.number().int().min(400).max(599),
  code: z.enum(problemsAsKeys()),
  requestId: z.uuid(),
});

function problemsAsKeys() {
  return Object.keys(problems) as ProblemCode[];
}

export type Problem = z.infer<typeof problemSchema>;

export function problem(code: ProblemCode, requestId: string): Problem {
  const [status, title] = problems[code];
  return problemSchema.parse({ type: 'about:blank', title, status, code, requestId });
}

export const emptyInput = z.strictObject({});
export type Operation = {
  operationId: string;
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string;
  access?: 'public' | 'protected';
  params: z.ZodObject;
  query: z.ZodObject;
  body: z.ZodType;
  response: z.ZodType;
};
