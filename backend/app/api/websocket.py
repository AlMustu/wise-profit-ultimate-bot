
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from typing import List, Dict
import json
import logging
import asyncio
import random
# from app.engine.scanner_service import scanner_service # REMOVED
# import app.engine.scanner_service as scan_svc # Removed to prevent circular import

router = APIRouter()
logger = logging.getLogger("WebSocket")

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info("New Client Connected to War Room Stream")

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: str):
        # Create a copy to avoid modification during iteration
        for connection in list(self.active_connections):
            try:
                await connection.send_text(message)
            except Exception as e:
                # If broadcast fails, the connection is likely dead or closing
                if connection in self.active_connections:
                    self.active_connections.remove(connection)
                logger.warning(f"Connection purged during broadcast: {e}")

manager = ConnectionManager()

@router.websocket("/supreme")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # PING/PONG and Connection Keep-Alive
            try:
                # Wait for message with timeout to allow Heartbeat loop
                data = await asyncio.wait_for(websocket.receive_text(), timeout=5.0)
                if data == "PING":
                    await manager.broadcast(json.dumps({"type": "PONG"}))
            except asyncio.TimeoutError:
                # Keep Alive Packet (Invisible to Frontend Table)
                await manager.broadcast(json.dumps({"type": "HEARTBEAT", "timestamp": "Live"}))
            
    except WebSocketDisconnect:
        manager.disconnect(websocket)
        logger.info("Client Disconnected")
