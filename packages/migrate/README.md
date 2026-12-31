# Migration image

**This package is in use: releases depend on it.** It has no code, only a `package.json` that lists Prisma.

The `migrate` target of the [Dockerfile](../../Dockerfile) installs it to build the image that applies database migrations. Each release runs that image, as a Cloud Run job, before the new version of the API goes live.

It is separate from `apps/api` so that the image holds only Prisma and the migrations, without the API's other packages.

The migrations are in `apps/api/prisma/migrations`. To create or apply them during development, see [docs/development.md](../../docs/development.md). The image is described in [docs/deployment.md](../../docs/deployment.md#production-images).
