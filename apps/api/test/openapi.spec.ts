import { Test } from '@nestjs/testing';
import { expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { createOpenApiDocument } from '../src/openapi.js';

// Run `pnpm --filter @personal-assistant/api openapi` to update the file after changing the API.
it('matches the committed OpenAPI spec', async () => {
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = module.createNestApplication({ logger: false });
  await app.init();
  const document = JSON.stringify(createOpenApiDocument(app), null, 2);
  await app.close();
  await expect(`${document}\n`).toMatchFileSnapshot('../openapi.json');
});
