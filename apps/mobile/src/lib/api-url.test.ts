import { getApiUrl } from './api-url';

it('uses the configured address', () => {
  expect(getApiUrl('https://api.example.com', '192.0.2.1:8081')).toBe(
    'https://api.example.com',
  );
});

it('refuses a configured address that is not encrypted', () => {
  expect(() => getApiUrl('http://api.example.com', undefined)).toThrow('https');
});

it('finds the local API on the computer running the development server', () => {
  expect(getApiUrl(undefined, '192.0.2.1:8081')).toBe('http://192.0.2.1:3001');
});

it('fails when there is no address to use', () => {
  expect(() => getApiUrl(undefined, undefined)).toThrow('is not set');
});
