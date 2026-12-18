FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY tsconfig.json ./
COPY ops ./ops
COPY src ./src
COPY public ./public
RUN npm run check && npm run build

FROM node:24-alpine
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data
WORKDIR /app
COPY --from=build /app/release/server.cjs /app/release/version ./
COPY --from=build /app/release/public ./public
EXPOSE 8080
CMD ["node","server.cjs"]
