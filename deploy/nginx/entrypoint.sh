#!/bin/sh
set -eu

if [ -n "${RISKAGENT_API_TOKEN:-}" ]; then
  export RISKAGENT_API_HEADER="proxy_set_header Authorization \"Bearer ${RISKAGENT_API_TOKEN}\";"
else
  export RISKAGENT_API_HEADER=""
fi

envsubst '${RISKAGENT_API_UPSTREAM} ${RISKAGENT_API_HEADER}' \
  < /etc/nginx/templates/default.conf.template \
  > /etc/nginx/conf.d/default.conf

exec nginx -g 'daemon off;'
