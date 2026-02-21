
import React, { useState, useEffect } from "react";
import ApexCharts from "react-apexcharts";
import { Card, Typography } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { ProGuard } from "components/ProGuard";
import { API_CONFIG } from "config/api";

const API_BASE = API_CONFIG.BASE_URL;

const SwarmRadar = () => {
    const [swarmData, setSwarmData] = useState({
        votes: { Technical: 50, Fundamental: 50, Sentiment: 50, Fractal: 50, AltData: 50 },
        dominant_agent: "Loading...",
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchSwarmConsensus = async () => {
            try {
                const response = await fetch(`${API_BASE}/api/dashboard/swarm/consensus`);
                if (response.ok) {
                    const data = await response.json();
                    setSwarmData(data);
                }
            } catch (error) {
                console.warn("Swarm consensus fetch failed:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchSwarmConsensus();
        const interval = setInterval(fetchSwarmConsensus, 4000);
        return () => clearInterval(interval);
    }, []);

    const chartOptions = {
        chart: {
            toolbar: { show: false },
            type: 'radar',
        },
        xaxis: {
            categories: ['Technical', 'Fundamental', 'Sentiment', 'Fractal', 'Alt. Data']
        },
        yaxis: {
            show: false,
            max: 100,
            min: 0,
        },
        stroke: {
            width: 2,
            colors: ['#0075FF'],
        },
        fill: {
            opacity: 0.2,
            colors: ['#0075FF'],
        },
        markers: {
            size: 0,
        },
        tooltip: {
            theme: 'dark',
        },
        theme: {
            mode: 'dark',
        }
    };

    const chartSeries = [{
        name: 'AI Agents Vote',
        data: [
            swarmData.votes.Technical,
            swarmData.votes.Fundamental,
            swarmData.votes.Sentiment,
            swarmData.votes.Fractal,
            swarmData.votes.AltData,
        ],
    }];

    return (
        <Card sx={{ height: "100%", minHeight: "300px" }}>
            <VuiBox mb="24px">
                <VuiTypography variant="lg" color="white" fontWeight="bold">
                    Swarm Intelligence
                </VuiTypography>
                <VuiTypography variant="button" color="text" fontWeight="regular">
                    {loading ? "Connecting to Swarm..." : "Real-time Consensus"}
                </VuiTypography>
            </VuiBox>

            {/* Protected by SaaS Guard */}
            <ProGuard>
                <VuiBox sx={{ height: "300px" }}>
                    <ApexCharts
                        options={chartOptions}
                        series={chartSeries}
                        type="radar"
                        height={280}
                        width="100%"
                    />
                </VuiBox>
                <VuiBox mt={2}>
                    <Typography variant="caption" color="gray" display="block" textAlign="center">
                        Dominant Agent: <strong>{swarmData.dominant_agent}</strong>
                    </Typography>
                </VuiBox>
            </ProGuard>
        </Card>
    );
};

export default SwarmRadar;
