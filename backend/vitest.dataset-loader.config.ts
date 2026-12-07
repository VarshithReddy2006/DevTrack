import { defineConfig } from 'vitest/config';
export default defineConfig({test:{include:['src/core/datasets/DatasetLoader.test.ts'],testTimeout:5000}});
