import createClient, { type ClientOptions } from 'openapi-fetch';
import type { components, paths } from './generated/schema';

export type Task = components['schemas']['Task'];
export type CreateTask = components['schemas']['CreateTask'];
export type UpdateTask = components['schemas']['UpdateTask'];
export type TaskView = components['schemas']['TaskView'];
export type Project = components['schemas']['Project'];
export type CreateProject = components['schemas']['CreateProject'];
export type UpdateProject = components['schemas']['UpdateProject'];
export type Area = components['schemas']['Area'];
export type CreateArea = components['schemas']['CreateArea'];
export type UpdateArea = components['schemas']['UpdateArea'];
export type ApiError = components['schemas']['ApiError'];

/**
 * Creates a client for the API. Browsers send their session cookie
 * automatically; other clients pass an `Authorization` header.
 */
export const createApiClient = (options: ClientOptions) =>
  createClient<paths>(options);
