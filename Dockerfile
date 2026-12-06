FROM node:24-alpine AS builder

ARG VITE_HIDE_CHARTDB_CLOUD

WORKDIR /usr/src/app

COPY package.json package-lock.json ./

RUN npm ci

COPY . .

RUN echo "VITE_HIDE_CHARTDB_CLOUD=${VITE_HIDE_CHARTDB_CLOUD}" > .env

RUN npm run build

# Image nginx officielle « unprivileged » : tous les processus tournent avec
# l'utilisateur nginx (UID 101), sur le port 8080.
FROM nginxinc/nginx-unprivileged:stable-alpine AS production

COPY --from=builder /usr/src/app/dist /usr/share/nginx/html
COPY ./default.conf.template /etc/nginx/conf.d/default.conf.template
COPY --chmod=755 entrypoint.sh /entrypoint.sh

USER nginx

EXPOSE 8080

ENTRYPOINT ["/entrypoint.sh"]