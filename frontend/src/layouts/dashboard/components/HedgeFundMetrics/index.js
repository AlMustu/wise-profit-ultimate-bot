import React from "react";
import { Card, Grid, Tooltip } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { IoInformationCircle } from "react-icons/io5";

function MetricItem({ label, value, tooltip, color = "white" }) {
    return (
        <VuiBox textAlign="center" p={2} sx={{ borderRight: "1px solid rgba(255, 255, 255, 0.1)" }}>
            <VuiBox display="flex" justifyContent="center" alignItems="center" gap={0.5} mb={0.5}>
                <VuiTypography variant="caption" color="text" fontWeight="medium" textTransform="uppercase">
                    {label}
                </VuiTypography>
                <Tooltip title={tooltip} placement="top">
                    <VuiBox display="flex" color="text" sx={{ cursor: "pointer" }}><IoInformationCircle /></VuiBox>
                </Tooltip>
            </VuiBox>
            <VuiTypography variant="h4" color={color} fontWeight="bold">
                {value}
            </VuiTypography>
        </VuiBox>
    );
}

function HedgeFundMetrics({ data }) {
    // Default values if data missing
    const alpha = data?.alpha || "+0.00%";
    const beta = data?.beta || "1.00";
    const sharpe = data?.sharpe || "0.00";
    const sortino = data?.sortino || "0.00";
    const drawdown = data?.max_drawdown || "0.00%";
    const vol = data?.volatility || "0.00%";

    return (
        <Card sx={{ height: "100%", padding: "0px" }}>
            <VuiBox p={2} mb={1} display="flex" justifyContent="space-between" alignItems="center">
                <VuiTypography variant="h6" color="white" fontWeight="bold">
                    Institutional Performance Metrics
                </VuiTypography>
                <VuiTypography variant="caption" color="text">
                    Rolling 30-Day Window
                </VuiTypography>
            </VuiBox>

            <VuiBox p={1}>
                <Grid container alignItems="center" justifyContent="center">
                    <Grid item xs={6} md={4}><MetricItem label="Alpha (Excess)" value={alpha} color="success" tooltip="Returns above Benchmark (S&P 500)" /></Grid>
                    <Grid item xs={6} md={4}><MetricItem label="Beta (Market)" value={beta} color="info" tooltip="Volatility relative to Market (1.0 = Same)" /></Grid>
                    <Grid item xs={6} md={4}><MetricItem label="Sharpe Ratio" value={sharpe} color="warning" tooltip="Risk-Adjusted Return (Total Volatility)" /></Grid>

                    <Grid item xs={6} md={4}><MetricItem label="Sortino Ratio" value={sortino} color="warning" tooltip="Risk-Adjusted Return (Downside Volatility only)" /></Grid>
                    <Grid item xs={6} md={4}><MetricItem label="Max Drawdown" value={drawdown} color="error" tooltip="Maximum drop from peak equity" /></Grid>
                    <Grid item xs={6} md={4}><MetricItem label="Volatility (30d)" value={vol} color="text" tooltip="Standard Deviation of Returns" /></Grid>
                </Grid>
            </VuiBox>
        </Card>
    );
}

export default HedgeFundMetrics;
