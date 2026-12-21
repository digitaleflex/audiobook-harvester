# syntax=docker/dockerfile:1

# ---- Build stage: install dependencies & compile TypeScript ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json ./
# package-lock.json will be committed once available; npm install works either way.
RUN npm install --no-audit --no-fund
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- Runtime stage: production dependencies only ----
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
# Containers run as the unprivileged `node` user (uid 1000).
# Make sure the mounted library folder is writable by that uid.
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
