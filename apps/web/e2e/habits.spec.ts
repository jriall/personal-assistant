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

  // The homepage has them too.
  await page.getByRole('link', { name: 'Personal Assistant' }).click();
  const home = page.getByRole('region', { name: 'Habits' });
  await expect(home.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByText('One daily habit is left.')).toBeVisible();
  await home.getByRole('button', { name: 'Add one: Stretch' }).click();
  await expect(home).toContainText('2 of 2 today');
  await expect(page.getByText('One daily habit is left.')).toBeHidden();
  await home.getByRole('button', { name: 'Undo today: Stretch' }).click();
  await home.getByRole('button', { name: 'Add one: Stretch' }).click();
  await expect(home).toContainText('1 of 2 today');

  // It says when they cannot be loaded.
  await page.route('**/api/habits*', (route) => route.abort());
  await page.reload();
  await expect(page.getByText('Could not load your habits')).toBeVisible({
    timeout: 15_000,
  });
  await page.unroute('**/api/habits*');
  await page.getByRole('button', { name: 'Try again' }).click();
  await home.getByRole('link', { name: 'All habits' }).click();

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

  await page.getByRole('link', { name: 'History' }).click();
  await expect(page.getByText('Nothing counts yet.')).toBeVisible();
  await expect(run).toContainText('30% so far');
  await expect(run.getByRole('list').getByRole('listitem')).toHaveCount(3);
  await page.getByRole('button', { name: 'Year' }).click();
  await expect(run.getByRole('list').getByRole('listitem')).toHaveCount(12);
  await page.getByRole('link', { name: 'Tracker' }).click();

  // The page of one habit has the same days in a month, and its settings.
  await run.getByRole('link', { name: 'Run' }).click();
  await expect(page).toHaveTitle('Habit - Run');
  const details = page.getByRole('article');
  await expect(details.getByRole('group')).toHaveAccessibleName(/^So far/);
  await expect(details).toContainText('2.25 of 7.5 km');
  await details.getByRole('button', { name: 'Add 5 km' }).click();
  await expect(details).toContainText('7.25 of 7.5 km');

  await details.getByRole('button', { name: 'Edit' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit habit' });
  await expect(edit.getByLabel('Unit')).toHaveValue('km');
  await edit.getByLabel('Target').fill('7');
  await expect(edit.getByRole('status')).toContainText('from this month');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(edit).toBeHidden();
  await expect(details).toContainText('7 km a month');
  await expect(details).toContainText('1 month');

  await details.getByRole('button', { name: 'Pause' }).click();
  await expect(details.getByRole('status')).toContainText('Paused since');
  await details.getByRole('button', { name: 'Resume' }).click();
  await expect(details.getByRole('button', { name: 'Pause' })).toBeVisible();

  // Nothing more can be recorded once it is archived.
  await details.getByRole('button', { name: 'Archive' }).click();
  await expect(details.getByRole('button', { name: 'Restore' })).toBeVisible();
  await expect(
    details.getByRole('button', { name: /^Run, .*: 7.25 km$/ }),
  ).toBeDisabled();
  await page.getByRole('link', { name: 'Habits' }).click();
  await expect(stretch).toBeVisible();
  await expect(run).toBeHidden();
  await page.getByRole('link', { name: 'Archived' }).click();
  await run.getByRole('button', { name: 'Restore Run' }).click();
  await expect(page.getByText('Nothing is archived.')).toBeVisible();
});
