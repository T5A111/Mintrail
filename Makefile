# Mintrail — Single-Binary Cross-Platform Build & Test

.PHONY: test test-race web-build build build-pro release-all docker-build clean

test:
	go test -v ./...

test-race:
	go test -race -v ./...

web-build:
	npm --prefix web run build

build: web-build
	CGO_ENABLED=0 go build -tags pro -trimpath -ldflags="-s -w" -o bin/mintrail ./cmd/mintrail

build-oss: web-build
	CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o bin/mintrail-oss ./cmd/mintrail

release-all: web-build
	CGO_ENABLED=0 GOOS=linux   GOARCH=amd64 go build -tags pro -trimpath -ldflags="-s -w" -o bin/mintrail-linux-amd64 ./cmd/mintrail
	CGO_ENABLED=0 GOOS=linux   GOARCH=arm64 go build -tags pro -trimpath -ldflags="-s -w" -o bin/mintrail-linux-arm64 ./cmd/mintrail
	CGO_ENABLED=0 GOOS=darwin  GOARCH=arm64 go build -tags pro -trimpath -ldflags="-s -w" -o bin/mintrail-darwin-arm64 ./cmd/mintrail
	CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -tags pro -trimpath -ldflags="-s -w" -o bin/mintrail-windows-amd64.exe ./cmd/mintrail

docker-build:
	docker build -t mintrail:latest .

clean:
	rm -rf bin/ web/dist/
