/**
 * Where the app gets its data.
 *  - "mock": built-in dummy data, no backend needed (default for now).
 *  - "api":  the Fastify API in /server.
 * A "supabase" option will be added when that backend is connected; the pages
 * only talk to lib/services, so nothing else has to change.
 */
export type DataSource = 'mock' | 'api';

export const DATA_SOURCE: DataSource = import.meta.env.VITE_DATA_SOURCE === 'api' ? 'api' : 'mock';
export const USE_MOCK = DATA_SOURCE === 'mock';

export const APP_NAME = 'Hotel Management System';
export const APP_SHORT = 'HMS';

/** Simulated network delay for dummy data, so loading states are visible. */
export const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));
