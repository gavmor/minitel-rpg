# Fly.io image: build the static site, serve it with nginx.
# The build runs `npm run build` (type check, then vite build), so a type error fails the image, not the site.
FROM node:22-slim AS build
WORKDIR /app
# --ignore-scripts: `prepare` installs git hooks, and there is no git in here
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# Fly serves the app from the root of its own host; GitHub Pages serves it under /minitel-rpg/.
ENV BASE_PATH=/
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
