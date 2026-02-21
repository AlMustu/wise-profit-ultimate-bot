import React, { useState, useEffect } from "react";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import { IoServer, IoRefresh, IoCheckmarkCircle, IoWarning, IoCloseCircle, IoPulse, IoTime, IoCloud, IoHardwareChip } from "react-icons/io5";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

function SystemHealthDashboard() {
    const [health, setHealth] = useState(null);
    const [detailedHealth, setDetailedHealth] = useState(null);
    const [auditLog, setAuditLog] = useState([]);
    const [loading, setLoading] = useState(false);

    const cardStyle = {
        background: 'linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)',
        p: 3, height: '100%'
    };

    const fetchHealth = async () => {
        setLoading(true);
        try {
            const [healthRes, detailedRes, auditRes] = await Promise.all([
                fetch(`${API_BASE}/api/advanced/health`),
                fetch(`${API_BASE}/api/advanced/health/detailed`),
                fetch(`${API_BASE}/api/advanced/audit-log?limit=20`)
            ]);

            if (healthRes.ok) setHealth(await healthRes.json());
            if (detailedRes.ok) setDetailedHealth(await detailedRes.json());
            if (auditRes.ok) setAuditLog((await auditRes.json()).logs || []);
        } catch (e) {
            console.error("Failed to fetch health:", e);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchHealth();
        const interval = setInterval(fetchHealth, 30000); // Refresh every 30s
        return () => clearInterval(interval);
    }, []);

    const getStatusIcon = (status) => {
        if (status === 'healthy' || status === 'connected' || status === 'running')
            return <IoCheckmarkCircle color="#01B574" size={20} />;
        if (status === 'warning') return <IoWarning color="#FFD700" size={20} />;
        return <IoCloseCircle color="#FF6B6B" size={20} />;
    };

    const getStatusColor = (status) => {
        if (status === 'healthy' || status === 'connected' || status === 'running') return '#01B574';
        if (status === 'warning') return '#FFD700';
        return '#FF6B6B';
    };

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                {/* Header */}
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
                    <VuiBox>
                        <VuiTypography variant="h4" color="white" fontWeight="bold" display="flex" alignItems="center" gap={1}>
                            <IoServer size={28} color="#01B574" />
                            System Health
                        </VuiTypography>
                        <VuiTypography variant="button" color="text">Infrastructure monitoring, API status, and audit logging</VuiTypography>
                    </VuiBox>
                    <VuiBox display="flex" gap={2} alignItems="center">
                        <Chip
                            label={health?.status?.toUpperCase() || 'CHECKING'}
                            sx={{
                                bgcolor: health?.status === 'healthy' ? 'rgba(1,181,116,0.2)' : 'rgba(255,215,0,0.2)',
                                color: health?.status === 'healthy' ? '#01B574' : '#FFD700',
                                fontWeight: 'bold'
                            }}
                        />
                        <VuiButton variant="outlined" color="info" onClick={fetchHealth} startIcon={<IoRefresh />}>Refresh</VuiButton>
                    </VuiBox>
                </VuiBox>

                {/* Overview Cards */}
                <Grid container spacing={3} mb={3}>
                    <Grid item xs={6} md={3}>
                        <Card sx={cardStyle}>
                            <VuiBox display="flex" flexDirection="column" alignItems="center">
                                <IoPulse size={40} color="#0075FF" />
                                <VuiTypography variant="caption" color="text" mt={1}>API Latency</VuiTypography>
                                <VuiTypography variant="h4" color="white">{detailedHealth?.api?.latency_ms || 0}ms</VuiTypography>
                            </VuiBox>
                        </Card>
                    </Grid>
                    <Grid item xs={6} md={3}>
                        <Card sx={cardStyle}>
                            <VuiBox display="flex" flexDirection="column" alignItems="center">
                                <IoTime size={40} color="#01B574" />
                                <VuiTypography variant="caption" color="text" mt={1}>Uptime</VuiTypography>
                                <VuiTypography variant="h4" color="white">{detailedHealth?.uptime_hours || 0}h</VuiTypography>
                            </VuiBox>
                        </Card>
                    </Grid>
                    <Grid item xs={6} md={3}>
                        <Card sx={cardStyle}>
                            <VuiBox display="flex" flexDirection="column" alignItems="center">
                                <IoHardwareChip size={40} color="#FFD700" />
                                <VuiTypography variant="caption" color="text" mt={1}>CPU Usage</VuiTypography>
                                <VuiTypography variant="h4" color="white">{detailedHealth?.cpu_usage_pct || 0}%</VuiTypography>
                            </VuiBox>
                        </Card>
                    </Grid>
                    <Grid item xs={6} md={3}>
                        <Card sx={cardStyle}>
                            <VuiBox display="flex" flexDirection="column" alignItems="center">
                                <IoCloud size={40} color="#FF6B6B" />
                                <VuiTypography variant="caption" color="text" mt={1}>Memory Usage</VuiTypography>
                                <VuiTypography variant="h4" color="white">{detailedHealth?.memory_usage_pct || 0}%</VuiTypography>
                            </VuiBox>
                        </Card>
                    </Grid>
                </Grid>

                <Grid container spacing={3}>
                    {/* Component Status */}
                    <Grid item xs={12} md={6}>
                        <Card sx={cardStyle}>
                            <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>Component Status</VuiTypography>

                            {/* API */}
                            <VuiBox p={2} mb={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2}>
                                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                                    <VuiTypography variant="button" color="white" display="flex" alignItems="center" gap={1}>
                                        {getStatusIcon(detailedHealth?.api?.status)} API Server
                                    </VuiTypography>
                                    <Chip label={detailedHealth?.api?.status || 'checking'} size="small" sx={{ bgcolor: `${getStatusColor(detailedHealth?.api?.status)}20`, color: getStatusColor(detailedHealth?.api?.status) }} />
                                </VuiBox>
                                <VuiTypography variant="caption" color="text">
                                    {detailedHealth?.api?.requests_per_minute || 0} req/min | Error Rate: {detailedHealth?.api?.error_rate || 0}%
                                </VuiTypography>
                            </VuiBox>

                            {/* Database */}
                            <VuiBox p={2} mb={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2}>
                                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                                    <VuiTypography variant="button" color="white" display="flex" alignItems="center" gap={1}>
                                        {getStatusIcon(detailedHealth?.database?.status)} Database
                                    </VuiTypography>
                                    <Chip label={detailedHealth?.database?.status || 'checking'} size="small" sx={{ bgcolor: `${getStatusColor(detailedHealth?.database?.status)}20`, color: getStatusColor(detailedHealth?.database?.status) }} />
                                </VuiBox>
                                <VuiTypography variant="caption" color="text">
                                    {detailedHealth?.database?.connections || 0} connections | Avg Query: {detailedHealth?.database?.query_time_avg_ms || 0}ms
                                </VuiTypography>
                            </VuiBox>

                            {/* Workers */}
                            <VuiTypography variant="button" color="text" mb={1} display="block">Background Workers</VuiTypography>
                            {detailedHealth?.workers && Object.entries(detailedHealth.workers).map(([worker, status]) => (
                                <VuiBox key={worker} display="flex" justifyContent="space-between" alignItems="center" p={1} borderBottom="1px solid rgba(255,255,255,0.05)">
                                    <VuiTypography variant="caption" color="text" display="flex" alignItems="center" gap={1}>
                                        {getStatusIcon(status)} {worker.replace('_', ' ')}
                                    </VuiTypography>
                                    <Chip label={status} size="small" sx={{ bgcolor: `${getStatusColor(status)}20`, color: getStatusColor(status), height: 20 }} />
                                </VuiBox>
                            ))}
                        </Card>
                    </Grid>

                    {/* Exchange Connections */}
                    <Grid item xs={12} md={6}>
                        <Card sx={cardStyle}>
                            <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>Exchange Connections</VuiTypography>

                            {detailedHealth?.exchanges && Object.entries(detailedHealth.exchanges).map(([exchange, status]) => (
                                <VuiBox key={exchange} p={2} mb={2} bgcolor="rgba(255,255,255,0.03)" borderRadius={2}>
                                    <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                                        <VuiTypography variant="button" color="white" display="flex" alignItems="center" gap={1} sx={{ textTransform: 'capitalize' }}>
                                            {getStatusIcon(status)} {exchange}
                                        </VuiTypography>
                                        <Chip label={status} size="small" sx={{ bgcolor: `${getStatusColor(status)}20`, color: getStatusColor(status) }} />
                                    </VuiBox>
                                </VuiBox>
                            ))}

                            {/* Resource Usage */}
                            <VuiTypography variant="h6" color="white" fontWeight="bold" mt={3} mb={2}>Resource Usage</VuiTypography>
                            <VuiBox mb={2}>
                                <VuiBox display="flex" justifyContent="space-between" mb={1}>
                                    <VuiTypography variant="caption" color="text">CPU</VuiTypography>
                                    <VuiTypography variant="caption" color="text">{detailedHealth?.cpu_usage_pct || 0}%</VuiTypography>
                                </VuiBox>
                                <LinearProgress
                                    variant="determinate"
                                    value={detailedHealth?.cpu_usage_pct || 0}
                                    sx={{
                                        bgcolor: 'rgba(255,255,255,0.1)',
                                        '& .MuiLinearProgress-bar': {
                                            bgcolor: detailedHealth?.cpu_usage_pct > 80 ? '#FF6B6B' : detailedHealth?.cpu_usage_pct > 60 ? '#FFD700' : '#01B574'
                                        }
                                    }}
                                />
                            </VuiBox>
                            <VuiBox>
                                <VuiBox display="flex" justifyContent="space-between" mb={1}>
                                    <VuiTypography variant="caption" color="text">Memory</VuiTypography>
                                    <VuiTypography variant="caption" color="text">{detailedHealth?.memory_usage_pct || 0}%</VuiTypography>
                                </VuiBox>
                                <LinearProgress
                                    variant="determinate"
                                    value={detailedHealth?.memory_usage_pct || 0}
                                    sx={{
                                        bgcolor: 'rgba(255,255,255,0.1)',
                                        '& .MuiLinearProgress-bar': {
                                            bgcolor: detailedHealth?.memory_usage_pct > 80 ? '#FF6B6B' : detailedHealth?.memory_usage_pct > 60 ? '#FFD700' : '#0075FF'
                                        }
                                    }}
                                />
                            </VuiBox>
                        </Card>
                    </Grid>

                    {/* Audit Log */}
                    <Grid item xs={12}>
                        <Card sx={cardStyle}>
                            <VuiTypography variant="h6" color="white" fontWeight="bold" mb={3}>Audit Log (Recent Activity)</VuiTypography>
                            {auditLog.length === 0 ? (
                                <VuiTypography variant="button" color="text">No audit entries yet</VuiTypography>
                            ) : (
                                <VuiBox sx={{ maxHeight: 300, overflow: 'auto' }}>
                                    {auditLog.map((log, idx) => (
                                        <VuiBox key={idx} display="flex" justifyContent="space-between" alignItems="center" p={1.5} borderBottom="1px solid rgba(255,255,255,0.05)">
                                            <VuiBox display="flex" gap={2} alignItems="center">
                                                <Chip label={log.action} size="small" sx={{ bgcolor: 'rgba(0,117,255,0.2)', color: '#0075FF', minWidth: 80 }} />
                                                <VuiTypography variant="button" color="white">{JSON.stringify(log.details).substring(0, 50)}...</VuiTypography>
                                            </VuiBox>
                                            <VuiBox textAlign="right">
                                                <VuiTypography variant="caption" color="text">{log.user}</VuiTypography>
                                                <VuiTypography variant="caption" color="text" display="block">{new Date(log.timestamp).toLocaleString()}</VuiTypography>
                                            </VuiBox>
                                        </VuiBox>
                                    ))}
                                </VuiBox>
                            )}
                        </Card>
                    </Grid>
                </Grid>
            </VuiBox>
            <Footer />
        </DashboardLayout>
    );
}

export default SystemHealthDashboard;
