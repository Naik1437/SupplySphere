FROM python:3.11-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
COPY services/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -u 10001 -M app
COPY services ./services
USER app
