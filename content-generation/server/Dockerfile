FROM node:24-alpine
# Alpine's security fixes since this base image was published, and an npm without the holes in the bundled one
# (the song scripts fall back to npx, so npm stays)
RUN apk upgrade --no-cache && npm install -g npm@12 && npm cache clean --force

# What the download script needs. yt-dlp solves YouTube's checks in JavaScript and refuses Node older than 22;
# without it some downloads fail with a 403. Rebuild with --no-cache for a newer yt-dlp.
RUN apk add --no-cache ffmpeg python3 ca-certificates \
 && wget -qO /usr/local/bin/yt-dlp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
 && chmod 755 /usr/local/bin/yt-dlp && echo '--js-runtimes node' > /etc/yt-dlp.conf && yt-dlp --version

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./

# Install dependencies (including production deps)
RUN npm ci --include=dev

# Copy source code
COPY src ./src

# Build the application
RUN npm run build

# Create directories that will be mounted as volumes
RUN mkdir -p /app/data /app/scripts /app/logs

# Expose port (default 8000, can be overridden)
EXPOSE 8000

# Start the server
CMD ["node", "dist/index.js"]

