FROM golang:alpine AS builder

WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY *.go ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /mawaeidi-pb .

FROM alpine:latest
RUN apk add --no-cache ca-certificates curl tzdata wget
WORKDIR /pb
COPY --from=builder /mawaeidi-pb /pb/mawaeidi-pb
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8090/api/health || exit 1
CMD ["/pb/mawaeidi-pb", "serve", "--http=0.0.0.0:8090", "--dir=/pb/pb_data"]
