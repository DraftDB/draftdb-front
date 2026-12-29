FROM node:24-alpine AS builder

# Mode API : "/" active le mode API (appels en même origine ; nginx transmet
# /api/ au back, dont l'adresse est donnée au démarrage par BACK_URL,
# http://api:8000 par défaut). Vide : mode local.
ARG VITE_API_URL
ARG VITE_HIDE_CHARTDB_CLOUD

WORKDIR /usr/src/app

# Le build Vite (Monaco, etc.) dépasse la limite mémoire par défaut de Node (~2 Go
# quand Docker dispose de 8 Go) : "JavaScript heap out of memory".
ENV NODE_OPTIONS=--max-old-space-size=4096

COPY package.json package-lock.json ./

RUN npm ci

COPY . .

RUN echo "VITE_API_URL=${VITE_API_URL}" > .env && \
    echo "VITE_HIDE_CHARTDB_CLOUD=${VITE_HIDE_CHARTDB_CLOUD}" >> .env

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
