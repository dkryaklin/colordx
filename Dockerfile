# Keep in sync with the "packageManager" field in the root package.json.
ARG PNPM_VERSION=12.3.4

FROM node:24-alpine AS build
ARG PNPM_VERSION
WORKDIR /app
RUN npm install -g pnpm@${PNPM_VERSION}
# Manifests first so the install layer is cached across source edits.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/core/package.json ./packages/core/
COPY packages/gpu/package.json ./packages/gpu/
COPY packages/cli/package.json ./packages/cli/
COPY apps/playground/package.json ./apps/playground/
RUN pnpm install --frozen-lockfile --filter colordx-playground...
COPY packages/core ./packages/core
COPY packages/gpu ./packages/gpu
COPY apps/playground ./apps/playground
# The playground and every workspace package it depends on, dependencies first.
RUN pnpm --filter colordx-playground... build

# Caddy runs as an unprivileged user and listens on 8080.
FROM caddy:2-alpine
# Caddy keeps state in $XDG_DATA_HOME (/data) and $XDG_CONFIG_HOME (/config);
# hand both to the runtime user so it can write there.
RUN addgroup -S -g 1001 caddy && adduser -S -u 1001 -G caddy caddy \
  && chown -R caddy:caddy /data /config
COPY --from=build /app/apps/playground/dist /usr/share/caddy
COPY apps/playground/Caddyfile /etc/caddy/Caddyfile
USER caddy

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
