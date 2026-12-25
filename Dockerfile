FROM node:24-alpine
WORKDIR /home/node
COPY --chown=node:node . .
RUN --mount=type=secret,id=build_ca,target=/etc/ssl/certs/ca-certificates.crt \
    export NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-certificates.crt SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt && \
    apk add --no-cache openssl && npm ci --no-audit --no-fund --fetch-retries=1 && ./node_modules/.bin/prisma generate && npm cache clean --force
USER node
EXPOSE 3001
CMD ["node","bin/www"]
