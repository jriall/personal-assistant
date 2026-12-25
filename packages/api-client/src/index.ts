import createClient, { type ClientOptions } from 'openapi-fetch';
import type { components, paths } from './generated/schema';

export type Task = components['schemas']['Task'];
export type ApiError = components['schemas']['ApiError'];

/**
 * Creates a client for the API. Browsers send their session cookie
 * automatically; other clients pass an `Authorization` header.
 */
export const createApiClient = (options: ClientOptions) =>
  createClient<paths>(options);
