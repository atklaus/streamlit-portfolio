FROM node:22-bookworm-slim AS web
WORKDIR /src/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
COPY static/images/favicon.ico static/images/og_image_1200x630.png /src/static/images/
ARG DATABUILDS_RELEASE=preview
ARG DATABUILDS_EVENTS=disabled
RUN npm run typecheck && npm run build

FROM python:3.11-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 TF_NUM_INTRAOP_THREADS=2 TF_NUM_INTEROP_THREADS=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
WORKDIR /srv
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/* && useradd -m site
COPY api/requirements*.txt api/
RUN pip install --no-cache-dir --only-binary=:all: -c api/requirements-linux-py311.constraints.txt \
    -r api/requirements.txt -r api/requirements-landscape.txt && pip check
COPY api/*.py api/
COPY projects/__init__.py projects/
COPY projects/bibclean/ projects/bibclean/
COPY projects/wnba_success/ projects/wnba_success/
COPY projects/landscape_img/ projects/landscape_img/
COPY lib/__init__.py lib/
COPY lib/storage/ lib/storage/
COPY --from=web /src/web/dist web/dist/
COPY web/src/content/routes.json web/src/content/routes.json
USER site
EXPOSE 8080
CMD ["python", "-m", "uvicorn", "api.site:warmed_site", "--factory", "--host", "0.0.0.0", "--port", "8080", "--workers", "1", "--limit-concurrency", "24", "--no-access-log"]
