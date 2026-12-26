import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { checkHealth } from '@/lib/api';
import { ConnectionScreen } from './connection-screen';

jest.mock('@/lib/api', () => ({ checkHealth: jest.fn() }));
const health = jest.mocked(checkHealth);

const renderScreen = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } })}
    >
      <ConnectionScreen />
    </QueryClientProvider>,
  );

it('says when the API is reached', async () => {
  health.mockResolvedValue({ status: 'ok' });
  await renderScreen();
  expect(await screen.findByText('Connected to the API.')).toBeOnTheScreen();
});

it('says when the API cannot be reached, and can try again', async () => {
  health.mockRejectedValueOnce(new Error('Network request failed'));
  await renderScreen();
  expect(await screen.findByText("Can't reach the API.")).toBeOnTheScreen();

  health.mockResolvedValue({ status: 'ok' });
  await fireEvent.press(screen.getByRole('button', { name: 'Check again' }));
  expect(await screen.findByText('Connected to the API.')).toBeOnTheScreen();
});
