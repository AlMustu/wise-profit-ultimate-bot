import React, { useState, useEffect } from "react";
import { useHistory } from "react-router-dom";
import { Card, Stack, Box, keyframes, CircularProgress } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import { IoCodeWorking, IoTerminal, IoWarning, IoCheckmarkCircle, IoRocket, IoFlask, IoTrash } from "react-icons/io5";
import { FaCode, FaMagic } from "react-icons/fa";
import { API_CONFIG, ENDPOINTS, apiFetch, buildUrl } from "config/api";

const typing = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
`;

const StatusMessage = ({ status }) => {
    if (!status) return null;
    
    const isSuccess = status.includes("✅");
    const isError = status.includes("❌");
    
    return (
        <VuiBox 
            mt={2} 
            p={2}
            sx={{
                background: isSuccess 
                    ? "linear-gradient(135deg, rgba(0, 230, 118, 0.1) 0%, transparent 100%)"
                    : isError
                    ? "linear-gradient(135deg, rgba(255, 82, 82, 0.1) 0%, transparent 100%)"
                    : "linear-gradient(135deg, rgba(0, 117, 255, 0.1) 0%, transparent 100%)",
                borderRadius: "12px",
                border: `1px solid ${isSuccess ? "rgba(0, 230, 118, 0.3)" : isError ? "rgba(255, 82, 82, 0.3)" : "rgba(0, 117, 255, 0.3)"}`
            }}
        >
            <VuiBox display="flex" alignItems="center" gap={1}>
                {isSuccess ? <IoCheckmarkCircle size={16} color="#00E676" /> :
                 isError ? <IoWarning size={16} color="#FF5252" /> :
                 <CircularProgress size={14} sx={{ color: "#0075FF" }} />}
                <VuiTypography variant="caption" color={isSuccess ? "success" : isError ? "error" : "info"}>
                    {status}
                </VuiTypography>
            </VuiBox>
        </VuiBox>
    );
};

function GenesisConsole() {
    const history = useHistory();
    const [prompt, setPrompt] = useState("");
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState("");
    const [activeStrategies, setActiveStrategies] = useState(0);
    const [generatedStrategies, setGeneratedStrategies] = useState([]);
    const [lastCreatedId, setLastCreatedId] = useState(null);

    const fetchData = async () => {
        try {
            const [statsRes, listRes] = await Promise.allSettled([
                fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/stats`).then(r => r.json()),
                fetch(`${API_CONFIG.BASE_URL}${ENDPOINTS.WISEPROFIT.GENESIS_LIST}`).then(r => r.json()),
            ]);
            if (statsRes.status === "fulfilled") setActiveStrategies(statsRes.value.genesis?.active_strategies || 0);
            if (listRes.status === "fulfilled") setGeneratedStrategies(listRes.value.strategies || []);
        } catch (e) {}
    };

    useEffect(() => { fetchData(); }, []);

    const handleGenerate = async () => {
        if (!prompt) return;
        setLoading(true);
        setStatus("🔮 Contacting Genesis Brain...");
        setLastCreatedId(null);

        try {
            const stratName = "Strategy_" + Date.now();
            const res = await fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/genesis/create`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: stratName, description: prompt })
            });

            const data = await res.json();
            if (res.ok) {
                setStatus("✅ Genesis Active: " + data.message);
                setLastCreatedId(data.strategy_id || `custom:${stratName.toLowerCase()}_strategy`);
                setPrompt("");
                setTimeout(fetchData, 5000);
            } else {
                setStatus("❌ Error: " + data.detail);
            }
        } catch (e) {
            setStatus("❌ Network Error - Genesis Unreachable");
        }
        setLoading(false);
    };

    const handleTestInBacktest = (strategyId, symbol = "BTC/USDT") => {
        history.push(`/backtest?strategy=${encodeURIComponent(strategyId)}&symbol=${encodeURIComponent(symbol)}`);
    };

    const handleDeleteStrategy = async (filename) => {
        if (!window.confirm("Delete this AI strategy permanently?")) return;
        try {
            const name = filename.replace(".py", "");
            await fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/genesis/delete?strategy_name=${encodeURIComponent(name)}`, { method: "POST" });
            fetchData();
        } catch (e) {}
    };

    const handleRepair = async () => {
        if (!window.confirm("This will attempt to repair any corrupted configurations. Continue?")) return;
        setStatus("🔧 Running Self-Repair Diagnostics...");
        
        try {
            const res = await fetch(`${API_CONFIG.BASE_URL}/api/wiseprofit/genesis/repair`, { method: "POST" });
            if (res.ok) {
                setStatus("✅ Self-Repair Complete - Systems Stabilized");
            } else {
                setStatus("❌ Repair Failed - Manual Intervention Required");
            }
        } catch (e) {
            setStatus("❌ Could not contact Genesis");
        }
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
                                background: "linear-gradient(135deg, rgba(255, 179, 0, 0.3) 0%, rgba(255, 179, 0, 0.1) 100%)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center"
                            }}
                        >
                            <FaCode size={22} color="#FFB300" />
                        </VuiBox>
                        <VuiBox>
                            <VuiTypography variant="lg" fontWeight="bold" color="white">
                                Genesis Code Factory
                            </VuiTypography>
                            <VuiTypography variant="caption" color="text">
                                AI-Powered Strategy Generator
                            </VuiTypography>
                        </VuiBox>
                    </VuiBox>
                    {activeStrategies > 0 && (
                        <Box
                            sx={{
                                px: 1.5,
                                py: 0.5,
                                borderRadius: "20px",
                                background: "linear-gradient(135deg, rgba(255, 179, 0, 0.2) 0%, transparent 100%)",
                                border: "1px solid rgba(255, 179, 0, 0.3)"
                            }}
                        >
                            <VuiTypography variant="caption" color="warning" fontWeight="bold">
                                {activeStrategies} Active
                            </VuiTypography>
                        </Box>
                    )}
                </VuiBox>

                {/* Input Section */}
                <VuiBox mb={2}>
                    <VuiTypography color="text" variant="caption" fontWeight="medium" mb={1}>
                        Describe your strategy in natural language:
                    </VuiTypography>
                    <VuiBox
                        sx={{
                            position: "relative",
                            mt: 1
                        }}
                    >
                        <textarea
                            style={{
                                width: "100%",
                                minHeight: "100px",
                                padding: "14px",
                                borderRadius: "12px",
                                border: "1px solid rgba(255, 255, 255, 0.1)",
                                background: "rgba(0, 0, 0, 0.3)",
                                color: "white",
                                fontSize: "14px",
                                fontFamily: "inherit",
                                resize: "vertical",
                                outline: "none",
                                transition: "border-color 0.2s"
                            }}
                            placeholder="e.g. Buy when RSI crosses below 30 and price is above the 200 EMA. Sell when RSI crosses above 70 or stop loss hits 2%..."
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            onFocus={(e) => e.target.style.borderColor = "rgba(0, 117, 255, 0.5)"}
                            onBlur={(e) => e.target.style.borderColor = "rgba(255, 255, 255, 0.1)"}
                        />
                        <Box
                            sx={{
                                position: "absolute",
                                bottom: 8,
                                right: 8,
                                display: "flex",
                                alignItems: "center",
                                gap: 0.5
                            }}
                        >
                            <FaMagic size={12} color="#FFB300" />
                            <VuiTypography variant="caption" color="text" sx={{ opacity: 0.6 }}>
                                AI Powered
                            </VuiTypography>
                        </Box>
                    </VuiBox>
                </VuiBox>

                {/* Generate Button */}
                <VuiButton
                    color="warning"
                    variant="contained"
                    fullWidth
                    onClick={handleGenerate}
                    disabled={loading || !prompt}
                    sx={{
                        background: "linear-gradient(135deg, #FFB300 0%, #FF8F00 100%)",
                        color: "#000",
                        "&:hover": {
                            background: "linear-gradient(135deg, #FFC107 0%, #FFA000 100%)"
                        },
                        "&:disabled": {
                            background: "rgba(255, 179, 0, 0.3)",
                            color: "rgba(255, 255, 255, 0.5)"
                        }
                    }}
                >
                    <IoRocket style={{ marginRight: 8 }} />
                    {loading ? "GENERATING CODE..." : "GENERATE STRATEGY"}
                </VuiButton>

                {/* Status Message */}
                <StatusMessage status={status} />

                {/* Test in Backtest after creation */}
                {lastCreatedId && (
                    <VuiBox mt={2}>
                        <VuiButton
                            variant="contained" fullWidth size="small"
                            onClick={() => handleTestInBacktest(lastCreatedId)}
                            sx={{
                                background: "linear-gradient(135deg, #0075FF 0%, #00B4D8 100%)",
                                color: "#fff", borderRadius: "10px",
                                "&:hover": { background: "linear-gradient(135deg, #0088FF 0%, #00C4E8 100%)" },
                            }}
                        >
                            <IoFlask style={{ marginRight: 8 }} />
                            TEST IN BACKTEST ENGINE
                        </VuiButton>
                    </VuiBox>
                )}

                {/* Generated Strategies List */}
                {generatedStrategies.length > 0 && (
                    <VuiBox mt={2.5}>
                        <VuiTypography variant="caption" color="text" fontWeight="bold" sx={{ fontSize: "0.65rem", mb: 1, display: "block" }}>
                            YOUR AI STRATEGIES ({generatedStrategies.length})
                        </VuiTypography>
                        <VuiBox sx={{ maxHeight: 200, overflowY: "auto", pr: 0.5 }}>
                            {generatedStrategies.map((s) => (
                                <VuiBox key={s.id} display="flex" justifyContent="space-between" alignItems="center" mb={0.8}
                                    sx={{
                                        p: 1.2, borderRadius: "10px",
                                        background: "rgba(255,255,255,0.03)",
                                        border: "1px solid rgba(255,255,255,0.06)",
                                        "&:hover": { border: "1px solid rgba(0,117,255,0.3)" },
                                    }}>
                                    <VuiBox flex={1} mr={1}>
                                        <VuiTypography variant="caption" color="white" fontWeight="bold" sx={{ fontSize: "0.7rem" }}>
                                            {s.name}
                                        </VuiTypography>
                                        <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem", display: "block" }}>
                                            {s.filename}
                                        </VuiTypography>
                                    </VuiBox>
                                    <VuiBox display="flex" gap={0.5}>
                                        <VuiButton size="small" variant="outlined"
                                            onClick={() => handleTestInBacktest(s.id)}
                                            sx={{
                                                minWidth: 32, px: 1.2, py: 0.3,
                                                borderColor: "rgba(0,117,255,0.4)", color: "#0075FF",
                                                fontSize: "0.6rem", borderRadius: "8px",
                                                "&:hover": { borderColor: "#0075FF", bgcolor: "rgba(0,117,255,0.08)" },
                                            }}>
                                            <IoFlask size={11} style={{ marginRight: 4 }} /> Test
                                        </VuiButton>
                                        <VuiButton size="small" variant="outlined"
                                            onClick={() => handleDeleteStrategy(s.filename)}
                                            sx={{
                                                minWidth: 28, px: 0.8, py: 0.3,
                                                borderColor: "rgba(255,82,82,0.3)", color: "#FF5252",
                                                fontSize: "0.6rem", borderRadius: "8px",
                                                "&:hover": { borderColor: "#FF5252", bgcolor: "rgba(255,82,82,0.08)" },
                                            }}>
                                            <IoTrash size={11} />
                                        </VuiButton>
                                    </VuiBox>
                                </VuiBox>
                            ))}
                        </VuiBox>
                    </VuiBox>
                )}

                {/* Self-Repair Button */}
                <VuiBox mt={2}>
                    <VuiButton 
                        color="error" 
                        variant="outlined" 
                        fullWidth 
                        size="small"
                        onClick={handleRepair}
                        sx={{
                            borderColor: "rgba(255, 82, 82, 0.5)",
                            "&:hover": {
                                borderColor: "#FF5252",
                                background: "rgba(255, 82, 82, 0.1)"
                            }
                        }}
                    >
                        <IoWarning style={{ marginRight: 8 }} />
                        EMERGENCY SELF-REPAIR
                    </VuiButton>
                </VuiBox>
            </VuiBox>
        </Card>
    );
}

export default GenesisConsole;
