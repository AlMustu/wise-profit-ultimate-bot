# Render.com Next.js Dockerfile
FROM node:18-alpine
WORKDIR /app
COPY . .
RUN npm install --legacy-peer-deps && npm run build
EXPOSE 3000
CMD ["npm", "start"]
