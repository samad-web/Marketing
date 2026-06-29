# Build from the monorepo root: docker build -f backend/Dockerfile .
# sharp ships prebuilt binaries (libvips bundled), so no native build toolchain
# is required — the image installs cleanly with no apt packages.
FROM node:20-bookworm-slim AS base
WORKDIR /app

# install workspace deps
COPY package.json package-lock.json* ./
COPY shared/package.json ./shared/
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
RUN npm install --workspaces --include-workspace-root

# build shared + backend
COPY tsconfig.base.json ./
COPY shared ./shared
COPY backend ./backend
RUN npm run build -w shared \
 && npx --workspace backend prisma generate \
 && npm run build -w backend

ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "npm run db:deploy -w backend && node backend/dist/server.js"]
