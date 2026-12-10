FROM node:24-alpine AS builder

# Mode API : "/" active le mode API (appels en même origine, transmis par nginx).
# Vide ou absent : mode local (comportement ChartDB d'origine).
ARG VITE_API_URL
# PROVISOIRE (en attendant l'authentification) : UUID envoyé dans X-User-Id.
ARG VITE_USER_ID

ARG VITE_OPENAI_API_KEY
ARG VITE_OPENAI_API_ENDPOINT
ARG VITE_LLM_MODEL_NAME
ARG VITE_HIDE_CHARTDB_CLOUD
ARG VITE_DISABLE_ANALYTICS

WORKDIR /usr/src/app

# Le build Vite (Monaco, etc.) dépasse la limite mémoire par défaut de Node (~2 Go
# quand Docker dispose de 8 Go) : "JavaScript heap out of memory".
ENV NODE_OPTIONS=--max-old-space-size=4096

COPY package.json package-lock.json ./

RUN npm ci

COPY . .

RUN echo "VITE_API_URL=${VITE_API_URL}" > .env && \
    echo "VITE_USER_ID=${VITE_USER_ID}" >> .env && \
    echo "VITE_OPENAI_API_KEY=${VITE_OPENAI_API_KEY}" >> .env && \
    echo "VITE_OPENAI_API_ENDPOINT=${VITE_OPENAI_API_ENDPOINT}" >> .env && \
    echo "VITE_LLM_MODEL_NAME=${VITE_LLM_MODEL_NAME}" >> .env && \
    echo "VITE_HIDE_CHARTDB_CLOUD=${VITE_HIDE_CHARTDB_CLOUD}" >> .env && \
    echo "VITE_DISABLE_ANALYTICS=${VITE_DISABLE_ANALYTICS}" >> .env

RUN npm run build

FROM nginx:stable-alpine AS production

COPY --from=builder /usr/src/app/dist /usr/share/nginx/html
COPY ./default.conf.template /etc/nginx/conf.d/default.conf.template
COPY ./api-proxy.conf.template /etc/nginx/api-proxy.conf.template
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 80

ENTRYPOINT ["/entrypoint.sh"]
