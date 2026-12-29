import { signIn } from './database';
import { expect, test } from './test';

const screens = [
  { name: 'phone', width: 360, height: 780 },
  { name: 'tablet', width: 800, height: 1280 },
];

for (const { name, ...viewport } of screens) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('find, change and open a task', async ({ context, page, baseURL }) => {
      await signIn(context, baseURL ?? '');
      const title = 'Fix the tap that has dripped since the end of the summer';
      for (const task of [{ title, priority: 'high' }, { title: 'Buy milk' }]) {
        await page.request.post('/api/tasks', {
          data: task,
          headers: { origin: baseURL ?? '' },
        });
      }

      const expectToFit = async () => {
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(extra).toBeLessThanOrEqual(0);
      };
      await page.goto('/tasks?view=archived');
      await expect(page.getByText('Nothing is archived.')).toBeVisible();
      // The tabs may not all fit, but the current one is always in view.
      await expect(page.getByRole('link', { name: 'Archived' })).toBeInViewport(
        { ratio: 1 },
      );
      await page.getByRole('link', { name: 'Inbox' }).tap();

      // A card leaves out what is empty, and is still a row to a screen reader.
      const row = page.getByRole('row', { name: /Fix the tap/ });
      await expect(row).toContainText('High');
      await expect(row.getByRole('button', { name: 'Due date' })).toBeHidden();
      await expectToFit();
      await row.getByRole('combobox', { name: 'Status' }).tap();
      await page.getByRole('option', { name: 'In progress' }).tap();
      await expect(row).toContainText('In progress');

      const titles = page.getByRole('button', { name: /^Title: / });
      await page.getByRole('button', { name: 'Title', exact: true }).tap();
      await expect(titles).toHaveText(['Buy milk', title]);

      await page.getByRole('button', { name: 'New task' }).tap();
      const create = page.getByRole('button', { name: 'Create' });
      await expect(create).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Escape');
      await expect(create).toBeHidden();

      // White space in the card opens the task.
      const box = await row.boundingBox();
      if (!box) throw new Error('The card is not on the page');
      await row.tap({ position: { x: box.width - 10, y: box.height - 20 } });
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      await expectToFit();
      await page.getByRole('button', { name: 'Account' }).tap();
      await page.getByRole('menuitem', { name: 'Devices' }).tap();
      await expect(page.getByText('This device')).toBeVisible();
      await expectToFit();
    });
  });
}
