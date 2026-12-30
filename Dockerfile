FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates tar && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Download official ZigZag Linux release (includes zigzag CLI + bundled fonts)
ARG ZIGZAG_VERSION=0.1.28
RUN mkdir -p /opt/zigzag && \
    curl -fsSL "https://github.com/simpsoka/zigzag/releases/download/v${ZIGZAG_VERSION}/ZigZag-${ZIGZAG_VERSION}-x86_64-linux.tar.gz" \
    | tar -xz --strip-components=1 -C /opt/zigzag && \
    chmod +x /opt/zigzag/zigzag

COPY server.mjs ./
COPY server ./server
COPY src ./src
COPY public ./public

ENV PORT=4000
ENV HOST=0.0.0.0
ENV ZIGZAG_DIR=/opt/zigzag
ENV ZIGZAG_CLI=/opt/zigzag/zigzag
ENV OUTPUTS_DIR=/tmp/dst-outputs

EXPOSE 4000

CMD ["node", "server.mjs"]
