import type { Locator, Page } from '@playwright/test';
import { serveCalendar } from './calendar';
import { signIn } from './database';
import { expect, test } from './test';

/**
 * Finds controls with less than 44 pixels that a finger can reach, or less than
 * `propertyHeight` for the properties of an item, on its page or in a form.
 */
const findSmall = (container: Locator, propertyHeight = 44) =>
  container
    // Those for screen readers only appear for the keyboard, and nothing
    // happens when a disabled one is tapped.
    .locator(':is(button, a, input):not(.sr-only, :disabled)')
    .filter({ visible: true })
    .evaluateAll(
      (controls, propertyHeight) =>
        controls.flatMap((control) => {
          control.scrollIntoView({ block: 'center' });
          const { left, top, width, height } = control.getBoundingClientRect();
          // Its own size is not enough, because a neighbour could cover part.
          const reachable = Array.from({ length: Math.round(height) }).filter(
            (_, y) =>
              control.contains(
                document.elementFromPoint(left + width / 2, top + y + 0.5),
              ),
          ).length;
          const needed = control.closest('dd, [data-slot=form-properties]')
            ? propertyHeight
            : 44;
          // One is lost where an edge falls between two pixels.
          return reachable < needed - 1
            ? [`${control.ariaLabel ?? control.textContent}: ${reachable}`]
            : [];
        }),
      propertyHeight,
    );

/** Checks that the page does not scroll sideways. */
async function expectToFit(page: Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(extra).toBeLessThanOrEqual(0);
}

const screens = [
  { name: 'phone', width: 360, height: 780, propertyHeight: 36 },
  { name: 'tablet', width: 800, height: 1280, propertyHeight: 44 },
];

for (const { name, propertyHeight, ...viewport } of screens) {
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

      await page.request.post('/api/tasks', {
        data: { title: `${title}, again`, dueDate: '2026-01-01' },
        headers: { origin: baseURL ?? '' },
      });
      await serveCalendar(page, title);
      await page.goto('/');
      await expect(page.getByRole('list', { name: 'Calendar' })).toBeVisible();
      const due = page.getByRole('list', { name: 'To do' });
      await expect(due.getByRole('listitem')).toHaveCount(1);
      await expectToFit(page);
      // The ship is first, in the middle, with the greeting below her.
      const ship = await page.locator('video').boundingBox();
      const greeting = await page
        .getByRole('heading', { level: 1 })
        .boundingBox();
      if (!ship || !greeting) throw new Error('The homepage is incomplete');
      expect(ship.y + ship.height).toBeLessThan(greeting.y);
      expect(
        Math.abs(ship.x + ship.width / 2 - viewport.width / 2),
      ).toBeLessThan(2);
      expect(await findSmall(page.getByRole('main'))).toEqual([]);
      await due.getByRole('checkbox').tap();
      await expect(due).toBeHidden();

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
      await expectToFit(page);
      expect(await findSmall(row)).toEqual([]);
      await row.getByRole('combobox', { name: 'Status' }).tap();
      await page.getByRole('option', { name: 'In progress' }).tap();
      await expect(row).toContainText('In progress');
      // It would cover part of what is measured next.
      await page.getByLabel('Close toast').tap();

      const titles = page.getByRole('button', { name: /^Title: / });
      await page.getByRole('button', { name: 'Sort: default' }).tap();
      const menu = page.getByRole('menu');
      await menu.getByRole('menuitemradio', { name: 'Title' }).tap();
      await expect(titles).toHaveText(['Buy milk', title]);
      // It stays open, so that the direction can be chosen too.
      await menu.getByRole('menuitemradio', { name: 'Descending' }).tap();
      await expect(titles).toHaveText([title, 'Buy milk']);
      // All of it fits, without scrolling.
      for (const name of ['Default order', 'Descending']) {
        await expect(menu.getByRole('menuitemradio', { name })).toBeInViewport({
          ratio: 1,
        });
      }
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      const sort = page.getByRole('button', {
        name: 'Sort: Title, descending',
      });
      await expect(sort).toHaveText('Title');
      expect(await findSmall(sort.locator('..'))).toEqual([]);
      await sort.tap();
      await menu.getByRole('menuitemradio', { name: 'Default order' }).tap();
      await expect(page).toHaveURL('/tasks?view=inbox');
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();

      await page.getByRole('button', { name: 'New task' }).tap();
      const create = page.getByRole('button', { name: 'Create' });
      await expect(create).toBeInViewport({ ratio: 1 });
      const dialog = page.getByRole('dialog', { name: 'New task' });
      // It grows as it opens. Create cannot be tapped until there is a title.
      await dialog.getByLabel('Title').fill('Paint the fence');
      await expect.poll(() => findSmall(dialog, propertyHeight)).toEqual([]);
      await dialog.getByLabel('Due date').tap();
      const calendar = page.getByRole('dialog', { name: 'Due date' });
      await expect(calendar).toBeInViewport({ ratio: 1 });
      await expect.poll(() => findSmall(calendar)).toEqual([]);
      const day = calendar.getByRole('button', { name: /15/ }).first();
      const size = await day.boundingBox();
      expect(size?.width).toBeGreaterThanOrEqual(43);
      await page.keyboard.press('Escape');
      await expect(calendar).toBeHidden();
      if (name === 'phone') {
        // The form is a screen of its own there, as in the Android app.
        expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
        await dialog.getByRole('button', { name: 'Back' }).tap();
      } else {
        await page.keyboard.press('Escape');
      }
      await expect(create).toBeHidden();

      // White space in the card opens the task.
      const box = await row.boundingBox();
      if (!box) throw new Error('The card is not on the page');
      await row.tap({ position: { x: box.width - 10, y: box.height - 20 } });
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      const article = page.getByRole('article');
      expect(await findSmall(article, propertyHeight)).toEqual([]);
      const action = await article.getByLabel('Action').boundingBox();
      const status = await article.getByLabel('Status').boundingBox();
      if (!action || !status) throw new Error('A property is missing');
      // A row can be a pixel higher, where its text falls between two.
      expect(status.y - action.y).toBeLessThan(propertyHeight + 2);
      await expectToFit(page);

      // The buttons on a cover are always there, and fit in one line.
      const headers = { origin: baseURL ?? '' };
      const response = await page.request.post('/api/areas', {
        data: { name: 'Home' },
        headers,
      });
      const { id } = (await response.json()) as { id: string };
      const picture = {
        name: 'cover.png',
        mimeType: 'image/png',
        buffer: await page.screenshot(),
      };
      await page.request.put(
        `/api/covers/${crypto.randomUUID()}?itemType=area&itemId=${id}`,
        { multipart: { file: picture }, headers },
      );
      await page.goto(`/areas/${id}`);
      const cover = page.getByRole('region', { name: 'Cover' });
      const reposition = cover.getByRole('button', { name: 'Reposition' });
      await expect(reposition).toBeInViewport({ ratio: 1 });
      await expect(reposition.locator('..')).toHaveCSS('opacity', '1');
      await expectToFit(page);
      expect(await findSmall(cover)).toEqual([]);
      await reposition.tap();
      expect(await findSmall(cover)).toEqual([]);
      await cover.getByRole('button', { name: 'Cancel' }).tap();
      await page.getByRole('button', { name: 'Account' }).tap();
      await page.getByRole('menuitem', { name: 'Devices' }).tap();
      await expect(page.getByText('This device')).toBeVisible();
      await expectToFit(page);
    });

    test('fill in a habit', async ({ context, page, baseURL }) => {
      await signIn(context, baseURL ?? '');
      await page.request.post('/api/habits', {
        data: {
          id: crypto.randomUUID(),
          name: 'Walk around the whole of the park before breakfast',
          unit: 'km',
          targetAmount: 12.5,
          targetPeriod: 'month',
        },
        headers: { origin: baseURL ?? '' },
      });
      await page.goto('/');
      const home = page.getByRole('region', { name: 'Habits' });
      await expect(home).toContainText('0 of 12.5 km this month');
      await expectToFit(page);
      expect(await findSmall(home)).toEqual([]);
      await page.goto('/habits');
      const row = page.getByRole('main').getByRole('listitem');
      await expect(row).toContainText('0 of 12.5 km this month');
      await expectToFit(page);
      expect(await findSmall(page.getByRole('main'))).toEqual([]);
      // Every link to a page is in view, without scrolling them.
      const birthdays = page.getByRole('link', { name: 'Birthdays' });
      await expect(birthdays).toBeInViewport({ ratio: 1 });

      await row.getByRole('button', { name: /: nothing$/ }).tap();
      const amount = page.getByRole('dialog');
      await expect.poll(() => findSmall(amount)).toEqual([]);
      await amount.getByRole('button', { name: 'More' }).tap();
      await amount.getByRole('button', { name: 'Save' }).tap();
      await expect(row).toContainText('1 of 12.5 km this month');

      await page.getByRole('button', { name: 'New habit' }).tap();
      await page.getByRole('button', { name: 'An amount' }).tap();
      const form = page.getByRole('dialog', { name: 'New habit' });
      await expect.poll(() => findSmall(form)).toEqual([]);
      if (name === 'phone') {
        expect(await form.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
      }
      await page.keyboard.press('Escape');

      await page.goto('/habits?view=history');
      await expect(page.getByText('Best streak').last()).toBeVisible();
      await expectToFit(page);
      expect(await findSmall(page.getByRole('main'))).toEqual([]);

      await page.goBack();
      await row.getByRole('link').tap();
      const details = page.getByRole('article');
      await expect(details).toContainText('1 of 12.5 km');
      await expect(
        details.getByRole('button', { name: /: 1 km$/ }),
      ).toBeVisible();
      await expectToFit(page);
      expect(await findSmall(details)).toEqual([]);
    });
  });
}
