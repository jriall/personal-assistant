/** What an app can be allowed to do, by the scope that it asks for. */
export const Permission = {
  readTasks: 'tasks:read',
  createTasks: 'tasks:create',
  updateTasks: 'tasks:update',
  addToTaskDescriptions: 'tasks:add_to_descriptions',
  readProjects: 'projects:read',
  readAreas: 'areas:read',
  readNotes: 'notes:read',
  createNotes: 'notes:create',
  readBooks: 'books:read',
  createBooks: 'books:create',
  updateBookStatus: 'books:update_status',
  readBirthdays: 'birthdays:read',
  createBirthdays: 'birthdays:create',
  updateBirthdays: 'birthdays:update',
} as const;
export type Permission = (typeof Permission)[keyof typeof Permission];

export const PERMISSIONS = Object.values(Permission);

/** The ones that a list of scopes includes. Others are left out. */
export function toPermissions(scope: unknown): Permission[] {
  const scopes = typeof scope === 'string' ? scope.split(' ') : [];
  return PERMISSIONS.filter((permission) => scopes.includes(permission));
}
