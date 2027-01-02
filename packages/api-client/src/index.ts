import createClient, { type ClientOptions } from 'openapi-fetch';
import type { components, paths } from './generated/schema';

export type CurrentUser = components['schemas']['CurrentUser'];
export type Task = components['schemas']['Task'];
export type CreateTask = components['schemas']['CreateTask'];
export type UpdateTask = components['schemas']['UpdateTask'];
export type TaskAction = components['schemas']['TaskAction'];
export type TaskStatus = components['schemas']['TaskStatus'];
export type TaskView = components['schemas']['TaskView'];
export type TaskSort = components['schemas']['TaskSort'];
export type Schedule = components['schemas']['Schedule'];
export type UpdateSchedule = components['schemas']['UpdateSchedule'];
export type RecurringTask = components['schemas']['RecurringTask'];
export type CreateRecurringTask = components['schemas']['CreateRecurringTask'];
export type UpdateRecurringTask = components['schemas']['UpdateRecurringTask'];
export type ListRecurringTasks = NonNullable<
  paths['/recurring-tasks']['get']['parameters']['query']
>;
export type PreviewDates = NonNullable<
  paths['/recurring-tasks/dates']['get']['parameters']['query']
>;
export type ProjectDue = components['schemas']['ProjectDue'];
export type ProjectSort = components['schemas']['ProjectSort'];
export type AreaSort = components['schemas']['AreaSort'];
export type ListTasks = NonNullable<
  paths['/tasks']['get']['parameters']['query']
>;
export type ListProjects = NonNullable<
  paths['/projects']['get']['parameters']['query']
>;
export type ListAreas = NonNullable<
  paths['/areas']['get']['parameters']['query']
>;
export type Project = components['schemas']['Project'];
export type CreateProject = components['schemas']['CreateProject'];
export type UpdateProject = components['schemas']['UpdateProject'];
export type Area = components['schemas']['Area'];
export type CreateArea = components['schemas']['CreateArea'];
export type UpdateArea = components['schemas']['UpdateArea'];
export type Book = components['schemas']['Book'];
export type CreateBook = components['schemas']['CreateBook'];
export type UpdateBook = components['schemas']['UpdateBook'];
export type BookView = components['schemas']['BookView'];
export type BookSort = components['schemas']['BookSort'];
export type ListBooks = NonNullable<
  paths['/books']['get']['parameters']['query']
>;
export type Note = components['schemas']['Note'];
export type CreateNote = components['schemas']['CreateNote'];
export type UpdateNote = components['schemas']['UpdateNote'];
export type NoteSort = components['schemas']['NoteSort'];
export type ListNotes = NonNullable<
  paths['/notes']['get']['parameters']['query']
>;
export type PlantaConnection = components['schemas']['PlantaConnection'];
export type PushTest = components['schemas']['PushTest'];
export type Birthday = components['schemas']['Birthday'];
export type CreateBirthday = components['schemas']['CreateBirthday'];
export type UpdateBirthday = components['schemas']['UpdateBirthday'];
export type BirthdaySort = components['schemas']['BirthdaySort'];
export type ListBirthdays = NonNullable<
  paths['/birthdays']['get']['parameters']['query']
>;
export type Habit = components['schemas']['Habit'];
export type HabitPeriod = components['schemas']['HabitPeriod'];
export type CreateHabit = components['schemas']['CreateHabit'];
export type UpdateHabit = components['schemas']['UpdateHabit'];
export type ListHabits = NonNullable<
  paths['/habits']['get']['parameters']['query']
>;
export type HabitProgress = components['schemas']['HabitProgress'];
export type HabitResult = components['schemas']['HabitResult'];
export type HabitDay = components['schemas']['HabitDay'];
export type HabitDays = components['schemas']['HabitDays'];
export type HabitSpan = components['schemas']['HabitSpan'];
export type HabitConsistency = components['schemas']['HabitConsistency'];
export type HabitsHistory = components['schemas']['HabitsHistory'];
export type HabitDaysRange = NonNullable<
  paths['/habits/days']['get']['parameters']['query']
>;
export type FilterCounts = components['schemas']['FilterCounts'];
export type TaskCounts = components['schemas']['TaskCounts'];
export type CountTasks = NonNullable<
  paths['/tasks/counts']['get']['parameters']['query']
>;
export type ProjectCounts = components['schemas']['ProjectCounts'];
export type CountProjects = NonNullable<
  paths['/projects/counts']['get']['parameters']['query']
>;
export type BookCounts = components['schemas']['BookCounts'];
export type CountBooks = NonNullable<
  paths['/books/counts']['get']['parameters']['query']
>;
export type NoteCounts = components['schemas']['NoteCounts'];
export type CountNotes = NonNullable<
  paths['/notes/counts']['get']['parameters']['query']
>;
export type Notification = components['schemas']['Notification'];
export type Calendar = components['schemas']['Calendar'];
export type CalendarEvent = components['schemas']['CalendarEvent'];
export type Attachment = components['schemas']['Attachment'];
export type Cover = components['schemas']['Cover'];
export type CoverItemType = components['schemas']['CoverItemType'];
export type SmallCoverLinks = components['schemas']['SmallCoverLinks'];
export type BookMatch = components['schemas']['BookMatch'];
export type CoverChoices = components['schemas']['CoverChoices'];
export type ChooseCover = components['schemas']['ChooseCover'];
export type CoverLink = components['schemas']['CoverLink'];
export type Image = components['schemas']['Image'];
export type UploadItemType = components['schemas']['UploadItemType'];
export type ImageLinks = components['schemas']['ImageLinks'];
export type SearchResult = components['schemas']['SearchResult'];
export type SearchResults = components['schemas']['SearchResults'];
export type SearchResultType = components['schemas']['SearchResultType'];
export type Search = components['schemas']['Search'];
export type AreaSuggestion = components['schemas']['AreaSuggestion'];
export type SuggestArea = components['schemas']['SuggestArea'];
export type Weather = components['schemas']['Weather'];
export type WeatherCondition = components['schemas']['WeatherCondition'];
export type WeatherLocation = components['schemas']['WeatherLocation'];
export type ItemView = components['schemas']['ItemView'];
export type ConnectionRequest = components['schemas']['ConnectionRequest'];
export type Session = components['schemas']['Session'];
export type ApiError = components['schemas']['ApiError'];

/**
 * Creates a client for the API. Browsers send their session cookie
 * automatically; other clients pass an `Authorization` header. Each request
 * says which time zone the device is in, for the history of events and the
 * morning briefing.
 */
export function createApiClient(options: ClientOptions) {
  const client = createClient<paths>(options);
  client.use({
    onRequest({ request }) {
      // Read each time, because the device can move while the app is open.
      const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();
      if (timeZone) request.headers.set('Time-Zone', timeZone);
    },
  });
  return client;
}
