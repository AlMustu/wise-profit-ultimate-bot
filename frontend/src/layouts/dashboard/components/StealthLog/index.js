
import React, { useState, useEffect } from "react";
import { Card } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { ProGuard } from "components/ProGuard";
import { IoEyeOff } from "react-icons/io5";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

const StealthLog = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchLogs = async () => {
            try {
                const response = await fetch(`${API_BASE}/api/dashboard/stealth/logs?limit=20`);
                if (response.ok) {
                    const data = await response.json();
                    setLogs(Array.isArray(data) ? data : Array.isArray(data?.logs) ? data.logs : []);
                }
            } catch (error) {
                console.warn("Stealth log fetch failed, using fallback:", error);
                setLogs([{ time: new Date().toLocaleTimeString(), msg: "Stealth module initializing...", type: "info" }]);
            } finally {
                setLoading(false);
            }
        };

        fetchLogs();
        // Poll every 3 seconds for new logs
        const interval = setInterval(fetchLogs, 3000);
        return () => clearInterval(interval);
    }, []);

    return (
        <Card sx={{ height: "100%" }}>
            <VuiBox display="flex" alignItems="center" justifyContent="space-between" mb="20px">
                <VuiBox>
                    <VuiTypography variant="lg" color="white" fontWeight="bold">
                        Stealth Operations
                    </VuiTypography>
                    <VuiTypography variant="button" color="info" fontWeight="bold">
                        <IoEyeOff style={{ marginRight: 5, verticalAlign: 'middle' }} />
                        {loading ? "CONNECTING..." : "ACTIVE"}
                    </VuiTypography>
                </VuiBox>
            </VuiBox>

            <ProGuard>
                <VuiBox sx={{
                    background: "#0f111a",
                    borderRadius: "12px",
                    p: 2,
                    height: "300px",
                    overflowY: "auto",
                    fontFamily: "monospace"
                }}>
                    {logs.map((log, i) => (
                        <VuiBox key={i} mb={1}>
                            <span style={{ color: "#555", marginRight: "10px" }}>[{log.time}]</span>
                            <span style={{
                                color: log.type === 'warning' ? '#ff9800' : log.type === 'success' ? '#4caf50' : '#ccc'
                            }}>
                                {log.msg}
                            </span>
                        </VuiBox>
                    ))}
                    <div style={{ color: "#0075FF", marginTop: "10px" }}>_ cursor_active</div>
                </VuiBox>
            </ProGuard>
        </Card>
    );
};

export default StealthLog;
