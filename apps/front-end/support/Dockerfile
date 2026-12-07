FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @hex-support/web... build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/front-end/support/dist ./dist
COPY --from=build --chown=node:node /app/apps/front-end/support/server.mjs ./server.mjs
COPY --from=build --chown=node:node /app/apps/front-end/support/scripts/tag-manager.mjs ./scripts/tag-manager.mjs
USER node
EXPOSE 4175
CMD ["node", "server.mjs"]
