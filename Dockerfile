# syntax=docker/dockerfile:1

FROM node:22-slim
WORKDIR /app

RUN npm install -g pnpm@12.31.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV DATABASE_PATH=/app/data/metrodispatch.sqlite
ENV BETTER_AUTH_URL=http://localhost:3000

RUN BETTER_AUTH_SECRET=docker-build-placeholder-secret-32-characters \
    DATABASE_PATH=/tmp/metrodispatch-build.sqlite \
    pnpm build

RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 3000
CMD ["sh", "-c", "pnpm db:migrate && pnpm db:seed && pnpm start"]
