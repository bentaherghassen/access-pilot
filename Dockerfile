FROM python:3.15-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN addgroup --system app && adduser --system --ingroup app app

COPY backend/pyproject.toml /app/backend/pyproject.toml
COPY backend/src /app/backend/src
COPY backend/alembic /app/backend/alembic
COPY backend/alembic.ini /app/backend/alembic.ini

RUN pip install --no-cache-dir /app/backend

USER app

WORKDIR /app/backend

EXPOSE 8000

CMD ["uvicorn", "accesspilot.main:app", "--host", "0.0.0.0", "--port", "8000"]
