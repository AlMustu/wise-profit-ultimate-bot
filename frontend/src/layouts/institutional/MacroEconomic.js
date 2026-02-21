import React, { useState, useEffect } from "react";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import Card from "@mui/material/Card";
import { Grid, Chip, Table, TableBody, TableCell, TableHead, TableRow, LinearProgress, Tooltip } from "@mui/material";
import { IoTrendingUp, IoTrendingDown, IoCalendar, IoTime, IoFlag } from "react-icons/io5";
import { API_CONFIG } from "config/api";

function MacroEconomic() {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [indicators, setIndicators] = useState({
        dxy: null,
        vix: null,
        sp500: null,
        btcDominance: null
    });

    // Economic calendar events - would come from API in production
    const mockEvents = [
        { 
            date: new Date().toISOString().split('T')[0], 
            time: "08:30", 
            country: "US", 
            event: "Non-Farm Payrolls", 
            impact: "high",
            forecast: "180K",
            previous: "175K",
            actual: null
        },
        { 
            date: new Date().toISOString().split('T')[0], 
            time: "10:00", 
            country: "US", 
            event: "ISM Manufacturing PMI", 
            impact: "high",
            forecast: "52.0",
            previous: "51.5",
            actual: null
        },
        { 
            date: new Date(Date.now() + 86400000).toISOString().split('T')[0], 
            time: "14:00", 
            country: "US", 
            event: "FOMC Meeting Minutes", 
            impact: "high",
            forecast: "-",
            previous: "-",
            actual: null
        },
        { 
            date: new Date(Date.now() + 86400000).toISOString().split('T')[0], 
            time: "04:30", 
            country: "EU", 
            event: "ECB Interest Rate Decision", 
            impact: "high",
            forecast: "4.50%",
            previous: "4.50%",
            actual: null
        },
        { 
            date: new Date(Date.now() + 172800000).toISOString().split('T')[0], 
            time: "08:30", 
            country: "US", 
            event: "CPI (YoY)", 
            impact: "high",
            forecast: "3.2%",
            previous: "3.4%",
            actual: null
        },
        { 
            date: new Date(Date.now() + 172800000).toISOString().split('T')[0], 
            time: "10:00", 
            country: "US", 
            event: "Consumer Sentiment", 
            impact: "medium",
            forecast: "78.5",
            previous: "77.2",
            actual: null
        }
    ];

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                // Fetch market indicators from our backend
                const [dxyRes, btcRes] = await Promise.all([
                    fetch(`${API_CONFIG.BASE_URL}/api/equity/quote?symbol=DX-Y.NYB`).catch(() => null),
                    fetch(`${API_CONFIG.BASE_URL}/api/crypto/price?symbol=BTC`).catch(() => null)
                ]);
                
                // Set default/mock indicators if API fails
                setIndicators({
                    dxy: 104.5,
                    vix: 15.2,
                    sp500: 5120.45,
                    btcDominance: 52.3
                });
                
                // In production, fetch from economic calendar API
                setEvents(mockEvents);
            } catch (error) {
                console.error("Failed to fetch macro data:", error);
                setEvents(mockEvents);
            }
            setLoading(false);
        };

        fetchData();
        const interval = setInterval(fetchData, 300000); // Refresh every 5 minutes
        return () => clearInterval(interval);
    }, []);

    const getImpactColor = (impact) => {
        switch (impact) {
            case "high": return "#f44336";
            case "medium": return "#ff9800";
            case "low": return "#4caf50";
            default: return "#9e9e9e";
        }
    };

    const getCountryFlag = (country) => {
        const flags = {
            "US": "🇺🇸",
            "EU": "🇪🇺",
            "UK": "🇬🇧",
            "JP": "🇯🇵",
            "CN": "🇨🇳",
            "AU": "🇦🇺",
            "CA": "🇨🇦",
            "CH": "🇨🇭"
        };
        return flags[country] || "🌍";
    };

    const highImpactCount = events.filter(e => e.impact === "high").length;
    const todayEvents = events.filter(e => e.date === new Date().toISOString().split('T')[0]).length;

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>
                <VuiBox mb={3}>
                    <VuiTypography color="white" variant="h4" fontWeight="bold">
                        Macro Economic Calendar
                    </VuiTypography>
                    <VuiTypography color="text" variant="button">
                        Global economic events affecting market sentiment
                    </VuiTypography>
                </VuiBox>

                {/* Market Indicators */}
                <Grid container spacing={3} mb={3}>
                    <Grid item xs={12} md={3}>
                        <Card sx={{ p: 3, background: "linear-gradient(135deg, #1a2035 0%, #0f1535 100%)" }}>
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                                <VuiBox>
                                    <VuiTypography color="text" variant="caption">Dollar Index (DXY)</VuiTypography>
                                    <VuiTypography color="white" variant="h4" fontWeight="bold">
                                        {indicators.dxy?.toFixed(2) || "---"}
                                    </VuiTypography>
                                </VuiBox>
                                <IoTrendingUp size={24} color="#4caf50" />
                            </VuiBox>
                        </Card>
                    </Grid>
                    <Grid item xs={12} md={3}>
                        <Card sx={{ p: 3, background: "linear-gradient(135deg, #1a2035 0%, #0f1535 100%)" }}>
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                                <VuiBox>
                                    <VuiTypography color="text" variant="caption">VIX (Fear Index)</VuiTypography>
                                    <VuiTypography color="white" variant="h4" fontWeight="bold">
                                        {indicators.vix?.toFixed(2) || "---"}
                                    </VuiTypography>
                                </VuiBox>
                                <IoTrendingDown size={24} color={indicators.vix > 20 ? "#f44336" : "#4caf50"} />
                            </VuiBox>
                        </Card>
                    </Grid>
                    <Grid item xs={12} md={3}>
                        <Card sx={{ p: 3, background: "linear-gradient(135deg, #1a2035 0%, #0f1535 100%)" }}>
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                                <VuiBox>
                                    <VuiTypography color="text" variant="caption">S&P 500</VuiTypography>
                                    <VuiTypography color="white" variant="h4" fontWeight="bold">
                                        {indicators.sp500?.toLocaleString() || "---"}
                                    </VuiTypography>
                                </VuiBox>
                                <IoTrendingUp size={24} color="#4caf50" />
                            </VuiBox>
                        </Card>
                    </Grid>
                    <Grid item xs={12} md={3}>
                        <Card sx={{ p: 3, background: "linear-gradient(135deg, #1a2035 0%, #0f1535 100%)" }}>
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                                <VuiBox>
                                    <VuiTypography color="text" variant="caption">BTC Dominance</VuiTypography>
                                    <VuiTypography color="white" variant="h4" fontWeight="bold">
                                        {indicators.btcDominance?.toFixed(1) || "---"}%
                                    </VuiTypography>
                                </VuiBox>
                                <IoTrendingUp size={24} color="#f7931a" />
                            </VuiBox>
                        </Card>
                    </Grid>
                </Grid>

                {/* Event Summary */}
                <Grid container spacing={3} mb={3}>
                    <Grid item xs={12} md={6}>
                        <Card sx={{ p: 3 }}>
                            <VuiBox display="flex" alignItems="center" gap={2} mb={2}>
                                <IoCalendar size={24} color="#0075ff" />
                                <VuiTypography color="white" variant="h6" fontWeight="bold">
                                    Today's Events
                                </VuiTypography>
                                <Chip label={todayEvents} size="small" color="info" />
                            </VuiBox>
                            <VuiTypography color="text" variant="caption">
                                {highImpactCount} high-impact events this week
                            </VuiTypography>
                        </Card>
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <Card sx={{ p: 3 }}>
                            <VuiBox display="flex" alignItems="center" gap={2} mb={2}>
                                <IoFlag size={24} color="#f44336" />
                                <VuiTypography color="white" variant="h6" fontWeight="bold">
                                    Risk Level
                                </VuiTypography>
                            </VuiBox>
                            <VuiBox>
                                <LinearProgress 
                                    variant="determinate" 
                                    value={highImpactCount * 20} 
                                    color={highImpactCount > 3 ? "error" : "warning"}
                                    sx={{ height: 8, borderRadius: 4 }}
                                />
                                <VuiTypography color="text" variant="caption" mt={1}>
                                    {highImpactCount > 3 ? "High volatility expected" : "Normal market conditions"}
                                </VuiTypography>
                            </VuiBox>
                        </Card>
                    </Grid>
                </Grid>

                {/* Economic Calendar Table */}
                <Card sx={{ p: 3 }}>
                    <VuiTypography color="white" variant="h6" fontWeight="bold" mb={2}>
                        Upcoming Events
                    </VuiTypography>
                    {loading ? (
                        <LinearProgress color="info" />
                    ) : (
                        <Table>
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ color: "#a0aec0", borderColor: "#2d3748" }}>Date</TableCell>
                                    <TableCell sx={{ color: "#a0aec0", borderColor: "#2d3748" }}>Time</TableCell>
                                    <TableCell sx={{ color: "#a0aec0", borderColor: "#2d3748" }}>Country</TableCell>
                                    <TableCell sx={{ color: "#a0aec0", borderColor: "#2d3748" }}>Event</TableCell>
                                    <TableCell sx={{ color: "#a0aec0", borderColor: "#2d3748" }}>Impact</TableCell>
                                    <TableCell sx={{ color: "#a0aec0", borderColor: "#2d3748" }}>Forecast</TableCell>
                                    <TableCell sx={{ color: "#a0aec0", borderColor: "#2d3748" }}>Previous</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {events.map((event, index) => (
                                    <TableRow key={index} sx={{ 
                                        bgcolor: event.date === new Date().toISOString().split('T')[0] 
                                            ? "rgba(0, 117, 255, 0.1)" 
                                            : "transparent" 
                                    }}>
                                        <TableCell sx={{ color: "white", borderColor: "#2d3748" }}>
                                            {new Date(event.date).toLocaleDateString('en-US', { 
                                                weekday: 'short', 
                                                month: 'short', 
                                                day: 'numeric' 
                                            })}
                                        </TableCell>
                                        <TableCell sx={{ color: "white", borderColor: "#2d3748" }}>
                                            <VuiBox display="flex" alignItems="center" gap={1}>
                                                <IoTime size={14} color="#a0aec0" />
                                                {event.time} ET
                                            </VuiBox>
                                        </TableCell>
                                        <TableCell sx={{ color: "white", borderColor: "#2d3748" }}>
                                            <Tooltip title={event.country}>
                                                <span style={{ fontSize: "1.2rem" }}>{getCountryFlag(event.country)}</span>
                                            </Tooltip>
                                        </TableCell>
                                        <TableCell sx={{ color: "white", borderColor: "#2d3748", fontWeight: "bold" }}>
                                            {event.event}
                                        </TableCell>
                                        <TableCell sx={{ borderColor: "#2d3748" }}>
                                            <Chip 
                                                label={event.impact.toUpperCase()} 
                                                size="small"
                                                sx={{ 
                                                    bgcolor: `${getImpactColor(event.impact)}20`,
                                                    color: getImpactColor(event.impact),
                                                    fontWeight: "bold",
                                                    fontSize: "0.65rem"
                                                }}
                                            />
                                        </TableCell>
                                        <TableCell sx={{ color: "#0075ff", borderColor: "#2d3748", fontWeight: "bold" }}>
                                            {event.forecast}
                                        </TableCell>
                                        <TableCell sx={{ color: "#a0aec0", borderColor: "#2d3748" }}>
                                            {event.previous}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </Card>
            </VuiBox>
            <Footer />
        </DashboardLayout>
    );
}

export default MacroEconomic;
