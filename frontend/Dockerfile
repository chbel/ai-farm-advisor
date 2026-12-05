# Everything (install, type-check, tests, build) happens inside Docker.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Type-check and unit tests: docker build --target test frontend
FROM deps AS test
COPY . .
RUN npx tsc --noEmit && npx vitest run

FROM test AS build
RUN npx vite build

FROM nginx:1.29-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
