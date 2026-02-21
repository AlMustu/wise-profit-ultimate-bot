import React, { useState, useEffect } from "react";
import { Card, Stack, Switch, Box, keyframes, Slider } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { FaGhost, FaEyeSlash, FaRandom, FaUserSecret, FaClock } from "react-icons/fa";
import { IoShield, IoTime } from "react-icons/io5";
import { API_CONFIG } from "config/api";

const float = keyframes`
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-5px); }
`;

const ToggleRow = ({ icon: Icon, label, description, checked, onChange, color = "#0075FF" }) => (
    <VuiBox 
        display="flex" 
        alignItems="center" 
        justifyContent="space-between"
        p={2}
        sx={{
            background: checked 
                ? `linear-gradient(135deg, ${color}15 0%, transparent 100%)`
                : "rgba(0, 0, 0, 0.2)",
            borderRadius: "12px",
            border: `1px solid ${checked ? `${color}40` : "rgba(255, 255, 255, 0.05)"}`,
            transition: "all 0.3s ease"
        }}
    >
        <VuiBox display="flex" alignItems="center" gap={2}>
            <VuiBox
                sx={{
                    width: 36,
                    height: 36,
                    borderRadius: "10px",
                    background: checked ? `${color}30` : "rgba(255, 255, 255, 0.05)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.3s ease"
                }}
            >
                <Icon size={18} color={checked ? color : "#8B8B8B"} />
            </VuiBox>
            <VuiBox>
                <VuiTypography color="white" variant="button" fontWeight="medium">{label}</VuiTypography>
                <VuiTypography color="text" variant="caption" display="block">{description}</VuiTypography>
            </VuiBox>
        </VuiBox>
        <Switch
            checked={checked}
            onChange={onChange}
            sx={{
                "& .MuiSwitch-switchBase.Mui-checked": {
                    color: color
                },
                "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
                    backgroundColor: color
                }
            }}
        />
    </VuiBox>
);

function GhostControls() {
    const [stealth, setStealth] = useState(true);
    const [iceberg, setIceberg] = useState(true);
    const [fakeAgent, setFakeAgent] = useState(true);
    const [delayMin, setDelayMin] = useState(254);
    const [delayMax, setDelayMax] = useState(1200);

    useEffect(() => {
        fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/stats`)
            .then(res => res.json())
            .then(data => {
                if (data.ghost) {
                    setStealth(data.ghost.enabled);
                    setIceberg(data.ghost.iceberg_active);
                }
            })
            .catch(err => console.error("Failed to load Ghost config", err));
    }, []);

    const updateConfig = async (newStealth, newIceberg) => {
        setStealth(newStealth);
        setIceberg(newIceberg);

        try {
            await fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/ghost/update`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    enabled: newStealth,
                    iceberg_active: newIceberg
                })
            });
        } catch (e) {
            console.error("Failed to sync Ghost config", e);
        }
    };

    const activeCount = [stealth, iceberg, fakeAgent].filter(Boolean).length;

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
                                background: "linear-gradient(135deg, rgba(156, 39, 176, 0.3) 0%, rgba(156, 39, 176, 0.1) 100%)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                animation: stealth ? `${float} 3s ease-in-out infinite` : "none"
                            }}
                        >
                            <FaGhost size={24} color="#9C27B0" />
                        </VuiBox>
                        <VuiBox>
                            <VuiTypography variant="lg" fontWeight="bold" color="white">
                                Ghost Protocol
                            </VuiTypography>
                            <VuiTypography variant="caption" color="text">
                                Anti-Detection & Stealth Trading
                            </VuiTypography>
                        </VuiBox>
                    </VuiBox>
                    <Box
                        sx={{
                            px: 1.5,
                            py: 0.5,
                            borderRadius: "20px",
                            background: activeCount === 3 
                                ? "linear-gradient(135deg, rgba(0, 230, 118, 0.2) 0%, transparent 100%)"
                                : "linear-gradient(135deg, rgba(255, 179, 0, 0.2) 0%, transparent 100%)",
                            border: `1px solid ${activeCount === 3 ? "rgba(0, 230, 118, 0.3)" : "rgba(255, 179, 0, 0.3)"}`
                        }}
                    >
                        <VuiTypography variant="caption" color={activeCount === 3 ? "success" : "warning"} fontWeight="bold">
                            {activeCount}/3 Active
                        </VuiTypography>
                    </Box>
                </VuiBox>

                {/* Toggle Controls */}
                <Stack spacing={1.5} mb={3}>
                    <ToggleRow 
                        icon={FaEyeSlash}
                        label="Stealth Mode"
                        description="Hide trading patterns from detection"
                        checked={stealth}
                        onChange={(e) => updateConfig(e.target.checked, iceberg)}
                        color="#9C27B0"
                    />
                    <ToggleRow 
                        icon={FaRandom}
                        label="Iceberg Orders"
                        description="Split large orders into smaller chunks"
                        checked={iceberg}
                        onChange={(e) => updateConfig(stealth, e.target.checked)}
                        color="#2196F3"
                    />
                    <ToggleRow 
                        icon={FaUserSecret}
                        label="Fake User Agent"
                        description="Randomize browser fingerprint"
                        checked={fakeAgent}
                        onChange={(e) => setFakeAgent(e.target.checked)}
                        color="#FF9800"
                    />
                </Stack>

                {/* Delay Jitter Display */}
                <VuiBox 
                    p={2}
                    sx={{
                        background: "linear-gradient(135deg, rgba(0, 117, 255, 0.1) 0%, transparent 100%)",
                        borderRadius: "12px",
                        border: "1px solid rgba(0, 117, 255, 0.2)"
                    }}
                >
                    <VuiBox display="flex" alignItems="center" justifyContent="space-between" mb={1}>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                            <FaClock size={14} color="#0075FF" />
                            <VuiTypography variant="caption" color="text" fontWeight="medium">
                                Request Delay Jitter
                            </VuiTypography>
                        </VuiBox>
                        <VuiTypography variant="caption" color="info" fontWeight="bold">
                            {delayMin}ms - {delayMax}ms
                        </VuiTypography>
                    </VuiBox>
                    <VuiTypography variant="caption" color="text" sx={{ opacity: 0.7 }}>
                        Random delays between requests to avoid rate limiting
                    </VuiTypography>
                </VuiBox>
            </VuiBox>
        </Card>
    );
}

export default GhostControls;
