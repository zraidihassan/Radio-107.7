# ---- Étape 1 : build Angular ----
FROM node:20-alpine AS builder
WORKDIR /build
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# ---- Étape 2 : service statique (nginx non-privilégié, écoute 8080) ----
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY --from=builder /build/dist/woody-ui/browser /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
