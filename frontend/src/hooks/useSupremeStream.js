
import { useState, useEffect, useRef, useCallback } from 'react';

const WS_URL = process.env.REACT_APP_WS_URL || "ws://127.0.0.1:8000";

export const useSupremeStream = () => {
    const [swarmData, setSwarmData] = useState({
        tech: 50, fund: 50, sent: 50, fractal: 50, alt: 50, consensus: "NEUTRAL"
    });
    const [scanResults, setScanResults] = useState([]);
    const [stealthLogs, setStealthLogs] = useState([]);
    const [connected, setConnected] = useState(false);
    const ws = useRef(null);
    const reconnectTimer = useRef(null);
    const reconnectAttempts = useRef(0);
    const maxReconnectDelay = 30000; // 30s max

    const connect = useCallback(() => {
        if (ws.current && (ws.current.readyState === WebSocket.OPEN || ws.current.readyState === WebSocket.CONNECTING)) {
            return;
        }

        try {
            ws.current = new WebSocket(`${WS_URL}/api/ws/supreme`);
        } catch (e) {
            console.warn("WebSocket creation failed:", e);
            scheduleReconnect();
            return;
        }

        ws.current.onopen = () => {
            console.log("Connected to Supreme War Room Stream");
            setConnected(true);
            reconnectAttempts.current = 0;
        };

        ws.current.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);

                if (data.type === "SCAN_RESULT") {
                    console.log(`[WebSocket] SCAN_RESULT:`, data.symbol, `$${data.price}`);
                    setScanResults(prev => {
                        const exists = prev.find(item => item.symbol === data.symbol);
                        if (exists) {
                            return prev.map(item => item.symbol === data.symbol ? data : item);
                        }
                        return [data, ...prev].slice(0, 50);
                    });
                }
                else if (data.type === "SWARM_UPDATE") {
                    setSwarmData(data);
                }
                else if (data.type === "STEALTH_LOG") {
                    setStealthLogs(prev => [{
                        time: new Date().toLocaleTimeString(),
                        msg: data.log,
                        type: "info"
                    }, ...prev].slice(0, 10));
                }
            } catch (e) {
                console.warn("WebSocket parse error:", e);
            }
        };

        ws.current.onclose = (event) => {
            console.log("WebSocket closed:", event.code, event.reason);
            setConnected(false);
            ws.current = null;
            scheduleReconnect();
        };

        ws.current.onerror = (error) => {
            console.warn("WebSocket error — will reconnect");
            setConnected(false);
        };
    }, []);

    const scheduleReconnect = useCallback(() => {
        if (reconnectTimer.current) return;
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), maxReconnectDelay);
        reconnectAttempts.current += 1;
        console.log(`Reconnecting in ${delay / 1000}s (attempt ${reconnectAttempts.current})...`);
        reconnectTimer.current = setTimeout(() => {
            reconnectTimer.current = null;
            connect();
        }, delay);
    }, [connect]);

    useEffect(() => {
        connect();
        return () => {
            if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
            if (ws.current) ws.current.close();
        };
    }, [connect]);

    return { swarmData, stealthLogs, scanResults, connected };
};
