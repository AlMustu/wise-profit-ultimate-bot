import React, { useState, useEffect, useCallback } from "react";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import Card from "@mui/material/Card";
import Icon from "@mui/material/Icon";
import IconButton from "@mui/material/IconButton";
import LinearProgress from "@mui/material/LinearProgress";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import Tooltip from "@mui/material/Tooltip";
import {
  IoRefresh, IoTrendingUp, IoTrendingDown, IoWarning,
  IoCheckmarkCircle, IoTime, IoFlash, IoShieldCheckmark,
  IoNewspaper, IoAnalytics, IoRadio, IoSkull
} from "react-icons/io5";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip,
  ResponsiveContainer, Cell, AreaChart, Area, CartesianGrid
} from "recharts";
import { API_CONFIG, ENDPOINTS, buildUrl, apiFetch } from "config/api";

// ─── Style constants ────────────────────────────────────────────────
const glassCard = {
  background: "linear-gradient(127.09deg, rgba(6, 11, 40, 0.94) 19.41%, rgba(10, 14, 35, 0.49) 76.65%)",
  backdropFilter: "blur(40px)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: "16px",
};
const accentCard = (color) => ({
  ...glassCard,
  borderTop: `3px solid ${color}`,
});
const iconBox = (color) => ({
  width: 42, height: 42, borderRadius: "12px",
  display: "flex", alignItems: "center", justifyContent: "center",
  background: `linear-gradient(135deg, ${color}33, ${color}11)`,
  border: `1px solid ${color}44`,
  mr: 1.5,
});
const metricBox = {
  textAlign: "center", p: 1.5, borderRadius: "12px",
  bgcolor: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)",
};

// ─── Colors ─────────────────────────────────────────────────────────
const CYAN    = "#0075FF";
const TEAL    = "#4ECDC4";
const GREEN   = "#01B574";
const RED     = "#FF6B6B";
const GOLD    = "#FFD700";
const PURPLE  = "#A855F7";

function AlphaResearch() {
  // ── State ──────────────────────────────────────────────
  const [briefing, setBriefing]               = useState(null);
  const [whaleAlerts, setWhaleAlerts]         = useState(null);
  const [factorAnalysis, setFactorAnalysis]   = useState(null);
  const [correlationMatrix, setCorrelationMatrix] = useState(null);
  const [sentiment, setSentiment]             = useState(null);
  const [regime, setRegime]                   = useState(null);
  const [drawdown, setDrawdown]               = useState(null);
  const [newsTicker, setNewsTicker]           = useState(null);

  const [loadingBriefing, setLoadingBriefing] = useState(false);
  const [loadingWhale, setLoadingWhale]       = useState(false);
  const [error, setError]                     = useState(null);

  // ── Fetchers ───────────────────────────────────────────
  const safeFetch = async (endpoint, setter, opts = {}) => {
    try {
      const data = await apiFetch(endpoint);
      setter(data);
    } catch (e) {
      console.error(`Alpha fetch [${endpoint}]:`, e.message);
    }
  };

  const fetchBriefing = useCallback(async () => {
    setLoadingBriefing(true);
    await safeFetch(ENDPOINTS.ALPHA.BRIEFING, setBriefing);
    setLoadingBriefing(false);
  }, []);

  const fetchWhaleAlerts = useCallback(async () => {
    setLoadingWhale(true);
    await safeFetch(ENDPOINTS.ALPHA.WHALE_ALERTS + "?limit=8", setWhaleAlerts);
    setLoadingWhale(false);
  }, []);

  const fetchAll = useCallback(() => {
    setError(null);
    fetchBriefing();
    fetchWhaleAlerts();
    safeFetch(ENDPOINTS.ALPHA.FACTOR_ANALYSIS, setFactorAnalysis);
    safeFetch(ENDPOINTS.ALPHA.CORRELATION, setCorrelationMatrix);
    safeFetch(ENDPOINTS.ALPHA.SENTIMENT, setSentiment);
    safeFetch(ENDPOINTS.ALPHA.REGIME, setRegime);
    safeFetch(ENDPOINTS.ALPHA.DRAWDOWN, setDrawdown);
    safeFetch(ENDPOINTS.ALPHA.NEWS_TICKER, setNewsTicker);
  }, [fetchBriefing, fetchWhaleAlerts]);

  useEffect(() => {
    fetchAll();
    const iv = setInterval(fetchWhaleAlerts, 30000);
    return () => clearInterval(iv);
  }, [fetchAll, fetchWhaleAlerts]);

  // ── Helpers ────────────────────────────────────────────
  const regimeColor = (r) => r === "RISK-ON" ? GREEN : r === "RISK-OFF" ? RED : GOLD;
  const sentColor   = (s) => s > 65 ? GREEN : s > 35 ? GOLD : RED;
  const corrColor   = (c) => {
    const a = Math.abs(c);
    if (a > 0.7) return RED;      // dangerously correlated
    if (a > 0.5) return GOLD;
    if (a > 0.3) return TEAL;
    return GREEN;                  // low correlation = good diversification
  };
  const formatUSD = (amt) => amt >= 1e6 ? `$${(amt / 1e6).toFixed(1)}M` : `$${amt?.toLocaleString() || 0}`;

  // ── Heatmap cell color (red → white → green spectrum) ─
  const heatColor = (c) => {
    if (c >= 0.8) return "rgba(255, 70, 70, 0.85)";
    if (c >= 0.5) return "rgba(255, 160, 60, 0.65)";
    if (c >= 0.2) return "rgba(255, 215, 0, 0.45)";
    if (c >= -0.2) return "rgba(255, 255, 255, 0.12)";
    if (c >= -0.5) return "rgba(78, 205, 196, 0.45)";
    return "rgba(1, 181, 116, 0.65)";
  };

  // ══════════════════════ RENDER ══════════════════════════
  return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox py={3}>

        {/* ─── Header ───────────────────────────────────── */}
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <VuiBox display="flex" alignItems="center" gap={2}>
            <VuiBox sx={iconBox(PURPLE)} >
              <IoAnalytics color={PURPLE} size={22} />
            </VuiBox>
            <VuiBox>
              <VuiTypography color="white" variant="h4" fontWeight="bold">
                Alpha Intelligence Research
              </VuiTypography>
              <VuiTypography color="text" variant="caption">
                Institutional-grade market analysis — live data from Yahoo Finance, LLM, Blockstream
              </VuiTypography>
            </VuiBox>
          </VuiBox>
          <VuiButton color="info" variant="contained" onClick={fetchAll} sx={{ borderRadius: "12px" }}>
            <IoRefresh size={16} style={{ marginRight: 8 }} /> Refresh All
          </VuiButton>
        </VuiBox>

        {error && (
          <VuiBox mb={2} p={2} sx={{ bgcolor: "rgba(255,107,107,0.12)", border: "1px solid #FF6B6B", borderRadius: "12px" }}>
            <VuiTypography color="error" variant="button">{error}</VuiTypography>
          </VuiBox>
        )}

        <Grid container spacing={3}>

          {/* ═══ Row 1: AI Briefing ║ Regime + Sentiment ═══ */}
          <Grid item xs={12} lg={6}>
            <Card sx={{ p: 3, height: "100%", ...accentCard(TEAL) }}>
              <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <VuiBox display="flex" alignItems="center">
                  <VuiBox sx={iconBox(TEAL)}>
                    <Icon sx={{ color: TEAL, fontSize: 20 }}>article</Icon>
                  </VuiBox>
                  <VuiTypography color="white" variant="h6" fontWeight="bold">AI Morning Briefing</VuiTypography>
                  <Chip label="LLM" size="small" sx={{ ml: 1, bgcolor: `${TEAL}22`, color: TEAL, fontSize: "0.65rem" }} />
                </VuiBox>
                <IconButton onClick={fetchBriefing} disabled={loadingBriefing} sx={{ color: "white" }}>
                  <IoRefresh />
                </IconButton>
              </VuiBox>

              {loadingBriefing ? (
                <VuiBox>
                  <LinearProgress sx={{ borderRadius: 4 }} />
                  <VuiTypography color="text" variant="caption" sx={{ mt: 1 }}>
                    Generating analysis with AI...
                  </VuiTypography>
                </VuiBox>
              ) : briefing ? (
                <VuiBox>
                  <VuiTypography color="text" variant="button" fontWeight="regular"
                    sx={{ whiteSpace: "pre-wrap", lineHeight: 1.8, display: "block", maxHeight: 260, overflow: "auto",
                      "&::-webkit-scrollbar": { width: 4 }, "&::-webkit-scrollbar-thumb": { bgcolor: "rgba(255,255,255,0.15)", borderRadius: 4 }
                    }}
                  >
                    {briefing.briefing}
                  </VuiTypography>

                  {briefing.error === "LLM_OFFLINE" && (
                    <VuiBox mt={2} p={1.5} sx={{ bgcolor: "rgba(255,107,107,0.1)", borderRadius: "12px", border: `1px solid ${RED}` }}>
                      <VuiTypography color="error" variant="caption">
                        LLM service offline. Start Ollama: <code style={{ color: TEAL }}>ollama run llama3</code>
                      </VuiTypography>
                    </VuiBox>
                  )}

                  <VuiBox display="flex" alignItems="center" mt={2} gap={2}>
                    <VuiTypography color="text" variant="caption">
                      <IoTime size={12} /> {new Date(briefing.generated_at).toLocaleTimeString()}
                    </VuiTypography>
                    {briefing.sentiment_score !== undefined && (
                      <Chip
                        label={`Sentiment: ${(briefing.sentiment_score * 100).toFixed(0)}%`}
                        size="small"
                        sx={{ bgcolor: sentColor(briefing.sentiment_score * 100), color: "white", fontSize: "0.65rem" }}
                      />
                    )}
                  </VuiBox>
                </VuiBox>
              ) : (
                <VuiTypography color="text" variant="button">Loading...</VuiTypography>
              )}
            </Card>
          </Grid>

          <Grid item xs={12} lg={6}>
            <Grid container spacing={3}>
              {/* ── Market Regime ── */}
              <Grid item xs={12}>
                <Card sx={{ p: 3, ...accentCard(regime ? regimeColor(regime.current_regime) : GOLD) }}>
                  <VuiBox display="flex" alignItems="center" mb={2}>
                    <VuiBox sx={iconBox(regime ? regimeColor(regime.current_regime) : GOLD)}>
                      <IoShieldCheckmark color={regime ? regimeColor(regime.current_regime) : GOLD} size={20} />
                    </VuiBox>
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Market Regime</VuiTypography>
                    {regime?.data_source && (
                      <Chip label="LIVE" size="small" sx={{ ml: 1, bgcolor: `${GREEN}22`, color: GREEN, fontSize: "0.6rem", fontWeight: 700 }} />
                    )}
                  </VuiBox>
                  {regime ? (
                    <VuiBox>
                      <VuiBox display="flex" alignItems="center" gap={2} mb={2}>
                        <Chip
                          label={regime.current_regime}
                          sx={{ bgcolor: regimeColor(regime.current_regime), color: "white", fontWeight: "bold", fontSize: "0.85rem", px: 1 }}
                        />
                        <VuiTypography color="text" variant="caption">
                          Confidence: {(regime.confidence * 100).toFixed(0)}%
                        </VuiTypography>
                      </VuiBox>
                      <VuiTypography color="text" variant="caption" sx={{ display: "block", mb: 2, lineHeight: 1.7 }}>
                        {regime.description}
                      </VuiTypography>

                      {/* Indicator pills */}
                      <VuiBox display="flex" gap={1} flexWrap="wrap" mb={2}>
                        {Object.entries(regime.indicators).map(([key, val]) => (
                          <Chip key={key} label={`${key.replace(/_/g, " ")}: ${val}`} size="small"
                            sx={{ bgcolor: "rgba(255,255,255,0.06)", color: "white", fontSize: "0.65rem", textTransform: "capitalize" }}
                          />
                        ))}
                      </VuiBox>

                      <VuiBox display="flex" justifyContent="space-between" p={2}
                        sx={{ bgcolor: "rgba(0,117,255,0.08)", borderRadius: "12px", border: "1px solid rgba(0,117,255,0.2)" }}
                      >
                        <VuiBox>
                          <VuiTypography color="text" variant="caption">Recommended Size</VuiTypography>
                          <VuiTypography color="white" variant="h6" fontWeight="bold">
                            {(regime.recommended_position_size * 100).toFixed(0)}%
                          </VuiTypography>
                        </VuiBox>
                        <VuiBox>
                          <VuiTypography color="text" variant="caption">VIX Level</VuiTypography>
                          <VuiTypography color="white" variant="h6" fontWeight="bold">
                            {regime.indicators.vix_level}
                          </VuiTypography>
                        </VuiBox>
                        <VuiBox>
                          <VuiTypography color="text" variant="caption">BTC Vol</VuiTypography>
                          <VuiTypography color="white" variant="h6" fontWeight="bold">
                            {regime.indicators.btc_volatility}%
                          </VuiTypography>
                        </VuiBox>
                      </VuiBox>
                    </VuiBox>
                  ) : (
                    <VuiTypography color="text">Loading...</VuiTypography>
                  )}
                </Card>
              </Grid>

              {/* ── Market Sentiment ── */}
              <Grid item xs={12}>
                <Card sx={{ p: 3, ...accentCard(GOLD) }}>
                  <VuiBox display="flex" alignItems="center" mb={2}>
                    <VuiBox sx={iconBox(GOLD)}>
                      <Icon sx={{ color: GOLD, fontSize: 20 }}>psychology</Icon>
                    </VuiBox>
                    <VuiTypography color="white" variant="h6" fontWeight="bold">Market Sentiment</VuiTypography>
                  </VuiBox>
                  {sentiment ? (
                    <VuiBox>
                      <VuiBox textAlign="center" mb={2}>
                        <VuiTypography color="white" variant="h2" fontWeight="bold" sx={{ lineHeight: 1 }}>
                          {sentiment.overall_score}
                        </VuiTypography>
                        <Chip
                          label={sentiment.fear_greed_index}
                          sx={{ bgcolor: sentColor(sentiment.overall_score), color: "white", fontWeight: "bold", mt: 1 }}
                        />
                        {sentiment.signal_count > 0 && (
                          <VuiTypography color="text" variant="caption" sx={{ display: "block", mt: 0.5 }}>
                            Based on {sentiment.signal_count} live signals
                          </VuiTypography>
                        )}
                      </VuiBox>
                      <VuiBox display="grid" gridTemplateColumns="1fr 1fr" gap={1.5}>
                        {Object.entries(sentiment.asset_class_breakdown).map(([asset, data]) => (
                          <VuiBox key={asset} p={1.5} sx={{ bgcolor: "rgba(255,255,255,0.04)", borderRadius: "12px" }}>
                            <VuiTypography color="text" variant="caption" sx={{ textTransform: "uppercase", letterSpacing: 1 }}>
                              {asset}
                            </VuiTypography>
                            <LinearProgress variant="determinate" value={data.score * 100}
                              sx={{ mt: 0.5, height: 6, borderRadius: 3, bgcolor: "rgba(255,255,255,0.08)",
                                "& .MuiLinearProgress-bar": { bgcolor: sentColor(data.score * 100), borderRadius: 3 }
                              }}
                            />
                            <VuiTypography color="white" variant="caption" fontWeight="bold">
                              {data.sentiment}
                            </VuiTypography>
                          </VuiBox>
                        ))}
                      </VuiBox>
                    </VuiBox>
                  ) : (
                    <VuiTypography color="text">Loading...</VuiTypography>
                  )}
                </Card>
              </Grid>
            </Grid>
          </Grid>

          {/* ═══ Row 2: Whale Alerts ═══ */}
          <Grid item xs={12}>
            <Card sx={{ p: 3, ...accentCard(CYAN) }}>
              <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <VuiBox display="flex" alignItems="center">
                  <VuiBox sx={iconBox(CYAN)}>
                    <IoRadio color={CYAN} size={20} />
                  </VuiBox>
                  <VuiTypography color="white" variant="h6" fontWeight="bold">Whale Watch Pro</VuiTypography>
                  {whaleAlerts?.data_source === "free_public_api" && (
                    <Chip label="LIVE" size="small" sx={{ ml: 1, bgcolor: `${GREEN}22`, color: GREEN, fontSize: "0.6rem", fontWeight: 700 }} />
                  )}
                </VuiBox>
                <IconButton onClick={fetchWhaleAlerts} disabled={loadingWhale} sx={{ color: "white" }}>
                  <IoRefresh />
                </IconButton>
              </VuiBox>

              {whaleAlerts?.transactions?.length > 0 ? (
                <VuiBox>
                  {/* Flow Sentiment Summary */}
                  {whaleAlerts.flow_sentiment && (
                    <VuiBox mb={2} p={2} sx={{ bgcolor: "rgba(0,117,255,0.08)", borderRadius: "12px", border: "1px solid rgba(0,117,255,0.2)" }}>
                      <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                        <VuiTypography color="white" variant="button" fontWeight="bold">
                          Net Flow: {formatUSD(whaleAlerts.flow_sentiment.net_flow_usd)}
                        </VuiTypography>
                        <Chip
                          label={whaleAlerts.flow_sentiment.sentiment}
                          sx={{ bgcolor: whaleAlerts.flow_sentiment.score > 0 ? GREEN : RED, color: "white", fontWeight: "bold" }}
                        />
                      </VuiBox>
                    </VuiBox>
                  )}

                  {/* Transaction Grid */}
                  <VuiBox display="grid" gridTemplateColumns={{ xs: "1fr", md: "1fr 1fr" }} gap={1.5}>
                    {whaleAlerts.transactions.map((tx, idx) => (
                      <VuiBox key={idx} display="flex" justifyContent="space-between" alignItems="center" p={1.5}
                        sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px",
                          borderLeft: `4px solid ${tx.direction === "INFLOW" ? RED : GREEN}`,
                          transition: "background 0.2s", "&:hover": { bgcolor: "rgba(255,255,255,0.06)" }
                        }}
                      >
                        <VuiBox flex={1}>
                          <VuiTypography color="white" variant="button" fontWeight="bold">
                            {tx.from} → {tx.to}
                          </VuiTypography>
                          <VuiTypography color="text" variant="caption" sx={{ display: "block" }}>
                            {tx.blockchain} · {new Date(tx.timestamp * 1000).toLocaleTimeString()}
                          </VuiTypography>
                        </VuiBox>
                        <VuiBox textAlign="right">
                          <VuiTypography sx={{ color: tx.direction === "INFLOW" ? RED : GREEN, fontWeight: 700, fontSize: "0.85rem" }}>
                            {formatUSD(tx.amount_usd)}
                          </VuiTypography>
                          <Chip label={tx.direction} size="small"
                            icon={tx.direction === "OUTFLOW" ? <IoTrendingUp /> : <IoTrendingDown />}
                            sx={{ ml: 1, bgcolor: tx.direction === "INFLOW" ? `${RED}22` : `${GREEN}22`,
                              color: tx.direction === "INFLOW" ? RED : GREEN, fontSize: "0.6rem" }}
                          />
                        </VuiBox>
                      </VuiBox>
                    ))}
                  </VuiBox>
                </VuiBox>
              ) : (
                <VuiBox textAlign="center" py={3}>
                  <VuiTypography color="text">
                    {loadingWhale ? "Scanning blockchain for whale activity..." : "No whale transactions detected"}
                  </VuiTypography>
                </VuiBox>
              )}
            </Card>
          </Grid>

          {/* ═══ Row 3: Factor Analysis ║ Drawdown + Equity Curve ═══ */}
          <Grid item xs={12} lg={6}>
            <Card sx={{ p: 3, height: "100%", ...accentCard(TEAL) }}>
              <VuiBox display="flex" alignItems="center" mb={2}>
                <VuiBox sx={iconBox(TEAL)}>
                  <Icon sx={{ color: TEAL, fontSize: 20 }}>analytics</Icon>
                </VuiBox>
                <VuiTypography color="white" variant="h6" fontWeight="bold">Factor Attribution</VuiTypography>
                <Chip label="Aladdin-Style" size="small" sx={{ ml: 1, bgcolor: `${TEAL}22`, color: TEAL, fontSize: "0.65rem" }} />
              </VuiBox>

              {factorAnalysis?.has_positions ? (
                <VuiBox>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={Object.entries(factorAnalysis.factor_exposures).map(([name, value]) => ({ name, value: value * 100 }))}>
                      <XAxis dataKey="name" stroke="#a0aec0" style={{ fontSize: "0.7rem" }} />
                      <YAxis stroke="#a0aec0" style={{ fontSize: "0.7rem" }} />
                      <RTooltip contentStyle={{ backgroundColor: "#0f1535", border: "1px solid #2d2e5f", borderRadius: 12 }}
                        labelStyle={{ color: "#fff" }} formatter={(v) => `${v.toFixed(1)}%`} />
                      <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                        {Object.entries(factorAnalysis.factor_exposures).map(([, v], i) => (
                          <Cell key={i} fill={v > 0 ? GREEN : RED} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>

                  {/* Metrics row */}
                  <VuiBox display="grid" gridTemplateColumns="1fr 1fr 1fr" gap={2} mt={3}>
                    <VuiBox sx={metricBox}>
                      <VuiTypography color="text" variant="caption">Sharpe</VuiTypography>
                      <VuiTypography color="white" variant="h6" fontWeight="bold">{factorAnalysis.sharpe_ratio}</VuiTypography>
                    </VuiBox>
                    <VuiBox sx={metricBox}>
                      <VuiTypography color="text" variant="caption">Beta</VuiTypography>
                      <VuiTypography color="white" variant="h6" fontWeight="bold">{factorAnalysis.factor_exposures?.market_beta || "-"}</VuiTypography>
                    </VuiBox>
                    <VuiBox sx={metricBox}>
                      <VuiTypography color="text" variant="caption">Max DD</VuiTypography>
                      <VuiTypography color="white" variant="h6" fontWeight="bold">{(factorAnalysis.max_drawdown * 100).toFixed(1)}%</VuiTypography>
                    </VuiBox>
                  </VuiBox>

                  {/* Asset breakdown mini chart */}
                  {factorAnalysis.asset_breakdown && (
                    <VuiBox display="flex" gap={1} mt={2} flexWrap="wrap">
                      {Object.entries(factorAnalysis.asset_breakdown).filter(([, v]) => v > 0).map(([cls, count]) => (
                        <Chip key={cls} label={`${cls}: ${count}`} size="small"
                          sx={{ bgcolor: "rgba(255,255,255,0.06)", color: "white", fontSize: "0.65rem", textTransform: "capitalize" }}
                        />
                      ))}
                    </VuiBox>
                  )}

                  {factorAnalysis.summary && (
                    <VuiBox mt={2} p={2} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px", borderLeft: `3px solid ${TEAL}` }}>
                      <VuiTypography color="white" variant="button" fontWeight="medium">
                        {factorAnalysis.summary}
                      </VuiTypography>
                    </VuiBox>
                  )}
                  {factorAnalysis.suggestion && (
                    <VuiBox mt={1} p={2} sx={{ bgcolor: "rgba(0,117,255,0.06)", borderRadius: "12px", borderLeft: `3px solid ${CYAN}` }}>
                      <VuiTypography variant="caption" sx={{ color: CYAN, fontWeight: 600 }}>
                        {factorAnalysis.suggestion}
                      </VuiTypography>
                    </VuiBox>
                  )}
                </VuiBox>
              ) : (
                <VuiBox textAlign="center" py={4}>
                  <IoAnalytics size={40} color="#a0aec0" style={{ marginBottom: 8 }} />
                  <VuiTypography color="text" variant="button">
                    No open positions to analyze. Start trading to see factor attribution.
                  </VuiTypography>
                </VuiBox>
              )}
            </Card>
          </Grid>

          <Grid item xs={12} lg={6}>
            <Card sx={{ p: 3, height: "100%", ...accentCard(drawdown?.underwater ? RED : GREEN) }}>
              <VuiBox display="flex" alignItems="center" mb={2}>
                <VuiBox sx={iconBox(drawdown?.underwater ? RED : GREEN)}>
                  <Icon sx={{ color: drawdown?.underwater ? RED : GREEN, fontSize: 20 }}>show_chart</Icon>
                </VuiBox>
                <VuiTypography color="white" variant="h6" fontWeight="bold">Drawdown Monitor</VuiTypography>
              </VuiBox>

              {drawdown?.has_data ? (
                <VuiBox>
                  {drawdown.underwater ? (
                    <VuiBox mb={2} p={2} sx={{ bgcolor: `${RED}15`, borderRadius: "12px", border: `1px solid ${RED}` }}>
                      <VuiBox display="flex" alignItems="center" gap={1}>
                        <IoWarning color={RED} size={20} />
                        <VuiTypography color="error" variant="button" fontWeight="bold">
                          UNDERWATER — {drawdown.days_in_drawdown} days
                        </VuiTypography>
                      </VuiBox>
                      <VuiTypography color="text" variant="caption">
                        Est. recovery: {drawdown.estimated_recovery_days} days at current pace
                      </VuiTypography>
                    </VuiBox>
                  ) : (
                    <VuiBox mb={2} p={2} sx={{ bgcolor: `${GREEN}15`, borderRadius: "12px", border: `1px solid ${GREEN}` }}>
                      <VuiBox display="flex" alignItems="center" gap={1}>
                        <IoCheckmarkCircle color={GREEN} size={20} />
                        <VuiTypography sx={{ color: GREEN }} variant="button" fontWeight="bold">AT NEW PEAK</VuiTypography>
                      </VuiBox>
                    </VuiBox>
                  )}

                  {/* ── Equity Curve Chart ── */}
                  {drawdown.equity_curve?.length > 1 && (
                    <VuiBox mb={2}>
                      <ResponsiveContainer width="100%" height={140}>
                        <AreaChart data={drawdown.equity_curve.map((pt) => ({
                          time: new Date(pt.time).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
                          value: pt.value,
                        }))}>
                          <defs>
                            <linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={CYAN} stopOpacity={0.4} />
                              <stop offset="100%" stopColor={CYAN} stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                          <XAxis dataKey="time" stroke="#a0aec0" style={{ fontSize: "0.6rem" }} />
                          <YAxis stroke="#a0aec0" style={{ fontSize: "0.6rem" }} domain={["auto", "auto"]}
                            tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
                          <RTooltip contentStyle={{ backgroundColor: "#0f1535", border: "1px solid #2d2e5f", borderRadius: 12 }}
                            labelStyle={{ color: "#fff" }} formatter={(v) => [`$${v.toFixed(2)}`, "Balance"]} />
                          <Area type="monotone" dataKey="value" stroke={CYAN} fill="url(#eqGrad)" strokeWidth={2} dot={false} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </VuiBox>
                  )}

                  {/* Metrics grid */}
                  <VuiBox display="grid" gridTemplateColumns="1fr 1fr" gap={2}>
                    <VuiBox sx={metricBox}>
                      <VuiTypography color="text" variant="caption">Balance</VuiTypography>
                      <VuiTypography color="white" variant="h6" fontWeight="bold">${drawdown.current_balance?.toLocaleString()}</VuiTypography>
                    </VuiBox>
                    <VuiBox sx={metricBox}>
                      <VuiTypography color="text" variant="caption">Peak</VuiTypography>
                      <VuiTypography color="white" variant="h6" fontWeight="bold">${drawdown.peak_balance?.toLocaleString()}</VuiTypography>
                    </VuiBox>
                    <VuiBox sx={metricBox}>
                      <VuiTypography color="text" variant="caption">Current DD</VuiTypography>
                      <VuiTypography sx={{ color: drawdown.current_drawdown < -5 ? RED : GOLD, fontWeight: 700, fontSize: "1.1rem" }}>
                        {drawdown.current_drawdown}%
                      </VuiTypography>
                    </VuiBox>
                    <VuiBox sx={metricBox}>
                      <VuiTypography color="text" variant="caption">Max DD</VuiTypography>
                      <VuiTypography sx={{ color: RED, fontWeight: 700, fontSize: "1.1rem" }}>
                        {drawdown.max_drawdown}%
                      </VuiTypography>
                    </VuiBox>
                  </VuiBox>

                  {/* Trade counts */}
                  <VuiBox display="flex" gap={1} mt={2}>
                    <Chip label={`${drawdown.open_trades} Open`} size="small"
                      sx={{ bgcolor: `${CYAN}22`, color: CYAN, fontSize: "0.65rem" }} />
                    <Chip label={`${drawdown.closed_trades} Closed`} size="small"
                      sx={{ bgcolor: "rgba(255,255,255,0.06)", color: "white", fontSize: "0.65rem" }} />
                    <Chip label={`${drawdown.total_trades} Total`} size="small"
                      sx={{ bgcolor: "rgba(255,255,255,0.06)", color: "white", fontSize: "0.65rem" }} />
                  </VuiBox>
                </VuiBox>
              ) : (
                <VuiBox textAlign="center" py={4}>
                  <IoSkull size={40} color="#a0aec0" style={{ marginBottom: 8 }} />
                  <VuiTypography color="text" variant="button">No trade history available</VuiTypography>
                </VuiBox>
              )}
            </Card>
          </Grid>

          {/* ═══ Row 4: Correlation Heatmap ║ News Ticker ═══ */}
          <Grid item xs={12} lg={8}>
            <Card sx={{ p: 3, ...accentCard(GOLD) }}>
              <VuiBox display="flex" alignItems="center" mb={2}>
                <VuiBox sx={iconBox(GOLD)}>
                  <Icon sx={{ color: GOLD, fontSize: 20 }}>grid_on</Icon>
                </VuiBox>
                <VuiTypography color="white" variant="h6" fontWeight="bold">Cross-Asset Correlation</VuiTypography>
                {correlationMatrix?.data_source === "yahoo_finance" && (
                  <Chip label="LIVE" size="small" sx={{ ml: 1, bgcolor: `${GREEN}22`, color: GREEN, fontSize: "0.6rem", fontWeight: 700 }} />
                )}
                <Chip label={`${correlationMatrix?.lookback_days || 30}d`} size="small"
                  sx={{ ml: 0.5, bgcolor: `${GOLD}22`, color: GOLD, fontSize: "0.6rem" }} />
              </VuiBox>

              {correlationMatrix?.symbols ? (
                <VuiBox>
                  {/* ── Heatmap Grid ── */}
                  <VuiBox sx={{ overflowX: "auto", pb: 1,
                    "&::-webkit-scrollbar": { height: 4 }, "&::-webkit-scrollbar-thumb": { bgcolor: "rgba(255,255,255,0.15)", borderRadius: 4 }
                  }}>
                    <VuiBox sx={{
                      display: "grid",
                      gridTemplateColumns: `80px repeat(${correlationMatrix.symbols.length}, 1fr)`,
                      gap: "2px", minWidth: correlationMatrix.symbols.length * 65 + 80,
                    }}>
                      {/* Header row */}
                      <VuiBox /> {/* empty corner */}
                      {correlationMatrix.symbols.map((sym) => (
                        <VuiBox key={`h-${sym}`} sx={{ textAlign: "center", py: 0.5 }}>
                          <VuiTypography color="text" variant="caption" sx={{ fontSize: "0.6rem", fontWeight: 600 }}>
                            {sym}
                          </VuiTypography>
                        </VuiBox>
                      ))}

                      {/* Data rows */}
                      {correlationMatrix.symbols.map((rowSym) => (
                        <React.Fragment key={`r-${rowSym}`}>
                          <VuiBox sx={{ display: "flex", alignItems: "center", pr: 1 }}>
                            <VuiTypography color="white" variant="caption" sx={{ fontSize: "0.65rem", fontWeight: 600 }}>
                              {rowSym}
                            </VuiTypography>
                          </VuiBox>
                          {correlationMatrix.symbols.map((colSym) => {
                            const val = correlationMatrix.correlation_matrix?.[rowSym]?.[colSym] ?? 0;
                            return (
                              <Tooltip key={`${rowSym}-${colSym}`} title={`${rowSym} / ${colSym}: ${val.toFixed(2)}`} arrow>
                                <VuiBox sx={{
                                  bgcolor: rowSym === colSym ? "rgba(255,255,255,0.15)" : heatColor(val),
                                  borderRadius: "6px", textAlign: "center", py: 0.8,
                                  cursor: "default", transition: "transform 0.15s", "&:hover": { transform: "scale(1.08)", zIndex: 2 },
                                }}>
                                  <VuiTypography color="white" variant="caption" sx={{ fontSize: "0.6rem", fontWeight: 700 }}>
                                    {rowSym === colSym ? "1.00" : val.toFixed(2)}
                                  </VuiTypography>
                                </VuiBox>
                              </Tooltip>
                            );
                          })}
                        </React.Fragment>
                      ))}
                    </VuiBox>
                  </VuiBox>

                  {/* High correlation warnings */}
                  {correlationMatrix.high_correlations?.length > 0 && (
                    <VuiBox mt={2} p={2} sx={{ bgcolor: "rgba(255,215,0,0.06)", borderRadius: "12px", borderLeft: `3px solid ${GOLD}` }}>
                      <VuiTypography color="text" variant="caption" fontWeight="bold" sx={{ display: "block", mb: 1 }}>
                        High Correlation Pairs (diversification risk)
                      </VuiTypography>
                      <VuiBox display="flex" gap={1} flexWrap="wrap">
                        {correlationMatrix.high_correlations.slice(0, 6).map((item, idx) => (
                          <Chip key={idx}
                            label={`${item.pair[0]} ↔ ${item.pair[1]}: ${(item.correlation * 100).toFixed(0)}%`}
                            size="small"
                            sx={{ bgcolor: `${corrColor(item.correlation)}22`, color: corrColor(item.correlation), fontSize: "0.65rem", fontWeight: 600 }}
                          />
                        ))}
                      </VuiBox>
                    </VuiBox>
                  )}
                </VuiBox>
              ) : (
                <VuiTypography color="text">Loading correlations...</VuiTypography>
              )}
            </Card>
          </Grid>

          {/* ── News Ticker ── */}
          <Grid item xs={12} lg={4}>
            <Card sx={{ p: 3, height: "100%", ...accentCard(PURPLE) }}>
              <VuiBox display="flex" alignItems="center" mb={2}>
                <VuiBox sx={iconBox(PURPLE)}>
                  <IoNewspaper color={PURPLE} size={20} />
                </VuiBox>
                <VuiTypography color="white" variant="h6" fontWeight="bold">News Feed</VuiTypography>
              </VuiBox>

              {newsTicker?.items?.length > 0 ? (
                <VuiBox display="flex" flexDirection="column" gap={1.5}
                  sx={{ maxHeight: 400, overflow: "auto",
                    "&::-webkit-scrollbar": { width: 4 }, "&::-webkit-scrollbar-thumb": { bgcolor: "rgba(255,255,255,0.15)", borderRadius: 4 }
                  }}
                >
                  {newsTicker.items.slice(0, 12).map((item, idx) => (
                    <VuiBox key={idx} p={1.5}
                      sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px",
                        borderLeft: `3px solid ${PURPLE}55`, transition: "background 0.2s", "&:hover": { bgcolor: "rgba(255,255,255,0.06)" }
                      }}
                    >
                      <VuiTypography color="white" variant="caption" fontWeight="bold" sx={{ display: "block", lineHeight: 1.5 }}>
                        {item.title}
                      </VuiTypography>
                      <VuiBox display="flex" alignItems="center" gap={1} mt={0.5}>
                        {item.source && (
                          <VuiTypography color="text" variant="caption" sx={{ fontSize: "0.6rem" }}>
                            {item.source}
                          </VuiTypography>
                        )}
                        {item.published_at && (
                          <VuiTypography color="text" variant="caption" sx={{ fontSize: "0.6rem" }}>
                            · {new Date(item.published_at).toLocaleTimeString()}
                          </VuiTypography>
                        )}
                      </VuiBox>
                    </VuiBox>
                  ))}
                </VuiBox>
              ) : (
                <VuiBox textAlign="center" py={4}>
                  <IoNewspaper size={30} color="#a0aec0" style={{ marginBottom: 8 }} />
                  <VuiTypography color="text" variant="button">Loading news...</VuiTypography>
                </VuiBox>
              )}

              {newsTicker?.overall_sentiment && (
                <VuiBox mt={2} p={1.5} sx={{ bgcolor: "rgba(255,255,255,0.04)", borderRadius: "12px", textAlign: "center" }}>
                  <VuiTypography color="text" variant="caption">News Sentiment</VuiTypography>
                  <VuiTypography color="white" variant="button" fontWeight="bold" sx={{ display: "block" }}>
                    {typeof newsTicker.overall_sentiment === "object"
                      ? (newsTicker.overall_sentiment.label || newsTicker.overall_sentiment.score || "N/A")
                      : newsTicker.overall_sentiment}
                  </VuiTypography>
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

export default AlphaResearch;
