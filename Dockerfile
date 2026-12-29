FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim-bookworm
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install -r requirements.txt
COPY backend/app/ ./app/
COPY --from=frontend /build/dist /app/frontend/dist
EXPOSE 8000
CMD ["sh", "-c", ": \"${AIRTIGHT_SECRET:?Set AIRTIGHT_SECRET}\" \"${AIRTIGHT_DB:?Set AIRTIGHT_DB}\" && exec uvicorn app.main:app --host 0.0.0.0 --port \"${PORT:-8000}\""]
