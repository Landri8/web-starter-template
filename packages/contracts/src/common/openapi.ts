import { z } from 'zod';
import { operations } from './health.ts';
import { problemSchema, problems, type Operation } from './http.ts';

function content(type: string, schema: z.ZodType) {
  return { [type]: { schema: z.toJSONSchema(schema) } };
}

function parameters(location: 'path' | 'query', schema: z.ZodObject) {
  return Object.entries<z.ZodType>(schema.shape).map(([name, field]) => ({
    in: location,
    name,
    required: location === 'path' || !field.safeParse(undefined).success,
    schema: z.toJSONSchema(field, { io: 'input' }),
  }));
}

function describe(operation: Operation) {
  const errors = Object.fromEntries(
    Object.values(problems).map(([status, title]) => [
      status,
      {
        description: title,
        content: {
          'application/problem+json': { schema: { $ref: '#/components/schemas/Problem' } },
        },
      },
    ]),
  );
  return {
    operationId: operation.operationId,
    parameters: [...parameters('path', operation.params), ...parameters('query', operation.query)],
    ...(operation.body instanceof z.ZodUndefined
      ? {}
      : { requestBody: { required: true, content: content('application/json', operation.body) } }),
    responses: {
      200: { description: 'Success', content: content('application/json', operation.response) },
      ...errors,
    },
  };
}

export function openApiDocument(registeredOperations: Record<string, Operation> = operations) {
  const paths: Record<string, Record<string, ReturnType<typeof describe>>> = {};
  for (const operation of Object.values(registeredOperations)) {
    const path = operation.path.replace(/:(\w+)/g, '{$1}');
    const methods = (paths[path] ??= {});
    methods[operation.method] = describe(operation);
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Starter API', version: '1.0.0' },
    paths,
    components: { schemas: { Problem: z.toJSONSchema(problemSchema) } },
  };
}
