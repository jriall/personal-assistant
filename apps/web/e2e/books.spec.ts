import { findEventOrigins, signIn } from './database';
import { expect, test } from './test';

test('track a book from wanting to read it to finishing it', async ({
  context,
  page,
  baseURL,
}) => {
  await signIn(context, baseURL ?? '');
  for (const name of ['Home', 'Work']) {
    await page.request.post('/api/areas', {
      data: { name },
      headers: { origin: baseURL ?? '' },
    });
  }
  await page.goto('/');
  await page.getByRole('link', { name: 'Books' }).click();
  await expect(page).toHaveTitle('Books');
  await expect(page.getByText("You're not reading anything.")).toBeVisible();
  const tab = (name: string) =>
    page
      .getByRole('navigation', { name: 'Books lists' })
      .getByRole('link', { name, exact: true });
  await tab('Want to read').click();

  // Starts with the status of the current tab.
  await page.getByRole('button', { name: 'New book' }).click();
  const dialog = page.getByRole('dialog', { name: 'New book' });
  await expect(dialog.getByRole('combobox', { name: 'Status' })).toContainText(
    'Want to read',
  );
  await dialog.getByLabel('Title').fill('Dune');
  await dialog.getByLabel('Author').fill('Frank Herbert');
  // Rich text, as on the page of the book.
  await dialog
    .getByRole('textbox', { name: 'Description' })
    .fill('Lent by a friend');
  await page.keyboard.press('ControlOrMeta+a');
  await dialog.getByRole('button', { name: 'Bold' }).click();
  // Escape closes the toolbar, and not also the dialog.
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('button', { name: 'Bold' })).toBeHidden();
  await dialog.getByRole('combobox', { name: 'Areas' }).click();
  await page.getByRole('option', { name: 'Work' }).click();
  await page.getByRole('option', { name: 'Home' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog.getByRole('combobox', { name: 'Areas' })).toContainText(
    'Home, Work',
  );
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('Book created successfully')).toBeVisible();
  // The time zone reaches the API through the web app.
  const timeZone = await page.evaluate(
    () => new Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  expect(await findEventOrigins('book.created')).toEqual([
    { source: 'web', time_zone: timeZone },
  ]);

  const row = page.getByRole('row', { name: /Dune/ });
  await expect(row).toContainText('Home, Work');
  await expect(
    row.getByRole('img', { name: 'Has a description' }),
  ).toBeVisible();
  const choose = async (property: string, option: string) => {
    await page.getByRole('combobox', { name: `${property} of Dune` }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
  };
  await choose('Status', 'Reading');
  await expect(page.getByText('No books to read yet.')).toBeVisible();
  await tab('Reading').click();
  // The API fills in today.
  const card = page.getByRole('article', { name: 'Dune' });
  await expect(card).toContainText(/Started .*\d{4}/);

  await card.getByRole('link', { name: 'Open Dune' }).click();
  await expect(page).toHaveURL(/\/books\/[\w-]{36}$/);
  await expect(page).toHaveTitle('Book - Dune');
  const started = page.getByRole('button', { name: 'Start date of Dune' });
  const finished = page.getByRole('button', { name: 'Finish date of Dune' });
  await expect(started).toBeVisible();
  await expect(finished).toHaveCount(0);
  await choose('Status', 'Read');
  await expect(finished).toHaveText(/\d{4}$/);
  await choose('Rating', '4 stars');
  await expect(
    page
      .getByRole('combobox', { name: 'Rating of Dune' })
      .getByRole('img', { name: '4 stars' }),
  ).toBeVisible();

  // The author can be removed.
  await page.getByRole('button', { name: /^Author of Dune/ }).click();
  await page.getByRole('textbox', { name: 'Author of Dune' }).fill('');
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Author of Dune: none' }),
  ).toBeFocused();

  // The description is rich text, which saves by itself.
  const description = page.getByRole('textbox', { name: 'Description' });
  await expect(description.locator('strong')).toHaveText('Lent by a friend');
  await description.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('- Sandworms');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(description).toContainText('Lent by a friend');
  await expect(
    description.locator('[data-content-type="bulletListItem"]'),
  ).toHaveText('Sandworms');

  // It can open each of its areas.
  await page.getByRole('button', { name: 'Open an area' }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Home', 'Work']);
  await page.keyboard.press('Escape');

  // Several areas are saved together, once the dropdown closes.
  await page.getByRole('combobox', { name: 'Areas of Dune' }).click();
  await page.getByRole('option', { name: 'Work' }).click();
  await expect(page.getByText('Book areas updated successfully')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByText('Book areas updated successfully')).toBeVisible();

  // Its only area is now a link, whose page lists the book.
  await page.getByRole('link', { name: 'Open Home' }).click();
  const books = page.getByRole('region', { name: 'Books' });
  await expect(books.getByRole('row', { name: /Dune/ })).toBeVisible();
  await books.getByRole('button', { name: 'Archive Dune' }).click();
  await expect(page.getByText('No books in this area.')).toBeVisible();
  await page.getByRole('link', { name: 'Books' }).click();
  await tab('Archived').click();
  await row.getByRole('button', { name: 'Restore Dune' }).click();
  await expect(page.getByText('Nothing is archived.')).toBeVisible();

  // Books that have been read are covers, which can become rows instead.
  await tab('Read').click();
  const year = page.getByRole('region', { name: /^\d{4}$/ });
  await expect(
    year.getByRole('link', { name: 'Open Dune, 4 stars' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'List' }).click();
  await expect(page).toHaveURL(/show=list/);
  // White space in the row opens the book.
  await row
    .getByRole('cell')
    .first()
    .click({ position: { x: 2, y: 2 } });
  await expect(page).toHaveTitle('Book - Dune');
});
