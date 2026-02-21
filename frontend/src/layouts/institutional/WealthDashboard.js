import React, { useState, useEffect, useCallback } from "react";
import {
    Grid, Card, LinearProgress, Stack, Chip, Divider, CircularProgress,
    Dialog, DialogContent, DialogActions, Tooltip,
} from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import VuiInput from "components/VuiInput";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import {
    IoTimer, IoTrendingUp, IoTrendingDown, IoWarning, IoSync, IoWallet,
    IoRocket, IoShieldCheckmark, IoFlash, IoSkull, IoSpeedometer,
    IoCheckmarkCircle, IoArrowUp, IoArrowDown, IoCreate, IoPulse,
    IoEllipse, IoFlag, IoTime,
} from "react-icons/io5";
import { API_CONFIG, ENDPOINTS } from "config/api";

// ══════════════════════════════════════════════════════════════════════════════
//  STYLE CONSTANTS
// ══════════════════════════════════════════════════════════════════════════════

const glassCard = {
    background: "linear-gradient(127.09deg, rgba(6,11,40,0.94) 19.41%, rgba(10,14,35,0.49) 76.65%)",
    backdropFilter: "blur(10px)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: "16px",
};
const accentCard = (c = "#0075FF") => ({ ...glassCard, borderTop: `3px solid ${c}` });

// ══════════════════════════════════════════════════════════════════════════════
//  MODE CONFIGS
// ══════════════════════════════════════════════════════════════════════════════

const MODE_META = {
    RECOVERY: {
        color: "#E03C31", gradient: "linear-gradient(135deg, rgba(224,60,49,0.2) 0%, rgba(6,11,40,0.94) 100%)",
        icon: <IoShieldCheckmark size={28} color="#E03C31" />,
        tagline: "Capital Preservation — Protect the Principal",
    },
    PREDATOR: {
        color: "#01B574", gradient: "linear-gradient(135deg, rgba(1,181,116,0.2) 0%, rgba(6,11,40,0.94) 100%)",
        icon: <IoSkull size={28} color="#01B574" />,
        tagline: "House Money — Compound Winners Aggressively",
    },
    "CATCH-UP": {
        color: "#FFB547", gradient: "linear-gradient(135deg, rgba(255,181,71,0.2) 0%, rgba(6,11,40,0.94) 100%)",
        icon: <IoFlash size={28} color="#FFB547" />,
        tagline: "Aggressive Recovery — Scan Broadly, Trade More",
    },
    GROWTH: {
        color: "#0075FF", gradient: "linear-gradient(135deg, rgba(0,117,255,0.2) 0%, rgba(6,11,40,0.94) 100%)",
        icon: <IoTrendingUp size={28} color="#0075FF" />,
        tagline: "Steady Accumulation — Standard Risk Parameters",
    },
};

const getModeKey = (mode) => {
    if (!mode) return "GROWTH";
    const m = mode.toUpperCase();
    if (m.includes("RECOVERY")) return "RECOVERY";
    if (m.includes("PREDATOR")) return "PREDATOR";
    if (m.includes("CATCH")) return "CATCH-UP";
    return "GROWTH";
};

const paceColor = (pace) => {
    if (pace === "ahead") return "#01B574";
    if (pace === "behind" || pace === "drawdown") return "#E03C31";
    return "#0075FF";
};
const paceLabel = (pace) => {
    if (pace === "ahead") return "AHEAD";
    if (pace === "behind") return "BEHIND";
    if (pace === "drawdown") return "DRAWDOWN";
    return "ON TRACK";
};

const tfOrder = ["daily", "weekly", "monthly", "quarterly", "biannual", "annual"];
const tfLabels = { daily: "Daily", weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly", biannual: "Biannual", annual: "Annual" };
const tfIcons = {
    daily: <IoTimer size={16} />, weekly: <IoFlag size={16} />, monthly: <IoPulse size={16} />,
    quarterly: <IoSpeedometer size={16} />, biannual: <IoEllipse size={16} />, annual: <IoRocket size={16} />,
};

// ══════════════════════════════════════════════════════════════════════════════
//  SUB-COMPONENTS
// ══════════════════════════════════════════════════════════════════════════════

// ── Annual Goal Ring (big donut) ─────────────────────────────────────────────
function AnnualGauge({ target, current, progressPct, velocity, timePct }) {
    const pct = Math.max(Math.min(progressPct, 100), 0);
    const isNeg = current < 0;
    const ring = isNeg ? "#E03C31" : pct >= 100 ? "#01B574" : "#0075FF";
    return (
        <VuiBox display="flex" flexDirection="column" alignItems="center" gap={1}>
            <VuiBox position="relative" display="inline-flex">
                <CircularProgress variant="determinate" value={Math.abs(pct)} size={140} thickness={5}
                    sx={{ color: ring, "& .MuiCircularProgress-circle": { strokeLinecap: "round" },
                        transform: "rotate(-90deg) !important" }} />
                {/* Time track behind */}
                <CircularProgress variant="determinate" value={timePct} size={140} thickness={1.5}
                    sx={{ color: "rgba(255,255,255,0.08)", position: "absolute", inset: 0,
                        "& .MuiCircularProgress-circle": { strokeLinecap: "round" },
                        transform: "rotate(-90deg) !important" }} />
                <VuiBox sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                    <VuiTypography variant="h4" color="white" fontWeight="bold">
                        {isNeg ? "-" : ""}${Math.abs(current).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </VuiTypography>
                    <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem" }}>
                        of ${target.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </VuiTypography>
                </VuiBox>
            </VuiBox>
            <VuiBox display="flex" gap={1}>
                <Chip size="small" label={`${(progressPct || 0).toFixed(1)}% done`}
                    sx={{ bgcolor: `${ring}15`, color: ring, border: `1px solid ${ring}33`, fontSize: "0.6rem", height: 22 }} />
                <Chip size="small" label={`${velocity?.toFixed(2) || "0.00"}x pace`}
                    sx={{ bgcolor: "rgba(255,255,255,0.05)", color: "#a0aec0", border: "1px solid rgba(255,255,255,0.1)", fontSize: "0.6rem", height: 22 }} />
            </VuiBox>
        </VuiBox>
    );
}

// ── Goal Card (timeframe) ────────────────────────────────────────────────────
function GoalCard({ tf, goal }) {
    if (!goal) return null;
    const { target, current, start_date, end_date, progress_pct, time_pct, pace, status } = goal;
    const isNeg = current < 0;
    const isHit = current >= target;
    const progClamp = Math.min(Math.abs(progress_pct || 0), 100);
    const tClamp = Math.min(time_pct || 0, 100);
    const barColor = isNeg ? "#E03C31" : isHit ? "#01B574" : "#0075FF";
    const endStr = end_date ? new Date(end_date).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—";

    return (
        <Card sx={accentCard(barColor)}>
            <VuiBox p={2.5}>
                {/* Header */}
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                    <VuiBox display="flex" alignItems="center" gap={1}>
                        <VuiBox sx={{ width: 30, height: 30, borderRadius: "8px", bgcolor: `${barColor}15`,
                            display: "flex", alignItems: "center", justifyContent: "center", color: barColor }}>
                            {tfIcons[tf] || <IoTimer size={16} />}
                        </VuiBox>
                        <VuiTypography variant="button" color="white" fontWeight="bold" textTransform="capitalize">
                            {tfLabels[tf] || tf}
                        </VuiTypography>
                    </VuiBox>
                    <VuiBox display="flex" alignItems="center" gap={0.5}>
                        <Chip size="small" label={paceLabel(pace)}
                            sx={{ bgcolor: `${paceColor(pace)}15`, color: paceColor(pace), border: `1px solid ${paceColor(pace)}33`,
                                fontSize: "0.55rem", height: 20, fontWeight: 700 }} />
                    </VuiBox>
                </VuiBox>

                {/* PnL */}
                <VuiBox mb={2}>
                    <VuiTypography variant="h4" color={isNeg ? "error" : isHit ? "success" : "white"} fontWeight="bold">
                        {isNeg ? "-" : ""}${Math.abs(current).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </VuiTypography>
                    <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.7rem" }}>
                        Target: ${target.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} &bull; Ends {endStr}
                    </VuiTypography>
                </VuiBox>

                {/* Progress Bar */}
                <VuiBox mb={1}>
                    <VuiBox display="flex" justifyContent="space-between" mb={0.3}>
                        <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem" }}>PnL Progress</VuiTypography>
                        <VuiTypography variant="caption" color="white" fontWeight="bold" sx={{ fontSize: "0.65rem" }}>
                            {isNeg ? "-" : ""}{progClamp.toFixed(1)}%
                        </VuiTypography>
                    </VuiBox>
                    <LinearProgress variant="determinate" value={progClamp}
                        sx={{ height: 6, borderRadius: 3, bgcolor: "rgba(255,255,255,0.05)",
                            "& .MuiLinearProgress-bar": { bgcolor: barColor, borderRadius: 3 } }} />
                </VuiBox>

                {/* Time Bar */}
                <VuiBox>
                    <VuiBox display="flex" justifyContent="space-between" mb={0.3}>
                        <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem" }}>Time Elapsed</VuiTypography>
                        <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem" }}>{tClamp.toFixed(1)}%</VuiTypography>
                    </VuiBox>
                    <LinearProgress variant="determinate" value={tClamp}
                        sx={{ height: 4, borderRadius: 3, bgcolor: "rgba(255,255,255,0.05)",
                            "& .MuiLinearProgress-bar": { bgcolor: "#FFB547", borderRadius: 3, opacity: 0.7 } }} />
                </VuiBox>
            </VuiBox>
        </Card>
    );
}

// ── Mode Explanation Card ────────────────────────────────────────────────────
function ModeCard({ modeData }) {
    if (!modeData) return null;
    const mk = getModeKey(modeData.mode);
    const meta = MODE_META[mk] || MODE_META.GROWTH;

    return (
        <Card sx={{ ...glassCard, background: meta.gradient, overflow: "hidden" }}>
            <VuiBox p={3}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
                    <VuiBox>
                        <VuiTypography variant="overline" color="text" fontWeight="bold" letterSpacing={2} sx={{ fontSize: "0.6rem" }}>
                            OPERATING MODE
                        </VuiTypography>
                        <VuiTypography variant="h3" sx={{ color: meta.color }} fontWeight="bold" mt={0.5}>
                            {modeData.mode}
                        </VuiTypography>
                        <VuiTypography variant="caption" color="text" fontWeight="regular" mt={0.5}>
                            {meta.tagline}
                        </VuiTypography>
                    </VuiBox>
                    <VuiBox sx={{
                        width: 52, height: 52, borderRadius: "14px",
                        background: `${meta.color}15`, border: `1px solid ${meta.color}33`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                        {meta.icon}
                    </VuiBox>
                </VuiBox>

                <Divider sx={{ borderColor: "rgba(255,255,255,0.06)", my: 2 }} />

                {/* Metrics Row */}
                <Grid container spacing={2}>
                    {[
                        { label: "Risk Multiplier", value: `${modeData.risk_mult}x`, color: modeData.risk_mult > 1 ? "#FFB547" : modeData.risk_mult < 1 ? "#E03C31" : "#0075FF",
                            icon: <IoSpeedometer size={14} /> },
                        { label: "Velocity", value: `${modeData.velocity}x`, color: modeData.velocity >= 1 ? "#01B574" : modeData.velocity >= 0.5 ? "#FFB547" : "#E03C31",
                            icon: <IoRocket size={14} /> },
                        { label: "Gap to Target", value: `$${Math.abs(modeData.gap || 0).toFixed(2)}`, color: modeData.gap > 0 ? "#FFB547" : "#01B574",
                            icon: modeData.gap > 0 ? <IoArrowUp size={14} /> : <IoCheckmarkCircle size={14} /> },
                        { label: "Threshold Adj.", value: `${modeData.threshold_mod > 0 ? "+" : ""}${modeData.threshold_mod || 0}`, color: modeData.threshold_mod > 0 ? "#E03C31" : modeData.threshold_mod < 0 ? "#FFB547" : "#0075FF",
                            icon: <IoFlash size={14} /> },
                    ].map(({ label, value, color, icon }) => (
                        <Grid item xs={6} sm={3} key={label}>
                            <VuiBox sx={{ bgcolor: "rgba(0,0,0,0.2)", borderRadius: "10px", p: 1.5, textAlign: "center", border: "1px solid rgba(255,255,255,0.04)" }}>
                                <VuiBox display="flex" justifyContent="center" mb={0.5} sx={{ color }}>{icon}</VuiBox>
                                <VuiTypography variant="h5" sx={{ color }} fontWeight="bold">{value}</VuiTypography>
                                <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>{label}</VuiTypography>
                            </VuiBox>
                        </Grid>
                    ))}
                </Grid>
            </VuiBox>
        </Card>
    );
}

// ══════════════════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════

function WealthDashboard() {
    const [goals, setGoals] = useState(null);
    const [modeData, setModeData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [syncing, setSyncing] = useState(false);
    const [error, setError] = useState(null);
    const [goalDialogOpen, setGoalDialogOpen] = useState(false);
    const [newTarget, setNewTarget] = useState("");
    const [settingGoal, setSettingGoal] = useState(false);

    const BASE = API_CONFIG.BASE_URL;

    // ── Fetch summary ────────────────────────────────────────────────────────
    const fetchData = useCallback(async (silent = false) => {
        if (!silent) setLoading(true);
        setError(null);
        try {
            const res = await fetch(`${BASE}/api/wealth/summary`);
            if (!res.ok) throw new Error(`API returned ${res.status}`);
            const data = await res.json();
            setGoals(data.goals);
            setModeData({ ...data.mode, annual_target: data.annual_target, annual_current: data.annual_current, annual_progress_pct: data.annual_progress_pct });
        } catch (e) {
            setError(e.message);
        }
        setLoading(false);
    }, [BASE]);

    // ── Sync with ledger ─────────────────────────────────────────────────────
    const handleSync = async () => {
        setSyncing(true);
        try {
            await fetch(`${BASE}/api/wealth/sync`, { method: "POST" });
            await fetchData(true);
        } catch (e) {
            setError(e.message);
        }
        setSyncing(false);
    };

    // ── Set annual goal ──────────────────────────────────────────────────────
    const handleSetGoal = async () => {
        const val = parseFloat(newTarget);
        if (!val || val <= 0) return;
        setSettingGoal(true);
        try {
            const res = await fetch(`${BASE}/api/wealth/target`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ annual_target: val }),
            });
            if (!res.ok) throw new Error("Failed to set goal");
            setGoalDialogOpen(false);
            setNewTarget("");
            await fetchData(true);
        } catch (e) {
            setError(e.message);
        }
        setSettingGoal(false);
    };

    // ── Poll every 30s ───────────────────────────────────────────────────────
    useEffect(() => {
        fetchData();
        const iv = setInterval(() => fetchData(true), 30000);
        return () => clearInterval(iv);
    }, [fetchData]);

    // ── Sort sub-goals (exclude annual for separate display) ─────────────────
    const subGoals = goals ? tfOrder.filter(tf => tf !== "annual" && goals[tf]).map(tf => ({ tf, ...goals[tf] })) : [];
    const annual = goals?.annual || null;

    return (
        <DashboardLayout>
            <DashboardNavbar />
            <VuiBox py={3}>

                {/* ═══ Header ═══════════════════════════════════════════ */}
                <VuiBox mb={3} display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2}>
                    <VuiBox display="flex" alignItems="center" gap={1.5}>
                        <VuiBox sx={{
                            width: 44, height: 44, borderRadius: "12px",
                            background: "linear-gradient(135deg, #0075FF 0%, #01B574 100%)",
                            display: "flex", alignItems: "center", justifyContent: "center",
                        }}>
                            <IoWallet size={22} color="#fff" />
                        </VuiBox>
                        <VuiBox>
                            <VuiTypography variant="h4" color="white" fontWeight="bold">Wealth Manager</VuiTypography>
                            <VuiTypography variant="caption" color="text" fontWeight="regular">
                                Multi-Timeframe Goal System &bull; Auto-Aggression &bull; Capital Preservation
                            </VuiTypography>
                        </VuiBox>
                    </VuiBox>
                    <VuiBox display="flex" gap={1}>
                        <VuiButton variant="outlined" color="info" size="small" onClick={() => setGoalDialogOpen(true)}
                            sx={{ borderColor: "rgba(0,117,255,0.3)", color: "#0075FF", textTransform: "none",
                                "&:hover": { borderColor: "#0075FF", bgcolor: "rgba(0,117,255,0.08)" } }}>
                            <IoCreate size={16} style={{ marginRight: 6 }} /> Set Annual Goal
                        </VuiButton>
                        <VuiButton variant="outlined" color="success" size="small" onClick={handleSync} disabled={syncing}
                            sx={{ borderColor: "rgba(1,181,116,0.3)", color: "#01B574", textTransform: "none",
                                "&:hover": { borderColor: "#01B574", bgcolor: "rgba(1,181,116,0.08)" } }}>
                            {syncing ? <CircularProgress size={16} sx={{ color: "#01B574" }} /> : <IoSync size={16} style={{ marginRight: 6 }} />}
                            Sync Ledger
                        </VuiButton>
                    </VuiBox>
                </VuiBox>

                {/* ═══ Error ════════════════════════════════════════════ */}
                {error && (
                    <VuiBox mb={3} p={2} sx={{ bgcolor: "rgba(224,60,49,0.08)", borderRadius: "12px", border: "1px solid rgba(224,60,49,0.3)" }}>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                            <IoWarning size={20} color="#E03C31" />
                            <VuiTypography color="error" fontWeight="medium">{error}</VuiTypography>
                        </VuiBox>
                    </VuiBox>
                )}

                {/* ═══ Loading ═════════════════════════════════════════ */}
                {loading && !goals && (
                    <VuiBox textAlign="center" py={8}>
                        <CircularProgress size={48} sx={{ color: "#0075FF" }} />
                        <VuiTypography variant="h6" color="text" mt={2}>Loading Wealth Manager...</VuiTypography>
                    </VuiBox>
                )}

                {goals && (
                    <>
                        {/* ═══ Row 1: Mode + Annual Gauge ════════════════ */}
                        <Grid container spacing={3} mb={3}>
                            <Grid item xs={12} lg={8}>
                                <ModeCard modeData={modeData} />
                            </Grid>
                            <Grid item xs={12} lg={4}>
                                <Card sx={{ ...glassCard, height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                    <VuiBox p={3} textAlign="center">
                                        <VuiTypography variant="overline" color="text" fontWeight="bold" letterSpacing={2} mb={2} sx={{ display: "block", fontSize: "0.6rem" }}>
                                            ANNUAL OBJECTIVE
                                        </VuiTypography>
                                        {annual && (
                                            <AnnualGauge
                                                target={annual.target}
                                                current={annual.current}
                                                progressPct={annual.progress_pct}
                                                velocity={modeData?.velocity}
                                                timePct={annual.time_pct}
                                            />
                                        )}
                                    </VuiBox>
                                </Card>
                            </Grid>
                        </Grid>

                        {/* ═══ Row 2: Sub-Goal Cards ══════════════════════ */}
                        <VuiBox mb={2}>
                            <VuiTypography variant="h6" color="white" fontWeight="bold" display="flex" alignItems="center" gap={1}>
                                <IoFlag size={18} color="#0075FF" /> Timeframe Targets
                            </VuiTypography>
                        </VuiBox>
                        <Grid container spacing={3} mb={3}>
                            {subGoals.map(({ tf, ...goal }) => (
                                <Grid item xs={12} sm={6} lg={4} xl={2.4} key={tf}>
                                    <GoalCard tf={tf} goal={goal} />
                                </Grid>
                            ))}
                        </Grid>

                        {/* ═══ Row 3: How It Works / Philosophy ═══════════ */}
                        <Card sx={glassCard}>
                            <VuiBox p={3}>
                                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={2} display="flex" alignItems="center" gap={1}>
                                    <IoRocket size={18} color="#7B2FFF" /> Aggression Philosophy
                                </VuiTypography>
                                <Grid container spacing={3}>
                                    {[
                                        { mode: "RECOVERY", title: "Recovery Mode", desc: "Daily loss detected or deep annual drawdown. Risk is halved, quality thresholds raised. Capital preservation above all.", color: "#E03C31", icon: <IoShieldCheckmark size={20} color="#E03C31" /> },
                                        { mode: "GROWTH", title: "Growth Mode", desc: "Default operating state. Standard position sizing and confluence thresholds. Reliable accumulation.", color: "#0075FF", icon: <IoTrendingUp size={20} color="#0075FF" /> },
                                        { mode: "PREDATOR", title: "Predator Mode", desc: "Daily target exceeded — trading with house money. Position size increases up to 2x. Thresholds relaxed to find more setups.", color: "#01B574", icon: <IoSkull size={20} color="#01B574" /> },
                                        { mode: "CATCH-UP", title: "Catch-Up Mode", desc: "Behind schedule but not in drawdown. Risk subtly increased (+25%), thresholds lowered to scan more broadly.", color: "#FFB547", icon: <IoFlash size={20} color="#FFB547" /> },
                                    ].map(({ title, desc, color, icon }) => (
                                        <Grid item xs={12} sm={6} md={3} key={title}>
                                            <VuiBox display="flex" gap={1.5} alignItems="flex-start">
                                                <VuiBox sx={{
                                                    minWidth: 36, height: 36, borderRadius: "10px", bgcolor: `${color}12`,
                                                    display: "flex", alignItems: "center", justifyContent: "center",
                                                }}>{icon}</VuiBox>
                                                <VuiBox>
                                                    <VuiTypography variant="button" sx={{ color }} fontWeight="bold" display="block" mb={0.3}>{title}</VuiTypography>
                                                    <VuiTypography variant="caption" color="text" fontWeight="regular">{desc}</VuiTypography>
                                                </VuiBox>
                                            </VuiBox>
                                        </Grid>
                                    ))}
                                </Grid>
                            </VuiBox>
                        </Card>
                    </>
                )}

                {/* ═══ Set Goal Dialog ═════════════════════════════════ */}
                <Dialog open={goalDialogOpen} onClose={() => setGoalDialogOpen(false)}
                    PaperProps={{ sx: { ...glassCard, minWidth: 380, p: 1 } }}>
                    <DialogContent>
                        <VuiTypography variant="h5" color="white" fontWeight="bold" mb={1}>Set Annual Goal</VuiTypography>
                        <VuiTypography variant="caption" color="text" mb={2} sx={{ display: "block" }}>
                            All sub-targets (daily, weekly, monthly, quarterly, biannual) will auto-recalculate based on this.
                        </VuiTypography>
                        <VuiInput
                            placeholder="Annual target in USD (e.g. 50000)"
                            type="number"
                            value={newTarget}
                            onChange={(e) => setNewTarget(e.target.value)}
                            onKeyPress={(e) => { if (e.key === "Enter") handleSetGoal(); }}
                            sx={{ bgcolor: "#0f1535 !important", fontSize: "1.1rem" }}
                        />
                        {newTarget > 0 && (
                            <VuiBox mt={2} display="flex" flexWrap="wrap" gap={1}>
                                {[
                                    { label: "Daily", val: (newTarget / 250).toFixed(2) },
                                    { label: "Weekly", val: (newTarget / 52).toFixed(2) },
                                    { label: "Monthly", val: (newTarget / 12).toFixed(2) },
                                ].map(({ label, val }) => (
                                    <Chip key={label} size="small" label={`${label}: $${val}`}
                                        sx={{ bgcolor: "rgba(0,117,255,0.1)", color: "#0075FF", border: "1px solid rgba(0,117,255,0.2)", fontSize: "0.65rem" }} />
                                ))}
                            </VuiBox>
                        )}
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 2 }}>
                        <VuiButton variant="outlined" color="error" size="small" onClick={() => setGoalDialogOpen(false)}
                            sx={{ textTransform: "none" }}>Cancel</VuiButton>
                        <VuiButton variant="contained" color="info" size="small" onClick={handleSetGoal}
                            disabled={settingGoal || !newTarget || parseFloat(newTarget) <= 0}
                            sx={{ background: "linear-gradient(135deg, #0075FF 0%, #01B574 100%)", textTransform: "none", fontWeight: "bold" }}>
                            {settingGoal ? <CircularProgress size={18} color="inherit" /> : "Set Goal"}
                        </VuiButton>
                    </DialogActions>
                </Dialog>
            </VuiBox>
            <Footer />
        </DashboardLayout>
    );
}

export default WealthDashboard;
