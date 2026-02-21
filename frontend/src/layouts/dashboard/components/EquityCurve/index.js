import React, { useState, useEffect, useMemo } from "react";
import { Card } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import LineChart from "examples/Charts/LineCharts/LineChart";
import { lineChartOptionsDashboard } from "layouts/dashboard/data/lineChartOptions";
import { API_CONFIG } from "config/api";

// Helper to format dates
const formatDate = (isoString) => {
    const date = new Date(isoString);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

const EquityCurve = () => {
    const [seriesData, setSeriesData] = useState([]);
    const [categories, setCategories] = useState([]);
    const [stats, setStats] = useState({ alpha: 0, current: 0 });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchEquity = async () => {
            try {
                const response = await fetch(`${API_CONFIG.BASE_URL}/api/equity/curve`);
                if (response.ok) {
                    const data = await response.json();

                    // Backend returns { labels: [], series: [{name, data}] }
                    if (Array.isArray(data.series) && data.series.length > 0) {
                        setSeriesData(data.series);
                        setCategories(Array.isArray(data.labels) ? data.labels : []);

                        // Calculate stats from portfolio series (first series)
                        const portfolioValues = data.series[0].data;
                        if (portfolioValues.length > 0) {
                            const start = portfolioValues[0];
                            const current = portfolioValues[portfolioValues.length - 1];
                            const pctChange = start !== 0 ? ((current - start) / start) * 100 : 0;

                            setStats({
                                alpha: pctChange.toFixed(2),
                                current: current.toFixed(2)
                            });
                        }
                    }
                }
            } catch (error) {
                console.error("Equity fetch error:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchEquity();
        const interval = setInterval(fetchEquity, 10000); // 10s Live Update
        return () => clearInterval(interval);
    }, []);

    // Merge dynamic categories with base options
    const chartOptions = useMemo(() => {
        return {
            ...lineChartOptionsDashboard,
            xaxis: {
                ...lineChartOptionsDashboard.xaxis,
                categories: categories,
                labels: {
                    ...lineChartOptionsDashboard.xaxis.labels,
                    show: true, // Ensure labels show
                    rotate: -45, // Rotate for readability
                }
            },
            yaxis: {
                ...lineChartOptionsDashboard.yaxis,
                min: (min) => min * 0.99, // Dynamic scaling
                max: (max) => max * 1.01
            },
            tooltip: {
                theme: "dark",
                x: {
                    show: true
                }
            }
        };
    }, [categories]);

    return (
        <Card sx={{ height: "100%" }}>
            <VuiBox sx={{ height: "100%" }}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb="20px">
                    <VuiBox>
                        <VuiTypography variant="lg" color="white" fontWeight="bold">
                            Live Equity Curve
                        </VuiTypography>
                        <VuiTypography variant="button" color="text" fontWeight="regular">
                            Current Balance: <span style={{ color: "white", fontWeight: "bold" }}>${stats.current}</span>
                        </VuiTypography>
                    </VuiBox>
                    <VuiBox display="flex" alignItems="center">
                        <VuiTypography variant="button" color={stats.alpha >= 0 ? "success" : "error"} fontWeight="bold">
                            {stats.alpha >= 0 ? "+" : ""}{stats.alpha}%
                        </VuiTypography>
                    </VuiBox>
                </VuiBox>

                <VuiBox sx={{ height: "310px" }}>
                    {loading ? (
                        <VuiBox display="flex" alignItems="center" justifyContent="center" height="100%">
                            <VuiTypography variant="button" color="text">Syncing Ledger...</VuiTypography>
                        </VuiBox>
                    ) : (
                        <LineChart
                            lineChartData={seriesData}
                            lineChartOptions={chartOptions}
                        />
                    )}
                </VuiBox>
            </VuiBox>
        </Card>
    );
};

export default EquityCurve;
