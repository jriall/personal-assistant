/** The screen of each kind of item, by the name that the API gives it. */
export const itemScreens = {
  task: '/tasks/[id]',
  recurring_task: '/recurring-tasks/[id]',
  project: '/projects/[id]',
  area: '/areas/[id]',
  book: '/books/[id]',
  note: '/notes/[id]',
  birthday: '/birthdays/[id]',
} as const;

type Screen = (typeof itemScreens)[keyof typeof itemScreens];

/**
 * Undefined for a kind added to the API after this app was built, which has no
 * screen to open.
 */
export const findScreen = (type: string): Screen | undefined =>
  (itemScreens as Partial<Record<string, Screen>>)[type];
