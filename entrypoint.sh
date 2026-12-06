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

# Remplace les variables dans la configuration nginx
envsubst '${HIDE_CHARTDB_CLOUD}' < /etc/nginx/conf.d/default.conf.template > /etc/nginx/conf.d/default.conf

# Démarre nginx
exec nginx -g "daemon off;"
