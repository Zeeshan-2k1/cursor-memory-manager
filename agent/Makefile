.PHONY: build build-all test install

export CGO_ENABLED=0

build:
	go build -o dist/cmm ./cmd/cmm

build-all: build
	GOOS=linux   GOARCH=amd64 go build -o dist/cmm-linux-amd64 ./cmd/cmm
	GOOS=darwin  GOARCH=amd64 go build -o dist/cmm-darwin-amd64 ./cmd/cmm
	GOOS=darwin  GOARCH=arm64 go build -o dist/cmm-darwin-arm64 ./cmd/cmm
	GOOS=windows GOARCH=amd64 go build -o dist/cmm-windows-amd64.exe ./cmd/cmm

test:
	go test ./...

install: build
	install -m 755 dist/cmm /usr/local/bin/cmm
