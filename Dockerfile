FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js ./
COPY public/ public/
COPY src/ src/
ARG VITE_HOSTED=false
RUN npm run build

FROM node:24-slim AS hosted
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --from=build /app/dist/ dist/
COPY server/api.mjs server/start.mjs server/backup.mjs server/
USER node
EXPOSE 8080
CMD ["node", "server/start.mjs"]

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 80
