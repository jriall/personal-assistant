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

  // An alert opens its birthday, and can add a task to buy a gift.
  const birthdayId = new URL(page.url()).pathname.split('/').pop();
  await addBirthdayNotification('Ada', { birthdayId, daysAhead: 9 });
  await page.goto('/tasks?view=next');
  await alerts
    .getByRole('link', { name: /Ada’s birthday is in 9 days/ })
    .click();
  await expect(page).toHaveTitle('Birthday - Ada');
  await page.goBack();
  await alerts
    .getByRole('button', { name: 'Add task: Buy a gift for Ada' })
    .click();
  await expect(alerts).toBeHidden();
  await expect(
    page.getByRole('row', { name: /Buy a gift for Ada/ }),
  ).toContainText('Today');
  await page.goto(`/birthdays/${birthdayId}`);

  const details = page.getByRole('article');
  const date = page.getByRole('dialog', { name: 'Birthday', exact: true });
  await details.getByRole('button', { name: 'Birthday: 29 Feb' }).click();
  await expect(date.getByLabel('Day')).toHaveValue('29');
  await expect(date.getByRole('combobox', { name: 'Month' })).toContainText(
    'February',
  );
  // Closing it without saving changes nothing.
  await date.getByLabel('Year').fill('1990');
  await page.keyboard.press('Escape');
  await expect(date).toBeHidden();
  await details.getByRole('button', { name: 'Birthday: 29 Feb' }).click();
  await expect(date.getByLabel('Year')).toHaveValue('');
  // The day and month are saved together, and choosing a month keeps it open.
  await date.getByLabel('Day').fill('31');
  await date.getByRole('combobox', { name: 'Month' }).click();
  await page.getByRole('option', { name: 'January' }).click();
  await date.getByRole('button', { name: 'Save' }).click();
  await expect(date).toBeHidden();
  await details.getByRole('button', { name: 'Birthday: 31 Jan' }).click();
  await date.getByLabel('Day').fill('29');
  await date.getByRole('combobox', { name: 'Month' }).click();
  await page.getByRole('option', { name: 'February' }).click();
  await date.getByLabel('Year').fill('1992');
  await date.getByRole('button', { name: 'Save' }).click();
  await expect(date).toBeHidden();
  await expect(details).toContainText('29 Feb 1992');
  await expect(details).toContainText(/turning \d+/);

  await details.getByRole('button', { name: 'Name: Ada' }).click();
  await details.getByLabel('Name').fill('Ada Lovelace');
  await page.keyboard.press('Enter');
  await expect(page).toHaveTitle('Birthday - Ada Lovelace');

  await page.getByRole('link', { name: 'Search' }).click();
  await page.getByRole('searchbox', { name: 'Search' }).fill('ada');
  await page.keyboard.press('Enter');
  await page
    .getByRole('list', { name: 'Results' })
    .getByRole('link', { name: /Birthday.*Ada.*29 Feb 1992/ })
    .click();
  await expect(page).toHaveTitle('Birthday - Ada Lovelace');

  await page.getByRole('link', { name: 'Birthdays' }).click();
  await expect(row).toContainText('29 Feb 1992');
  await row.getByRole('button', { name: 'Archive Ada Lovelace' }).click();
  await expect(page.getByText('No birthdays yet.')).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Birthdays lists' })
    .getByRole('link', { name: 'Archived' })
    .click();
  await row.getByRole('button', { name: 'Restore Ada Lovelace' }).click();
  await expect(page.getByText('Nothing is archived.')).toBeVisible();
});
