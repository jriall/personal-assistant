import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

/** Invented weather: 9 degrees and cloudy at 10:15, with rain from 16:00. */
export const forecast = ({
  now = '10:15',
  code = 3,
  temperature = 9.4,
} = {}) => {
  const hours = Array.from({ length: 48 }, (_, index) => ({
    time: `2027-05-0${index < 24 ? 3 : 4}T${String(index % 24).padStart(2, '0')}:00`,
    // The entry for 17:00 is about the hour before it.
    weather_code: index >= 17 && index <= 20 ? 61 : 3,
  }));
  return {
    current: {
      time: `2027-05-03T${now}`,
      temperature_2m: temperature,
      weather_code: code,
      is_day: 1,
    },
    hourly: {
      time: hours.map(({ time }) => time),
      weather_code: hours.map(({ weather_code }) => weather_code),
    },
  };
};

const sendForecast = (response: ServerResponse) =>
  response
    .writeHead(200, { 'content-type': 'application/json' })
    .end(JSON.stringify(forecast()));

/**
 * A local Open-Meteo, so that tests never use the real one. The web app's
 * browser tests run it too, so it must not use anything else from the API.
 */
export async function startFakeOpenMeteo({
  port = 0,
  host = '127.0.0.1',
} = {}) {
  /** The address of each request, without the server's own. */
  const requests: string[] = [];
  let answer: (response: ServerResponse) => unknown = sendForecast;
  const server = createServer((request, response) => {
    if (request.url === '/') return response.end(); // shows that it is ready
    requests.push(request.url ?? '');
    return answer(response);
  });
  await new Promise<void>((resolve) =>
    server.listen(port, host, () => resolve()),
  );
  return {
    address: `http://localhost:${(server.address() as AddressInfo).port}`,
    requests,
    /** Until the next reset, answers every request like this. */
    answer(run: typeof answer) {
      answer = run;
    },
    reset() {
      requests.length = 0;
      answer = sendForecast;
    },
    stop: () => {
      const stopped = new Promise((resolve) => server.close(resolve));
      server.closeAllConnections();
      return stopped;
    },
  };
}
