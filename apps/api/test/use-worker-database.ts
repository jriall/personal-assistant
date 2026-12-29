import { testDatabaseUrl } from './database.js';

// Runs before each test file is loaded, so before anything reads the address.
process.env.DATABASE_URL = testDatabaseUrl(Number(process.env.VITEST_POOL_ID));
