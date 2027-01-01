import openapi from '../../../api/openapi.json';
import { API_SHAPE, createPersistOptions, savedNames } from './saved-lists';

// The app has no types for Node, which only its tests run in.
const { createHash } = jest.requireActual<{
  createHash: (algorithm: string) => {
    update: (text: string) => { digest: (encoding: 'hex') => string };
  };
}>('node:crypto');

const mockUpdates: { updateId: string | null } = { updateId: null };
jest.mock('expo-updates', () => ({
  get updateId() {
    return mockUpdates.updateId;
  },
}));

it('keeps what another update saved, for starting one without a connection', () => {
  mockUpdates.updateId = 'first';
  const first = createPersistOptions().buster;
  mockUpdates.updateId = 'second';
  expect(createPersistOptions().buster).toBe(first);
});

type Schema = { [key: string]: unknown };
const isSchema = (value: unknown): value is Schema =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// These say nothing about which data a copy holds.
const ignored = [
  'description',
  'example',
  'default',
  'pattern',
  'minimum',
  'maximum',
  'minLength',
  'maxLength',
];

/** The types of everything that the API returns about what is saved. */
function savedTypes(schemas: Schema) {
  const found: Schema = {};
  const simplify = (value: unknown): unknown => {
    // Only lists of schemas, names and choices, whose order means nothing.
    if (Array.isArray(value))
      return value.map((item) => JSON.stringify(simplify(item))).sort();
    if (!isSchema(value)) return value;
    const name = String(value.$ref ?? '').replace('#/components/schemas/', '');
    if (name && !(name in found)) {
      // First, in case it contains itself.
      found[name] = null;
      found[name] = simplify(schemas[name]);
    }
    return fromEntries(
      Object.entries(value)
        .filter(([key]) => !ignored.includes(key))
        .map(([key, child]) => [
          key,
          // Its keys are the names of fields, such as a description.
          key === 'properties' && isSchema(child)
            ? fromEntries(
                Object.entries(child).map(([field, type]) => [
                  field,
                  simplify(type),
                ]),
              )
            : simplify(child),
        ]),
    );
  };
  for (const [path, methods] of Object.entries(openapi.paths)) {
    const isSaved =
      path === '/auth/me' || savedNames.includes(path.split('/')[1] ?? '');
    if (!isSaved || !('get' in methods)) continue;
    const responses: Schema = methods.get.responses;
    simplify(responses['200']);
  }
  return fromEntries(Object.entries(found));
}

/** In order, so that moving something in the API changes nothing. */
const fromEntries = (entries: [string, unknown][]) =>
  Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : 1)));

const hash = (schemas: Schema) =>
  createHash('sha256')
    .update(JSON.stringify(savedTypes(schemas)))
    .digest('hex')
    .slice(0, 12);

it('discards lists from before the API changed what they hold', () => {
  // When this fails, set API_SHAPE to the hash that was received.
  expect(hash(openapi.components.schemas)).toBe(API_SHAPE);
});

it('only counts changes to the data in the lists', () => {
  const { schemas } = openapi.components;
  const { Note, Cover, Weather } = schemas;
  const before = hash(schemas);
  const withNote = (properties: Schema) =>
    hash({
      ...schemas,
      Note: { ...Note, properties: { ...Note.properties, ...properties } },
    });
  expect(withNote({ colour: { type: 'string' } })).not.toBe(before);
  // The name of a field, and not the description of one.
  expect(withNote({ description: { type: 'number' } })).not.toBe(before);
  expect(withNote({ title: { ...Note.properties.title, maxLength: 1 } })).toBe(
    before,
  );
  // A note holds this.
  expect(hash({ ...schemas, Cover: { ...Cover, properties: {} } })).not.toBe(
    before,
  );
  expect(hash({ ...schemas, Weather: { ...Weather, properties: {} } })).toBe(
    before,
  );
});
