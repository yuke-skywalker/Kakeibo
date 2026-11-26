# syntax=docker/dockerfile:1.7
# ---- Build stage ----------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /src

# Deps first for layer caching.
COPY package.json package-lock.json ./
RUN npm ci

# Build-time API URL — nginx will proxy /api to the api service so a
# same-origin relative URL is the right default in the container.
ARG VITE_API_URL=
ENV VITE_API_URL=$VITE_API_URL

COPY . .
RUN npm run build

# ---- Runtime stage --------------------------------------------------------
FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html

EXPOSE 8080

# Rootless-friendly nginx config needs this for pid + cache dirs.
RUN sed -i 's/listen       80;/listen       8080;/' /etc/nginx/conf.d/default.conf 2>/dev/null || true
