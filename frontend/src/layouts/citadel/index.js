import React, { useState, useEffect } from "react";
import Grid from "@mui/material/Grid";
import { Card, Stack, Icon, LinearProgress, Box, keyframes } from "@mui/material";

import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";

import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";

import { IoShieldCheckmark, IoGitNetwork, IoCodeWorking, IoPulse, IoServer, IoWarning, IoCheckmarkCircle } from "react-icons/io5";
import { FaGhost, FaBrain, FaDna, FaRobot, FaHeart } from "react-icons/fa";
import { API_CONFIG } from "config/api";

import OverlordStatus from "layouts/citadel/components/OverlordStatus";
import DarwinEvolution from "layouts/citadel/components/DarwinEvolution";
import GenesisConsole from "layouts/citadel/components/GenesisConsole";
import GhostControls from "layouts/citadel/components/GhostControls";

// Animations
const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
`;

const glow = keyframes`
  0%, 100% { box-shadow: 0 0 5px rgba(0, 117, 255, 0.5); }
  50% { box-shadow: 0 0 20px rgba(0, 117, 255, 0.8), 0 0 30px rgba(0, 212, 255, 0.4); }
`;

// GlassCard Component
const GlassCard = ({ children, sx = {}, glow: enableGlow = false }) => (
    <Card
        sx={{
            background: "linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.69) 76.65%)",
            backdropFilter: "blur(10px)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "20px",
            height: "100%",
            animation: enableGlow ? `${glow} 3s ease-in-out infinite` : "none",
            ...sx
        }}
    >
        {children}
    </Card>
);

// Status Indicator Component  
const StatusIndicator = ({ status, size = 10 }) => {
    const colors = {
        online: "#00E676",
        warning: "#FFB300",
        error: "#FF5252",
        checking: "#2196F3"
    };
    
    return (
        <Box
            sx={{
                width: size,
                height: size,
                borderRadius: "50%",
                backgroundColor: colors[status] || colors.checking,
                animation: status === "online" ? `${pulse} 2s ease-in-out infinite` : "none",
                boxShadow: `0 0 ${size}px ${colors[status] || colors.checking}`
            }}
        />
    );
};

// System KPI Card
const SystemKPI = ({ icon: IconComponent, title, value, subtitle, color = "info", status }) => (
    <GlassCard>
        <VuiBox p={2}>
            <VuiBox display="flex" justifyContent="space-between" alignItems="flex-start">
                <VuiBox>
                    <VuiTypography variant="caption" color="text" fontWeight="medium" textTransform="uppercase">
                        {title}
                    </VuiTypography>
                    <VuiTypography variant="h4" color="white" fontWeight="bold" mt={0.5}>
                        {value}
                    </VuiTypography>
                    <VuiBox display="flex" alignItems="center" gap={1} mt={0.5}>
                        {status && <StatusIndicator status={status} size={8} />}
                        <VuiTypography variant="caption" color={color}>
                            {subtitle}
                        </VuiTypography>
                    </VuiBox>
                </VuiBox>
                <VuiBox
                    sx={{
                        width: 48,
                        height: 48,
                        borderRadius: "12px",
                        background: `linear-gradient(135deg, ${
                            color === "success" ? "rgba(0, 230, 118, 0.3)" :
                            color === "warning" ? "rgba(255, 179, 0, 0.3)" :
                            color === "error" ? "rgba(255, 82, 82, 0.3)" :
                            "rgba(0, 117, 255, 0.3)"
                        } 0%, transparent 100%)`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center"
                    }}
                >
                    <IconComponent size={24} color={
                        color === "success" ? "#00E676" :
                        color === "warning" ? "#FFB300" :
                        color === "error" ? "#FF5252" : "#0075FF"
                    } />
                </VuiBox>
            </VuiBox>
        </VuiBox>
    </GlassCard>
);

function Citadel() {
    const [systemStats, setSystemStats] = useState({
        overlordStatus: "CHECKING",
        darwinGen: 0,
        genesisPatches: 0,
        ghostActive: false,
        uptime: "---",
        memoryUsage: 0
    });

    useEffect(() => {
        const fetchStats = async () => {
            try {
                // Fetch overlord status
                const overlordRes = await fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/overlord/status`);
                if (overlordRes.ok) {
                    const data = await overlordRes.json();
                    setSystemStats(prev => ({
                        ...prev,
                        overlordStatus: data.healthy ? "ONLINE" : "WARNING",
                        uptime: formatUptime(data.uptime_seconds),
                        memoryUsage: data.memory_mb || 0
                    }));
                }

                // Fetch darwin status  
                const darwinRes = await fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/darwin/status`);
                if (darwinRes.ok) {
                    const data = await darwinRes.json();
                    setSystemStats(prev => ({
                        ...prev,
                        darwinGen: data.generations
                    }));
                }

                // Fetch citadel stats for ghost/genesis
                const statsRes = await fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/stats`);
                if (statsRes.ok) {
                    const data = await statsRes.json();
                    setSystemStats(prev => ({
                        ...prev,
                        genesisPatches: data.genesis?.active_strategies || 0,
                        ghostActive: data.ghost?.enabled
                    }));
                }
            } catch (error) {
                console.error("Failed to fetch system stats:", error);
            }
        };

        fetchStats();
        const interval = setInterval(fetchStats, 15000);
        return () => clearInterval(interval);
    }, []);

    const formatUptime = (seconds) => {
        if (!seconds) return "---";
        const days = Math.floor(seconds / 86400);
        const hours = Math.floor((seconds % 86400) / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        if (days > 0) return `${days}d ${hours}h`;
        if (hours > 0) return `${hours}h ${mins}m`;
        return `${mins}m`;
    };

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                {/* Header */}
                <VuiBox mb={4}>
                    <VuiBox display="flex" alignItems="center" gap={2} mb={1}>
                        <VuiBox
                            sx={{
                                width: 50,
                                height: 50,
                                borderRadius: "14px",
                                background: "linear-gradient(135deg, #0075FF 0%, #00D4FF 100%)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                boxShadow: "0 4px 20px rgba(0, 117, 255, 0.4)"
                            }}
                        >
                            <FaBrain size={26} color="white" />
                        </VuiBox>
                        <VuiBox>
                            <VuiTypography 
                                variant="h3" 
                                color="white" 
                                fontWeight="bold"
                                sx={{
                                    background: "linear-gradient(90deg, #FFFFFF 0%, #0075FF 50%, #00D4FF 100%)",
                                    backgroundClip: "text",
                                    WebkitBackgroundClip: "text",
                                    WebkitTextFillColor: "transparent"
                                }}
                            >
                                Wise Profit Intelligence Hub
                            </VuiTypography>
                            <VuiBox display="flex" alignItems="center" gap={1}>
                                <StatusIndicator status={systemStats.overlordStatus === "ONLINE" ? "online" : "warning"} />
                                <VuiTypography variant="button" color="text">
                                    System Intelligence & Self-Healing Matrix
                                </VuiTypography>
                            </VuiBox>
                        </VuiBox>
                    </VuiBox>
                </VuiBox>

                {/* Top KPI Cards */}
                <Grid container spacing={3} mb={3}>
                    <Grid item xs={12} sm={6} xl={3}>
                        <SystemKPI
                            icon={IoShieldCheckmark}
                            title="Overlord Status"
                            value={systemStats.overlordStatus}
                            subtitle={`Uptime: ${systemStats.uptime}`}
                            color="success"
                            status={systemStats.overlordStatus === "ONLINE" ? "online" : "warning"}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} xl={3}>
                        <SystemKPI
                            icon={FaDna}
                            title="Darwin Evolution"
                            value={`Gen ${systemStats.darwinGen}`}
                            subtitle="Active Learning"
                            color="info"
                            status="online"
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} xl={3}>
                        <SystemKPI
                            icon={IoCodeWorking}
                            title="Genesis Strategies"
                            value={systemStats.genesisPatches}
                            subtitle="Custom Strategies"
                            color="warning"
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} xl={3}>
                        <SystemKPI
                            icon={FaGhost}
                            title="Ghost Protocol"
                            value={systemStats.ghostActive ? "ACTIVE" : "INACTIVE"}
                            subtitle="Stealth Trading"
                            color={systemStats.ghostActive ? "success" : "text"}
                            status={systemStats.ghostActive ? "online" : undefined}
                        />
                    </Grid>
                </Grid>

                {/* Main Content Grid */}
                <Grid container spacing={3}>
                    <Grid item xs={12} lg={6}>
                        <OverlordStatus />
                    </Grid>
                    <Grid item xs={12} lg={6}>
                        <DarwinEvolution />
                    </Grid>
                    <Grid item xs={12} lg={6}>
                        <GenesisConsole />
                    </Grid>
                    <Grid item xs={12} lg={6}>
                        <GhostControls />
                    </Grid>
                </Grid>

                {/* System Health Bar */}
                <VuiBox mt={3}>
                    <GlassCard>
                        <VuiBox p={2}>
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                                <VuiBox display="flex" alignItems="center" gap={1}>
                                    <FaHeart size={16} color="#FF5252" />
                                    <VuiTypography variant="button" color="white" fontWeight="medium">
                                        System Health
                                    </VuiTypography>
                                </VuiBox>
                                <VuiTypography variant="caption" color="success">
                                    All Systems Operational
                                </VuiTypography>
                            </VuiBox>
                            <Grid container spacing={2}>
                                {[
                                    { name: "Database", status: "online" },
                                    { name: "Trading Engine", status: "online" },
                                    { name: "AI Models", status: "online" },
                                    { name: "Market Data", status: "online" }
                                ].map((service, idx) => (
                                    <Grid item xs={6} md={3} key={idx}>
                                        <VuiBox display="flex" alignItems="center" gap={1}>
                                            <StatusIndicator status={service.status} size={8} />
                                            <VuiTypography variant="caption" color="text">
                                                {service.name}
                                            </VuiTypography>
                                        </VuiBox>
                                    </Grid>
                                ))}
                            </Grid>
                        </VuiBox>
                    </GlassCard>
                </VuiBox>

            </VuiBox>
            <Footer />
        </DashboardLayout>
    );
}

export default Citadel;
