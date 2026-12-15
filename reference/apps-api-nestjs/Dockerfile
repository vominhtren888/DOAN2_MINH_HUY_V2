# API Minh Huy. Build từ thư mục gốc repo (cần package-lock.json của monorepo):
#   docker build -f apps/api/Dockerfile -t minhhuy-api .
# Migration KHÔNG chạy trong image: chạy `npm run db:migrate -w api` trước mỗi lần deploy (xem docs/DEPLOY_CHECKLIST.md).

FROM node:24-slim AS base
# Prisma 6 cần OpenSSL để chọn engine
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# npm ci đối chiếu lockfile với mọi workspace nên chép đủ package.json
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/

FROM base AS build
RUN npm ci -w api --include-workspace-root
COPY apps/api apps/api
WORKDIR /app/apps/api
RUN npx prisma generate && npm run build

FROM base AS runtime
ENV NODE_ENV=production
RUN npm ci -w api --include-workspace-root --omit=dev && npm cache clean --force
# Client Prisma đã sinh ở bước build (CLI prisma là devDependency nên không có ở đây)
COPY --from=build /app/node_modules/.prisma /app/node_modules/.prisma
COPY --from=build /app/apps/api/dist /app/apps/api/dist
WORKDIR /app/apps/api
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
