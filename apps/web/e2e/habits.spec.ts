import { signIn } from './database';
import { expect, test } from './test';

test('add habits, fill in days and undo them', async ({
  context,
  page,
  baseURL,
}) => {
  await signIn(context, baseURL ?? '');
  await page.goto('/');
  await page.getByRole('link', { name: 'Habits' }).click();
  await expect(page).toHaveTitle('Habits');
  await expect(page.getByText('No habits yet.')).toBeVisible();

  const dialog = page.getByRole('dialog', { name: 'New habit' });
  const create = dialog.getByRole('button', { name: 'Create' });
  await page.getByRole('button', { name: 'New habit' }).click();
  await expect(create).toBeDisabled();
  await dialog.getByLabel('Name').fill('Stretch');
  await dialog.getByLabel('Target').fill('2');
  await expect(dialog.getByRole('status')).toHaveText(
    'Twice a day. Your streak counts days in a row.',
  );
  await create.click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'New habit' }).click();
  await dialog.getByLabel('Name').fill('Run');
  await dialog.getByRole('button', { name: 'An amount' }).click();
  await dialog.getByLabel('Target').fill('7.5');
  await expect(create).toBeDisabled();
  await dialog.getByLabel('Unit').fill('km');
  await dialog.getByRole('combobox', { name: 'How often' }).click();
  await page.getByRole('option', { name: 'a month' }).click();
  await dialog.getByLabel('Each press adds').fill('5');
  await expect(dialog.getByRole('status')).toContainText('7.5 km a month.');
  await create.click();
  await expect(dialog).toBeHidden();

  // Twice meets the target, and a third press starts again.
  const row = (name: string) =>
    page.getByRole('main').getByRole('listitem').filter({ hasText: name });
  const stretch = row('Stretch');
  await expect(stretch).toContainText('0 of 2 today');
  await stretch.getByRole('button', { name: 'Add one: Stretch' }).click();
  await expect(stretch).toContainText('1 of 2 today');
  await stretch.getByRole('button', { name: 'Add one: Stretch' }).click();
  await expect(stretch).toContainText('2 of 2 today');
  await expect(stretch).toContainText('1 day');
  const toasts = page.getByRole('region', { name: 'Notifications' });
  await expect(toasts.getByText('Stretch: target met')).toBeVisible();
  await expect(page.getByText('1 of 2 targets met so far.')).toBeVisible();
  await toasts.getByRole('button', { name: 'Undo' }).click();
  await expect(stretch).toContainText('1 of 2 today');

  // Pressing a day does the same.
  const today = stretch.getByRole('button', { name: /^Stretch, .*: 1 of 2$/ });
  await today.click();
  await expect(stretch).toContainText('2 of 2 today');
  await stretch.getByRole('button', { name: 'Undo today: Stretch' }).click();
  await expect(stretch).toContainText('0 of 2 today');

  // An amount is typed, or changed by its step.
  const run = row('Run');
  await run.getByRole('button', { name: 'Add 5 km: Run' }).click();
  await expect(run).toContainText('5 of 7.5 km this month');
  await run.getByRole('button', { name: /^Run, .*: 5 km$/ }).click();
  const amount = page.getByRole('dialog', { name: 'Run' });
  await amount.getByRole('button', { name: 'More' }).click();
  await expect(amount.getByLabel('How much (km)')).toHaveValue('10');
  await amount.getByLabel('How much (km)').fill('2.25');
  await amount.getByRole('button', { name: 'Save' }).click();
  await expect(amount).toBeHidden();
  await expect(run).toContainText('2.25 of 7.5 km this month');

  // Nothing can be filled in before a habit started.
  await expect(
    page.getByRole('button', { name: 'Previous week' }),
  ).toHaveAttribute('aria-disabled', 'true');

  await page.getByRole('link', { name: 'Archived' }).click();
  await expect(page.getByText('Nothing is archived.')).toBeVisible();
});
