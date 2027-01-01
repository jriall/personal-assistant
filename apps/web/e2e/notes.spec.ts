import { randomUUID } from 'node:crypto';
import { signIn } from './database';
import { expect, test, type Locator, withCount } from './test';

test('write a note, file it in a project, and find it again', async ({
  context,
  page,
  baseURL,
}) => {
  await signIn(context, baseURL ?? '');
  const headers = { origin: baseURL ?? '' };
  const add = async (path: string, data: object) => {
    const response = await page.request.post(`/api${path}`, { data, headers });
    return ((await response.json()) as { id: string }).id;
  };
  const areaId = await add('/areas', { name: 'Home' });
  const projectId = await add('/projects', { name: 'Kitchen', areaId });
  await page.goto('/');
  await page.getByRole('link', { name: 'Notes' }).click();
  await expect(page).toHaveTitle('Notes');
  await expect(page.getByText('No notes yet.')).toBeVisible();

  // Nothing moves sideways when a page becomes long enough to scroll.
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('The page has no fixed size');
  const measure = () =>
    page.evaluate(() => ({
      scrolls:
        document.documentElement.scrollHeight >
        document.documentElement.clientHeight,
      right: document.querySelector('main')?.getBoundingClientRect().right,
    }));
  await page.setViewportSize({ ...viewport, height: 2000 });
  const short = await measure();
  expect(short.scrolls).toBe(false);
  await page.setViewportSize({ ...viewport, height: 200 });
  expect(await measure()).toEqual({ scrolls: true, right: short.right });
  await page.setViewportSize(viewport);

  await page.getByRole('button', { name: 'New note' }).click();
  const dialog = page.getByRole('dialog', { name: 'New note' });
  await dialog.getByLabel('Title').fill('Paint colours');
  await dialog
    .getByRole('textbox', { name: 'Description' })
    .fill('Blue for the walls');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('Note created successfully')).toBeVisible();

  // It has not been filed yet, which the filters can find.
  const row = page.getByRole('row', { name: /Paint colours/ });
  const filter = async (name: string, option: string) => {
    await page.getByRole('combobox', { name: `Filter by ${name}` }).click();
    await page.getByRole('option', { name: withCount(option) }).click();
    // The project of a note has the same options, so the next step could find
    // one in this list while it is closing.
    await expect(page.getByRole('listbox')).toBeHidden();
  };
  await filter('project', 'No project');
  await expect(page).toHaveURL(/project=none/);
  await expect(row).toBeVisible();

  // Joining a project takes its area, and leaves the filtered list.
  await page
    .getByRole('combobox', { name: 'Project of Paint colours' })
    .click();
  await page.getByRole('option', { name: 'Kitchen' }).click();
  await expect(page.getByText('Nothing matches these filters.')).toBeVisible();
  await filter('project', 'All projects');
  await filter('area', 'Home');
  await expect(row.getByTitle('Set by the project')).toHaveText('Home');

  // An archived project is only offered where it is already chosen.
  const noteProject = page.getByRole('combobox', {
    name: 'Project of Paint colours',
  });
  const projectFilter = page.getByRole('combobox', {
    name: 'Filter by project',
  });
  const changeProject = async (action: 'archive' | 'restore') => {
    const path = `/api/projects/${projectId}/${action}`;
    const response = await page.request.post(path, { headers });
    expect(response.ok()).toBe(true);
  };
  await changeProject('archive');
  await page.reload();
  await expect(noteProject).toContainText('Kitchen (archived)');
  await projectFilter.click();
  await expect(page.getByRole('option')).toHaveText([
    /^All projects/,
    /^No project/,
  ]);
  await page.keyboard.press('Escape');
  await page.goto(`/notes?project=${projectId}`);
  await expect(projectFilter).toContainText('Kitchen (archived)');
  await expect(row).toBeVisible();
  await changeProject('restore');
  await page.goto('/notes');
  await expect(noteProject).not.toContainText('archived');

  // The description is rich text, which saves by itself.
  await page.getByRole('link', { name: 'Open Paint colours' }).press('Enter');
  await expect(page).toHaveTitle('Note - Paint colours');
  const description = page.getByRole('textbox', { name: 'Description' });
  await expect(description).toHaveText('Blue for the walls');
  await description.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' and ceiling');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();

  // It can have images, which open in a pop-up and can be deleted.
  const png = await page.screenshot();
  const addFile = async (name: string, mimeType: string) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Add images' }).click();
    await (await chooser).setFiles({ name, mimeType, buffer: png });
  };
  // Whether the browser was allowed to load it, and could show it.
  const widthOf = (image: Locator) =>
    image.evaluate((element: HTMLImageElement) => element.naturalWidth);
  await addFile('colours.png', 'image/png');
  const thumbnail = page.getByRole('button', { name: 'Open image 1 of 1' });
  await expect.poll(() => widthOf(thumbnail.locator('img'))).toBe(400);
  await addFile('photo.heic', 'image/heic');
  const refusal = page.getByText(/^photo.heic: HEIC photos can only/);
  await expect(refusal).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss photo.heic' }).click();
  await expect(refusal).toBeHidden();
  await thumbnail.click();
  const viewer = page.getByRole('dialog', { name: 'Image 1 of 1' });
  await expect.poll(() => widthOf(viewer.getByRole('img'))).toBe(1280);
  // The notification about the photo is still open, and must not be in the way.
  await expect(
    page.locator('[data-slot="toast"]', { hasText: 'HEIC' }),
  ).toBeVisible();
  await viewer.getByRole('button', { name: 'Delete' }).click({ timeout: 2000 });
  await page.getByRole('button', { name: 'Delete image' }).click();
  await expect(page.getByText('Image deleted successfully')).toBeVisible();
  await expect(viewer).toBeHidden();
  await expect(thumbnail).toBeHidden();
  await expect(page.getByRole('button', { name: 'Add images' })).toBeFocused();

  // It can have a cover, as wide as the window, which is not one of the images.
  const chooseCover = async (button: string) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: button }).click();
    await (
      await chooser
    ).setFiles({ name: 'cover.png', mimeType: 'image/png', buffer: png });
  };
  await chooseCover('Add cover');
  const cover = page.getByRole('region', { name: 'Cover' });
  const coverImage = cover.locator('img');
  await expect.poll(() => widthOf(coverImage)).toBe(1280);
  const sides = () =>
    cover.evaluate((element) => {
      const { left, right } = element.getBoundingClientRect();
      const { clientWidth, scrollWidth } = document.documentElement;
      return {
        isFull: left <= 0 && right >= clientWidth,
        scrolls: scrollWidth > clientWidth,
      };
    });
  expect(await sides()).toEqual({ isFull: true, scrolls: false });
  await expect(thumbnail).toBeHidden();
  // The picture comes down as the page scrolls up, and the text goes over it.
  const size = page.viewportSize()!;
  const lag = async () =>
    (await coverImage.boundingBox())!.y - (await cover.boundingBox())!.y;
  await page.setViewportSize({ width: size.width, height: 300 });
  expect(await lag()).toBe(0);
  await cover.evaluate((element) =>
    window.scrollTo(0, element.getBoundingClientRect().top + 100),
  );
  await expect.poll(lag).toBeCloseTo(40, 0);
  await cover.evaluate((element) =>
    window.scrollBy(0, element.getBoundingClientRect().top + 200),
  );
  await expect.poll(lag).toBeCloseTo(80, 0);
  const title = page.getByRole('heading', { level: 1 });
  const picture = (await coverImage.boundingBox())!;
  expect(picture.y + picture.height).toBeGreaterThan(
    (await title.boundingBox())!.y + 20,
  );
  // Fails if the picture is in front.
  await title.click({ trial: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize(size);
  await cover.hover();
  await cover.getByRole('button', { name: 'Reposition' }).click();
  const handle = cover.getByRole('slider');
  await handle.hover({ position: { x: 300, y: 100 } });
  await page.mouse.down();
  await page.mouse.move(300, 20, { steps: 4 });
  await page.mouse.up();
  await expect(handle).not.toHaveAttribute('aria-valuenow', '50');
  await handle.press('End');
  await cover.getByRole('button', { name: 'Save position' }).click();
  await expect(
    page.getByText('Cover position updated successfully'),
  ).toBeVisible();
  await page.reload();
  await expect(coverImage).toHaveCSS('object-position', '50% 100%');
  await cover.hover();
  await chooseCover('Change cover');
  await page.getByRole('button', { name: 'Replace cover' }).click();
  await expect(coverImage).toHaveCSS('object-position', '50% 50%');
  await cover.hover();
  await cover.getByRole('button', { name: 'Remove cover' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Remove cover' })
    .click();
  await expect(cover).toBeHidden();
  await expect(page.getByRole('button', { name: 'Add cover' })).toBeFocused();

  // It can also have PDFs, which open in the browser's own viewer.
  const pdf = Buffer.from('%PDF-1.7 not much of one');
  const attach = async (name: string, buffer: Buffer) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Add attachments' }).click();
    await (await chooser).setFiles({ name, mimeType: '', buffer });
  };
  await attach('page.html', pdf);
  await expect(page.getByText(/^page.html: Only PDFs/)).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss page.html' }).click();
  await attach('Zoë’s paint.pdf', pdf);
  const attachment = page.getByRole('link', {
    name: 'Open Zoë’s paint.pdf, 1 KB',
  });
  await expect(attachment).toHaveAttribute('target', '_blank');
  const opened = await page.request.get(
    (await attachment.getAttribute('href')) ?? '',
  );
  expect(await opened.body()).toEqual(pdf);
  expect(opened.headers()).toMatchObject({
    'content-type': 'application/pdf',
    'content-disposition':
      "inline; filename*=UTF-8''Zo%C3%AB%E2%80%99s%20paint.pdf",
  });
  const remove = page.getByRole('button', { name: 'Delete Zoë’s paint.pdf' });
  await remove.click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(remove).toBeFocused();
  await remove.click();
  await page.getByRole('button', { name: 'Delete attachment' }).click();
  await expect(attachment).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Add attachments' }),
  ).toBeFocused();

  // The longest note is larger than servers accept by default.
  const longest = '😀'.repeat(100_000);
  const id = page.url().split('/').at(-1);
  const response = await page.request.patch(`/api/notes/${id}`, {
    data: { description: longest },
    headers,
  });
  expect(response.status()).toBe(200);
  // So is the largest image. What follows the picture is ignored.
  const largest = Buffer.concat([png, Buffer.alloc(8 * 1024 * 1024)]);
  const upload = await page.request.put(
    `/api/images/${randomUUID()}?itemType=note&itemId=${id}`,
    {
      multipart: {
        file: {
          name: 'largest.png',
          mimeType: 'image/png',
          buffer: largest.subarray(0, 8 * 1024 * 1024),
        },
      },
      headers,
    },
  );
  expect(upload.status()).toBe(200);
  // And the largest attachment, which arrives whole.
  const largestPdf = Buffer.alloc(20 * 1024 * 1024, pdf);
  const added = await page.request.put(
    `/api/attachments/${randomUUID()}?itemType=note&itemId=${id}`,
    {
      multipart: {
        name: 'largest.pdf',
        file: {
          name: 'largest.pdf',
          mimeType: 'application/pdf',
          buffer: largestPdf,
        },
      },
      headers,
    },
  );
  expect(await added.json()).toMatchObject({ sizeBytes: largestPdf.length });

  // It can now be found by that name. Its text is searched further down.
  const found = await page.request.post('/api/search', {
    data: { text: 'largest' },
    headers,
  });
  expect(await found.json()).toMatchObject({ items: [{ id }], total: 1 });

  // It is on the pages of its project and that project's area.
  for (const [list, name] of [
    ['Projects', 'Kitchen'],
    ['Areas', 'Home'],
  ] as const) {
    await page.getByRole('link', { name: list, exact: true }).click();
    // The page being left has a link with the same name.
    await expect(page.getByRole('heading', { name: list })).toBeVisible();
    await page.getByRole('link', { name: `Open ${name}` }).press('Enter');
    const notes = page.getByRole('region', { name: 'Notes' });
    await expect(
      notes.getByRole('row', { name: /Paint colours/ }),
    ).toBeVisible();
  }
  await page.getByRole('button', { name: 'Archive Paint colours' }).click();
  await expect(page.getByText('No notes in this area.')).toBeVisible();
  await page.getByRole('link', { name: 'Notes' }).click();
  await page
    .getByRole('navigation', { name: 'Notes lists' })
    .getByRole('link', { name: 'Archived' })
    .click();
  await row.getByRole('button', { name: 'Restore Paint colours' }).click();
  await expect(page.getByText('Nothing is archived.')).toBeVisible();

  // Search finds it by a word in its text, and its project by a wrong spelling.
  const addresses: string[] = [];
  const searches: { text: string; isRefresh: boolean }[] = [];
  page.on('request', (request) => {
    addresses.push(request.url());
    if (request.url().endsWith('/api/search')) {
      searches.push(request.postDataJSON() as (typeof searches)[number]);
    }
  });
  await page.request.patch(`/api/notes/${id}`, {
    data: { description: 'Duck egg for the **walls**' },
    headers,
  });
  await page.getByRole('link', { name: 'Search' }).click();
  await expect(page).toHaveTitle('Search');
  const input = page.getByRole('searchbox', { name: 'Search' });
  await expect(input).toBeFocused();
  await page.keyboard.type('walls paint');
  await page.keyboard.press('Enter');
  const results = page.getByRole('list', { name: 'Results' });
  await expect(results.getByRole('link')).toHaveText([
    /Note.*Paint colours.*Kitchen · Home.*Duck egg for the walls/,
  ]);

  await page.getByRole('link', { name: 'Search' }).click();
  await page.keyboard.type('kitchn');
  await page.keyboard.press('Enter');
  await expect(page.getByText('No exact matches.')).toBeVisible();
  await results.getByRole('link', { name: /Project.*Kitchen/ }).click();
  await expect(page).toHaveTitle('Project - Kitchen');

  // Going back returns to each search, and so does reloading.
  await page.goBack();
  await expect(input).toHaveValue('kitchn');
  await expect(results.getByRole('link')).toHaveText([/Kitchen/]);
  await page.goBack();
  await expect(input).toHaveValue('walls paint');
  // Only what was typed counts as a search, and not going back to it.
  await expect.poll(() => searches.length).toBeGreaterThanOrEqual(4);
  const counted = searches.filter(({ isRefresh }) => !isRefresh);
  expect(counted.map(({ text }) => text)).toEqual(['walls paint', 'kitchn']);
  await page.reload();
  await expect(input).toHaveValue('walls paint');
  await expect(results.getByRole('link')).toHaveText([/Paint colours/]);

  // Servers log addresses, so none may have what was searched for.
  expect(addresses.filter((url) => /walls|kitchn/.test(url))).toEqual([]);
});
