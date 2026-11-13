# syntax=docker/dockerfile:1

FROM node:22-trixie-slim AS base
ENV PNPM_HOME=/pnpm \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    NUXT_TELEMETRY_DISABLED=1
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app


FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
# pnpm той версии, что в поле packageManager
RUN corepack install
# Скрипты пакетов не нужны: бинарники esbuild, sharp и прочих приходят готовыми,
# а postinstall сайта (nuxt prepare) без исходников не запустится
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts

COPY . .
RUN pnpm build


FROM node:22-trixie-slim
ENV NODE_ENV=production \
    NITRO_HOST=0.0.0.0 \
    NITRO_PORT=3000
WORKDIR /app

# Код принадлежит root: процесс сайта пишет только в /data (журнал заявок)
RUN install -d -o node -g node /data
COPY --from=build /app/.output ./.output

USER node
VOLUME ["/data"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:3000/healthz').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

CMD ["node", ".output/server/index.mjs"]
