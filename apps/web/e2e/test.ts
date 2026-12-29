import { test as base } from '@playwright/test';
import { stack } from './stack';

export { expect, type Locator } from '@playwright/test';

/** Opens the web app that belongs to the worker running the test. */
export const test = base.extend({
  // Playwright requires the first argument to be destructured.
  // eslint-disable-next-line no-empty-pattern
  baseURL: async ({}, use, { parallelIndex }) => {
    await use(stack(parallelIndex).webUrl);
  },
});

/** The name of a filter's choice, which gains a count once that has loaded. */
export const withCount = (choice: string) =>
  new RegExp(`^${choice}\\s*(\\(\\d+\\))?$`);
