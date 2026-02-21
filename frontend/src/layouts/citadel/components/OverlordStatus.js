
import React, { useState, useEffect } from "react";
import { Card, Stack, Box, keyframes } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import { IoShieldCheckmark, IoWarning, IoServer, IoRefresh } from "react-icons/io5";
import { FaMemory, FaMicrochip, FaClock } from "react-icons/fa";
import { API_CONFIG } from "config/api";

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.6; }
`;

const StatusBadge = ({ status }) => {
    const isOnline = status === "PASS" || status === "ONLINE";
    return (
        <Box
            sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 1,
                px: 1.5,
                py: 0.5,
                borderRadius: "20px",
                background: isOnline 
                    ? "linear-gradient(135deg, rgba(0, 230, 118, 0.2) 0%, rgba(0, 230, 118, 0.1) 100%)"
                    : "linear-gradient(135deg, rgba(255, 179, 0, 0.2) 0%, rgba(255, 179, 0, 0.1) 100%)",
                border: `1px solid ${isOnline ? "rgba(0, 230, 118, 0.3)" : "rgba(255, 179, 0, 0.3)"}`
            }}
        >
            <Box
                sx={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    backgroundColor: isOnline ? "#00E676" : "#FFB300",
                    animation: `${pulse} 2s ease-in-out infinite`,
                    boxShadow: `0 0 8px ${isOnline ? "#00E676" : "#FFB300"}`
                }}
            />
            <VuiTypography variant="caption" color={isOnline ? "success" : "warning"} fontWeight="bold">
                {status}
            </VuiTypography>
        </Box>
    );
};

const StatItem = ({ icon: Icon, label, value, color = "white" }) => (
    <VuiBox 
        display="flex" 
        alignItems="center" 
        justifyContent="space-between"
        p={1.5}
        sx={{
            background: "rgba(0, 0, 0, 0.2)",
            borderRadius: "12px",
            border: "1px solid rgba(255, 255, 255, 0.05)"
        }}
    >
        <VuiBox display="flex" alignItems="center" gap={1.5}>
            <Icon size={16} color="#0075FF" />
            <VuiTypography color="text" variant="caption" fontWeight="medium">{label}</VuiTypography>
        </VuiBox>
        <VuiTypography color={color} variant="button" fontWeight="bold">{value}</VuiTypography>
    </VuiBox>
);

function OverlordStatus() {
    const [restarting, setRestarting] = useState(false);
    const [status, setStatus] = useState({
        pid: "---",
        uptime: "---",
        restarts: 0,
        healthCheck: "CHECKING",
        memoryMb: 0,
        cpuPercent: 0
    });

    useEffect(() => {
        const fetchStatus = async () => {
            try {
                const response = await fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/overlord/status`);
                if (response.ok) {
                    const data = await response.json();
                    setStatus({
                        pid: data.pid || "N/A",
                        uptime: formatUptime(data.uptime_seconds),
                        restarts: data.restarts_24h || 0,
                        healthCheck: data.healthy ? "PASS" : "FAIL",
                        memoryMb: data.memory_mb || 0,
                        cpuPercent: data.cpu_percent || 0
                    });
                } else {
                    setStatus(prev => ({ ...prev, healthCheck: "OFFLINE" }));
                }
            } catch (error) {
                setStatus(prev => ({ ...prev, healthCheck: "OFFLINE" }));
            }
        };

        fetchStatus();
        const interval = setInterval(fetchStatus, 10000);
        return () => clearInterval(interval);
    }, []);

    const formatUptime = (seconds) => {
        if (!seconds) return "---";
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        
        if (days > 0) return `${days}d ${hours}h ${minutes}m`;
        if (hours > 0) return `${hours}h ${minutes}m`;
        return `${minutes}m`;
    };

    const handleRestart = async () => {
        if (!window.confirm("Are you sure you want to FORCE RESTART the Trading Bot?")) return;

        setRestarting(true);
        try {
            await fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/overlord/restart`, { method: "POST" });
            alert("Restart Signal Sent. Overlord will revive the system shortly.");
        } catch (e) {
            alert("Failed to contact Overlord.");
        }
        setRestarting(false);
    };

    return (
        <Card 
            sx={{ 
                height: "100%",
                background: "linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.69) 76.65%)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: "20px"
            }}
        >
            <VuiBox p={3}>
                {/* Header */}
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                    <VuiBox display="flex" alignItems="center" gap={2}>
                        <VuiBox
                            sx={{
                                width: 45,
                                height: 45,
                                borderRadius: "12px",
                                background: "linear-gradient(135deg, rgba(0, 230, 118, 0.3) 0%, rgba(0, 230, 118, 0.1) 100%)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center"
                            }}
                        >
                            <IoShieldCheckmark size={24} color="#00E676" />
                        </VuiBox>
                        <VuiBox>
                            <VuiTypography variant="lg" fontWeight="bold" color="white">
                                Overlord Watchdog
                            </VuiTypography>
                            <VuiTypography variant="caption" color="text">
                                Process Monitor & Health Check
                            </VuiTypography>
                        </VuiBox>
                    </VuiBox>
                    <StatusBadge status={status.healthCheck} />
                </VuiBox>

                {/* Stats Grid */}
                <Stack spacing={1.5} mb={3}>
                    <StatItem icon={IoServer} label="Process ID" value={status.pid} />
                    <StatItem icon={FaClock} label="Uptime" value={status.uptime} color="success" />
                    <StatItem icon={FaMemory} label="Memory Usage" value={`${status.memoryMb.toFixed(1)} MB`} />
                    <StatItem icon={FaMicrochip} label="CPU Usage" value={`${status.cpuPercent.toFixed(1)}%`} />
                    <StatItem 
                        icon={IoRefresh} 
                        label="Restarts (24h)" 
                        value={status.restarts}
                        color={status.restarts > 0 ? "warning" : "success"} 
                    />
                </Stack>

                {/* Restart Button */}
                <VuiButton
                    color="error"
                    variant="contained"
                    fullWidth
                    onClick={handleRestart}
                    disabled={restarting}
                    sx={{
                        background: "linear-gradient(135deg, #FF5252 0%, #D32F2F 100%)",
                        "&:hover": {
                            background: "linear-gradient(135deg, #FF6B6B 0%, #E53935 100%)"
                        }
                    }}
                >
                    {restarting ? "RESTARTING..." : "EMERGENCY RESTART"}
                </VuiButton>
            </VuiBox>
        </Card>
    );
}

export default OverlordStatus;

