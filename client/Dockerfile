# Build from the repo root: docker compose build web
# Pages come from the server at request time; the image holds the built client only.
FROM node:24-alpine AS build
RUN npm install -g pnpm@11.8.0
ENV CI=true
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY client/package.json client/
COPY packages/runtime/package.json packages/runtime/
COPY packages/judge/package.json packages/judge/
RUN pnpm install --frozen-lockfile --filter "client..."
COPY packages packages
COPY client client
# Where the client reaches the server: the /api rewrite is fixed at build time, pages read it at run time.
ARG SERVER_URL=http://server:3001
ENV SERVER_URL=$SERVER_URL NEXT_OUTPUT=standalone
RUN pnpm --filter client build

FROM node:24-alpine
ARG SERVER_URL=http://server:3001
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 SERVER_URL=$SERVER_URL
WORKDIR /app
COPY --from=build /repo/client/.next/standalone ./
COPY --from=build /repo/client/.next/static client/.next/static
COPY --from=build /repo/client/public client/public
USER node
EXPOSE 3000
CMD ["node", "client/server.js"]
