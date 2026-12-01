import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    globals: true,
    include: [
      'tests/**/*.test.ts',
      '../src/app/utils/standings.spec.ts',
      '../src/app/utils/player-performance.spec.ts',
      '../src/app/utils/round-recap.spec.ts',
    ],
    environment: 'node',
  },
});
