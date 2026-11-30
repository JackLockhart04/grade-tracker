# Grade Tracker - one container that runs the API and serves the React app
FROM node:24-slim

# prisma needs openssl
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# install packages first so Docker can cache this step
COPY package.json package-lock.json ./
COPY client/package.json client/package.json
COPY server/package.json server/package.json
RUN npm ci

# copy the code and build the client and the server
COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# run any new database migrations, then start the server
CMD ["sh", "-c", "npm run db:deploy && npm start"]
