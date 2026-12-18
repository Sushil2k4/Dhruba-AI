FROM node:22-bookworm-slim AS build
WORKDIR /web
COPY package*.json .
RUN npm ci
COPY . .
ARG VITE_GITHUB_URL
RUN npm run build
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /web/dist /usr/share/nginx/html
