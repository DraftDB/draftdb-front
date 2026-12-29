#!/bin/sh
set -eu

# La valeur ci-dessous est recopiée telle quelle dans une chaîne JavaScript
# (/config.js). On refuse donc les caractères qui permettraient d'en sortir.
for name in HIDE_CHARTDB_CLOUD; do
    eval "value=\${$name:-}"
    case "$value" in
        *'"'* | *"'"* | *'\'* | *'<'* | *'>'* | *';'* | *'$'* | *'`'*)
            echo "entrypoint: valeur refusée pour $name (caractère interdit)" >&2
            exit 1
            ;;
    esac
    if [ "$(printf '%s' "$value" | wc -l)" -ne 0 ]; then
        echo "entrypoint: valeur refusée pour $name (retour à la ligne)" >&2
        exit 1
    fi
    export "$name=$value"
done

# Adresse du back, à qui nginx transmet /api/. Elle est recopiée dans la configuration nginx : on n'accepte
# que http://hôte ou http://hôte:port, sans chemin ni barre finale (le chemin de la requête est transmis tel quel).
# L'hôte est résolu par DNS seulement (pas par /etc/hosts) : dans Kubernetes, donner le nom complet du service.
BACK_URL="${BACK_URL:-http://api:8000}"
reste="${BACK_URL#http://}"
hote="${reste%%:*}"
port="${reste#"$hote"}"
port="${port#:}"
valide=oui
[ "$reste" != "$BACK_URL" ] || valide=non
case "$hote" in
    '' | *[!A-Za-z0-9._-]*) valide=non ;;
esac
case "$port" in
    *[!0-9]*) valide=non ;;
esac
case "$reste" in
    *:) valide=non ;;
esac
if [ "$valide" = non ]; then
    echo "entrypoint: valeur refusée pour BACK_URL (attendu : http://hôte ou http://hôte:port)" >&2
    exit 1
fi
export BACK_URL

# Serveurs DNS du conteneur (celui de Docker sur un réseau compose). nginx veut des crochets autour des IPv6.
RESOLVEURS="$(awk '$1 == "nameserver" && $2 !~ /%/ { print ($2 ~ /:/ ? "[" $2 "]" : $2) }' /etc/resolv.conf | tr '\n' ' ')"
export RESOLVEURS="${RESOLVEURS:-127.0.0.11}"

# Remplace les variables dans la configuration nginx
envsubst '${HIDE_CHARTDB_CLOUD} ${BACK_URL} ${RESOLVEURS}' < /etc/nginx/conf.d/default.conf.template > /etc/nginx/conf.d/default.conf

# Démarre nginx. À l'arrêt, les connexions encore ouvertes (WebSocket) sont fermées au bout de 5 s,
# pour finir avant le SIGKILL (prévoir un délai d'arrêt de 10 s : docker stop -t 10).
exec nginx -g "daemon off; worker_shutdown_timeout 5s;"
