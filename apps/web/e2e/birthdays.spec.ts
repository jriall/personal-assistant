import { addBirthdayNotification, signIn } from './database';
import { expect, test } from './test';

test('add, change and archive a birthday, and dismiss alerts', async ({
  context,
  page,
  baseURL,
}) => {
  await signIn(context, baseURL ?? '');
  await addBirthdayNotification('Alan');
  await addBirthdayNotification('Grace');
  await page.goto('/');
  const alerts = page.getByRole('region', { name: 'Alerts' });
  await expect(alerts.getByRole('listitem')).toHaveText([/Grace’s birthday/]);
  await alerts.getByRole('button', { name: 'Show all 2' }).click();
  await alerts.getByRole('button', { name: /^Dismiss: .*Grace/ }).click();
  await expect(alerts.getByRole('listitem')).toHaveText([/Alan’s birthday/]);

  // Every list has them, and one that was dismissed stays away.
  await page.getByRole('link', { name: 'Birthdays' }).click();
  await expect(alerts.getByRole('listitem')).toHaveText([/Alan’s birthday/]);
  await alerts.getByRole('button', { name: 'Dismiss: It’s Alan' }).click();
  await expect(alerts).toBeHidden();
  await page.reload();
  await expect(page).toHaveTitle('Birthdays');
  await expect(page.getByText('No birthdays yet.')).toBeVisible();
  await expect(alerts).toBeHidden();

  await page.getByRole('button', { name: 'New birthday' }).click();
  const dialog = page.getByRole('dialog', { name: 'New birthday' });
  await dialog.getByLabel('Name').fill('Ada');
  await dialog.getByLabel('Day').fill('31');
  await expect(dialog.getByRole('button', { name: 'Create' })).toBeDisabled();
  await dialog.getByRole('combobox', { name: 'Month' }).click();
  await page.getByRole('option', { name: 'February' }).click();
  await dialog.getByRole('button', { name: 'Create' }).click();
  // The form stays open to correct it.
  await expect(
    page
      .getByRole('region', { name: 'Notifications' })
      .getByText('This date does not exist'),
  ).toBeVisible();
  await dialog.getByLabel('Day').fill('29');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByRole('row', { name: /Ada/ });
  await expect(row.getByRole('cell', { name: '29 Feb' })).toBeVisible();
  await expect(row).not.toContainText('turning');
  await expect(page.getByText('1 birthday', { exact: true })).toBeVisible();

  // White space in the row opens it.
  await row
    .getByRole('cell')
    .first()
    .click({ position: { x: 2, y: 2 } });
  await expect(page).toHaveTitle('Birthday - Ada');
  const details = page.getByRole('article');
  const save = details.getByRole('button', { name: 'Save' });
  await expect(save).toBeDisabled();
  await expect(details.getByLabel('Day')).toHaveValue('29');
  await expect(details.getByRole('combobox', { name: 'Month' })).toContainText(
    'February',
  );
  await details.getByLabel('Year').fill('1990');
  await details.getByRole('button', { name: 'Discard changes' }).click();
  await expect(details.getByLabel('Year')).toHaveValue('');
  await details.getByLabel('Year').fill('1992');
  await save.click();
  await expect(details).toContainText('29 Feb 1992');
  await expect(details).toContainText(/turning \d+/);
  await expect(save).toBeDisabled();

  await page.getByRole('link', { name: 'Search' }).click();
  await page.getByRole('searchbox', { name: 'Search' }).fill('ada');
  await page.keyboard.press('Enter');
  await page
    .getByRole('list', { name: 'Results' })
    .getByRole('link', { name: /Birthday.*Ada.*29 Feb 1992/ })
    .click();
  await expect(page).toHaveTitle('Birthday - Ada');

  await page.getByRole('link', { name: 'Birthdays' }).click();
  await expect(row).toContainText('29 Feb 1992');
  await row.getByRole('button', { name: 'Archive Ada' }).click();
  await expect(page.getByText('No birthdays yet.')).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Birthdays lists' })
    .getByRole('link', { name: 'Archived' })
    .click();
  await row.getByRole('button', { name: 'Restore Ada' }).click();
  await expect(page.getByText('Nothing is archived.')).toBeVisible();
});
