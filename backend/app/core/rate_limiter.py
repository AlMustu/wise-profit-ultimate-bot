
import time
from collections import defaultdict
from fastapi import Request, Response, HTTPException, status
from starlette.middleware.base import BaseHTTPMiddleware

class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Simple In-Memory Rate Limiter.
    Limits requests per IP address per minute.
    """
    def __init__(self, app, requests_per_minute: int = 300):
        super().__init__(app)
        self.requests_per_minute = requests_per_minute
        self.request_counts = defaultdict(list)

    async def dispatch(self, request: Request, call_next):
        # Exclude static, health checks, and internal scanner endpoints from rate limiting
        excluded_paths = [
            "/api/health", 
            "/",
            "/api/scanner/signals",
            "/api/scanner/heatmap",
            "/api/scanner/stats",
            "/api/ws",
            "/docs",
            "/openapi.json"
        ]
        if any(request.url.path.startswith(p) for p in excluded_paths):
            return await call_next(request)

        client_ip = request.client.host
        current_time = time.time()
        
        # Clean up old timestamps
        self.request_counts[client_ip] = [
            t for t in self.request_counts[client_ip] 
            if current_time - t < 60
        ]
        
        # Check limit
        if len(self.request_counts[client_ip]) >= self.requests_per_minute:
            return Response(
                content="Rate limit exceeded. Please slow down.", 
                status_code=status.HTTP_429_TOO_MANY_REQUESTS
            )
            
        # Add new request
        self.request_counts[client_ip].append(current_time)
        
        response = await call_next(request)
        return response
