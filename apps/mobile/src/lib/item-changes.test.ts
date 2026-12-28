import { valuesBeforeMove } from './item-changes';

// Loads native code for signing in.
jest.mock('./api', () => ({}));

const inArea = { projectId: null, areaId: 'garden' };
const inProject = { projectId: 'house', areaId: 'home' };

it.each([
  {
    name: 'an area lost by moving into a project',
    item: inArea,
    changes: { projectId: 'house' },
    expected: inArea,
  },
  {
    // The API refuses an area for something in a project.
    name: 'only the project of something that was in one',
    item: inProject,
    changes: { projectId: null },
    expected: { projectId: 'house' },
  },
  {
    name: 'only the area when that is what changed',
    item: inArea,
    changes: { areaId: 'home' },
    expected: { areaId: 'garden' },
  },
])('returns $name', ({ item, changes, expected }) => {
  expect(
    valuesBeforeMove<typeof item | typeof inProject>(item, changes),
  ).toEqual(expected);
});
