FROM node:24-alpine AS build
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
# Vite inlines import.meta.env.VITE_API_URL at build time.
ARG VITE_API_URL=http://localhost:5080
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm build

FROM nginx:1.29-alpine
# Templates are rendered with envsubst on startup (only variables that are set get replaced).
COPY nginx/ /etc/nginx/templates/
ENV API_ORIGIN=http://localhost:5080
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
