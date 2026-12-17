import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{frontend,backend,packages/contracts}/src/**/*.test.{ts,tsx}'],
  },
});
