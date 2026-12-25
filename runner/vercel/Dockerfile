FROM node:22-slim
WORKDIR /app/runner
COPY runner/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY runner/index.js runner/vault.js ./
COPY cloud/common.js /app/cloud/
ENV NODE_ENV=production IAS_REMOTE=1 PRESERVE_PAIRING=yes
USER node
CMD ["node","index.js"]
