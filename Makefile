.PHONY: help setup install test lint format train run clean docker-build docker-up

PYTHON := python
VENV_BIN := .venv/Scripts
ifeq ($(OS),Windows_NT)
    VENV_PYTHON := $(VENV_BIN)/python.exe
    VENV_PYTEST := $(VENV_BIN)/pytest.exe
else
    VENV_PYTHON := .venv/bin/python
    VENV_PYTEST := .venv/bin/pytest
endif

help:
	@echo "Industrial Bromine Plant Efficiency Analytics Platform"
	@echo "Available commands:"
	@echo "  make setup        - Install dependencies and editable package"
	@echo "  make test         - Run full test suite"
	@echo "  make lint         - Run code linting and style checks"
	@echo "  make format       - Format codebase with black/ruff"
	@echo "  make train        - Execute ML model training pipeline"
	@echo "  make run          - Launch FastAPI application and UI"
	@echo "  make docker-build - Build production Docker image"
	@echo "  make docker-up    - Run application via Docker Compose"
	@echo "  make clean        - Remove caches and temporary build artifacts"

setup:
	$(VENV_PYTHON) -m pip install --upgrade pip
	$(VENV_PYTHON) -m pip install -e .

test:
	$(VENV_PYTEST) tests/unit tests/api -v

lint:
	$(VENV_PYTHON) -m ruff check src/ tests/

format:
	$(VENV_PYTHON) -m black src/ tests/ configs/

train:
	$(VENV_PYTHON) scripts/run_training.py

run:
	$(VENV_PYTHON) start.py

clean:
	find . -type d -name "__pycache__" -exec rm -rf {} +
	find . -type f -name "*.pyc" -delete
	find . -type f -name "*.pyo" -delete
	rm -rf .pytest_cache build dist *.egg-info

docker-build:
	docker build -t bromine-plant-efficiency:latest .

docker-up:
	docker-compose up -d
