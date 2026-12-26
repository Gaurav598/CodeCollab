FROM node:22-alpine

# Install local compilers/runtimes for C, C++, Java 21, Python 3, Go, and Node.js/TypeScript.
# Zero runtime downloads on startup; portable across Windows/macOS/Linux Docker Desktop.
RUN apk add --no-cache \
    python3 \
    gcc \
    g++ \
    musl-dev \
    go \
    openjdk21-jdk

WORKDIR /app
COPY package.json server.mjs pty_wrapper.py ./

# Build a tiny unbuffering constructor linked only in interactive C/C++ sessions so
# musl libc flushes printf("Prompt: ") immediately before scanf() without fflush().
RUN printf '#include <stdio.h>\n__attribute__((constructor)) static void _cc_unbuf(void){ setvbuf(stdout, NULL, _IONBF, 0); setvbuf(stderr, NULL, _IONBF, 0); }\n' > /tmp/unbuf.c \
    && gcc -O2 -c /tmp/unbuf.c -o /app/unbuffer.o \
    && rm -f /tmp/unbuf.c

RUN addgroup -S runner && adduser -S -G runner runner \
    && mkdir -p /sandbox /tmp/go-cache /tmp/go-path /tmp/go-mod-cache \
    && chown -R runner:runner /sandbox /tmp/go-cache /tmp/go-path /tmp/go-mod-cache /app

USER runner
ENV NODE_ENV=production
ENV PORT=4000
ENV SANDBOX_ROOT=/sandbox

# Pre-warm Go stdlib build cache so the very first user Go run finishes quickly under container CPU limits.
RUN printf 'package main\nimport (_ "bufio"; _ "bytes"; _ "container/heap"; _ "encoding/json"; _ "errors"; "fmt"; _ "io"; _ "maps"; _ "math"; _ "os"; _ "slices"; _ "sort"; _ "strconv"; _ "strings"; _ "sync"; _ "time")\nfunc main(){fmt.Println("ok")}\n' > /tmp/warmup.go \
    && GOCACHE=/tmp/go-cache GOPATH=/tmp/go-path GOMODCACHE=/tmp/go-mod-cache GO111MODULE=off go build -o /tmp/warmup /tmp/warmup.go \
    && rm -f /tmp/warmup /tmp/warmup.go

EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=5s --retries=5 \
  CMD wget -qO- http://127.0.0.1:4000/health || exit 1

CMD ["node", "server.mjs"]
