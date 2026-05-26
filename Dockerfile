FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
COPY docker-entrypoint.sh /docker-entrypoint.sh
RUN npx prisma generate

EXPOSE 3000
ENTRYPOINT ["/docker-entrypoint.sh"]
