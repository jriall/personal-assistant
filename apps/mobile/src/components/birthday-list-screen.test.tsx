import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react-native';
import { BirthdayListScreen } from '@/components/birthday-list-screen';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 48, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({ useRouter: jest.fn() }));
jest.mock('@/lib/api', () => ({
  birthdaysQuery: { queryKey: ['birthdays'] },
  notificationsQuery: { queryKey: ['notifications'], queryFn: () => [] },
  birthdayPages: () => ({ queryKey: ['birthdays', 'pages'] }),
}));
jest.mock('@/hooks/use-paged-list', () => ({
  useSavedList: () => undefined,
  usePagedList: () => ({ data: { items: [], total: 0 }, shownKey: 'active' }),
}));

it("keeps the list and the + button above Android's navigation bar", async () => {
  // As in the app. Otherwise a timer would keep the test running.
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <BirthdayListScreen />
    </QueryClientProvider>,
  );
  const content = within(screen.getByTestId('birthday-screen'));
  expect(content.getByLabelText('New birthday')).toBeOnTheScreen();
  expect(content.getByTestId('birthday-list')).toBeOnTheScreen();
  expect(screen.getByTestId('birthday-screen')).toHaveStyle({
    paddingBottom: 48,
  });
});
