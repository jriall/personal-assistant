import { serveCalendar } from './calendar';
import { suggestArea } from './area-suggestions';
import { addInboxTasks, signIn, signInElsewhere } from './database';
import { expect, test, type Locator, withCount } from './test';

test.describe('signed in', () => {
  const blocked: string[] = [];

  test.beforeEach(async ({ context, page, baseURL }) => {
    blocked.length = 0;
    page.on('console', (message) => {
      if (/Content Security Policy/i.test(message.text())) {
        blocked.push(message.text());
      }
    });
    await signIn(context, baseURL ?? '');
    await page.goto('/tasks');
  });

  // The browser reports anything of ours that the policy in proxy.ts stops.
  test.afterEach(() => expect(blocked).toEqual([]));

  test('create, edit, archive and restore a task', async ({
    page,
    baseURL,
  }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('Home');
    await expect(page.getByText('Nothing is due today.')).toBeVisible();
    await page.getByRole('link', { name: 'Tasks', exact: true }).click();
    await expect(page).toHaveURL('/tasks?view=next');
    await expect(page).toHaveTitle('Tasks');
    await expect(page.getByText('Nothing to do next.')).toBeVisible();
    await page.goto('/tasks');
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();

    // The installed app's shortcut opens the form once, and not after a reload.
    const dialog = page.getByRole('dialog', { name: 'New task' });
    await page.goto('/tasks?new=true');
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL('/tasks');
    await page.reload();
    const newTask = page.getByRole('button', { name: 'New task' });
    await expect(newTask).toBeVisible();
    await expect(dialog).toBeHidden();

    await page.request.post('/api/areas', {
      data: { name: 'Shopping' },
      headers: { origin: baseURL ?? '' },
    });
    await suggestArea(page, 'Shopping');
    await page.reload();
    await newTask.click();
    await dialog.getByLabel('Title').fill('Buy milk');
    await dialog
      .getByRole('button', { name: 'Use suggested area, Shopping' })
      .click();
    const area = dialog.getByRole('combobox', { name: 'Area' });
    await expect(area).toContainText('Shopping');
    await expect(area).toBeFocused();
    await dialog
      .getByRole('textbox', { name: 'Description' })
      .fill('Two cartons');
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('Task created successfully')).toBeVisible();
    await expect(dialog).toBeHidden();

    const row = page.getByRole('row', { name: /milk/ });
    await expect(
      row.getByRole('img', { name: 'Has a description' }),
    ).toBeVisible();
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
    await expect(page).toHaveURL('/tasks');

    // White space in the row opens the task.
    await row
      .getByRole('cell')
      .first()
      .click({ position: { x: 2, y: 2 } });
    await expect(page).toHaveURL(/\/tasks\/[\w-]{36}$/);
    const title = page.getByRole('heading', { name: 'Buy oat milk' });
    await expect(title).toBeVisible();
    await expect(page).toHaveTitle('Task - Buy oat milk');
    const description = page.getByRole('textbox', { name: 'Description' });
    await expect(description).toHaveText('Two cartons');
    await description.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('[] Barista edition');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await description.getByRole('checkbox').check();
    // Leaving straight away still saves.
    await page.getByRole('link', { name: 'Tasks', exact: true }).click();
    await expect(page).toHaveURL('/tasks?view=next');
    await page.goBack();
    await expect(description.getByRole('checkbox')).toBeChecked();

    // A change from another device appears, and undo does not mix the two.
    await description.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' for coffee');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    const id = new URL(page.url()).pathname.split('/').at(-1);
    await page.request.patch(`/api/tasks/${id}`, {
      data: { description: 'Two cartons\n\n* [x] Barista edition, chilled' },
      headers: { origin: baseURL ?? '' },
    });
    await page.evaluate(() =>
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true })),
    );
    await expect(description).toContainText('chilled');
    await description.click();
    await page.keyboard.press('Control+z');
    await expect(description).not.toContainText('for coffee');

    await page.getByRole('button', { name: 'Archive' }).click();
    await expect(page.getByText('Task archived successfully')).toBeVisible();
    await page.reload();
    await expect(description).toContainText('Two cartons');
    await expect(description).toContainText('Barista edition');
    await expect(description.getByRole('checkbox')).toBeChecked();
    await expect(page).toHaveTitle('Task - Buy oat milk');
    await page.getByRole('button', { name: 'Restore' }).click();
    await expect(page.getByText('Task restored successfully')).toBeVisible();
    await page.goBack();
    await expect(row).toBeVisible();
    await expect(page).toHaveTitle('Tasks');

    // The circle finishes it, and opens it again.
    const done = row.getByRole('checkbox', { name: 'Done: Buy oat milk' });
    await done.click();
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();
    // The latest message is first.
    const undo = page.getByRole('button', { name: 'Undo' }).first();
    await undo.click();
    await expect(done).not.toBeChecked();
    await done.click();
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();
    await page.getByRole('link', { name: 'Completed' }).click();
    await expect(done).toBeChecked();
    await done.click();
    await expect(page.getByText('No completed tasks yet.')).toBeVisible();
    await page.getByRole('link', { name: 'Inbox' }).click();
    await expect(done).not.toBeChecked();

    const archive = row.getByRole('button', { name: 'Archive Buy oat milk' });
    await archive.click();
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();
    await undo.click();
    await expect(row).toBeVisible();
    await archive.click();
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();
    await page.getByRole('link', { name: 'Archived' }).click();
    await expect(row).toBeVisible();
  });

  test('create a task with every field', async ({ page, baseURL }) => {
    const add = async (path: string, data: object) => {
      const headers = { origin: baseURL ?? '' };
      const response = await page.request.post(path, { data, headers });
      return ((await response.json()) as { id: string }).id;
    };
    const areaId = await add('/api/areas', { name: 'Home' });
    await add('/api/projects', { name: 'Kitchen', areaId });
    await page.goto('/tasks?view=scheduled');

    await page.getByRole('button', { name: 'New task' }).click();
    const dialog = page.getByRole('dialog', { name: 'New task' });
    const choose = async (property: string, option: string) => {
      await dialog.getByRole('combobox', { name: property }).click();
      await page.getByRole('option', { name: withCount(option) }).click();
    };
    // Starts with the action of the current tab.
    await expect(
      dialog.getByRole('combobox', { name: 'Action' }),
    ).toContainText('Scheduled');
    await dialog.getByLabel('Title').fill('Fix the tap');
    await choose('Status', 'In progress');
    await choose('Priority', 'High');
    await choose('Project', 'Kitchen');
    const area = dialog.getByRole('combobox', { name: 'Area' });
    await expect(area).toContainText('Home');
    await expect(area).toBeDisabled();

    // A scheduled task needs a due date.
    const create = dialog.getByRole('button', { name: 'Create' });
    await create.click();
    const dueDate = dialog.getByLabel('Due date');
    await expect(dueDate).toBeFocused();
    await expect(
      dialog.getByText('A scheduled task needs a due date'),
    ).toBeVisible();
    await dueDate.click();
    const picker = page.getByRole('dialog', { name: 'Due date' });
    await picker.getByLabel('Date', { exact: true }).fill('3/7/2999');
    // Clicking elsewhere in the form keeps a typed date.
    await dialog.getByRole('heading').click();
    await expect(picker).toBeHidden();
    await expect(dueDate).toHaveText('3 Jul 2999');
    await create.click();

    const row = page.getByRole('row', { name: /Fix the tap/ });
    for (const value of ['In progress', 'High', '3 Jul 2999', 'Kitchen']) {
      await expect(row).toContainText(value);
    }
    await expect(row).toContainText('Home');
  });

  test('create a recurring task, finish it and see the next', async ({
    page,
  }) => {
    const dialog = page.getByRole('dialog', { name: 'New task' });
    const repeat = dialog.getByRole('combobox', { name: 'Repeat' });
    await page.getByRole('button', { name: 'New task' }).click();
    await expect(repeat).toContainText('Doesn’t repeat');
    await page.keyboard.press('Escape');

    // A new task repeats in this tab, but does not have to.
    await page.getByRole('link', { name: 'Recurring' }).click();
    await expect(page.getByText('Nothing is repeating.')).toBeVisible();
    await page.getByRole('button', { name: 'New task' }).click();
    await dialog.getByLabel('Title').fill('Water the plants');
    await repeat.click();
    await page.getByRole('option', { name: 'Doesn’t repeat' }).click();
    await expect(dialog.getByLabel('Action')).toBeVisible();
    await repeat.click();
    await page.getByRole('option', { name: 'Every week' }).click();
    await expect(dialog.getByLabel('Action')).toBeHidden();
    const create = dialog.getByRole('button', { name: 'Create' });
    await create.click();
    await expect(
      dialog.getByText('A repeating task needs a first due date'),
    ).toBeVisible();
    await dialog.getByLabel('First due date').click();
    await page
      .getByRole('dialog', { name: 'First due date' })
      .getByRole('button', { name: 'Today', exact: true })
      .click();
    await expect(dialog.getByText(/^Every week on .+ Next: /)).toBeVisible();
    await create.click();
    await expect(
      page.getByText('Recurring task created successfully'),
    ).toBeVisible();

    const row = page.getByRole('row', { name: /Water the plants/ });
    await expect(row).toContainText('Today');
    // White space in the row opens it.
    await row
      .getByRole('cell')
      .first()
      .click({ position: { x: 2, y: 2 } });
    await expect(page).toHaveTitle('Recurring task - Water the plants');
    await expect(
      page.getByText('Nothing has been finished yet.'),
    ).toBeVisible();

    const upcoming = page.getByRole('link', { name: /Open the task/ });
    await upcoming.click();
    await expect(page).toHaveTitle('Task - Water the plants');
    const finished = page.url();
    const status = page.getByRole('combobox', { name: 'Status' });
    const finish = async () => {
      await status.click();
      await page.getByRole('option', { name: 'Done' }).click();
      await expect(
        page.getByText(/^Next: .+, in 7 days$/).first(),
      ).toBeVisible();
    };
    await finish();
    await page.getByRole('button', { name: 'Undo' }).first().click();
    await expect(status).toContainText('Not started');
    await finish();

    // The next one has replaced it, and it is in the history.
    await page.getByRole('link', { name: /^Every week on/ }).click();
    await expect(upcoming).toContainText('in 7 days');
    const history = page.getByRole('region', { name: 'History' });
    await expect(
      history.getByRole('row', { name: /Water the plants/ }),
    ).toContainText('Done');

    // Stopping does not ask first, because it can be undone.
    const stopHere = page.getByRole('button', { name: 'Stop repeating' });
    await stopHere.click();
    await expect(page.getByText(/^This is the last one/)).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).first().click();
    await expect(stopHere).toBeVisible();
    await upcoming.click();
    await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible();
    expect(page.url()).not.toBe(finished);

    // Archiving it asks whether to stop as well.
    const stop = async () => {
      await page.getByRole('button', { name: 'Archive' }).click();
      await page.getByRole('button', { name: 'Stop repeating' }).click();
      await expect(
        page.getByText('Recurring task stopped successfully').first(),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Restore' })).toBeVisible();
    };
    await stop();
    await page.getByRole('button', { name: 'Undo' }).first().click();
    await expect(
      page.getByText('Recurring task restored successfully').first(),
    ).toBeVisible();
    await expect(status).toContainText('Not started');
    await stop();

    // It moves below the ones that still repeat, and can be restored there.
    await page.getByRole('link', { name: 'Tasks', exact: true }).click();
    await page.getByRole('link', { name: 'Recurring' }).click();
    await expect(page.getByText('Nothing is repeating.')).toBeVisible();
    const stopped = page.getByRole('region', { name: 'Stopped (1)' });
    await expect(row).toHaveCount(1);
    await stopped
      .getByRole('button', { name: 'Restore Water the plants' })
      .click();
    await page
      .getByRole('dialog', { name: 'Restore' })
      .getByRole('button', { name: 'Restore' })
      .click();
    await expect(stopped).toBeHidden();
    await expect(row).toContainText('Scheduled');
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
      await page.getByRole('option', { name: withCount(option) }).click();
    };

    // Nothing in the table moves while its values change.
    const columns = page.getByRole('columnheader');
    const positions = () =>
      columns.evaluateAll((cells) =>
        cells.map((cell) => cell.getBoundingClientRect().x),
      );
    await expect(row).toBeVisible();
    const before = await positions();

    await choose('Priority', 'High');
    await expect(
      page.getByText('Task priority updated successfully'),
    ).toBeVisible();
    await choose('Project', 'Kitchen');
    // The task takes the project's area, which can then not be edited.
    await expect(row.getByRole('cell', { name: 'Home' })).toBeVisible();
    await expect(row.getByRole('combobox', { name: 'Area' })).toHaveCount(0);

    // A scheduled task needs a due date, and cancelling it changes nothing.
    const dueDate = row.getByRole('button', { name: 'Due date' });
    const picker = page.getByRole('dialog', { name: 'Due date of' });
    const action = row.getByRole('combobox', { name: 'Action' });
    const date = picker.getByLabel('Date', { exact: true });
    const cell = await row.getByRole('cell').first().boundingBox();
    const clickAway = () =>
      page.mouse.click((cell?.x ?? 0) + 2, (cell?.y ?? 0) + 2);
    for (const cancel of [
      () => picker.getByRole('button', { name: 'Cancel' }).click(),
      () => page.keyboard.press('Escape'),
      clickAway,
    ]) {
      await choose('Action', 'Scheduled');
      await expect(
        picker.getByText('A scheduled task needs a due date'),
      ).toBeVisible();
      await expect(date).toBeFocused();
      await cancel();
      await expect(picker).toBeHidden();
      await expect(action).toBeFocused();
      await expect(action).toContainText('Inbox');
    }
    await expect(page).toHaveURL('/tasks');
    await expect(dueDate).toHaveText('—');

    await dueDate.click();
    await picker.getByRole('button', { name: 'Today', exact: true }).click();
    await expect(dueDate).toHaveText('Today');
    expect(await positions()).toEqual(before);
    await dueDate.click();
    await picker.getByRole('button', { name: 'Friday, 3 July 2026' }).click();
    await expect(dueDate).toHaveText('Tomorrow');
    // Clicking away closes the calendar, and does not also open the task.
    await dueDate.click();
    await picker.getByRole('button', { name: /next month/i }).click();
    await clickAway();
    await expect(picker).toBeHidden();
    await expect(page).toHaveURL('/tasks');
    await expect(dueDate).toHaveText('Tomorrow');
    await dueDate.click();
    await picker.getByRole('button', { name: 'Clear' }).click();
    await expect(dueDate).toHaveText('—');

    // Choosing a date saves it and the action together.
    await choose('Action', 'Scheduled');
    await date.fill('3/7/2026');
    await date.press('Enter');
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();
    await page.getByRole('link', { name: 'Scheduled' }).click();
    await expect(page).toHaveURL('/tasks?view=scheduled');
    await expect(dueDate).toHaveText('Tomorrow');
    await page.reload();
    await expect(row).toBeVisible();
    await page.goBack();
    await expect(page.getByText('Your inbox is empty.')).toBeVisible();
  });

  test('organise tasks into projects and areas', async ({ page, baseURL }) => {
    await page.getByRole('link', { name: 'Areas' }).click();
    await expect(page.getByText('No areas yet.')).toBeVisible();
    await expect(page).toHaveTitle('Areas');
    await page.getByRole('button', { name: 'New area' }).click();
    await page.getByRole('textbox', { name: 'Name' }).fill('Home');
    await page
      .getByRole('textbox', { name: 'Description' })
      .fill('Where we live');
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('Area created successfully')).toBeVisible();
    const home = page.getByRole('row', { name: /Home/ });
    await expect(
      home.getByRole('img', { name: 'Has a description' }),
    ).toBeVisible();

    await page.getByRole('link', { name: 'Projects' }).click();
    await expect(page.getByText('No projects yet.')).toBeVisible();
    await expect(page).toHaveTitle('Projects');
    await page.getByRole('button', { name: 'New project' }).click();
    const dialog = page.getByRole('dialog', { name: 'New project' });
    await dialog.getByLabel('Name').fill('Kitchen');
    await dialog
      .getByRole('textbox', { name: 'Description' })
      .fill('Oak worktops');
    await dialog.getByRole('combobox', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'In progress' }).click();
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('Project created successfully')).toBeVisible();

    const kitchen = page.getByRole('row', { name: /Kitchen/ });
    await expect(kitchen).toContainText('In progress');
    await expect(
      kitchen.getByRole('img', { name: 'Has a description' }),
    ).toBeVisible();
    const dueDate = kitchen.getByRole('button', { name: 'Due date' });
    await dueDate.click();
    const date = page
      .getByRole('dialog', { name: 'Due date of' })
      .getByLabel('Date', { exact: true });
    await date.fill('1/1/2020');
    await date.press('Enter');
    await expect(dueDate).toContainText('days overdue');

    const filter = async (name: string, option: string) => {
      await page.getByRole('combobox', { name: `Filter by ${name}` }).click();
      await page.getByRole('option', { name: withCount(option) }).click();
      // The status of a project has the same options, so the next step could
      // find one in this list while it is closing.
      await expect(page.getByRole('listbox')).toBeHidden();
    };
    await filter('due date', 'Overdue');
    await filter('status', 'In progress');
    await expect(page).toHaveURL('/projects?due=overdue&status=in_progress');
    await expect(kitchen).toBeVisible();
    // A finished project is never overdue.
    await filter('status', 'All statuses');
    await kitchen.getByRole('combobox', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Done', exact: true }).click();
    await expect(
      page.getByText('Project status updated successfully'),
    ).toBeVisible();
    await expect(
      page.getByText('Nothing matches these filters.'),
    ).toBeVisible();
    await filter('due date', 'Any due date');
    await expect(dueDate).not.toContainText('overdue');
    await expect(page).toHaveURL('/projects');

    await kitchen.getByRole('combobox', { name: 'Area' }).click();
    await page.getByRole('option', { name: 'Home' }).click();
    await expect(
      page.getByText('Project area updated successfully'),
    ).toBeVisible();
    await kitchen
      .getByRole('cell')
      .first()
      .click({ position: { x: 2, y: 2 } });
    await expect(page).toHaveURL(/\/projects\/[\w-]{36}$/);
    // There is nothing to filter, not even a finished task.
    await expect(page.getByText('No tasks in this project.')).toBeVisible();
    await expect(page.getByLabel('Filter by status')).toBeHidden();
    await expect(page).toHaveTitle('Project - Kitchen');

    // A task added here starts in the project.
    await page.getByRole('button', { name: 'New task' }).click();
    await page.getByRole('textbox', { name: 'Title' }).fill('Fix the tap');
    await page.getByRole('button', { name: 'Create' }).click();
    const task = page.getByRole('row', { name: /Fix the tap/ });
    await expect(task).toBeVisible();
    await expect(page.getByLabel('Filter by status')).toBeVisible();
    // The list does not repeat what its page is about.
    await expect(page.getByRole('columnheader', { name: 'Area' })).toBeHidden();
    await expect(
      task.getByRole('img', { name: 'Has a description' }),
    ).toBeHidden();
    await page.getByRole('button', { name: 'Name: Kitchen' }).click();
    await page.getByRole('textbox', { name: 'Name' }).fill('New kitchen');
    await page.keyboard.press('Enter');
    await expect(
      page.getByText('Project name updated successfully'),
    ).toBeVisible();
    await expect(page).toHaveTitle('Project - New kitchen');

    // The description is rich text, which saves by itself.
    const description = page.getByRole('textbox', { name: 'Description' });
    await expect(description).toHaveText('Oak worktops');
    await description.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' and shelves');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    // A change from another device appears.
    const id = new URL(page.url()).pathname.split('/').at(-1);
    await page.request.patch(`/api/projects/${id}`, {
      data: { description: 'Pine worktops' },
      headers: { origin: baseURL ?? '' },
    });
    await page.evaluate(() =>
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true })),
    );
    await expect(description).toHaveText('Pine worktops');

    // An area shows its projects, and the tasks in them.
    await page.getByRole('link', { name: 'Open Home' }).click();
    await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
    await expect(page).toHaveTitle('Area - Home');
    await expect(description).toHaveText('Where we live');
    await description.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' now');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await page.reload();
    await expect(description).toHaveText('Where we live now');
    const projects = page.getByRole('region', { name: 'Projects' });
    await expect(projects.getByRole('row', { name: /kitchen/ })).toBeVisible();
    const tasks = page.getByRole('region', { name: 'Tasks' });
    await expect(task).toContainText('New kitchen');

    // Finished tasks are hidden until their status is chosen.
    const statusFilter = tasks.getByLabel('Filter by status');
    const actionFilter = tasks.getByLabel('Filter by action');
    const toggle = async (filterBy: Locator, options: string[]) => {
      await filterBy.click();
      for (const name of options) {
        await page.getByRole('option', { name, exact: true }).click();
      }
      await page.keyboard.press('Escape');
      await expect(page.getByRole('listbox')).toBeHidden();
    };
    await expect(statusFilter).toContainText('Not started, In progress');
    await expect(actionFilter).toContainText('All actions');
    await task.getByRole('combobox', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Done', exact: true }).click();
    await expect(
      tasks.getByText('No unfinished tasks in this area.'),
    ).toBeVisible();
    await toggle(statusFilter, ['Done']);
    await expect(statusFilter).toContainText('Not started, In progress, Done');
    await expect(task).toBeVisible();
    await toggle(actionFilter, ['Next', 'Waiting']);
    await expect(actionFilter).toContainText('Next, Waiting');
    await expect(
      tasks.getByText('Nothing matches these filters.'),
    ).toBeVisible();
    await toggle(actionFilter, ['Inbox']);
    await expect(task).toBeVisible();
    // Choosing nothing shows everything, and the choices stay in the address.
    await toggle(statusFilter, ['Not started', 'In progress', 'Done']);
    await expect(statusFilter).toContainText('All statuses');
    await page.reload();
    await expect(statusFilter).toContainText('All statuses');
    await expect(actionFilter).toContainText('Inbox, Next, Waiting');
    await expect(task).toBeVisible();

    await page.getByRole('link', { name: 'Projects' }).click();
    await page.getByRole('button', { name: 'Archive New kitchen' }).click();
    await expect(page.getByText('Project archived successfully')).toBeVisible();
    await expect(page.getByText('No projects yet.')).toBeVisible();
    await page.getByRole('link', { name: 'Archived' }).click();
    await page.getByRole('button', { name: 'Restore New kitchen' }).click();
    await expect(page.getByText('Nothing is archived.')).toBeVisible();

    await page.getByRole('link', { name: 'Personal Assistant' }).click();
    await expect(page).toHaveURL('/');
    await expect(page).toHaveTitle('Home');
  });

  test('see and finish what is due on the homepage', async ({
    context,
    page,
    baseURL,
  }) => {
    const add = (data: object) =>
      page.request.post('/api/tasks', {
        data,
        headers: { origin: baseURL ?? '' },
      });
    // Late whatever today is, so that the test does not depend on it.
    await add({
      title: 'Fix the gate',
      action: 'waiting',
      dueDate: '2026-01-01',
    });
    await add({
      title: 'Call the bank',
      action: 'next',
      dueDate: '2026-01-02',
    });
    await add({ title: 'Read a map', action: 'next' });
    await add({ title: 'Sort this' });
    await serveCalendar(page, 'Book fair');
    // The API has no key for Anthropic in these tests.
    const briefing = 'The book fair is on all day, so call the bank first.';
    await page.route('**/api/morning-briefing', (route) =>
      route.fulfill({ json: { text: briefing } }),
    );
    await page.getByRole('link', { name: 'Personal Assistant' }).click();
    await expect(page.getByText(briefing)).toBeVisible();

    const summary = page.getByRole('status').filter({ hasText: 'due today' });
    await expect(summary).toHaveText(
      'Nothing is due today, but two things are late.',
    );

    // The browser has to allow the location before there is any weather.
    await expect(
      page.getByRole('button', { name: 'Show weather' }),
    ).toBeVisible();
    const weather = page.waitForRequest('**/api/weather');
    await context.setGeolocation({ latitude: 48.8567, longitude: 2.3508 });
    await context.grantPermissions(['geolocation']);
    await expect(
      page.getByText('9° and dry, with rain from 4 pm'),
    ).toBeVisible();
    expect((await weather).postDataJSON()).toEqual({
      latitude: 48.9,
      longitude: 2.4,
    });

    const today = page.getByRole('region', { name: 'Today' });
    const due = today.getByRole('list', { name: 'To do' });
    await expect(due.getByRole('listitem')).toHaveText([
      /Fix the gate.*overdue/,
      /Call the bank.*overdue/,
    ]);
    await expect(
      today.getByRole('list', { name: 'Calendar' }).getByRole('listitem'),
    ).toHaveText(['Yours: Book fair1 Market Hall, High StreetAll day']);
    await expect(
      page.getByRole('link', { name: '1 in the inbox' }),
    ).toBeVisible();
    await due.getByRole('checkbox', { name: 'Done: Fix the gate' }).click();
    await expect(due.getByRole('listitem')).toHaveText([/Call the bank/]);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(due.getByRole('listitem')).toHaveCount(2);

    // Moving one to tomorrow puts it in what is coming up.
    await due
      .getByRole('button', { name: 'Move to tomorrow: Fix the gate' })
      .click();
    const comingUp = page.getByRole('region', { name: 'Coming up' });
    await expect(comingUp).toContainText(
      /Tomorrow.*Shared: Dinner.*19:00.*Fix the gate/,
    );
    // The ship is above it, and beside the greeting instead of moving it down.
    const [ship, greeting, below] = await Promise.all(
      [
        page.locator('video'),
        page.getByRole('heading', { level: 1 }),
        comingUp,
      ].map((part) => part.boundingBox()),
    );
    if (!ship || !greeting || !below) {
      throw new Error('The homepage is incomplete');
    }
    expect(ship.x).toBeGreaterThanOrEqual(below.x);
    expect(ship.y).toBeLessThan(greeting.y);
    expect(ship.y).toBeLessThan(below.y);
    await expect(due.getByRole('listitem')).toHaveText([/Call the bank/]);
    // It can be finished early there.
    const early = comingUp.getByRole('checkbox', {
      name: 'Done: Fix the gate',
    });
    await early.click();
    await expect(early).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).first().click();
    await expect(early).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).first().click();
    await expect(comingUp).not.toContainText('Fix the gate');
    await due.getByRole('checkbox', { name: 'Done: Fix the gate' }).click();
    await expect(due.getByRole('listitem')).toHaveText([/Call the bank/]);
    await due.getByRole('checkbox', { name: 'Done: Call the bank' }).click();
    const done = today.getByRole('list', { name: 'Done today' });
    await expect(done.getByRole('listitem')).toHaveText([
      'Call the bank',
      'Fix the gate',
    ]);
    await expect(
      page.getByText('That’s everything for today. You finished two things.'),
    ).toBeVisible();
    await done.getByRole('checkbox', { name: 'Done: Call the bank' }).click();

    await due.getByRole('link', { name: /Call the bank/ }).click();
    await expect(page).toHaveTitle('Task - Call the bank');
    await page.goBack();
    await page.getByRole('link', { name: '1 more to do next' }).click();
    await expect(page).toHaveURL('/tasks?view=next');
  });

  test('filter and sort tasks', async ({ page, baseURL }) => {
    const add = async (path: string, data: object) => {
      const headers = { origin: baseURL ?? '' };
      const response = await page.request.post(path, { data, headers });
      return ((await response.json()) as { id: string }).id;
    };
    const areaId = await add('/api/areas', { name: 'Home' });
    const projectId = await add('/api/projects', { name: 'Kitchen', areaId });
    await add('/api/tasks', { title: 'Cook', projectId, priority: 'low' });
    await add('/api/tasks', { title: 'Arrange', areaId, priority: 'high' });
    await add('/api/tasks', { title: 'Browse' });
    await page.reload();

    const titles = page.getByRole('button', { name: /^Title: / });
    const priority = page.getByRole('columnheader', { name: 'Priority' });
    await expect(titles).toHaveText(['Browse', 'Arrange', 'Cook']);
    await expect(page.getByText('3 tasks', { exact: true })).toBeVisible();
    await priority.getByRole('button').click();
    await expect(titles).toHaveText(['Arrange', 'Cook', 'Browse']);
    await expect(priority).toHaveAttribute('aria-sort', 'ascending');
    await priority.getByRole('button').click();
    // Tasks without a priority stay at the end.
    await expect(titles).toHaveText(['Cook', 'Arrange', 'Browse']);
    await expect(page).toHaveURL('/tasks?sort=priority&direction=desc');
    await page.reload();
    await expect(titles).toHaveText(['Cook', 'Arrange', 'Browse']);
    await expect(priority).toHaveAttribute('aria-sort', 'descending');
    // A tab opens in its own order, and going back restores the sort.
    await page.getByRole('link', { name: 'Next' }).click();
    await expect(page).toHaveURL('/tasks?view=next');
    await page.goBack();
    await expect(titles).toHaveText(['Cook', 'Arrange', 'Browse']);
    await priority.getByRole('button').click();
    await expect(page).toHaveURL('/tasks');
    await expect(titles).toHaveText(['Browse', 'Arrange', 'Cook']);
    await priority.getByRole('button').click();

    const filter = async (name: string, option: string) => {
      await page.getByRole('combobox', { name: `Filter by ${name}` }).click();
      await page.getByRole('option', { name: withCount(option) }).click();
    };
    // An area includes the tasks in its projects.
    await filter('area', 'Home');
    await expect(page).toHaveURL(`/tasks?sort=priority&area=${areaId}`);
    await expect(titles).toHaveText(['Arrange', 'Cook']);
    // The counts allow for the area.
    await page.getByRole('combobox', { name: 'Filter by project' }).click();
    await expect(page.getByRole('option')).toHaveText([
      'All projects(2)',
      'Kitchen(1)',
    ]);
    await page.keyboard.press('Escape');
    await filter('project', 'Kitchen');
    await expect(titles).toHaveText(['Cook']);
    await expect(page.getByText('1 task', { exact: true })).toBeVisible();
    await page.reload();
    await expect(titles).toHaveText(['Cook']);
    await page.getByRole('link', { name: 'Next' }).click();
    await expect(
      page.getByText('Nothing matches these filters.'),
    ).toBeVisible();

    // A new task starts in the project being filtered by.
    await page.getByRole('button', { name: 'New task' }).click();
    await page.getByRole('textbox', { name: 'Title' }).fill('Bake');
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(titles).toHaveText(['Bake']);

    await page.goBack();
    await expect(titles).toHaveText(['Cook']);
    await filter('project', 'All projects');
    await expect(titles).toHaveText(['Arrange', 'Cook']);

    // The link in the top bar always opens Next, without filters.
    const tasksLink = page.getByRole('link', { name: 'Tasks', exact: true });
    await tasksLink.click();
    await expect(page).toHaveURL('/tasks?view=next');
    await expect(titles).toHaveText(['Bake']);
    await expect(tasksLink).toHaveAttribute('aria-current', 'page');

    // Long lists load 25 at a time, but the count is always of them all.
    await addInboxTasks(52);
    await page.getByRole('link', { name: 'Inbox' }).click();
    const total = page.getByText('55 tasks', { exact: true });
    const loadMore = page.getByRole('button', { name: 'Load More' });
    await expect(titles).toHaveCount(25);
    await expect(total).toBeVisible();
    await page.route('**/api/tasks?*offset=25*', (route) => route.abort());
    await loadMore.click();
    await expect(page.getByText('Could not load more tasks')).toBeVisible({
      timeout: 15_000,
    });
    await expect(titles).toHaveCount(25);
    await page.unroute('**/api/tasks?*offset=25*');
    await loadMore.click();
    await expect(titles).toHaveCount(50);
    await expect(total).toBeVisible();
    await expect(loadMore).toBeFocused();
    await loadMore.click();
    await expect(titles).toHaveCount(55);
    await expect(total).toBeVisible();
    await expect(loadMore).toBeHidden();
    // Rows slide when a change moves them, but not when the order is new.
    const slides = await page.evaluateHandle(() => {
      const rows: Element[] = [];
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...options) {
        if (this instanceof HTMLTableRowElement) rows.push(this);
        return animate.apply(this, options);
      };
      return rows;
    });
    const slideCount = () => slides.evaluate((rows) => rows.length);
    // A change keeps everything that was loaded.
    await page
      .getByRole('button', { name: 'Archive Task 7', exact: true })
      .click();
    await expect(page.getByText('54 tasks', { exact: true })).toBeVisible();
    await expect(titles).toHaveCount(54);
    const slid = await slideCount();
    expect(slid).toBeGreaterThan(0);
    // Another order starts from the top again.
    await page
      .getByRole('columnheader', { name: 'Title' })
      .getByRole('button')
      .click();
    await expect(titles).toHaveCount(25);
    await expect(titles.first()).toHaveText('Arrange');
    expect(await slideCount()).toBe(slid);
  });

  test('works with only a keyboard', async ({ page }) => {
    const { keyboard } = page;
    await page.getByRole('button', { name: 'New task' }).focus();
    await keyboard.press('Enter');
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused();
    await keyboard.type('Call the bank');
    await keyboard.press('Enter');
    const title = page.getByRole('button', { name: 'Title: Call the bank' });
    await expect(title).toBeVisible();
    await expect(page.getByRole('button', { name: 'New task' })).toBeFocused();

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

    // A date can be typed, or chosen in the calendar with the arrow keys.
    const dueDate = page.getByRole('button', { name: 'Due date of' });
    const picker = page.getByRole('dialog', { name: 'Due date of' });
    const date = picker.getByLabel('Date', { exact: true });
    await tabTo(dueDate);
    await keyboard.press('Enter');
    await expect(date).toBeFocused();
    await keyboard.type('3 Jul');
    await keyboard.press('Enter');
    await expect(picker.getByRole('alert')).toBeVisible();
    await keyboard.type(' 2026');
    await keyboard.press('Enter');
    await expect(dueDate).toHaveAccessibleName(/3 Jul 2026/);
    await expect(dueDate).toBeFocused();
    await keyboard.press('Enter');
    await tabTo(picker.getByRole('button', { name: 'Friday, 3 July 2026' }));
    await keyboard.press('ArrowRight');
    await expect(
      picker.getByRole('button', { name: 'Saturday, 4 July 2026' }),
    ).toBeFocused();
    await keyboard.press('Enter');
    await expect(dueDate).toHaveAccessibleName(/4 Jul 2026/);
    await expect(dueDate).toBeFocused();
    await keyboard.press('Enter');
    await keyboard.type('5 Jul 2026');
    await keyboard.press('Escape');
    await expect(picker).toBeHidden();
    await expect(dueDate).toHaveAccessibleName(/4 Jul 2026/);
    await expect(dueDate).toBeFocused();

    const open = page.getByRole('link', { name: 'Open Call the bank today' });
    await tabTo(open);
    await expect(open).toBeInViewport();
    await keyboard.press('Enter');
    await expect(page).toHaveURL(/\/tasks\/[\w-]{36}$/);

    const archive = page.getByRole('button', { name: 'Archive' });
    await expect(archive).toBeVisible();
    await tabTo(archive);
    await keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Restore' })).toBeFocused();
  });

  test('sign out another device, then this one', async ({ page }) => {
    await signInElsewhere('Lost phone');
    const account = page.getByRole('button', { name: 'Account' });
    await account.click();
    await page.getByRole('menuitem', { name: 'Devices' }).click();
    await expect(page.getByText('This device')).toBeVisible();
    await expect(page.getByText('Test Owner')).toBeVisible();
    await expect(page.getByText('owner@example.com')).toBeVisible();
    const phone = page.getByRole('row', { name: 'Lost phone' });
    await phone.getByRole('button', { name: 'Sign out Lost phone' }).click();
    await expect(
      page.getByText('Device signed out successfully'),
    ).toBeVisible();
    await expect(phone).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Devices' })).toBeFocused();

    await account.click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL('/sign-in');
    await page.goto('/');
    await expect(page).toHaveURL('/sign-in');
  });
});

test('asks for sign-in without a session', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL('/sign-in');
  await expect(page).toHaveTitle('Personal Assistant');
  await expect(
    page.getByRole('link', { name: 'Sign in with Google' }),
  ).toHaveAttribute('href', '/api/auth/google');

  // A script that got into the page must not run.
  await page.evaluate(() => {
    const image = document.createElement('div');
    image.innerHTML = '<img src="data:," onerror="document.title = \'Run\'">';
    const script = document.createElement('script');
    script.textContent = "document.title = 'Run'";
    document.body.append(image, script);
    return new Promise((resolve) => setTimeout(resolve, 200));
  });
  await expect(page).toHaveTitle('Personal Assistant');
});
