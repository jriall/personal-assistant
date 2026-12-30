import { toStorageSource } from './storage-source';

it('leaves links to Cloud Storage as they are', () => {
  const uri = 'https://storage.googleapis.com/images/a/image.webp?signature=1';
  expect(toStorageSource(uri, 'https://api.example.com')).toEqual({ uri });
});

it('finds local storage on the computer that runs the API', () => {
  expect(
    toStorageSource(
      'http://localhost:4443/images/a/image.webp?signature=1',
      'http://192.168.1.20:3001',
    ),
  ).toEqual({
    uri: 'http://192.168.1.20:4443/images/a/image.webp?signature=1',
    headers: { Host: 'localhost:4443' },
  });
});
