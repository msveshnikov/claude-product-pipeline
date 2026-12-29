FROM oven/bun:1.2.21-slim AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM oven/bun:1.2.21-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY server server
COPY --from=build /app/dist dist
# The deploy script takes the compose file out of the image, so both always fit together.
COPY docker-compose.yml .
USER bun
EXPOSE 3000
CMD ["bun", "server/index.js"]
