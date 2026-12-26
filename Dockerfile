FROM node:24-trixie-slim
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY public ./public
COPY src ./src

USER node
EXPOSE 3000
CMD ["node", "src/server.ts"]
