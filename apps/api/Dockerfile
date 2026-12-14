# Build from the repo root: docker compose build api
# The image keeps the repo layout: workspace packages ship TypeScript sources, and Node strips types only outside
# node_modules, so they stay symlinked from packages/ (ADR-006, ADR-007). Course content is judged from content/.
FROM node:24-alpine AS build
RUN npm install -g pnpm@11.8.0
# Non-interactive: lets the --prod reinstall below purge dev dependencies without asking.
ENV CI=true
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/runtime/package.json packages/runtime/
COPY packages/judge/package.json packages/judge/
COPY packages/content/package.json packages/content/
RUN pnpm install --frozen-lockfile --filter "api..."
COPY packages packages
COPY apps/api apps/api
RUN pnpm --filter api build && pnpm install --frozen-lockfile --prod --filter "api..."

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=build /repo .
COPY content content
USER node
EXPOSE 3001
CMD ["node", "apps/api/dist/main.js"]
