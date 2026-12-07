FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @hex-support/api... build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app /app
WORKDIR /app/apps/back-end/support
USER node
EXPOSE 4180
CMD ["node", "dist/index.js"]
