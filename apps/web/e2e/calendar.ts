import type { Page } from '@playwright/test';

const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date;
};
/** As YYYY-MM-DD, where these tests run. */
const dateOf = (date: Date) => date.toLocaleDateString('sv');

const none = {
  location: null,
  startsAt: null,
  endsAt: null,
  startsOn: null,
  endsOn: null,
};

/**
 * Answers for the API, which has no calendar in these tests, with an event that
 * lasts all of today and one tomorrow evening.
 */
export const serveCalendar = (page: Page, title: string) =>
  page.route('**/api/calendar', (route) =>
    route.fulfill({
      json: {
        status: 'on',
        events: [
          {
            ...none,
            id: '1',
            title,
            isOwn: true,
            location: '1 Market Hall, High Street',
            startsOn: dateOf(day(0)),
            endsOn: dateOf(day(0)),
          },
          {
            ...none,
            id: '2',
            title: 'Dinner',
            isOwn: false,
            startsAt: new Date(day(1).setHours(19, 0, 0, 0)),
            endsAt: new Date(day(1).setHours(22, 0, 0, 0)),
          },
        ],
      },
    }),
  );
