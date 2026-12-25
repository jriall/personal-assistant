import { expect, test } from '@playwright/test';
import { signIn } from './database';

test.describe('signed in', () => {
  test.beforeEach(async ({ context, page, baseURL }) => {
    await signIn(context, baseURL ?? '');
    await page.goto('/');
  });

  test('add, edit and archive a task', async ({ page }) => {
    await expect(page.getByText('Nothing to do.')).toBeVisible();

    const input = page.getByLabel('New task');
    await input.fill('Buy milk');
    await input.press('Enter');
    await expect(page.getByRole('listitem')).toHaveText(/Buy milk/);
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
    await page.reload();
    await expect(page.getByRole('listitem')).toHaveText(/Buy milk/);

    await page.getByRole('button', { name: 'Edit Buy milk' }).click();
    await page.getByLabel('Title').fill('Buy oat milk');
    await page.getByLabel('Description').fill('Two cartons');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('listitem')).toHaveText(
      /Buy oat milk.*Two cartons/,
    );

    await page.getByRole('button', { name: 'Archive Buy oat milk' }).click();
    await expect(page.getByText('Nothing to do.')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Nothing to do.')).toBeVisible();
    await page.getByRole('tab', { name: 'Archived' }).click();
    await expect(page.getByRole('listitem')).toHaveText(/Buy oat milk/);
  });

  test('works with only a keyboard', async ({ page }) => {
    const { keyboard } = page;
    await page.getByLabel('New task').focus();
    await keyboard.type('Call the bank');
    await keyboard.press('Enter');
    const edit = page.getByRole('button', { name: 'Edit Call the bank' });
    await expect(edit).toBeVisible();

    // Past the selected tab and into the list.
    await expect(async () => {
      await keyboard.press('Tab');
      await expect(edit).toBeFocused({ timeout: 50 });
    }).toPass({ timeout: 5000, intervals: [50] });
    await keyboard.press('Enter');
    await expect(page.getByLabel('Title')).toBeFocused();
    await keyboard.press('Escape');
    await expect(edit).toBeFocused();

    await keyboard.press('Tab');
    await keyboard.press('Enter');
    await expect(page.getByText('Nothing to do.')).toBeVisible();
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
