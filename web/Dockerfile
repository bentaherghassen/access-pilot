FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

ARG VITE_APP_NAME=AccessPilot
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_REQUEST_TIMEOUT_MS=15000
ARG VITE_AUDIT_POLL_INTERVAL_MS=5000
ARG VITE_STORAGE_PREFIX=accesspilot

ENV VITE_APP_NAME=${VITE_APP_NAME} \
    VITE_API_BASE_URL=${VITE_API_BASE_URL} \
    VITE_REQUEST_TIMEOUT_MS=${VITE_REQUEST_TIMEOUT_MS} \
    VITE_AUDIT_POLL_INTERVAL_MS=${VITE_AUDIT_POLL_INTERVAL_MS} \
    VITE_STORAGE_PREFIX=${VITE_STORAGE_PREFIX}

COPY . .
RUN npm run build

FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 5173

CMD ["nginx", "-g", "daemon off;"]
