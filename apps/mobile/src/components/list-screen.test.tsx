import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react-native';
import { AreaListScreen } from '@/components/area-list-screen';
import { BirthdayListScreen } from '@/components/birthday-list-screen';
import { ProjectListScreen } from '@/components/project-list-screen';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 48, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({ useRouter: jest.fn() }));
jest.mock('@/lib/api', () => ({
  birthdaysQuery: { queryKey: ['birthdays'] },
  notificationsQuery: { queryKey: ['notifications'], queryFn: () => [] },
  birthdayPages: () => ({ queryKey: ['birthdays', 'pages'] }),
  areasQuery: { queryKey: ['areas'], queryFn: () => [] },
  areaListQuery: () => ({ queryKey: ['areas'] }),
  areaPages: () => ({ queryKey: ['areas', 'pages'] }),
  projectsQuery: { queryKey: ['projects', 'all'], queryFn: () => [] },
  projectListQuery: () => ({ queryKey: ['projects'] }),
  projectPages: () => ({ queryKey: ['projects', 'pages'] }),
}));
jest.mock('@/hooks/use-paged-list', () => ({
  useSavedList: () => undefined,
  usePagedList: () => ({ data: { items: [], total: 0 }, shownKey: 'active' }),
}));

it.each([
  { item: 'project', Screen: ProjectListScreen },
  { item: 'area', Screen: AreaListScreen },
  { item: 'birthday', Screen: BirthdayListScreen },
])(
  "keeps the $item list and its + button above Android's navigation bar",
  async ({ item, Screen }) => {
    // As in the app. Otherwise a timer would keep the test running.
    const client = new QueryClient({
      defaultOptions: { queries: { gcTime: Infinity } },
    });
    await render(
      <QueryClientProvider client={client}>
        <Screen />
      </QueryClientProvider>,
    );
    const content = within(screen.getByTestId('list-screen'));
    expect(content.getByLabelText(`New ${item}`)).toBeOnTheScreen();
    expect(content.getByTestId(`${item}-list`)).toBeOnTheScreen();
    expect(screen.getByTestId('list-screen')).toHaveStyle({
      paddingBottom: 48,
    });
  },
);
