# FastAPI backend image.
FROM python:3.11-slim

WORKDIR /app

# Install dependencies first so this layer is cached and only rebuilds when
# requirements.txt changes (not on every code edit).
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Then copy the application code.
COPY . .

EXPOSE 8000

# main.py lives at /app; run the ASGI app on all interfaces so the published
# port is reachable from the host.
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
