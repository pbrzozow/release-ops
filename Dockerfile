FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
COPY vendor/ ./vendor/
RUN npm ci --omit=dev --ignore-scripts
COPY src/ ./src/
ENV PORT=8080 STORE=memory NODE_ENV=production
USER node
EXPOSE 8080
CMD ["node", "src/server.mjs"]
