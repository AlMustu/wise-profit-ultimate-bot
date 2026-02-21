import React, { useState, useEffect } from "react";
import { Card, Stack, LinearProgress, Box, keyframes } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import { IoGitNetwork, IoTrendingUp, IoFlash, IoLayers } from "react-icons/io5";
import { FaDna, FaTrophy, FaChartLine } from "react-icons/fa";
import { API_CONFIG } from "config/api";

const dnaHelix = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;

const FitnessBar = ({ value, max = 2.5, label }) => {
    const percent = Math.min(100, (value / max) * 100);
    return (
        <VuiBox>
            <VuiBox display="flex" justifyContent="space-between" mb={0.5}>
                <VuiTypography variant="caption" color="text">{label}</VuiTypography>
                <VuiTypography variant="caption" color="info" fontWeight="bold">{value.toFixed(2)}</VuiTypography>
            </VuiBox>
            <Box
                sx={{
                    height: 8,
                    borderRadius: 4,
                    background: "rgba(0, 0, 0, 0.3)",
                    overflow: "hidden"
                }}
            >
                <Box
                    sx={{
                        width: `${percent}%`,
                        height: "100%",
                        borderRadius: 4,
                        background: percent > 70 
                            ? "linear-gradient(90deg, #00E676 0%, #69F0AE 100%)"
                            : percent > 40 
                            ? "linear-gradient(90deg, #0075FF 0%, #00D4FF 100%)"
                            : "linear-gradient(90deg, #FFB300 0%, #FFC107 100%)",
                        transition: "width 0.5s ease"
                    }}
                />
            </Box>
        </VuiBox>
    );
};

const MetricChip = ({ icon: Icon, label, value }) => (
    <VuiBox 
        display="flex" 
        flexDirection="column"
        alignItems="center"
        p={1.5}
        sx={{
            flex: 1,
            background: "rgba(0, 117, 255, 0.1)",
            borderRadius: "12px",
            border: "1px solid rgba(0, 117, 255, 0.2)"
        }}
    >
        <Icon size={18} color="#0075FF" />
        <VuiTypography variant="h5" color="white" fontWeight="bold" mt={0.5}>{value}</VuiTypography>
        <VuiTypography variant="caption" color="text">{label}</VuiTypography>
    </VuiBox>
);

function DarwinEvolution() {
    const [evolutionData, setEvolutionData] = useState({
        champion: "Loading...",
        fitnessScore: 0,
        sharpeRatio: 0,
        mutationRate: 0,
        generations: 0,
        populationSize: 5,
        riskParams: {}
    });

    const [evolving, setEvolving] = useState(false);

    useEffect(() => {
        const fetchEvolutionData = async () => {
            try {
                const response = await fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/darwin/status`);
                if (response.ok) {
                    const data = await response.json();
                    setEvolutionData({
                        champion: data.champion_strategy || "Balanced Trader v1.0",
                        fitnessScore: data.fitness_score || 1.0,
                        sharpeRatio: data.sharpe_ratio || 1.0,
                        mutationRate: data.mutation_rate || 20,
                        generations: data.generations || 0,
                        populationSize: data.population_size || 5,
                        riskParams: data.risk_params || {}
                    });
                }
            } catch (error) {
                console.log("Darwin API not available, using defaults");
            }
        };
        
        fetchEvolutionData();
        const interval = setInterval(fetchEvolutionData, 30000);
        return () => clearInterval(interval);
    }, []);

    const triggerEvolution = async () => {
        setEvolving(true);
        try {
            await fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/darwin/evolve`, { method: "POST" });
        } catch (e) {
            console.error("Evolution trigger failed");
        }
        setTimeout(() => setEvolving(false), 5000);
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
                                background: "linear-gradient(135deg, rgba(0, 117, 255, 0.3) 0%, rgba(0, 212, 255, 0.1) 100%)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                animation: evolving ? `${dnaHelix} 2s linear infinite` : "none"
                            }}
                        >
                            <FaDna size={24} color="#0075FF" />
                        </VuiBox>
                        <VuiBox>
                            <VuiTypography variant="lg" fontWeight="bold" color="white">
                                Darwin Evolution
                            </VuiTypography>
                            <VuiTypography variant="caption" color="text">
                                Genetic Strategy Optimization
                            </VuiTypography>
                        </VuiBox>
                    </VuiBox>
                    <Box
                        sx={{
                            px: 1.5,
                            py: 0.5,
                            borderRadius: "20px",
                            background: "linear-gradient(135deg, rgba(0, 117, 255, 0.2) 0%, transparent 100%)",
                            border: "1px solid rgba(0, 117, 255, 0.3)"
                        }}
                    >
                        <VuiTypography variant="caption" color="info" fontWeight="bold">
                            Gen {evolutionData.generations}
                        </VuiTypography>
                    </Box>
                </VuiBox>

                {/* Champion Strategy */}
                <VuiBox 
                    mb={3} 
                    p={2}
                    sx={{
                        background: "linear-gradient(135deg, rgba(255, 215, 0, 0.1) 0%, rgba(255, 215, 0, 0.02) 100%)",
                        borderRadius: "12px",
                        border: "1px solid rgba(255, 215, 0, 0.2)"
                    }}
                >
                    <VuiBox display="flex" alignItems="center" gap={1} mb={1}>
                        <FaTrophy size={14} color="#FFD700" />
                        <VuiTypography variant="caption" color="warning" fontWeight="medium">
                            CURRENT CHAMPION
                        </VuiTypography>
                    </VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">
                        {evolutionData.champion}
                    </VuiTypography>
                </VuiBox>

                {/* Fitness Metrics */}
                <Stack spacing={2} mb={3}>
                    <FitnessBar 
                        value={evolutionData.sharpeRatio} 
                        max={2.5} 
                        label="Sharpe Ratio (Fitness)" 
                    />
                </Stack>

                {/* Stats Row */}
                <VuiBox display="flex" gap={1.5} mb={3}>
                    <MetricChip icon={IoLayers} label="Generations" value={evolutionData.generations} />
                    <MetricChip icon={IoFlash} label="Mutation" value={`${evolutionData.mutationRate}%`} />
                    <MetricChip icon={FaChartLine} label="Fitness" value={evolutionData.sharpeRatio.toFixed(2)} />
                </VuiBox>

                {/* Evolve Button */}
                <VuiButton
                    color="info"
                    variant="contained"
                    fullWidth
                    onClick={triggerEvolution}
                    disabled={evolving}
                    sx={{
                        background: "linear-gradient(135deg, #0075FF 0%, #00D4FF 100%)",
                        "&:hover": {
                            background: "linear-gradient(135deg, #0066DD 0%, #00BBDD 100%)"
                        }
                    }}
                >
                    {evolving ? "EVOLVING..." : "TRIGGER EVOLUTION CYCLE"}
                </VuiButton>
            </VuiBox>
        </Card>
    );
}

export default DarwinEvolution;

