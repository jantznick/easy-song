# Nick's existing server image plus what it needs to download new songs (2026-12-11)
FROM content-generation-server:pre-ytdlp
RUN apk add --no-cache ffmpeg python3 ca-certificates \
 && wget -qO /usr/local/bin/yt-dlp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
 && chmod 755 /usr/local/bin/yt-dlp && echo '--js-runtimes node' > /etc/yt-dlp.conf && yt-dlp --version
