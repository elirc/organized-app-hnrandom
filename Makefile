.PHONY: all build build-backend build-frontend clean dev dev-backend dev-frontend test test-backend test-frontend lint docker-build docker-run install-deps help

VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo "dev")
IMAGE := ai-observer

all: build

## Build

build: build-frontend build-backend ## Build frontend + backend

build-backend: ## Compile TypeScript backend
	cd backend && npm run build

build-frontend: ## Build frontend assets
	cd frontend && npm run build

## Development

dev: ## Run backend and frontend in parallel
	$(MAKE) dev-backend & $(MAKE) dev-frontend & wait

dev-backend: ## Run backend in watch mode
	cd backend && npm run dev

dev-frontend: ## Run frontend dev server
	cd frontend && npm run dev

## Testing

test: test-backend test-frontend ## Run all tests

test-backend: ## Type-check backend
	cd backend && npm run lint

test-frontend: ## Run frontend test suite
	cd frontend && npm run test:run

## Lint

lint: ## Lint/type-check all JS/TS code
	cd backend && npm run lint
	cd frontend && npm run lint

## Docker

docker-build: ## Build Docker image
	docker build -t $(IMAGE):$(VERSION) .

docker-run: ## Run Docker image
	docker run --rm -p 8080:8080 -p 4318:4318 -v ai-observer-data:/data $(IMAGE):$(VERSION)

## Utilities

install-deps: ## Install all project dependencies
	cd backend && npm ci
	cd frontend && npm ci

clean: ## Remove build artifacts
	rm -rf backend/dist backend/public
	rm -rf backend/node_modules frontend/node_modules

## Help

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'