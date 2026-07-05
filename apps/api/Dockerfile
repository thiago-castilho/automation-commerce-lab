FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm install

FROM deps AS build
WORKDIR /app
COPY . .
RUN npm run build -w @acl/shared && npm run build -w @acl/api

FROM node:22-alpine
WORKDIR /app
COPY --from=build /app ./
EXPOSE 4000
CMD ["sh", "-c", "npm run db:deploy -w @acl/api && npm run db:seed -w @acl/api && npm run start -w @acl/api"]
