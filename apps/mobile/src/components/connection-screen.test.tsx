import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { currentUserQuery } from '@/lib/api';
import { ConnectionScreen } from './connection-screen';

jest.mock('@/lib/api', () => ({
  currentUserQuery: {
    queryKey: ['current-user'],
    queryFn: jest.fn(),
    retry: false,
  },
}));
const getCurrentUser = currentUserQuery.queryFn as jest.Mock;
const user = { id: '1', email: 'owner@example.com' };

const renderScreen = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } })}
    >
      <ConnectionScreen />
    </QueryClientProvider>,
  );

it('says when the API is reached', async () => {
  getCurrentUser.mockResolvedValue(user);
  await renderScreen();
  expect(await screen.findByText('Connected to the API.')).toBeOnTheScreen();
});

it('says when the API cannot be reached, and can try again', async () => {
  getCurrentUser.mockRejectedValueOnce(new Error('Network request failed'));
  await renderScreen();
  expect(await screen.findByText("Can't reach the API.")).toBeOnTheScreen();

  getCurrentUser.mockResolvedValue(user);
  await fireEvent.press(screen.getByRole('button', { name: 'Check again' }));
  expect(await screen.findByText('Connected to the API.')).toBeOnTheScreen();
});
