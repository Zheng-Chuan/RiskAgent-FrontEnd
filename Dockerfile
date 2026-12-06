FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.27-alpine

RUN apk add --no-cache gettext

ENV RISKAGENT_API_UPSTREAM=http://mcp-server:8000
ENV RISKAGENT_API_TOKEN=""

COPY deploy/nginx/default.conf /etc/nginx/templates/default.conf.template
COPY deploy/nginx/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["/entrypoint.sh"]
