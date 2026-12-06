#!/bin/sh

# Replace placeholders in nginx.conf
envsubst '${HIDE_CHARTDB_CLOUD}' < /etc/nginx/conf.d/default.conf.template > /etc/nginx/conf.d/default.conf

# Start Nginx
nginx -g "daemon off;"
