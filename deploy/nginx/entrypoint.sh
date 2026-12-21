#!/bin/sh
set -eu

if [ -n "${RISKAGENT_API_TOKEN:-}" ]; then
  export RISKAGENT_API_HEADER="proxy_set_header Authorization \"Bearer ${RISKAGENT_API_TOKEN}\";"
else
  export RISKAGENT_API_HEADER=""
fi

# Defaults require no cluster DNS. Each service keeps its own credentials.
export RAG_PROXY_TARGET="${RAG_PROXY_TARGET:-http://127.0.0.1:8001}"
export GRAPH_PROXY_TARGET="${GRAPH_PROXY_TARGET:-http://127.0.0.1:8000}"
envsubst '${RISKAGENT_API_UPSTREAM} ${RISKAGENT_API_HEADER} ${RAG_PROXY_TARGET} ${GRAPH_PROXY_TARGET}' \
  < /etc/nginx/templates/default.conf.template \
  > /etc/nginx/conf.d/default.conf

exec nginx -g 'daemon off;'
