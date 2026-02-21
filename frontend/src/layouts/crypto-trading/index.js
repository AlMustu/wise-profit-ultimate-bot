import React, { useState, useEffect, useCallback } from "react";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import CircularProgress from "@mui/material/CircularProgress";
import LinearProgress from "@mui/material/LinearProgress";
import Chip from "@mui/material/Chip";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import PriceChart from "./components/PriceChart";
import BacktestPanel from "./components/BacktestPanel";
import {
  IoFlash, IoRefresh, IoAnalytics, IoPulse, IoTrendingUp, IoTrendingDown,
  IoShieldCheckmark, IoClose, IoWallet, IoSwapVertical, IoTime, IoRocket,
  IoCheckmarkCircle, IoAlertCircle, IoSettings, IoEye, IoStar,
  IoStatsChart, IoSpeedometer, IoSearch, IoPlayCircle, IoStopCircle,
  IoKey, IoSend, IoApps, IoGlobe, IoHeart, IoSkull, IoDiamond,
  IoTelescope, IoThunderstorm, IoBulb, IoShield, IoLayers,
  IoBarChart, IoWater, IoFish, IoFlame, IoSnow, IoCash,
  IoArrowUp, IoArrowDown, IoRemove,
} from "react-icons/io5";
import { ENDPOINTS, apiFetch, apiGet, apiPatch, buildUrl } from "config/api";

// ─── Style Constants ──────────────────────────────────────────────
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
const miniBox = (color) => ({
  width: 32, height: 32, borderRadius: "8px",
  display: "flex", alignItems: "center", justifyContent: "center",
  background: `${color}15`, border: `1px solid ${color}33`,
});

const CYAN   = "#0075FF";
const GREEN  = "#01B574";
const RED    = "#FF6B6B";
const GOLD   = "#FFD700";
const PURPLE = "#A855F7";
const TEAL   = "#4ECDC4";
const ORANGE = "#FF9800";
const PINK   = "#EC4899";
const LIME   = "#84CC16";

const inputSx = {
  "& .MuiInputBase-input": { color: "white", fontSize: "0.9rem" },
  "& .MuiOutlinedInput-root": {
    bgcolor: "rgba(255,255,255,0.05)", borderRadius: "10px",
    "& fieldset": { borderColor: "rgba(255,255,255,0.12)" },
    "&:hover fieldset": { borderColor: "rgba(255,255,255,0.3)" },
    "&.Mui-focused fieldset": { borderColor: CYAN },
  },
};
const selectSx = {
  color: "white !important", backgroundColor: "rgba(255,255,255,0.05) !important",
  borderRadius: "10px",
  "& .MuiSelect-select": { color: "white !important", backgroundColor: "transparent !important", fontWeight: "bold" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255,255,255,0.12)" },
  "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: CYAN },
  "& .MuiSvgIcon-root": { color: "white" },
};
const menuProps = {
  PaperProps: {
    sx: {
      bgcolor: "#1a1f37", color: "white", border: "1px solid rgba(255,255,255,0.1)",
      "& .MuiMenuItem-root": { color: "white", "&:hover": { bgcolor: "rgba(0,117,255,0.2)" }, "&.Mui-selected": { bgcolor: "rgba(0,117,255,0.3)" } },
    },
  },
};
const tabSx = {
  "& .MuiTab-root": { color: "#a0aec0", textTransform: "none", fontWeight: "bold", fontSize: "0.8rem", minHeight: 40 },
  "& .Mui-selected": { color: "white !important" },
  "& .MuiTabs-indicator": { bgcolor: CYAN, height: 3, borderRadius: "3px 3px 0 0" },
};

const cellSx = { color: "white", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: "0.85rem" };
const headSx = { color: "rgba(255,255,255,0.5)", borderBottom: "1px solid rgba(255,255,255,0.06)", fontWeight: "bold", fontSize: "0.7rem", textTransform: "uppercase" };

// ─── Helpers ──────────────────────────────────────────────────────
const fmtCurrency = (val) => {
  if (!val && val !== 0) return "—";
  if (val >= 1e12) return `$${(val / 1e12).toFixed(2)}T`;
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
  if (val >= 1e3) return `$${(val / 1e3).toFixed(1)}K`;
  return `$${val.toLocaleString()}`;
};
const fmtPct = (v) => v != null ? `${v >= 0 ? "+" : ""}${Number(v).toFixed(2)}%` : "—";

// ─── Gauge Component ──────────────────────────────────────────────
const SemiGauge = ({ value = 0, max = 100, label, color, size = 100 }) => {
  const pct = Math.min(Math.max(value / max, 0), 1);
  const angle = pct * 180;
  const r = (size - 14) / 2;
  const cx = size / 2;
  const cy = size / 2 + 4;
  const rad = (a) => ((a - 180) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(0));
  const y1 = cy + r * Math.sin(rad(0));
  const x2 = cx + r * Math.cos(rad(angle));
  const y2 = cy + r * Math.sin(rad(angle));
  const large = angle > 180 ? 1 : 0;
  return (
    <VuiBox textAlign="center">
      <svg width={size} height={size / 2 + 18} viewBox={`0 0 ${size} ${size / 2 + 18}`}>
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="10" strokeLinecap="round" />
        {angle > 0.5 && <path d={`M ${x1} ${y1} A ${r} ${r} 0 ${large} 0 ${x2} ${y2}`} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" />}
        <text x={cx} y={cy - 8} textAnchor="middle" fill={color} fontSize="20" fontWeight="bold">{Math.round(value)}</text>
        <text x={cx} y={cy + 10} textAnchor="middle" fill="rgba(255,255,255,0.5)" fontSize="9">{label}</text>
      </svg>
    </VuiBox>
  );
};

// ─── Component ────────────────────────────────────────────────────
const CryptoTrading = () => {
  const [loading, setLoading] = useState(false);
  const [signalData, setSignalData] = useState(null);
  const [activeTrades, setActiveTrades] = useState([]);
  const [settings, setSettings] = useState(null);
  const [watchlistInput, setWatchlistInput] = useState("");
  const [symbol, setSymbol] = useState("BTC/USDT");
  const [timeframe, setTimeframe] = useState("1h");
  const [exchange, setExchange] = useState("binance");
  const [livePrice, setLivePrice] = useState(null);
  const [reasoningTab, setReasoningTab] = useState(0);
  const [toast, setToast] = useState({ open: false, severity: "success", message: "" });
  const [submitting, setSubmitting] = useState(false);

  const notify = (severity, message) => setToast({ open: true, severity, message });

  // ─── Data Fetching ──────────────────────────────────────────
  const fetchSignal = useCallback(async () => {
    setLoading(true);
    try {
      const url = `${ENDPOINTS.CRYPTO.ANALYZE(symbol)}?timeframe=${timeframe}&exchange=${exchange}`;
      const data = await apiGet(url);
      setSignalData(data && !data.detail ? data : null);
      if (data && !data.detail) notify("success", `Signal: ${data.signal} (${((data.confidence || 0) * 100).toFixed(0)}% confidence)`);
    } catch (error) {
      console.error("Error fetching signal:", error);
      setSignalData(null);
      notify("error", "Analysis failed — check backend connection");
    }
    setLoading(false);
  }, [symbol, timeframe, exchange]);

  const fetchLivePrice = useCallback(async () => {
    try {
      const data = await apiGet(`${ENDPOINTS.CRYPTO.PRICE(symbol)}?exchange=${exchange}`);
      if (data && !data.detail) setLivePrice(data);
    } catch {
      /* silent — ticker is supplementary */
    }
  }, [symbol, exchange]);

  const fetchDashboardData = useCallback(async () => {
    try {
      const [trades, settingsData] = await Promise.all([
        apiGet(ENDPOINTS.CRYPTO.TRADES, { status: "OPEN" }).catch(() => []),
        apiGet(ENDPOINTS.CRYPTO.SETTINGS).catch(() => null),
      ]);
      setActiveTrades(Array.isArray(trades) ? trades : []);
      if (settingsData) {
        setSettings(settingsData);
        setWatchlistInput(settingsData.watched_symbols || "");
      }
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    }
  }, []);

  const toggleBot = async () => {
    if (!settings) return;
    try {
      const updated = await apiPatch(ENDPOINTS.CRYPTO.SETTINGS, { is_active: !settings.is_active });
      setSettings(updated);
      notify("info", updated.is_active ? "Bot activated" : "Bot deactivated");
    } catch (error) {
      notify("error", "Failed to toggle bot");
    }
  };

  const closeTrade = async (tradeId, currentPrice) => {
    try {
      await apiFetch(`${ENDPOINTS.CRYPTO.TRADES}/${tradeId}?exit_price=${currentPrice}`, { method: "DELETE" });
      notify("success", "Trade closed");
      fetchDashboardData();
    } catch (error) {
      notify("error", "Failed to close trade");
    }
  };

  const updateWatchlist = async () => {
    setSubmitting(true);
    try {
      await apiPatch(ENDPOINTS.CRYPTO.SETTINGS, { watched_symbols: watchlistInput });
      notify("success", "Watchlist saved");
      fetchDashboardData();
    } catch (error) {
      notify("error", "Failed to update watchlist");
    }
    setSubmitting(false);
  };

  const updateSetting = async (key, value) => {
    try {
      const updated = await apiPatch(ENDPOINTS.CRYPTO.SETTINGS, { [key]: value });
      setSettings(updated);
      notify("info", "Setting updated");
    } catch (error) {
      notify("error", "Failed to update setting");
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 30000);
    return () => clearInterval(interval);
  }, [fetchDashboardData]);

  // Auto-analyze + live price on symbol/timeframe/exchange change
  useEffect(() => { fetchSignal(); }, [symbol, timeframe, exchange]);
  useEffect(() => {
    fetchLivePrice();
    const iv = setInterval(fetchLivePrice, 15000);
    return () => clearInterval(iv);
  }, [fetchLivePrice]);

  // ─── Derived ────────────────────────────────────────────────
  const getSignalColor = (sig) => sig === "BUY" ? GREEN : sig === "SELL" ? RED : GOLD;
  const getStrengthColor = (s) => s === "STRONG" ? GREEN : s === "MODERATE" ? GOLD : "rgba(255,255,255,0.5)";
  const confidence = signalData ? ((signalData.confidence || 0) * 100).toFixed(1) : 0;
  const symbols = settings?.watched_symbols?.split(",").map((s) => s.trim()).filter(Boolean) || ["BTC/USDT", "ETH/USDT", "SOL/USDT"];
  const timeframes = ["1m", "5m", "15m", "1h", "4h", "1d"];
  const exchanges = ["binance", "kucoin"];

  // Sentiment extraction
  const sentVal = signalData?.sentiment_data?.value;
  const sentClass = signalData?.sentiment_data?.classification;
  const sentColor = sentVal >= 70 ? GREEN : sentVal >= 50 ? GOLD : sentVal >= 30 ? ORANGE : RED;

  // Fundamental extraction
  const fd = signalData?.fundamental_data;
  const onChain = fd?.on_chain;
  const macro = fd?.macro;

  // Social extraction
  const social = signalData?.social_data;

  // AI analyst extraction
  const ai = signalData?.ai_analysis;

  // Market regime extraction
  const regime = signalData?.market_regime;
  const regimeObj = typeof regime === "object" && regime !== null ? regime : null;

  // Technical data extraction
  const td = signalData?.technical_data;

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox py={3}>
        {/* ════════════ HEADER ════════════ */}
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
          <VuiBox>
            <VuiTypography variant="h4" color="white" fontWeight="bold" display="flex" alignItems="center" gap={1}>
              <VuiBox sx={iconBox(CYAN)}><IoPulse size={22} color={CYAN} /></VuiBox>
              Live AI Signals
            </VuiTypography>
            <VuiTypography variant="button" color="text" mt={0.5}>
              Confluence engine &bull; Technical + Sentiment + Fundamental + Social + AI Analyst
            </VuiTypography>
          </VuiBox>
          <VuiBox display="flex" gap={1} alignItems="center" flexWrap="wrap">
            {/* Live Price Ticker */}
            {livePrice && (
              <VuiBox px={2} py={0.8} sx={{ ...glassCard, borderRadius: "10px", display: "flex", alignItems: "center", gap: 1.5 }}>
                <VuiTypography variant="h6" color="white" fontWeight="bold">${Number(livePrice.price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</VuiTypography>
                <Chip size="small" label={fmtPct(livePrice.change_24h)}
                  sx={{ bgcolor: livePrice.change_24h >= 0 ? `${GREEN}22` : `${RED}22`, color: livePrice.change_24h >= 0 ? GREEN : RED, fontWeight: "bold", fontSize: "0.7rem" }} />
                <VuiBox sx={{ height: 20, width: 1, bgcolor: "rgba(255,255,255,0.1)" }} />
                <VuiTypography variant="caption" color="text">Bid: ${Number(livePrice.bid || 0).toFixed(2)}</VuiTypography>
                <VuiTypography variant="caption" color="text">Ask: ${Number(livePrice.ask || 0).toFixed(2)}</VuiTypography>
              </VuiBox>
            )}
            {/* Symbol */}
            <Select value={symbol} onChange={(e) => setSymbol(e.target.value)} size="small" sx={{ ...selectSx, minWidth: 140 }} MenuProps={menuProps}>
              {symbols.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            </Select>
            {/* Timeframe */}
            <Select value={timeframe} onChange={(e) => setTimeframe(e.target.value)} size="small" sx={{ ...selectSx, minWidth: 80 }} MenuProps={menuProps}>
              {timeframes.map((tf) => <MenuItem key={tf} value={tf}>{tf}</MenuItem>)}
            </Select>
            {/* Exchange */}
            <Select value={exchange} onChange={(e) => setExchange(e.target.value)} size="small" sx={{ ...selectSx, minWidth: 110 }} MenuProps={menuProps}>
              {exchanges.map((ex) => <MenuItem key={ex} value={ex} sx={{ textTransform: "capitalize" }}>{ex}</MenuItem>)}
            </Select>
            {/* Analyze */}
            <VuiButton variant="contained" color="info" onClick={fetchSignal} disabled={loading} sx={{ borderRadius: "10px", minWidth: 130 }}>
              {loading ? <CircularProgress size={18} sx={{ color: "white", mr: 1 }} /> : <IoSearch size={16} style={{ marginRight: 6 }} />}
              {loading ? "Analyzing..." : "Analyze"}
            </VuiButton>
          </VuiBox>
        </VuiBox>

        {loading && <LinearProgress sx={{ mb: 2, borderRadius: 1, bgcolor: "rgba(255,255,255,0.05)", "& .MuiLinearProgress-bar": { bgcolor: CYAN } }} />}

        {/* ════════════ SIGNAL SUMMARY CARDS (6) ════════════ */}
        {signalData && (
          <Grid container spacing={2} mb={3}>
            {[
              { label: "Signal", value: signalData.signal, color: getSignalColor(signalData.signal), icon: <IoFlash size={20} /> },
              { label: "Strength", value: signalData.strength, color: getStrengthColor(signalData.strength), icon: <IoSpeedometer size={20} /> },
              { label: "Confidence", value: `${confidence}%`, color: confidence >= 70 ? GREEN : confidence >= 50 ? GOLD : RED, icon: <IoAnalytics size={20} /> },
              { label: "Sentiment", value: sentClass || "N/A", color: sentColor, icon: <IoHeart size={20} /> },
              { label: "AI Verdict", value: ai?.decision || "N/A", color: ai?.decision === "APPROVE" ? GREEN : ai?.decision === "VETO" ? RED : GOLD, icon: <IoBulb size={20} /> },
              { label: "Trade Valid", value: signalData.execute_trade ? "APPROVED" : "BLOCKED", color: signalData.execute_trade ? GREEN : RED, icon: <IoShield size={20} /> },
            ].map((s) => (
              <Grid item xs={6} md={2} key={s.label}>
                <Card sx={{ ...accentCard(s.color), p: 2 }}>
                  <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                    <VuiBox>
                      <VuiTypography variant="caption" color="text" textTransform="uppercase" fontWeight="bold" letterSpacing="0.5px" sx={{ fontSize: "0.65rem" }}>
                        {s.label}
                      </VuiTypography>
                      <VuiTypography variant="h6" sx={{ color: s.color }} fontWeight="bold">{s.value}</VuiTypography>
                    </VuiBox>
                    <VuiBox sx={miniBox(s.color)}>{s.icon}</VuiBox>
                  </VuiBox>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}

        {/* ════════════ PRICE CHART ════════════ */}
        <Card sx={{ ...accentCard(CYAN), p: 2, mb: 3 }}>
          <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2} px={1}>
            <VuiBox display="flex" alignItems="center" gap={1.5}>
              <VuiBox sx={iconBox(CYAN)}><IoStatsChart size={20} color={CYAN} /></VuiBox>
              <VuiBox>
                <VuiTypography variant="h6" color="white" fontWeight="bold">Market Analysis: {symbol}</VuiTypography>
                {livePrice && (
                  <VuiTypography variant="caption" color="text">
                    Vol 24h: {fmtCurrency(livePrice.volume)} &bull; Spread: ${(Math.abs((livePrice.ask || 0) - (livePrice.bid || 0))).toFixed(2)}
                  </VuiTypography>
                )}
              </VuiBox>
            </VuiBox>
            <Tooltip title="Refresh chart"><IconButton onClick={fetchSignal} sx={{ color: CYAN, border: `1px solid ${CYAN}33`, borderRadius: "10px" }}><IoRefresh size={18} /></IconButton></Tooltip>
          </VuiBox>
          <PriceChart symbol={symbol} timeframe={timeframe} signalData={signalData} />
        </Card>

        {/* ════════════ ANALYTICS ROW: Technical Indicators + Sentiment + Market Regime ════════════ */}
        {signalData && (
          <Grid container spacing={3} mb={3}>
            {/* ── Technical Indicators Dashboard ── */}
            <Grid item xs={12} md={4}>
              <Card sx={{ ...accentCard(CYAN), p: 3, height: "100%" }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2.5}>
                  <VuiBox sx={iconBox(CYAN)}><IoBarChart size={20} color={CYAN} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Technical Indicators</VuiTypography>
                </VuiBox>
                {td && (
                  <VuiBox>
                    {/* RSI Gauge */}
                    <VuiBox display="flex" justifyContent="center" mb={2}>
                      <SemiGauge value={td.rsi || 50} max={100} label="RSI (14)" color={td.rsi > 70 ? RED : td.rsi < 30 ? GREEN : GOLD} size={120} />
                    </VuiBox>
                    {/* EMA Crossovers */}
                    <VuiBox mb={2}>
                      {[
                        { label: "EMA 20", val: td.ema20, color: CYAN },
                        { label: "EMA 50", val: td.ema50, color: GOLD },
                        { label: "EMA 100", val: td.ema100, color: PURPLE },
                      ].map((e) => (
                        <VuiBox key={e.label} display="flex" justifyContent="space-between" alignItems="center" py={0.6} sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                          <VuiBox display="flex" alignItems="center" gap={0.8}>
                            <VuiBox sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: e.color }} />
                            <VuiTypography variant="caption" color="text" fontWeight="bold">{e.label}</VuiTypography>
                          </VuiBox>
                          <VuiBox display="flex" alignItems="center" gap={0.5}>
                            <VuiTypography variant="caption" color="white" fontWeight="bold">${e.val?.toFixed(2) || "—"}</VuiTypography>
                            {e.val && td.price && (
                              <Chip size="small" label={td.price > e.val ? "Above" : "Below"}
                                sx={{ height: 18, fontSize: "0.6rem", fontWeight: "bold", bgcolor: td.price > e.val ? `${GREEN}22` : `${RED}22`, color: td.price > e.val ? GREEN : RED }} />
                            )}
                          </VuiBox>
                        </VuiBox>
                      ))}
                    </VuiBox>
                    {/* ATR + Structure */}
                    <Grid container spacing={1}>
                      {[
                        { label: "ATR (14)", value: td.atr?.toFixed(2) || "—", color: ORANGE },
                        { label: "Order Blocks", value: td.order_blocks ?? "—", color: PURPLE },
                        { label: "Fair Value Gaps", value: td.fvgs ?? "—", color: TEAL },
                        { label: "MTF Trend", value: td.mtf_trend || "—", color: td.mtf_trend === "bullish" ? GREEN : td.mtf_trend === "bearish" ? RED : GOLD },
                      ].map((i) => (
                        <Grid item xs={6} key={i.label}>
                          <VuiBox p={1} sx={{ bgcolor: `${i.color}08`, borderRadius: "8px", border: `1px solid ${i.color}15`, textAlign: "center" }}>
                            <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>{i.label}</VuiTypography>
                            <VuiTypography variant="button" sx={{ color: i.color, display: "block" }} fontWeight="bold">{i.value}</VuiTypography>
                          </VuiBox>
                        </Grid>
                      ))}
                    </Grid>
                  </VuiBox>
                )}
                {!td && <VuiTypography variant="caption" color="text">No technical data available</VuiTypography>}
              </Card>
            </Grid>

            {/* ── Sentiment Gauge + Sources ── */}
            <Grid item xs={12} md={4}>
              <Card sx={{ ...accentCard(sentColor), p: 3, height: "100%" }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2.5}>
                  <VuiBox sx={iconBox(sentColor)}><IoHeart size={20} color={sentColor} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Sentiment Analysis</VuiTypography>
                </VuiBox>
                {/* Fear & Greed Gauge */}
                <VuiBox display="flex" justifyContent="center" mb={2}>
                  <SemiGauge value={sentVal || 50} max={100} label={sentClass || "Unknown"} color={sentColor} size={140} />
                </VuiBox>
                {/* Classification Chip */}
                <VuiBox textAlign="center" mb={2}>
                  <Chip label={sentClass || "Neutral"} sx={{ bgcolor: `${sentColor}22`, color: sentColor, fontWeight: "bold", px: 2, fontSize: "0.8rem" }} />
                </VuiBox>
                {/* Sources */}
                {signalData.sentiment_data?.sources && (
                  <VuiBox mb={2}>
                    <VuiTypography variant="caption" color="text" fontWeight="bold" mb={1} display="block">Data Sources</VuiTypography>
                    <VuiBox display="flex" flexWrap="wrap" gap={0.5}>
                      {signalData.sentiment_data.sources.map((src) => (
                        <Chip key={src} label={src} size="small" sx={{ bgcolor: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.7)", fontSize: "0.65rem" }} />
                      ))}
                    </VuiBox>
                  </VuiBox>
                )}
                {/* Sentiment Score Bar */}
                <VuiBox>
                  <VuiBox display="flex" justifyContent="space-between" mb={0.5}>
                    <VuiTypography variant="caption" sx={{ color: RED }} fontWeight="bold">Fear</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: GREEN }} fontWeight="bold">Greed</VuiTypography>
                  </VuiBox>
                  <LinearProgress variant="determinate" value={sentVal || 50}
                    sx={{ height: 8, borderRadius: 4, bgcolor: `${RED}22`,
                      "& .MuiLinearProgress-bar": { background: `linear-gradient(90deg, ${RED}, ${GOLD}, ${GREEN})`, borderRadius: 4 } }} />
                </VuiBox>
              </Card>
            </Grid>

            {/* ── Market Regime Panel ── */}
            <Grid item xs={12} md={4}>
              <Card sx={{ ...accentCard(PURPLE), p: 3, height: "100%" }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2.5}>
                  <VuiBox sx={iconBox(PURPLE)}><IoLayers size={20} color={PURPLE} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Market Regime</VuiTypography>
                </VuiBox>
                {regimeObj ? (
                  <VuiBox>
                    {/* Trend + Strength */}
                    <VuiBox p={2} mb={2} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px", textAlign: "center" }}>
                      <VuiTypography variant="caption" color="text" textTransform="uppercase" fontWeight="bold">Trend</VuiTypography>
                      <VuiTypography variant="h4" sx={{ color: regimeObj.trend === "bullish" ? GREEN : regimeObj.trend === "bearish" ? RED : GOLD, textTransform: "uppercase" }} fontWeight="bold">
                        {regimeObj.trend || "N/A"}
                      </VuiTypography>
                      {regimeObj.strength != null && (
                        <VuiBox mt={1}>
                          <LinearProgress variant="determinate" value={(regimeObj.strength || 0) * 100}
                            sx={{ height: 5, borderRadius: 3, bgcolor: "rgba(255,255,255,0.05)", "& .MuiLinearProgress-bar": { bgcolor: PURPLE, borderRadius: 3 } }} />
                          <VuiTypography variant="caption" color="text" mt={0.5} display="block">{((regimeObj.strength || 0) * 100).toFixed(0)}% strength</VuiTypography>
                        </VuiBox>
                      )}
                    </VuiBox>
                    {/* Properties Grid */}
                    <Grid container spacing={1}>
                      {[
                        { label: "Volatility", val: regimeObj.volatility, icon: <IoThunderstorm size={14} />, color: regimeObj.volatility === "high" ? RED : regimeObj.volatility === "low" ? GREEN : GOLD },
                        { label: "Liquidity", val: regimeObj.liquidity, icon: <IoWater size={14} />, color: regimeObj.liquidity === "high" ? GREEN : regimeObj.liquidity === "low" ? RED : GOLD },
                        { label: "Event Driven", val: regimeObj.is_event_driven ? "Yes" : "No", icon: <IoFlame size={14} />, color: regimeObj.is_event_driven ? ORANGE : "rgba(255,255,255,0.5)" },
                      ].map((p) => (
                        <Grid item xs={4} key={p.label}>
                          <VuiBox p={1.5} sx={{ bgcolor: `${p.color}08`, borderRadius: "10px", border: `1px solid ${p.color}15`, textAlign: "center" }}>
                            <VuiBox sx={{ color: p.color, mb: 0.3 }}>{p.icon}</VuiBox>
                            <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem", display: "block" }}>{p.label}</VuiTypography>
                            <VuiTypography variant="button" sx={{ color: p.color, textTransform: "capitalize" }} fontWeight="bold">{p.val || "—"}</VuiTypography>
                          </VuiBox>
                        </Grid>
                      ))}
                    </Grid>
                    {/* Description */}
                    {regimeObj.description && (
                      <VuiBox mt={2} p={1.5} sx={{ bgcolor: `${PURPLE}08`, borderRadius: "10px", border: `1px solid ${PURPLE}15` }}>
                        <VuiTypography variant="caption" color="text" sx={{ lineHeight: 1.6 }}>{regimeObj.description}</VuiTypography>
                      </VuiBox>
                    )}
                  </VuiBox>
                ) : (
                  /* Fallback for string-type regime */
                  <VuiBox p={2} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px", textAlign: "center" }}>
                    <VuiTypography variant="h5" sx={{ color: PURPLE }} fontWeight="bold">
                      {signalData?.reasoning?.market_regime || regime || "N/A"}
                    </VuiTypography>
                  </VuiBox>
                )}
              </Card>
            </Grid>
          </Grid>
        )}

        {/* ════════════ TRADE PARAMETERS + CONFLUENCE SCORES ════════════ */}
        {signalData && (
          <Grid container spacing={3} mb={3}>
            {/* Trade Parameters */}
            {signalData.risk_parameters && (
              <Grid item xs={12} md={6}>
                <Card sx={{ ...accentCard(GREEN), p: 3, height: "100%" }}>
                  <VuiBox display="flex" alignItems="center" gap={1.5} mb={3}>
                    <VuiBox sx={iconBox(GREEN)}><IoShieldCheckmark size={20} color={GREEN} /></VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Trade Parameters</VuiTypography>
                  </VuiBox>
                  <Grid container spacing={2}>
                    {[
                      { label: "Entry Price", value: `$${td?.price?.toFixed(2) || "—"}`, color: CYAN },
                      { label: "Stop Loss", value: `$${signalData.risk_parameters.stop_loss?.toFixed(2) || "—"}`, color: RED },
                      { label: "Take Profit", value: `$${signalData.risk_parameters.take_profit?.toFixed(2) || "—"}`, color: GREEN },
                      { label: "R:R Ratio", value: signalData.risk_parameters.risk_reward_ratio?.toFixed(2) || "—", color: GOLD },
                      { label: "Position Size", value: signalData.risk_parameters.position_size?.toFixed(4) || "—", color: PURPLE },
                      { label: "Trailing Stop", value: signalData.risk_parameters.trailing_stop ? `$${signalData.risk_parameters.trailing_stop.toFixed(2)}` : "N/A", color: ORANGE },
                      { label: "Breakeven", value: signalData.risk_parameters.breakeven_level ? `$${signalData.risk_parameters.breakeven_level.toFixed(2)}` : "N/A", color: TEAL },
                      { label: "ATR Distance", value: td?.atr ? `$${td.atr.toFixed(2)}` : "—", color: PINK },
                    ].map((p) => (
                      <Grid item xs={6} md={3} key={p.label}>
                        <VuiBox p={1.5} sx={{ bgcolor: `${p.color}08`, borderRadius: "10px", border: `1px solid ${p.color}15` }}>
                          <VuiTypography variant="caption" color="text" fontWeight="bold" sx={{ fontSize: "0.65rem" }}>{p.label}</VuiTypography>
                          <VuiTypography variant="h6" sx={{ color: p.color }} fontWeight="bold">{p.value}</VuiTypography>
                        </VuiBox>
                      </Grid>
                    ))}
                  </Grid>
                </Card>
              </Grid>
            )}

            {/* Confluence Scores */}
            <Grid item xs={12} md={signalData.risk_parameters ? 6 : 12}>
              <Card sx={{ ...accentCard(PURPLE), p: 3, height: "100%" }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={3}>
                  <VuiBox sx={iconBox(PURPLE)}><IoAnalytics size={20} color={PURPLE} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Confluence Scores</VuiTypography>
                </VuiBox>
                {signalData.scores && (
                  <VuiBox mb={3}>
                    {[
                      { label: "Technical (50%)", value: signalData.scores.technical, color: CYAN },
                      { label: "Sentiment (30%)", value: signalData.scores.sentiment, color: GOLD },
                      { label: "Fundamental (20%)", value: signalData.scores.fundamental, color: GREEN },
                      { label: "Final Score", value: signalData.scores.final, color: PURPLE },
                    ].map((sc) => {
                      const pct = Math.min(Math.max((sc.value || 0) * 100, 0), 100);
                      return (
                        <VuiBox key={sc.label} mb={2}>
                          <VuiBox display="flex" justifyContent="space-between" mb={0.5}>
                            <VuiTypography variant="caption" color="text" fontWeight="bold">{sc.label}</VuiTypography>
                            <VuiTypography variant="caption" sx={{ color: sc.color }} fontWeight="bold">{pct.toFixed(1)}%</VuiTypography>
                          </VuiBox>
                          <LinearProgress variant="determinate" value={pct}
                            sx={{ height: 6, borderRadius: 3, bgcolor: "rgba(255,255,255,0.05)", "& .MuiLinearProgress-bar": { bgcolor: sc.color, borderRadius: 3 } }} />
                        </VuiBox>
                      );
                    })}
                  </VuiBox>
                )}
                {signalData.reasoning?.risk_assessment && (
                  <VuiBox p={2} sx={{ bgcolor: `${ORANGE}11`, borderRadius: "10px", border: `1px solid ${ORANGE}22` }}>
                    <VuiTypography variant="caption" sx={{ color: ORANGE }} fontWeight="bold" display="flex" alignItems="center" gap={0.5}>
                      <IoAlertCircle size={14} /> Risk Assessment
                    </VuiTypography>
                    <VuiTypography variant="caption" color="text" display="block" mt={0.5} sx={{ lineHeight: 1.6 }}>
                      {signalData.reasoning.risk_assessment}
                    </VuiTypography>
                  </VuiBox>
                )}
              </Card>
            </Grid>
          </Grid>
        )}

        {/* ════════════ AI ANALYST + SOCIAL HYPE + FUNDAMENTAL DATA ════════════ */}
        {signalData && (
          <Grid container spacing={3} mb={3}>
            {/* AI Analyst Verdict */}
            <Grid item xs={12} md={3}>
              <Card sx={{ ...accentCard(ai?.decision === "APPROVE" ? GREEN : ai?.decision === "VETO" ? RED : GOLD), p: 3, height: "100%" }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2.5}>
                  <VuiBox sx={iconBox(ai?.decision === "APPROVE" ? GREEN : RED)}><IoBulb size={20} color={ai?.decision === "APPROVE" ? GREEN : RED} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">AI Analyst</VuiTypography>
                </VuiBox>
                <VuiBox p={2} mb={2} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px", textAlign: "center" }}>
                  <VuiTypography variant="caption" color="text" textTransform="uppercase" fontWeight="bold">Decision</VuiTypography>
                  <VuiTypography variant="h3" sx={{ color: ai?.decision === "APPROVE" ? GREEN : ai?.decision === "VETO" ? RED : GOLD }} fontWeight="bold">
                    {ai?.decision || "N/A"}
                  </VuiTypography>
                  {ai?.confidence != null && (
                    <VuiBox mt={1}>
                      <LinearProgress variant="determinate" value={(ai.confidence || 0) * 100}
                        sx={{ height: 4, borderRadius: 2, bgcolor: "rgba(255,255,255,0.05)",
                          "& .MuiLinearProgress-bar": { bgcolor: ai.decision === "APPROVE" ? GREEN : RED, borderRadius: 2 } }} />
                      <VuiTypography variant="caption" color="text" mt={0.5} display="block">{((ai.confidence || 0) * 100).toFixed(0)}% confidence</VuiTypography>
                    </VuiBox>
                  )}
                </VuiBox>
                {ai?.reasoning && (
                  <VuiBox p={1.5} sx={{ bgcolor: `${CYAN}08`, borderRadius: "10px" }}>
                    <VuiTypography variant="caption" color="text" sx={{ lineHeight: 1.6, fontStyle: "italic" }}>"{ai.reasoning}"</VuiTypography>
                  </VuiBox>
                )}
                {!ai && (
                  <VuiBox textAlign="center" py={2}>
                    <VuiTypography variant="caption" color="text">AI analyst data not available for this signal</VuiTypography>
                  </VuiBox>
                )}
              </Card>
            </Grid>

            {/* Social Hype Card */}
            <Grid item xs={12} md={3}>
              <Card sx={{ ...accentCard(PINK), p: 3, height: "100%" }}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2.5}>
                  <VuiBox sx={iconBox(PINK)}><IoFlame size={20} color={PINK} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Social Oracle</VuiTypography>
                </VuiBox>
                {social ? (
                  <VuiBox>
                    <VuiBox display="flex" justifyContent="center" mb={2}>
                      <SemiGauge value={social.hype_score || 0} max={100} label="Hype Score" color={PINK} size={120} />
                    </VuiBox>
                    <VuiBox display="flex" justifyContent="center" gap={1} mb={2}>
                      {social.narrative && (
                        <Chip label={social.narrative} sx={{ bgcolor: `${PINK}22`, color: PINK, fontWeight: "bold", fontSize: "0.75rem" }} />
                      )}
                      <Chip label={social.social_volume || "Normal"} size="small"
                        sx={{ bgcolor: social.social_volume === "High" ? `${GREEN}22` : "rgba(255,255,255,0.05)", color: social.social_volume === "High" ? GREEN : "rgba(255,255,255,0.5)", fontWeight: "bold" }} />
                    </VuiBox>
                  </VuiBox>
                ) : (
                  <VuiBox textAlign="center" py={3}>
                    <IoFlame size={36} color="rgba(255,255,255,0.1)" />
                    <VuiTypography variant="caption" color="text" display="block" mt={1}>Social data not available</VuiTypography>
                  </VuiBox>
                )}
              </Card>
            </Grid>

            {/* Fundamental Data */}
            <Grid item xs={12} md={6}>
              <Card sx={{ ...accentCard(LIME), p: 3, height: "100%" }}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2.5}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(LIME)}><IoDiamond size={20} color={LIME} /></VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Fundamental Data</VuiTypography>
                  </VuiBox>
                  {fd?.market_cap_rank && <Chip label={`Rank #${fd.market_cap_rank}`} sx={{ bgcolor: `${CYAN}22`, color: CYAN, fontWeight: "bold" }} />}
                </VuiBox>
                {fd ? (
                  <VuiBox>
                    <Grid container spacing={1.5} mb={2}>
                      {[
                        { label: "Market Cap", value: fmtCurrency(fd.market_cap), color: CYAN },
                        { label: "24h Volume", value: fmtCurrency(fd.volume_24h), color: GREEN },
                        { label: "FDV", value: fmtCurrency(fd.fdv), color: GOLD },
                        { label: "ATH", value: fd.ath ? `$${Number(fd.ath).toLocaleString()}` : "—", color: PURPLE },
                        { label: "ATH Change", value: fmtPct(fd.ath_change_percentage), color: fd.ath_change_percentage >= 0 ? GREEN : RED },
                        { label: "Circ. Supply", value: fd.circulating_supply ? `${(fd.circulating_supply / 1e6).toFixed(1)}M` : "—", color: TEAL },
                      ].map((f) => (
                        <Grid item xs={4} key={f.label}>
                          <VuiBox p={1.2} sx={{ bgcolor: `${f.color}08`, borderRadius: "8px", border: `1px solid ${f.color}15` }}>
                            <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>{f.label}</VuiTypography>
                            <VuiTypography variant="button" sx={{ color: f.color, display: "block" }} fontWeight="bold">{f.value}</VuiTypography>
                          </VuiBox>
                        </Grid>
                      ))}
                    </Grid>
                    {/* On-Chain Whale Flow */}
                    {onChain && (
                      <VuiBox p={1.5} mb={1.5} sx={{ bgcolor: `${TEAL}08`, borderRadius: "10px", border: `1px solid ${TEAL}15` }}>
                        <VuiTypography variant="caption" sx={{ color: TEAL }} fontWeight="bold" display="flex" alignItems="center" gap={0.5} mb={0.5}>
                          <IoFish size={14} /> Whale Flow (On-Chain)
                        </VuiTypography>
                        <VuiBox display="flex" gap={2} alignItems="center">
                          <VuiTypography variant="button" color="white" fontWeight="bold">{fmtCurrency(onChain.net_flow_usd)}</VuiTypography>
                          <Chip label={onChain.sentiment || "Neutral"} size="small"
                            sx={{ bgcolor: onChain.sentiment?.includes("Bullish") ? `${GREEN}22` : onChain.sentiment?.includes("Bearish") ? `${RED}22` : "rgba(255,255,255,0.05)",
                              color: onChain.sentiment?.includes("Bullish") ? GREEN : onChain.sentiment?.includes("Bearish") ? RED : "rgba(255,255,255,0.6)", fontWeight: "bold", fontSize: "0.7rem" }} />
                        </VuiBox>
                      </VuiBox>
                    )}
                    {/* Macro Indicators */}
                    {macro && Object.keys(macro).length > 0 && (
                      <VuiBox p={1.5} sx={{ bgcolor: `${ORANGE}08`, borderRadius: "10px", border: `1px solid ${ORANGE}15` }}>
                        <VuiTypography variant="caption" sx={{ color: ORANGE }} fontWeight="bold" display="flex" alignItems="center" gap={0.5} mb={1}>
                          <IoGlobe size={14} /> Macro Indicators
                        </VuiTypography>
                        <VuiBox display="flex" flexWrap="wrap" gap={1}>
                          {Object.entries(macro).map(([name, m]) => (
                            <Tooltip key={name} title={`${m.trend || ""} | ${m.sentiment || ""}`}>
                              <Chip size="small" label={`${name}: ${m.value ?? "—"}`}
                                icon={m.trend === "Rising" ? <IoArrowUp size={12} /> : m.trend === "Falling" ? <IoArrowDown size={12} /> : <IoRemove size={12} />}
                                sx={{ bgcolor: m.sentiment === "Bullish" ? `${GREEN}15` : m.sentiment === "Bearish" ? `${RED}15` : "rgba(255,255,255,0.05)",
                                  color: m.sentiment === "Bullish" ? GREEN : m.sentiment === "Bearish" ? RED : "rgba(255,255,255,0.6)",
                                  fontWeight: "bold", fontSize: "0.65rem", "& .MuiChip-icon": { color: "inherit" } }} />
                            </Tooltip>
                          ))}
                        </VuiBox>
                      </VuiBox>
                    )}
                  </VuiBox>
                ) : (
                  <VuiBox textAlign="center" py={3}>
                    <IoDiamond size={36} color="rgba(255,255,255,0.1)" />
                    <VuiTypography variant="caption" color="text" display="block" mt={1}>Fundamental data not available</VuiTypography>
                  </VuiBox>
                )}
              </Card>
            </Grid>
          </Grid>
        )}

        {/* ════════════ DETAILED REASONING TABS ════════════ */}
        {signalData?.reasoning && (
          <Card sx={{ ...glassCard, p: 3, mb: 3 }}>
            <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
              <VuiBox sx={iconBox(TEAL)}><IoRocket size={20} color={TEAL} /></VuiBox>
              <VuiTypography variant="h6" color="white" fontWeight="bold">Detailed Analysis</VuiTypography>
            </VuiBox>
            <Tabs value={reasoningTab} onChange={(_, v) => setReasoningTab(v)} sx={tabSx} variant="scrollable" scrollButtons="auto">
              <Tab label="Confluence Summary" />
              <Tab label="Technical" />
              <Tab label="Sentiment" />
              <Tab label="Fundamental" />
            </Tabs>
            <VuiBox p={2} mt={1} sx={{ bgcolor: "rgba(255,255,255,0.02)", borderRadius: "10px", minHeight: 100 }}>
              {reasoningTab === 0 && (
                <VuiTypography variant="button" color="text" sx={{ whiteSpace: "pre-line", lineHeight: 1.8 }}>
                  {signalData.reasoning.confluence_summary || "No confluence summary available"}
                </VuiTypography>
              )}
              {reasoningTab === 1 && (
                <VuiTypography variant="button" color="text" sx={{ whiteSpace: "pre-line", lineHeight: 1.8 }}>
                  {signalData.reasoning.technical || "No technical reasoning available"}
                </VuiTypography>
              )}
              {reasoningTab === 2 && (
                <VuiTypography variant="button" color="text" sx={{ whiteSpace: "pre-line", lineHeight: 1.8 }}>
                  {signalData.reasoning.sentiment || "No sentiment reasoning available"}
                </VuiTypography>
              )}
              {reasoningTab === 3 && (
                <VuiTypography variant="button" color="text" sx={{ whiteSpace: "pre-line", lineHeight: 1.8 }}>
                  {signalData.reasoning.fundamental || "No fundamental reasoning available"}
                </VuiTypography>
              )}
            </VuiBox>
          </Card>
        )}

        {/* ════════════ NO SIGNAL PLACEHOLDER ════════════ */}
        {!signalData && !loading && (
          <Card sx={{ ...glassCard, p: 5, mb: 3, textAlign: "center" }}>
            <IoSearch size={48} color="rgba(255,255,255,0.12)" />
            <VuiTypography variant="h6" color="text" mt={2}>Select a symbol and click Analyze to generate trade signals</VuiTypography>
            <VuiTypography variant="caption" color="text">The AI confluence engine will analyze technical, sentiment, fundamental, social, and AI data</VuiTypography>
          </Card>
        )}

        {/* ════════════ BOT + ACTIVE POSITIONS ════════════ */}
        <Grid container spacing={3} mb={3}>
          {/* Automation Bot */}
          <Grid item xs={12} md={4}>
            <Card sx={{ ...accentCard(settings?.is_active ? GREEN : RED), p: 3, height: "100%" }}>
              <VuiBox display="flex" alignItems="center" gap={1.5} mb={3}>
                <VuiBox sx={iconBox(settings?.is_active ? GREEN : RED)}>
                  {settings?.is_active ? <IoPlayCircle size={20} color={GREEN} /> : <IoStopCircle size={20} color={RED} />}
                </VuiBox>
                <VuiTypography variant="h6" color="white" fontWeight="bold">Automation Bot</VuiTypography>
              </VuiBox>
              <VuiBox p={2} mb={3} sx={{ bgcolor: "rgba(255,255,255,0.03)", borderRadius: "12px", textAlign: "center" }}>
                <VuiTypography variant="caption" color="text" textTransform="uppercase" fontWeight="bold">Status</VuiTypography>
                <VuiTypography variant="h3" sx={{ color: settings?.is_active ? GREEN : RED }} fontWeight="bold">
                  {settings?.is_active ? "ACTIVE" : "INACTIVE"}
                </VuiTypography>
              </VuiBox>
              <VuiButton fullWidth variant="contained" color={settings?.is_active ? "error" : "success"} onClick={toggleBot}
                sx={{ borderRadius: "10px", py: 1.3, fontWeight: "bold" }}>
                {settings?.is_active ? <><IoStopCircle size={18} style={{ marginRight: 8 }} /> STOP BOT</> : <><IoPlayCircle size={18} style={{ marginRight: 8 }} /> START BOT</>}
              </VuiButton>
              {settings && (
                <VuiBox mt={2} p={1.5} sx={{ bgcolor: `${CYAN}08`, borderRadius: "10px" }}>
                  <VuiTypography variant="caption" color="text">
                    Watching: <strong style={{ color: "white" }}>{(settings.watched_symbols || "").split(",").filter(Boolean).length} pairs</strong>
                    {" "}&bull; Exchange: <strong style={{ color: CYAN }}>{exchange}</strong>
                  </VuiTypography>
                </VuiBox>
              )}
            </Card>
          </Grid>

          {/* Active Positions */}
          <Grid item xs={12} md={8}>
            <Card sx={{ ...accentCard(GOLD), p: 3, height: "100%" }}>
              <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <VuiBox display="flex" alignItems="center" gap={1.5}>
                  <VuiBox sx={iconBox(GOLD)}><IoWallet size={20} color={GOLD} /></VuiBox>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Active Positions ({activeTrades?.length || 0})</VuiTypography>
                </VuiBox>
                <Tooltip title="Refresh"><IconButton onClick={fetchDashboardData} sx={{ color: CYAN }}><IoRefresh size={18} /></IconButton></Tooltip>
              </VuiBox>
              {activeTrades.length === 0 ? (
                <VuiBox py={4} textAlign="center">
                  <IoWallet size={40} color="rgba(255,255,255,0.1)" />
                  <VuiTypography variant="button" color="text" display="block" mt={1}>No open positions</VuiTypography>
                  <VuiTypography variant="caption" color="text">Trades opened by the bot will appear here</VuiTypography>
                </VuiBox>
              ) : (
                <TableContainer sx={{ bgcolor: "transparent" }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        {["Symbol", "Side", "Entry", "Stop Loss", "Take Profit", "Action"].map((h) => (
                          <TableCell key={h} sx={headSx}>{h}</TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {activeTrades.map((trade) => (
                        <TableRow key={trade.id} sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                          <TableCell sx={{ ...cellSx, fontWeight: "bold" }}>{trade.symbol}</TableCell>
                          <TableCell sx={cellSx}>
                            <Chip label={trade.side} size="small"
                              sx={{ bgcolor: trade.side === "SELL" ? `${RED}22` : `${GREEN}22`, color: trade.side === "SELL" ? RED : GREEN, fontWeight: "bold", fontSize: "0.7rem" }} />
                          </TableCell>
                          <TableCell sx={cellSx}>${trade.entry_price?.toFixed(2)}</TableCell>
                          <TableCell sx={{ ...cellSx, color: RED }}>${trade.stop_loss?.toFixed(2)}</TableCell>
                          <TableCell sx={{ ...cellSx, color: GREEN }}>${trade.take_profit?.toFixed(2)}</TableCell>
                          <TableCell sx={cellSx}>
                            <VuiButton size="small" variant="outlined" color="error" onClick={() => closeTrade(trade.id, trade.entry_price)}
                              sx={{ borderRadius: "8px", fontSize: "0.7rem", minWidth: 70 }}>
                              <IoClose size={14} style={{ marginRight: 4 }} /> Close
                            </VuiButton>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Card>
          </Grid>
        </Grid>

        {/* ════════════ BOTTOM MODULES ════════════ */}
        <Grid container spacing={3}>
          <Grid item xs={12} md={4}><BacktestPanel symbol={symbol} /></Grid>

          {/* Watchlist */}
          <Grid item xs={12} md={4}>
            <Card sx={{ ...accentCard(TEAL), p: 3, height: "100%" }}>
              <VuiBox display="flex" alignItems="center" gap={1.5} mb={3}>
                <VuiBox sx={iconBox(TEAL)}><IoEye size={20} color={TEAL} /></VuiBox>
                <VuiTypography variant="h6" color="white" fontWeight="bold">Watchlist</VuiTypography>
              </VuiBox>
              <VuiTypography variant="caption" color="text" mb={1.5} display="block" fontWeight="bold">Symbols (comma separated)</VuiTypography>
              <TextField value={watchlistInput} onChange={(e) => setWatchlistInput(e.target.value.toUpperCase())}
                placeholder="BTC/USDT, ETH/USDT, SOL/USDT" fullWidth multiline rows={3} sx={inputSx} size="small" />
              <VuiButton fullWidth variant="contained" color="success" onClick={updateWatchlist} disabled={submitting}
                sx={{ mt: 2, borderRadius: "10px", fontWeight: "bold" }}>
                {submitting ? <CircularProgress size={18} sx={{ color: "white", mr: 1 }} /> : <IoCheckmarkCircle size={16} style={{ marginRight: 6 }} />}
                Save Watchlist
              </VuiButton>
              {settings?.watched_symbols && (
                <VuiBox mt={2} display="flex" flexWrap="wrap" gap={0.5}>
                  {settings.watched_symbols.split(",").map((s) => s.trim()).filter(Boolean).map((s) => (
                    <Chip key={s} label={s} size="small" sx={{ bgcolor: `${TEAL}22`, color: TEAL, fontWeight: "bold", fontSize: "0.7rem" }} />
                  ))}
                </VuiBox>
              )}
            </Card>
          </Grid>

          {/* Bot Configuration */}
          <Grid item xs={12} md={4}>
            <Card sx={{ ...accentCard(ORANGE), p: 3, height: "100%" }}>
              <VuiBox display="flex" alignItems="center" gap={1.5} mb={3}>
                <VuiBox sx={iconBox(ORANGE)}><IoSettings size={20} color={ORANGE} /></VuiBox>
                <VuiTypography variant="h6" color="white" fontWeight="bold">Bot Configuration</VuiTypography>
              </VuiBox>
              <VuiBox mb={2}>
                <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">
                  <IoSend size={12} style={{ marginRight: 4 }} /> Telegram Bot Token
                </VuiTypography>
                <TextField type="password" placeholder="123456:ABC-DEF..." fullWidth sx={inputSx} size="small"
                  defaultValue={settings?.telegram_bot_token} onBlur={(e) => updateSetting("telegram_bot_token", e.target.value)} />
              </VuiBox>
              <VuiBox mb={2}>
                <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">
                  <IoSend size={12} style={{ marginRight: 4 }} /> Telegram Chat ID
                </VuiTypography>
                <TextField placeholder="987654321" fullWidth sx={inputSx} size="small"
                  defaultValue={settings?.telegram_chat_id} onBlur={(e) => updateSetting("telegram_chat_id", e.target.value)} />
              </VuiBox>
              <VuiBox>
                <VuiTypography variant="caption" color="text" mb={1} display="block" fontWeight="bold">
                  <IoKey size={12} style={{ marginRight: 4 }} /> Exchange API Key ({exchange})
                </VuiTypography>
                <TextField type="password" fullWidth sx={inputSx} size="small"
                  defaultValue={settings?.api_key} onBlur={(e) => updateSetting("api_key", e.target.value)} />
              </VuiBox>
            </Card>
          </Grid>
        </Grid>

        {/* ════════════ SNACKBAR ════════════ */}
        <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast({ ...toast, open: false })}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
          <Alert onClose={() => setToast({ ...toast, open: false })} severity={toast.severity}
            variant="filled" sx={{ borderRadius: "10px", fontWeight: "bold" }}>
            {toast.message}
          </Alert>
        </Snackbar>
      </VuiBox>
      <Footer />
    </DashboardLayout>
  );
};

export default CryptoTrading;
