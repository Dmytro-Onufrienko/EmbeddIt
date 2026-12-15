# Build from the repo root: docker compose build web
# Pages are built ahead of time from content/, so the image needs the packages and content only while building.
FROM node:24-alpine AS build
RUN npm install -g pnpm@11.8.0
ENV CI=true
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/runtime/package.json packages/runtime/
COPY packages/judge/package.json packages/judge/
COPY packages/content/package.json packages/content/
RUN pnpm install --frozen-lockfile --filter "web..."
COPY packages packages
COPY content content
COPY apps/web apps/web
# Where the browser sends Submit; inlined into the client bundle at build time.
ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL NEXT_OUTPUT=standalone
RUN pnpm --filter web build

FROM node:24-alpine
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static apps/web/.next/static
COPY --from=build /repo/apps/web/public apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
