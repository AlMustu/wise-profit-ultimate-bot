import React, { useState, useEffect, useMemo, useCallback } from "react";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import LinearProgress from "@mui/material/LinearProgress";
import {
  IoRefresh, IoCheckmarkCircle, IoWarning, IoCloseCircle,
  IoWifi, IoServer, IoTime, IoSpeedometer, IoShieldCheckmark,
  IoGlobe, IoAnalytics, IoPulse, IoNewspaper, IoBarChart,
  IoSwapHorizontal, IoSettings, IoEllipse, IoFlash
} from "react-icons/io5";
import { API_CONFIG, ENDPOINTS, buildUrl } from "config/api";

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
});

// ─── Colors ─────────────────────────────────────────────────────────
const CYAN   = "#0075FF";
const GREEN  = "#01B574";
const RED    = "#FF6B6B";
const GOLD   = "#FFD700";
const PURPLE = "#A855F7";
const TEAL   = "#4ECDC4";
const ORANGE = "#FF9800";

// ─── Feed Configuration (matches REAL backend routes) ───────────────
const FEED_CONFIG = [
  {
    id: "crypto_markets", name: "Crypto Exchange", type: "crypto",
    description: "Live cryptocurrency market data & trading pairs",
    endpoint: ENDPOINTS.FEEDS.CRYPTO_MARKETS,
    icon: IoFlash, color: GOLD,
  },
  {
    id: "crypto_settings", name: "Exchange Config", type: "crypto",
    description: "Exchange API keys & connection settings",
    endpoint: ENDPOINTS.FEEDS.CRYPTO_SETTINGS,
    icon: IoSettings, color: ORANGE,
  },
  {
    id: "equity_curve", name: "Yahoo Finance", type: "equities",
    description: "Stock market data & equity curves via yFinance",
    endpoint: ENDPOINTS.FEEDS.EQUITY_CURVE,
    icon: IoBarChart, color: CYAN,
  },
  {
    id: "cfd_status", name: "MetaTrader 5", type: "forex",
    description: "Forex & CFD broker bridge connection",
    endpoint: ENDPOINTS.FEEDS.CFD_STATUS,
    icon: IoSwapHorizontal, color: PURPLE,
  },
  {
    id: "news", name: "News API", type: "news",
    description: "Real-time market news & headlines aggregator",
    endpoint: ENDPOINTS.FEEDS.NEWS,
    icon: IoNewspaper, color: TEAL,
  },
  {
    id: "alpha_briefing", name: "Alpha Research", type: "intelligence",
    description: "AI-powered market briefing & factor analysis",
    endpoint: ENDPOINTS.FEEDS.ALPHA_BRIEFING,
    icon: IoAnalytics, color: GREEN,
  },
  {
    id: "scanner", name: "Market Scanner", type: "intelligence",
    description: "Real-time signal scanning & opportunity detection",
    endpoint: ENDPOINTS.FEEDS.SCANNER_SIGNALS,
    icon: IoPulse, color: RED,
  },
  {
    id: "system", name: "System Health", type: "system",
    description: "Core platform health & service status",
    endpoint: ENDPOINTS.FEEDS.HEALTH,
    icon: IoShieldCheckmark, color: GREEN,
  },
];

const CATEGORY_LABELS = {
  crypto: { label: "Crypto", color: GOLD },
  equities: { label: "Equities", color: CYAN },
  forex: { label: "Forex/CFD", color: PURPLE },
  news: { label: "News", color: TEAL },
  intelligence: { label: "Intelligence", color: GREEN },
  system: { label: "System", color: ORANGE },
};

function DataFeeds() {
  const [feeds, setFeeds]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [lastCheck, setLastCheck]   = useState(null);
  const [countdown, setCountdown]   = useState(60);
  const [checking, setChecking]     = useState({});

  // ── Health check all feeds ─────────────────────────────
  const checkAllFeeds = useCallback(async () => {
    setLoading(true);
    const results = await Promise.all(
      FEED_CONFIG.map(async (feed) => {
        setChecking((prev) => ({ ...prev, [feed.id]: true }));
        const start = performance.now();
        try {
          const response = await fetch(buildUrl(feed.endpoint), {
            method: "GET",
            signal: AbortSignal.timeout(8000),
          });
          const latency = Math.round(performance.now() - start);
          setChecking((prev) => ({ ...prev, [feed.id]: false }));
          return {
            ...feed,
            status: response.ok ? "connected" : "error",
            statusCode: response.status,
            latency,
            lastCheck: new Date().toISOString(),
          };
        } catch (e) {
          setChecking((prev) => ({ ...prev, [feed.id]: false }));
          return {
            ...feed,
            status: "disconnected",
            statusCode: null,
            latency: null,
            error: e.message,
            lastCheck: new Date().toISOString(),
          };
        }
      })
    );
    setFeeds(results);
    setLastCheck(new Date());
    setCountdown(60);
    setLoading(false);
  }, []);

  // Check single feed (for retry button)
  const checkSingleFeed = useCallback(async (feedId) => {
    const feedCfg = FEED_CONFIG.find((f) => f.id === feedId);
    if (!feedCfg) return;
    setChecking((prev) => ({ ...prev, [feedId]: true }));
    const start = performance.now();
    try {
      const response = await fetch(buildUrl(feedCfg.endpoint), {
        method: "GET",
        signal: AbortSignal.timeout(8000),
      });
      const latency = Math.round(performance.now() - start);
      setFeeds((prev) =>
        prev.map((f) =>
          f.id === feedId
            ? { ...f, status: response.ok ? "connected" : "error", statusCode: response.status, latency, lastCheck: new Date().toISOString(), error: undefined }
            : f
        )
      );
    } catch (e) {
      setFeeds((prev) =>
        prev.map((f) => (f.id === feedId ? { ...f, status: "disconnected", latency: null, error: e.message, lastCheck: new Date().toISOString() } : f))
      );
    }
    setChecking((prev) => ({ ...prev, [feedId]: false }));
  }, []);

  // Auto-refresh
  useEffect(() => {
    checkAllFeeds();
    const interval = setInterval(checkAllFeeds, 60000);
    return () => clearInterval(interval);
  }, [checkAllFeeds]);

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => setCountdown((c) => (c > 0 ? c - 1 : 60)), 1000);
    return () => clearInterval(timer);
  }, []);

  // ── Summary stats ──────────────────────────────────────
  const summary = useMemo(() => {
    const connected = feeds.filter((f) => f.status === "connected").length;
    const total = feeds.length;
    const avgLatency =
      feeds.filter((f) => f.latency).length > 0
        ? Math.round(feeds.filter((f) => f.latency).reduce((s, f) => s + f.latency, 0) / feeds.filter((f) => f.latency).length)
        : null;
    const maxLatency = feeds.filter((f) => f.latency).length > 0 ? Math.max(...feeds.filter((f) => f.latency).map((f) => f.latency)) : null;
    const errors = feeds.filter((f) => f.status === "error").length;
    const disconnected = feeds.filter((f) => f.status === "disconnected").length;
    const uptimePct = total > 0 ? Math.round((connected / total) * 100) : 0;
    return { connected, total, avgLatency, maxLatency, errors, disconnected, uptimePct };
  }, [feeds]);

  // Grouped feeds by category
  const groupedFeeds = useMemo(() => {
    const groups = {};
    feeds.forEach((f) => {
      if (!groups[f.type]) groups[f.type] = [];
      groups[f.type].push(f);
    });
    return groups;
  }, [feeds]);

  // ── Helpers ────────────────────────────────────────────
  const latencyColor = (ms) => {
    if (!ms) return "#555";
    if (ms < 150) return GREEN;
    if (ms < 400) return GOLD;
    return RED;
  };
  const latencyPct = (ms) => {
    if (!ms) return 0;
    return Math.min((ms / 1000) * 100, 100);
  };
  const statusConfig = {
    connected: { color: GREEN, label: "Online", icon: IoCheckmarkCircle },
    error: { color: ORANGE, label: "Error", icon: IoWarning },
    disconnected: { color: RED, label: "Offline", icon: IoCloseCircle },
    unknown: { color: "#555", label: "Unknown", icon: IoEllipse },
  };

  // ══════════════════════ RENDER ══════════════════════════
  return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox py={3}>

        {/* ─── Header ───────────────────────────────────── */}
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <VuiBox display="flex" alignItems="center" gap={2}>
            <VuiBox sx={iconBox(CYAN)}>
              <IoWifi color={CYAN} size={22} />
            </VuiBox>
            <VuiBox>
              <VuiTypography variant="h4" color="white" fontWeight="bold">Data Feeds</VuiTypography>
              <VuiTypography variant="caption" color="text">
                Exchange connectivity & service health monitoring
              </VuiTypography>
            </VuiBox>
          </VuiBox>
          <VuiBox display="flex" alignItems="center" gap={2}>
            <VuiBox textAlign="right">
              <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem", display: "block" }}>
                Next check in {countdown}s
              </VuiTypography>
              {lastCheck && (
                <VuiTypography variant="caption" sx={{ fontSize: "0.55rem", color: "#555" }}>
                  Last: {lastCheck.toLocaleTimeString()}
                </VuiTypography>
              )}
            </VuiBox>
            <Tooltip title="Refresh All Feeds">
              <IconButton onClick={checkAllFeeds} disabled={loading}
                sx={{ bgcolor: `${CYAN}12`, color: CYAN, "&:hover": { bgcolor: `${CYAN}25` },
                  animation: loading ? "spin 1s linear infinite" : "none",
                  "@keyframes spin": { "100%": { transform: "rotate(360deg)" } } }}>
                <IoRefresh size={20} />
              </IconButton>
            </Tooltip>
          </VuiBox>
        </VuiBox>

        {/* ─── Summary Row ──────────────────────────────── */}
        <Grid container spacing={2} mb={3}>
          {/* Uptime Score */}
          <Grid item xs={6} md={3}>
            <Card sx={accentCard(summary.uptimePct >= 80 ? GREEN : summary.uptimePct >= 50 ? GOLD : RED)}>
              <VuiBox p={2}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.7rem" }}>Uptime Score</VuiTypography>
                  <IoShieldCheckmark color={summary.uptimePct >= 80 ? GREEN : GOLD} size={16} />
                </VuiBox>
                <VuiTypography sx={{ color: summary.uptimePct >= 80 ? GREEN : summary.uptimePct >= 50 ? GOLD : RED,
                  fontWeight: 700, fontSize: "1.6rem" }}>
                  {summary.uptimePct}%
                </VuiTypography>
                <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>
                  {summary.connected}/{summary.total} feeds online
                </VuiTypography>
              </VuiBox>
            </Card>
          </Grid>

          {/* Avg Latency */}
          <Grid item xs={6} md={3}>
            <Card sx={accentCard(latencyColor(summary.avgLatency))}>
              <VuiBox p={2}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.7rem" }}>Avg Latency</VuiTypography>
                  <IoSpeedometer color={latencyColor(summary.avgLatency)} size={16} />
                </VuiBox>
                <VuiTypography sx={{ color: latencyColor(summary.avgLatency), fontWeight: 700, fontSize: "1.6rem" }}>
                  {summary.avgLatency ? `${summary.avgLatency}ms` : "---"}
                </VuiTypography>
                <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>
                  Peak: {summary.maxLatency ? `${summary.maxLatency}ms` : "---"}
                </VuiTypography>
              </VuiBox>
            </Card>
          </Grid>

          {/* Connected */}
          <Grid item xs={6} md={3}>
            <Card sx={accentCard(GREEN)}>
              <VuiBox p={2}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.7rem" }}>Connected</VuiTypography>
                  <IoCheckmarkCircle color={GREEN} size={16} />
                </VuiBox>
                <VuiTypography sx={{ color: GREEN, fontWeight: 700, fontSize: "1.6rem" }}>
                  {summary.connected}
                </VuiTypography>
                <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>
                  Active data streams
                </VuiTypography>
              </VuiBox>
            </Card>
          </Grid>

          {/* Issues */}
          <Grid item xs={6} md={3}>
            <Card sx={accentCard(summary.errors + summary.disconnected > 0 ? RED : GREEN)}>
              <VuiBox p={2}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.7rem" }}>Issues</VuiTypography>
                  <IoWarning color={summary.errors + summary.disconnected > 0 ? RED : GREEN} size={16} />
                </VuiBox>
                <VuiTypography sx={{ color: summary.errors + summary.disconnected > 0 ? RED : GREEN,
                  fontWeight: 700, fontSize: "1.6rem" }}>
                  {summary.errors + summary.disconnected}
                </VuiTypography>
                <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>
                  {summary.errors} errors · {summary.disconnected} offline
                </VuiTypography>
              </VuiBox>
            </Card>
          </Grid>
        </Grid>

        {/* ─── Feed Cards by Category ───────────────────── */}
        {Object.entries(groupedFeeds).map(([type, typeFeeds]) => {
          const cat = CATEGORY_LABELS[type] || { label: type, color: CYAN };
          return (
            <VuiBox key={type} mb={3}>
              <VuiBox display="flex" alignItems="center" gap={1} mb={1.5}>
                <VuiBox sx={{ width: 4, height: 16, borderRadius: 2, bgcolor: cat.color }} />
                <VuiTypography variant="button" fontWeight="bold" sx={{ color: cat.color, textTransform: "uppercase", letterSpacing: "1px", fontSize: "0.7rem" }}>
                  {cat.label}
                </VuiTypography>
                <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>
                  — {typeFeeds.filter((f) => f.status === "connected").length}/{typeFeeds.length} online
                </VuiTypography>
              </VuiBox>

              <Grid container spacing={2}>
                {typeFeeds.map((feed) => {
                  const sc = statusConfig[feed.status] || statusConfig.unknown;
                  const FeedIcon = feed.icon;
                  const StatusIcon = sc.icon;
                  const isChecking = checking[feed.id];

                  return (
                    <Grid item xs={12} sm={6} md={4} lg={3} key={feed.id}>
                      <Card sx={{
                        ...glassCard,
                        p: 0, overflow: "hidden",
                        transition: "all 0.3s ease",
                        borderLeft: `3px solid ${sc.color}`,
                        "&:hover": { transform: "translateY(-2px)", border: `1px solid ${sc.color}44`, borderLeft: `3px solid ${sc.color}` },
                      }}>
                        {/* Top bar — status indicator */}
                        <VuiBox sx={{ height: 2, bgcolor: sc.color, opacity: feed.status === "connected" ? 1 : 0.4 }} />

                        <VuiBox p={2}>
                          {/* Header */}
                          <VuiBox display="flex" justifyContent="space-between" alignItems="flex-start" mb={1.5}>
                            <VuiBox display="flex" alignItems="center" gap={1.2}>
                              <VuiBox sx={iconBox(feed.color)}>
                                <FeedIcon color={feed.color} size={18} />
                              </VuiBox>
                              <VuiBox>
                                <VuiTypography variant="button" color="white" fontWeight="bold" sx={{ fontSize: "0.8rem", display: "block" }}>
                                  {feed.name}
                                </VuiTypography>
                                <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.55rem" }}>
                                  {feed.description}
                                </VuiTypography>
                              </VuiBox>
                            </VuiBox>
                            <Tooltip title="Retry this feed">
                              <IconButton size="small" onClick={() => checkSingleFeed(feed.id)}
                                sx={{ color: "#666", p: 0.3, "&:hover": { color: CYAN },
                                  animation: isChecking ? "spin 1s linear infinite" : "none",
                                  "@keyframes spin": { "100%": { transform: "rotate(360deg)" } } }}>
                                <IoRefresh size={13} />
                              </IconButton>
                            </Tooltip>
                          </VuiBox>

                          {/* Status + Latency */}
                          <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                            <VuiBox display="flex" alignItems="center" gap={0.5}>
                              <StatusIcon color={sc.color} size={14} />
                              <VuiTypography variant="caption" sx={{ color: sc.color, fontWeight: 600, fontSize: "0.65rem" }}>
                                {sc.label}
                              </VuiTypography>
                              {feed.statusCode && feed.status !== "connected" && (
                                <Chip label={feed.statusCode} size="small"
                                  sx={{ height: 14, fontSize: "0.45rem", bgcolor: `${ORANGE}22`, color: ORANGE }} />
                              )}
                            </VuiBox>
                            <VuiTypography variant="caption" sx={{ color: latencyColor(feed.latency), fontWeight: 700, fontSize: "0.75rem" }}>
                              {feed.latency ? `${feed.latency}ms` : "---"}
                            </VuiTypography>
                          </VuiBox>

                          {/* Latency bar */}
                          <LinearProgress variant="determinate" value={latencyPct(feed.latency)}
                            sx={{
                              height: 4, borderRadius: 2, bgcolor: "rgba(255,255,255,0.05)",
                              "& .MuiLinearProgress-bar": {
                                bgcolor: latencyColor(feed.latency), borderRadius: 2,
                                transition: "transform 0.5s ease",
                              },
                            }}
                          />

                          {/* Footer */}
                          <VuiBox display="flex" justifyContent="space-between" alignItems="center" mt={1}>
                            <VuiTypography variant="caption" sx={{ fontSize: "0.5rem", color: "#555" }}>
                              {feed.lastCheck ? new Date(feed.lastCheck).toLocaleTimeString() : "Pending..."}
                            </VuiTypography>
                            {feed.error && (
                              <Tooltip title={feed.error}>
                                <Chip label="Error Details" size="small"
                                  sx={{ height: 14, fontSize: "0.4rem", bgcolor: `${RED}15`, color: RED, cursor: "pointer" }} />
                              </Tooltip>
                            )}
                          </VuiBox>
                        </VuiBox>
                      </Card>
                    </Grid>
                  );
                })}
              </Grid>
            </VuiBox>
          );
        })}

        {/* ─── Endpoint Map ─────────────────────────────── */}
        <Card sx={{ ...glassCard, mt: 2, overflow: "hidden" }}>
          <VuiBox p={2} sx={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            <VuiBox display="flex" alignItems="center" gap={1}>
              <IoServer color={CYAN} size={16} />
              <VuiTypography variant="button" color="white" fontWeight="bold" sx={{ fontSize: "0.8rem" }}>
                Endpoint Map
              </VuiTypography>
              <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>
                — Backend route registry
              </VuiTypography>
            </VuiBox>
          </VuiBox>
          <VuiBox sx={{ maxHeight: 260, overflowY: "auto",
            "&::-webkit-scrollbar": { width: 4 }, "&::-webkit-scrollbar-thumb": { bgcolor: "rgba(255,255,255,0.1)", borderRadius: 4 } }}>
            {feeds.map((feed) => {
              const sc = statusConfig[feed.status] || statusConfig.unknown;
              return (
                <VuiBox key={feed.id} display="flex" alignItems="center" px={2} py={1}
                  sx={{ borderBottom: "1px solid rgba(255,255,255,0.03)",
                    "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                  <VuiBox width="2%" display="flex" alignItems="center">
                    <VuiBox sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: sc.color,
                      boxShadow: feed.status === "connected" ? `0 0 6px ${sc.color}` : "none" }} />
                  </VuiBox>
                  <VuiBox width="22%">
                    <VuiTypography variant="caption" color="white" fontWeight="bold" sx={{ fontSize: "0.7rem" }}>
                      {feed.name}
                    </VuiTypography>
                  </VuiBox>
                  <VuiBox width="12%">
                    <Chip label={(CATEGORY_LABELS[feed.type] || {}).label || feed.type} size="small"
                      sx={{ height: 18, fontSize: "0.5rem", fontWeight: 600,
                        bgcolor: `${(CATEGORY_LABELS[feed.type] || {}).color || CYAN}15`,
                        color: (CATEGORY_LABELS[feed.type] || {}).color || CYAN }} />
                  </VuiBox>
                  <VuiBox width="38%">
                    <VuiTypography variant="caption" sx={{ fontSize: "0.6rem", color: "#666", fontFamily: "monospace" }}>
                      GET {feed.endpoint}
                    </VuiTypography>
                  </VuiBox>
                  <VuiBox width="12%" textAlign="center">
                    <VuiTypography variant="caption" sx={{ color: latencyColor(feed.latency), fontWeight: 600, fontSize: "0.65rem" }}>
                      {feed.latency ? `${feed.latency}ms` : "---"}
                    </VuiTypography>
                  </VuiBox>
                  <VuiBox width="14%" textAlign="right">
                    <Chip label={sc.label} size="small"
                      sx={{ height: 18, fontSize: "0.5rem", fontWeight: 600, bgcolor: `${sc.color}15`, color: sc.color }} />
                  </VuiBox>
                </VuiBox>
              );
            })}
          </VuiBox>
        </Card>
      </VuiBox>
      <Footer />
    </DashboardLayout>
  );
}

export default DataFeeds;
