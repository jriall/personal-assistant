import { expect, test, type Locator } from '@playwright/test';
import { signIn } from './database';

test.describe('signed in', () => {
  test.beforeEach(async ({ context, page, baseURL }) => {
    await signIn(context, baseURL ?? '');
    await page.goto('/');
  });

  test('add, edit and archive a task', async ({ page }) => {
    await expect(page).toHaveURL('/tasks');
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();

    const input = page.getByLabel('New task');
    await input.fill('Buy milk');
    await input.press('Enter');
    await expect(page.getByText('Task created successfully')).toBeVisible();
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();

    const row = page.getByRole('row', { name: /milk/ });
    await row.getByRole('button', { name: 'Title: Buy milk' }).click();
    await row.getByLabel('Title').fill('Buy oat milk');
    // Clicking away saves, and does not also open the task.
    await row
      .getByRole('cell')
      .first()
      .click({ position: { x: 2, y: 2 } });
    await expect(
      page.getByText('Task title updated successfully'),
    ).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Edit task' })).toBeHidden();

    // White space in the row opens the task.
    await row
      .getByRole('cell')
      .first()
      .click({ position: { x: 2, y: 2 } });
    await page.getByLabel('Description').fill('Two cartons');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Task updated successfully')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Edit task' })).toBeHidden();

    await page.reload();
    await row.getByRole('button', { name: 'Archive Buy oat milk' }).click();
    await expect(page.getByText('Task archived successfully')).toBeVisible();
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();
    await page.getByRole('link', { name: 'Archived' }).click();
    await expect(row).toBeVisible();
  });

  test('change properties in the row', async ({ page, baseURL }) => {
    await page.clock.setFixedTime(new Date('2026-07-02T12:00:00'));
    const add = async (path: string, data: object) => {
      const headers = { origin: baseURL ?? '' };
      const response = await page.request.post(path, { data, headers });
      return ((await response.json()) as { id: string }).id;
    };
    const areaId = await add('/api/areas', { name: 'Home' });
    await add('/api/projects', { name: 'Kitchen', areaId });
    await add('/api/tasks', { title: 'Fix the tap' });
    await page.reload();

    const row = page.getByRole('row', { name: /Fix the tap/ });
    const choose = async (property: string, option: string) => {
      await row.getByRole('combobox', { name: property }).click();
      await page.getByRole('option', { name: option, exact: true }).click();
    };

    await choose('Priority', 'High');
    await expect(
      page.getByText('Task priority updated successfully'),
    ).toBeVisible();
    await choose('Project', 'Kitchen');
    // The task takes the project's area, which can then not be edited.
    await expect(row.getByRole('cell', { name: 'Home' })).toBeVisible();
    await expect(row.getByRole('combobox', { name: 'Area' })).toHaveCount(0);

    // A scheduled task needs a due date, so the dropdown returns to Inbox.
    await choose('Action', 'Scheduled');
    await expect(
      // It also appears in an alert for screen readers.
      page.getByText("Couldn't update task action").first(),
    ).toBeVisible();
    await expect(row.getByRole('combobox', { name: 'Action' })).toContainText(
      'Inbox',
    );

    const dueDate = row.getByRole('button', { name: 'Due date' });
    const setDueDate = async (date: string) => {
      await dueDate.click();
      await row.getByLabel('Due date').fill(date);
    };
    await setDueDate('2026-07-02');
    await expect(dueDate).toHaveText('2 Jul 2026Overdue');
    await setDueDate('2026-07-03');
    await expect(dueDate).toHaveText('3 Jul 2026');

    await choose('Action', 'Scheduled');
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();
    await page.getByRole('link', { name: 'Scheduled' }).click();
    await expect(page).toHaveURL('/tasks?view=scheduled');
    await expect(row).toBeVisible();
    await page.reload();
    await expect(row).toBeVisible();
    await page.goBack();
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();
  });

  test('works with only a keyboard', async ({ page }) => {
    const { keyboard } = page;
    await page.getByLabel('New task').focus();
    await keyboard.type('Call the bank');
    await keyboard.press('Enter');
    const title = page.getByRole('button', { name: 'Title: Call the bank' });
    await expect(title).toBeVisible();

    const tabTo = (target: Locator) =>
      expect(async () => {
        await keyboard.press('Tab');
        await expect(target).toBeFocused({ timeout: 50 });
      }).toPass({ timeout: 5000, intervals: [50] });

    await tabTo(title);
    await keyboard.press('Enter');
    await keyboard.type('x');
    await keyboard.press('Escape');
    await expect(title).toBeFocused();
    await keyboard.press('Enter');
    await keyboard.press('End');
    await keyboard.type(' today');
    await keyboard.press('Enter');
    await expect(
      page.getByRole('button', { name: 'Title: Call the bank today' }),
    ).toBeFocused();

    // A typed date is saved with Enter, not while it is being typed.
    await tabTo(page.getByRole('button', { name: 'Due date' }));
    await keyboard.press('Enter');
    await expect(page.getByLabel('Due date')).toBeFocused();
    await keyboard.type('07032026');
    await expect(page.getByLabel('Due date')).toHaveValue('2026-07-03');
    await keyboard.press('Enter');
    const dueDate = page.getByRole('button', { name: /Due date.*3 Jul 2026/ });
    await expect(dueDate).toBeFocused();

    const open = page.getByRole('button', { name: 'Open Call the bank today' });
    await tabTo(open);
    await expect(open).toBeInViewport();
    await keyboard.press('Enter');
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused();
    await keyboard.press('Escape');
    await expect(open).toBeFocused();

    await keyboard.press('Tab');
    await keyboard.press('Enter');
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();
  });

  test('sign out', async ({ page }) => {
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL('/sign-in');
    await page.goto('/');
    await expect(page).toHaveURL('/sign-in');
  });
});

test('asks for sign-in without a session', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL('/sign-in');
  await expect(
    page.getByRole('link', { name: 'Sign in with Google' }),
  ).toHaveAttribute('href', '/api/auth/google');
});
