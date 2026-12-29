import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Finds "@/", which is defined in tsconfig.json.
  resolve: { tsconfigPaths: true },
});
