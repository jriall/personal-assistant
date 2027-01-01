import type { Page } from '@playwright/test';

/**
 * Suggests an area by its name for every new task, as if Claude had. The API in
 * these tests has no key for Anthropic.
 */
export const suggestArea = (page: Page, name: string) =>
  page.route('**/api/area-suggestions', async (route) => {
    const response = await page.request.get('/api/areas');
    const { items } = (await response.json()) as {
      items: { id: string; name: string }[];
    };
    await route.fulfill({
      json: { areaId: items.find((area) => area.name === name)?.id ?? null },
    });
  });
