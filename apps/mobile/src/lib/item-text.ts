import type { Area, Book, Project, Task } from '@personal-assistant/api-client';
import type { Change } from '@personal-assistant/shared';
import type { QueryClient } from '@tanstack/react-query';
import {
  areasQuery,
  bookQuery,
  projectsQuery,
  taskQuery,
  updateArea,
  updateBook,
  updateProject,
  updateTask,
} from './api';

/** Text belonging to an item, and where it is kept. */
export type ItemText<Item> = {
  id: string;
  /** Words the message about a failure, and says which lists to refresh. */
  change: Change & { property: string };
  /** Emptying it returns to the old text. */
  isRequired: boolean;
  /** Removes spaces around the text. Long text is kept exactly as typed. */
  isTrimmed: boolean;
  save: (text: string) => Promise<Item>;
  /** Puts a saved item where its screen reads it from. */
  store: (queryClient: QueryClient, item: Item) => void;
  /** Reads the text from the same place. */
  find: (queryClient: QueryClient) => string | undefined;
};

export const taskText = (
  id: string,
  property: 'title' | 'description',
): ItemText<Task> => ({
  id,
  change: { verb: 'update', item: 'task', property },
  isRequired: property === 'title',
  isTrimmed: property === 'title',
  save: (text) => updateTask(id, { [property]: text || null }),
  store: (queryClient, task) =>
    queryClient.setQueryData(taskQuery(id).queryKey, task),
  find: (queryClient) => {
    const task = queryClient.getQueryData(taskQuery(id).queryKey);
    return task && (task[property] ?? '');
  },
});

export const bookText = (
  id: string,
  property: 'title' | 'author' | 'description',
): ItemText<Book> => ({
  id,
  change: { verb: 'update', item: 'book', property },
  isRequired: property === 'title',
  isTrimmed: property !== 'description',
  save: (text) => updateBook(id, { [property]: text || null }),
  store: (queryClient, book) =>
    queryClient.setQueryData(bookQuery(id).queryKey, book),
  find: (queryClient) => {
    const book = queryClient.getQueryData(bookQuery(id).queryKey);
    return book && (book[property] ?? '');
  },
});

const replace = <Item extends { id: string }>(
  items: Item[] | undefined,
  saved: Item,
) => items?.map((item) => (item.id === saved.id ? saved : item));

/** The text of a project or area, whose screens read it from the full list. */
const textIn = (
  items: (Project | Area)[] | undefined,
  id: string,
  property: 'name' | 'description',
) => {
  const item = items?.find((candidate) => candidate.id === id);
  return item && (item[property] ?? '');
};

export const projectText = (
  id: string,
  property: 'name' | 'description',
): ItemText<Project> => ({
  id,
  change: { verb: 'update', item: 'project', property },
  isRequired: property === 'name',
  isTrimmed: property === 'name',
  save: (text) => updateProject(id, { [property]: text || null }),
  store: (queryClient, project) =>
    queryClient.setQueryData(projectsQuery.queryKey, (projects) =>
      replace(projects, project),
    ),
  find: (queryClient) =>
    textIn(queryClient.getQueryData(projectsQuery.queryKey), id, property),
});

export const areaText = (
  id: string,
  property: 'name' | 'description',
): ItemText<Area> => ({
  id,
  change: { verb: 'update', item: 'area', property },
  isRequired: property === 'name',
  isTrimmed: property === 'name',
  save: (text) => updateArea(id, { [property]: text || null }),
  store: (queryClient, area) =>
    queryClient.setQueryData(areasQuery.queryKey, (areas) =>
      replace(areas, area),
    ),
  find: (queryClient) =>
    textIn(queryClient.getQueryData(areasQuery.queryKey), id, property),
});
