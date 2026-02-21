# PROD Dockerfile for Wise Profit Citadel
FROM python:3.9-slim

# Set working directory
WORKDIR /app

# Install system dependencies (gcc for compiling speed modules)
RUN apt-get update && apt-get install -y \
    gcc \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy backend requirements
COPY backend/requirements.txt .

# Install Python deps
RUN pip install --no-cache-dir -r requirements.txt

# Copy entire backend
COPY backend/ .

# Copy Overlord
COPY overlord.py .

# Expose API Port
EXPOSE 8000

# Start command (Overlord Supervisors everything)
CMD ["python", "overlord.py"]
