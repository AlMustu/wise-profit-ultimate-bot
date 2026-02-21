import React, { useState, useEffect, useMemo, useCallback } from "react";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Icon from "@mui/material/Icon";
import {
  IoRefresh, IoDownload, IoTime, IoCheckmarkCircle, IoCloseCircle,
  IoClose, IoTrendingUp, IoTrendingDown, IoPencil, IoFlash,
  IoSwapVertical, IoDocumentText, IoStatsChart, IoTrophy, IoSkull
} from "react-icons/io5";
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
const statBox = (color) => ({
  p: 2, borderRadius: "14px",
  bgcolor: `${color}0D`,
  border: `1px solid ${color}22`,
  textAlign: "center",
  flex: 1,
});

// ─── Colors ─────────────────────────────────────────────────────────
const CYAN   = "#0075FF";
const TEAL   = "#4ECDC4";
const GREEN  = "#01B574";
const RED    = "#FF6B6B";
const GOLD   = "#FFD700";
const PURPLE = "#A855F7";

function TradeHistory() {
  // ── State ──────────────────────────────────────────────
  const [trades, setTrades]               = useState([]);
  const [loading, setLoading]             = useState(true);
  const [statusFilter, setStatusFilter]   = useState("");
  const [symbolFilter, setSymbolFilter]   = useState("");
  const [limit, setLimit]                 = useState(100);
  const [stats, setStats]                 = useState({ total_open: 0, total_closed: 0 });
  const [currentPrices, setCurrentPrices] = useState({});
  const [sortKey, setSortKey]             = useState("entry_time");
  const [sortDir, setSortDir]             = useState("desc");
  const [error, setError]                 = useState(null);

  // Dialogs
  const [closeDialog, setCloseDialog] = useState({ open: false, trade: null });
  const [closing, setClosing]         = useState(false);
  const [editDialog, setEditDialog]   = useState({ open: false, trade: null });
  const [editValues, setEditValues]   = useState({ stop_loss: "", take_profit: "", trailing_stop: "" });
  const [saving, setSaving]           = useState(false);

  // ── Styles ─────────────────────────────────────────────
  const selectStyle = {
    minWidth: 140, color: "white !important", backgroundColor: "#0f1535 !important", borderRadius: "12px",
    "& .MuiSelect-select": { color: "white !important", backgroundColor: "transparent !important", fontWeight: "bold" },
    "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255,255,255,0.15)" },
    "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: CYAN },
    "& .MuiSvgIcon-root": { color: "white" },
  };
  const menuProps = { PaperProps: { sx: { bgcolor: "#1a1f37", color: "white", "& .MuiMenuItem-root": { color: "white", "&:hover": { bgcolor: "rgba(0,117,255,0.2)" }, "&.Mui-selected": { bgcolor: "rgba(0,117,255,0.3)" } } } } };
  const textFieldStyle = {
    "& .MuiInputBase-input": { color: "white", fontSize: "0.85rem" },
    "& .MuiOutlinedInput-root": {
      bgcolor: "rgba(255,255,255,0.05)", borderRadius: "12px", height: "40px",
      "& fieldset": { borderColor: "rgba(255,255,255,0.1)" },
      "&:hover fieldset": { borderColor: "rgba(255,255,255,0.3)" },
      "&.Mui-focused fieldset": { borderColor: CYAN },
    },
    "& .MuiInputBase-input::placeholder": { color: "#666", opacity: 1 },
  };
  const dialogInputStyle = {
    "& .MuiInputBase-input": { color: "white", fontSize: "0.9rem" },
    "& .MuiOutlinedInput-root": {
      bgcolor: "rgba(255,255,255,0.08)", borderRadius: "12px",
      "& fieldset": { borderColor: "rgba(255,255,255,0.2)" },
      "&:hover fieldset": { borderColor: "rgba(255,255,255,0.4)" },
      "&.Mui-focused fieldset": { borderColor: CYAN },
    },
    "& .MuiInputLabel-root": { color: "#888" },
    "& .MuiInputLabel-root.Mui-focused": { color: CYAN },
  };

  // ── Columns ────────────────────────────────────────────
  const columns = [
    { key: "id",       label: "ID",      width: "3%",  sortable: true,  sortField: "id" },
    { key: "symbol",   label: "Symbol",  width: "8%",  sortable: true,  sortField: "symbol", align: "left" },
    { key: "side",     label: "Side",    width: "5%",  sortable: true,  sortField: "side" },
    { key: "status",   label: "Status",  width: "6%",  sortable: true,  sortField: "status" },
    { key: "entry",    label: "Entry",   width: "8%",  sortable: true,  sortField: "entry_price" },
    { key: "current",  label: "Current", width: "8%",  sortable: false },
    { key: "qty",      label: "Qty",     width: "6%",  sortable: true,  sortField: "quantity" },
    { key: "sl",       label: "SL",      width: "7%",  sortable: false },
    { key: "tp",       label: "TP",      width: "7%",  sortable: false },
    { key: "trailing", label: "Trail",   width: "5%",  sortable: false },
    { key: "pnl",      label: "PnL",     width: "9%",  sortable: true,  sortField: "pnl" },
    { key: "time",     label: "Time",    width: "11%", sortable: true,  sortField: "entry_time" },
    { key: "actions",  label: "Actions", width: "8%",  sortable: false },
    { key: "notes",    label: "Notes",   width: "9%",  sortable: false, align: "left" },
  ];

  // ── Fetchers ───────────────────────────────────────────
  const fetchTrades = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.append("status", statusFilter);
      if (symbolFilter) params.append("symbol", symbolFilter);
      params.append("limit", limit.toString());
      const data = await apiFetch(`${ENDPOINTS.TRADES.LIST}?${params}`);
      setTrades(data.trades || []);
      setStats({ total_open: data.total_open || 0, total_closed: data.total_closed || 0 });
    } catch (e) {
      console.error("Failed to fetch trades:", e);
      setError("Failed to load trades");
    }
    setLoading(false);
  }, [statusFilter, symbolFilter, limit]);

  useEffect(() => { fetchTrades(); }, [fetchTrades]);

  // Live prices for open trades
  useEffect(() => {
    const fetchPrices = async () => {
      const openTrades = trades.filter(t => t.status === "OPEN");
      if (openTrades.length === 0) return;
      const symbols = [...new Set(openTrades.map(t => t.symbol))];
      const prices = {};
      for (const symbol of symbols) {
        try {
          const data = await apiFetch(ENDPOINTS.TRADES.PRICE(symbol));
          prices[symbol] = data.price || data.last || data.bid || null;
        } catch (e) { /* silent */ }
      }
      setCurrentPrices(prices);
    };
    if (trades.length > 0) {
      fetchPrices();
      const iv = setInterval(fetchPrices, 30000);
      return () => clearInterval(iv);
    }
  }, [trades]);

  // ── Summary stats ──────────────────────────────────────
  const summary = useMemo(() => {
    const closed = trades.filter(t => t.status === "CLOSED" || t.exit_price);
    const wins = closed.filter(t => (t.pnl || 0) > 0);
    const losses = closed.filter(t => (t.pnl || 0) < 0);
    const totalPnl = closed.reduce((s, t) => s + (t.pnl || 0), 0);
    const winRate = closed.length > 0 ? (wins.length / closed.length) * 100 : 0;
    const bestTrade = closed.length > 0 ? Math.max(...closed.map(t => t.pnl || 0)) : 0;
    const worstTrade = closed.length > 0 ? Math.min(...closed.map(t => t.pnl || 0)) : 0;
    const avgPnl = closed.length > 0 ? totalPnl / closed.length : 0;

    // Streak
    let streak = 0, streakType = "";
    for (let i = 0; i < closed.length; i++) {
      const p = closed[i].pnl || 0;
      if (i === 0) { streak = 1; streakType = p >= 0 ? "W" : "L"; }
      else if ((p >= 0 && streakType === "W") || (p < 0 && streakType === "L")) { streak++; }
      else break;
    }

    return { totalPnl, winRate, wins: wins.length, losses: losses.length, bestTrade, worstTrade, avgPnl, streak, streakType, closedCount: closed.length };
  }, [trades]);

  // ── Sorting ────────────────────────────────────────────
  const sortedTrades = useMemo(() => {
    return [...trades].sort((a, b) => {
      let va = a[sortKey], vb = b[sortKey];
      if (va == null) va = "";
      if (vb == null) vb = "";
      if (typeof va === "string") { va = va.toLowerCase(); vb = (vb || "").toLowerCase(); }
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [trades, sortKey, sortDir]);

  const handleSort = (field) => {
    if (sortKey === field) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(field); setSortDir("desc"); }
  };

  // ── Helpers ────────────────────────────────────────────
  const formatDate = (iso) => {
    if (!iso) return "-";
    const d = new Date(iso);
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };
  const formatPrice = (p) => {
    if (!p && p !== 0) return "-";
    return p > 1000 ? `$${p.toLocaleString(undefined, { maximumFractionDigits: 1 })}` : `$${p.toFixed(4)}`;
  };

  const exportToCSV = () => {
    const headers = ["ID", "Symbol", "Side", "Status", "Entry Price", "Quantity", "SL", "TP", "Trailing", "PnL", "PnL%", "Entry Time", "Exit Time", "Notes"];
    const rows = trades.map(t => [
      t.id, t.symbol, t.side, t.status, t.entry_price, t.quantity,
      t.stop_loss, t.take_profit, t.trailing_stop || "", t.pnl, t.pnl_percentage, t.entry_time, t.exit_time, `"${(t.reasoning || "").replace(/"/g, '""')}"`
    ]);
    const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url;
    a.download = `trade_history_${new Date().toISOString().split("T")[0]}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  // ── Close trade ────────────────────────────────────────
  const handleCloseTrade = async () => {
    if (!closeDialog.trade) return;
    setClosing(true);
    try {
      const trade = closeDialog.trade;
      let exitPrice = currentPrices[trade.symbol];
      if (!exitPrice) {
        try {
          const pd = await apiFetch(ENDPOINTS.TRADES.PRICE(trade.symbol));
          exitPrice = pd.price || pd.last || trade.entry_price;
        } catch { exitPrice = trade.entry_price; }
      }
      const res = await fetch(buildUrl(`${ENDPOINTS.TRADES.CLOSE(trade.id)}?exit_price=${exitPrice}`), { method: "DELETE" });
      if (res.ok) { setCloseDialog({ open: false, trade: null }); fetchTrades(); }
      else { const err = await res.json(); alert(`Failed: ${err.detail || "Unknown"}`); }
    } catch (e) { alert(`Error: ${e.message}`); }
    setClosing(false);
  };

  // ── Edit trade ─────────────────────────────────────────
  const openEditDialog = (trade) => {
    setEditValues({ stop_loss: trade.stop_loss || "", take_profit: trade.take_profit || "", trailing_stop: trade.trailing_stop || "" });
    setEditDialog({ open: true, trade });
  };
  const handleUpdateTrade = async () => {
    if (!editDialog.trade) return;
    setSaving(true);
    try {
      const params = new URLSearchParams();
      if (editValues.stop_loss) params.append("stop_loss", editValues.stop_loss);
      if (editValues.take_profit) params.append("take_profit", editValues.take_profit);
      if (editValues.trailing_stop !== "") params.append("trailing_stop", editValues.trailing_stop || "0");
      const res = await fetch(buildUrl(`${ENDPOINTS.TRADES.UPDATE(editDialog.trade.id)}?${params}`), { method: "PUT" });
      if (res.ok) { setEditDialog({ open: false, trade: null }); fetchTrades(); }
      else { const err = await res.json(); alert(`Failed: ${err.detail || "Unknown"}`); }
    } catch (e) { alert(`Error: ${e.message}`); }
    setSaving(false);
  };

  // ── Render cell ────────────────────────────────────────
  const renderCell = (trade, key) => {
    switch (key) {
      case "id":
        return <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.7rem" }}>#{trade.id}</VuiTypography>;
      case "symbol":
        return (
          <VuiBox display="flex" alignItems="center" gap={0.5}>
            <VuiTypography variant="button" color="white" fontWeight="bold" sx={{ fontSize: "0.75rem" }}>
              {trade.symbol}
            </VuiTypography>
            {trade.is_paper_trade && (
              <Chip label="P" size="small" sx={{ height: 14, fontSize: "0.45rem", bgcolor: `${GOLD}22`, color: GOLD, fontWeight: 700 }} />
            )}
          </VuiBox>
        );
      case "side":
        return (
          <Chip label={trade.side} size="small"
            sx={{ bgcolor: trade.side === "BUY" ? GREEN : trade.side === "SELL" ? RED : GOLD,
              color: "white", fontWeight: "bold", fontSize: "0.55rem", height: 18, minWidth: 36 }}
          />
        );
      case "status":
        return (
          <VuiBox display="flex" alignItems="center" justifyContent="center" gap={0.3}>
            {trade.status === "OPEN" ? <IoTime color={GREEN} size={11} /> :
              trade.status === "CLOSED" ? <IoCheckmarkCircle color="#888" size={11} /> :
                <IoCloseCircle color={RED} size={11} />}
            <VuiTypography variant="caption" sx={{
              fontSize: "0.6rem", fontWeight: 600,
              color: trade.status === "OPEN" ? GREEN : trade.status === "CLOSED" ? "#888" : RED
            }}>
              {trade.status}
            </VuiTypography>
          </VuiBox>
        );
      case "entry":
        return <VuiTypography variant="caption" color="white" sx={{ fontSize: "0.7rem" }}>{formatPrice(trade.entry_price)}</VuiTypography>;
      case "current": {
        if (trade.status !== "OPEN") return <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem" }}>-</VuiTypography>;
        const cp = currentPrices[trade.symbol];
        if (!cp) return <VuiTypography variant="caption" sx={{ fontSize: "0.6rem", color: "#555" }}>···</VuiTypography>;
        const isP = trade.side === "BUY" ? cp > trade.entry_price : cp < trade.entry_price;
        return (
          <VuiBox display="flex" alignItems="center" gap={0.3}>
            {isP ? <IoTrendingUp size={10} color={GREEN} /> : <IoTrendingDown size={10} color={RED} />}
            <VuiTypography variant="caption" sx={{ color: isP ? GREEN : RED, fontSize: "0.7rem", fontWeight: 600 }}>
              {formatPrice(cp)}
            </VuiTypography>
          </VuiBox>
        );
      }
      case "qty":
        return <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.65rem" }}>{trade.quantity?.toFixed(4) || "-"}</VuiTypography>;
      case "sl":
        return <VuiTypography variant="caption" sx={{ color: RED, fontSize: "0.7rem" }}>{formatPrice(trade.stop_loss)}</VuiTypography>;
      case "tp":
        return <VuiTypography variant="caption" sx={{ color: GREEN, fontSize: "0.7rem" }}>{formatPrice(trade.take_profit)}</VuiTypography>;
      case "trailing":
        if (!trade.trailing_stop) return <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>-</VuiTypography>;
        return (
          <Tooltip title={`Trailing: $${trade.trailing_stop.toFixed(2)}`}>
            <Chip icon={<IoFlash size={8} />} label={trade.trailing_active ? "ON" : "SET"} size="small"
              sx={{ bgcolor: trade.trailing_active ? `${CYAN}22` : "rgba(255,255,255,0.08)",
                color: trade.trailing_active ? CYAN : "#888", fontSize: "0.5rem", height: 16,
                "& .MuiChip-icon": { color: "inherit", ml: 0.5 } }}
            />
          </Tooltip>
        );
      case "pnl": {
        const status = trade.status?.toUpperCase() || "";
        const isClosed = status.startsWith("CLOSED") ||
          ["CANCELLED", "COMPLETED", "FILLED", "EXPIRED"].some(s => status.includes(s)) ||
          (trade.exit_price != null && trade.exit_price !== 0);

        if (isClosed) {
          const pnl = trade.pnl || 0;
          return (
            <VuiBox display="flex" flexDirection="column" alignItems="center">
              <VuiTypography variant="caption" fontWeight="bold" sx={{
                fontSize: "0.7rem", color: pnl === 0 ? "#888" : pnl > 0 ? GREEN : RED
              }}>
                {pnl > 0 ? "+" : ""}{`$${pnl.toFixed(2)}`}
              </VuiTypography>
              {trade.pnl_percentage != null && (
                <VuiTypography variant="caption" sx={{
                  fontSize: "0.5rem", color: pnl === 0 ? "#666" : pnl > 0 ? GREEN : RED, opacity: 0.8
                }}>
                  ({pnl > 0 ? "+" : ""}{trade.pnl_percentage.toFixed(2)}%)
                </VuiTypography>
              )}
            </VuiBox>
          );
        }

        const cp = currentPrices[trade.symbol];
        if (!cp) return <Chip label="LIVE" size="small" sx={{ bgcolor: `${GOLD}15`, color: GOLD, fontSize: "0.5rem", height: 16 }} />;
        const diff = trade.side === "BUY" ? cp - trade.entry_price : trade.entry_price - cp;
        const unrlzd = diff * (trade.quantity || 1);
        const pct = (diff / trade.entry_price) * 100;
        const isP = unrlzd > 0;
        return (
          <VuiBox display="flex" flexDirection="column" alignItems="center">
            <VuiTypography variant="caption" fontWeight="bold" sx={{
              fontSize: "0.7rem", color: unrlzd === 0 ? "#888" : isP ? GREEN : RED
            }}>
              {isP ? "+" : ""}{unrlzd.toFixed(2)}
            </VuiTypography>
            <VuiTypography variant="caption" sx={{
              fontSize: "0.5rem", color: unrlzd === 0 ? "#666" : isP ? GREEN : RED, opacity: 0.8
            }}>
              ({isP ? "+" : ""}{pct.toFixed(2)}%)
            </VuiTypography>
          </VuiBox>
        );
      }
      case "time":
        return (
          <VuiBox>
            <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem", display: "block" }}>
              {formatDate(trade.entry_time)}
            </VuiTypography>
            {trade.exit_time && (
              <VuiTypography variant="caption" sx={{ fontSize: "0.5rem", color: "#555", display: "block" }}>
                → {formatDate(trade.exit_time)}
              </VuiTypography>
            )}
          </VuiBox>
        );
      case "actions":
        if (trade.status !== "OPEN") return <VuiTypography variant="caption" color="text" sx={{ fontSize: "0.6rem" }}>-</VuiTypography>;
        return (
          <VuiBox display="flex" gap={0.5} justifyContent="center">
            <Tooltip title="Edit TP/SL">
              <IconButton size="small" onClick={() => openEditDialog(trade)}
                sx={{ bgcolor: `${CYAN}15`, color: CYAN, p: 0.5, "&:hover": { bgcolor: `${CYAN}30` } }}>
                <IoPencil size={13} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Close Trade">
              <IconButton size="small" onClick={() => setCloseDialog({ open: true, trade })}
                sx={{ bgcolor: `${RED}15`, color: RED, p: 0.5, "&:hover": { bgcolor: `${RED}30` } }}>
                <IoClose size={13} />
              </IconButton>
            </Tooltip>
          </VuiBox>
        );
      case "notes":
        return (
          <Tooltip title={trade.reasoning || "-"} placement="left">
            <VuiTypography variant="caption" color="text" sx={{
              fontSize: "0.6rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              display: "block", maxWidth: "100%"
            }}>
              {trade.reasoning?.substring(0, 18) || "-"}{trade.reasoning?.length > 18 ? "…" : ""}
            </VuiTypography>
          </Tooltip>
        );
      default: return null;
    }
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
              <IoDocumentText color={CYAN} size={22} />
            </VuiBox>
            <VuiBox>
              <VuiTypography variant="h4" color="white" fontWeight="bold">Trade History</VuiTypography>
              <VuiTypography variant="caption" color="text">
                {stats.total_open} open · {stats.total_closed} closed · Click column headers to sort
              </VuiTypography>
            </VuiBox>
          </VuiBox>
          <VuiBox display="flex" gap={1}>
            <Tooltip title="Refresh">
              <IconButton onClick={fetchTrades}
                sx={{ bgcolor: `${CYAN}12`, color: CYAN, "&:hover": { bgcolor: `${CYAN}25` } }}>
                <IoRefresh size={18} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Export CSV">
              <IconButton onClick={exportToCSV}
                sx={{ bgcolor: `${GREEN}12`, color: GREEN, "&:hover": { bgcolor: `${GREEN}25` } }}>
                <IoDownload size={18} />
              </IconButton>
            </Tooltip>
          </VuiBox>
        </VuiBox>

        {error && (
          <VuiBox mb={2} p={2} sx={{ bgcolor: `${RED}12`, border: `1px solid ${RED}`, borderRadius: "12px" }}>
            <VuiTypography color="error" variant="button">{error}</VuiTypography>
          </VuiBox>
        )}

        {/* ─── Summary Stats ────────────────────────────── */}
        {summary.closedCount > 0 && (
          <VuiBox display="flex" gap={2} mb={3} flexWrap="wrap">
            <VuiBox sx={statBox(summary.totalPnl >= 0 ? GREEN : RED)}>
              <VuiTypography color="text" variant="caption" sx={{ fontSize: "0.65rem" }}>Total PnL</VuiTypography>
              <VuiTypography sx={{ color: summary.totalPnl >= 0 ? GREEN : RED, fontWeight: 700, fontSize: "1.25rem" }}>
                {summary.totalPnl >= 0 ? "+" : ""}${summary.totalPnl.toFixed(2)}
              </VuiTypography>
            </VuiBox>
            <VuiBox sx={statBox(summary.winRate >= 50 ? GREEN : GOLD)}>
              <VuiTypography color="text" variant="caption" sx={{ fontSize: "0.65rem" }}>Win Rate</VuiTypography>
              <VuiTypography sx={{ color: summary.winRate >= 50 ? GREEN : GOLD, fontWeight: 700, fontSize: "1.25rem" }}>
                {summary.winRate.toFixed(1)}%
              </VuiTypography>
              <VuiTypography color="text" variant="caption" sx={{ fontSize: "0.55rem" }}>
                {summary.wins}W / {summary.losses}L
              </VuiTypography>
            </VuiBox>
            <VuiBox sx={statBox(TEAL)}>
              <VuiTypography color="text" variant="caption" sx={{ fontSize: "0.65rem" }}>Avg PnL</VuiTypography>
              <VuiTypography sx={{ color: TEAL, fontWeight: 700, fontSize: "1.25rem" }}>
                ${summary.avgPnl.toFixed(2)}
              </VuiTypography>
            </VuiBox>
            <VuiBox sx={statBox(GREEN)}>
              <VuiTypography color="text" variant="caption" sx={{ fontSize: "0.65rem" }}>Best Trade</VuiTypography>
              <VuiTypography sx={{ color: GREEN, fontWeight: 700, fontSize: "1.25rem" }}>
                +${summary.bestTrade.toFixed(2)}
              </VuiTypography>
            </VuiBox>
            <VuiBox sx={statBox(RED)}>
              <VuiTypography color="text" variant="caption" sx={{ fontSize: "0.65rem" }}>Worst Trade</VuiTypography>
              <VuiTypography sx={{ color: RED, fontWeight: 700, fontSize: "1.25rem" }}>
                ${summary.worstTrade.toFixed(2)}
              </VuiTypography>
            </VuiBox>
            {summary.streak >= 2 && (
              <VuiBox sx={statBox(summary.streakType === "W" ? GREEN : RED)}>
                <VuiTypography color="text" variant="caption" sx={{ fontSize: "0.65rem" }}>Streak</VuiTypography>
                <VuiBox display="flex" alignItems="center" justifyContent="center" gap={0.5}>
                  {summary.streakType === "W" ? <IoTrophy color={GREEN} size={16} /> : <IoSkull color={RED} size={16} />}
                  <VuiTypography sx={{ color: summary.streakType === "W" ? GREEN : RED, fontWeight: 700, fontSize: "1.25rem" }}>
                    {summary.streak}{summary.streakType}
                  </VuiTypography>
                </VuiBox>
              </VuiBox>
            )}
          </VuiBox>
        )}

        {/* ─── Filters ──────────────────────────────────── */}
        <Card sx={{ ...glassCard, p: 2, mb: 3 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={3}>
              <VuiTypography variant="caption" color="text" mb={0.5} display="block">Status</VuiTypography>
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
                displayEmpty fullWidth size="small" sx={selectStyle} MenuProps={menuProps}>
                <MenuItem value="">All Trades</MenuItem>
                <MenuItem value="OPEN">Open Only</MenuItem>
                <MenuItem value="CLOSED">Closed Only</MenuItem>
              </Select>
            </Grid>
            <Grid item xs={12} md={3}>
              <VuiTypography variant="caption" color="text" mb={0.5} display="block">Symbol Search</VuiTypography>
              <TextField size="small" placeholder="BTC, XAUUSD..." value={symbolFilter}
                onChange={(e) => setSymbolFilter(e.target.value)} fullWidth sx={textFieldStyle} />
            </Grid>
            <Grid item xs={12} md={6}>
              <VuiBox display="flex" justifyContent="flex-end" alignItems="flex-end" height="100%" pt={2.5}>
                <VuiTypography variant="caption" color="text">
                  Showing {trades.length} trades · Sorted by {sortKey} ({sortDir})
                </VuiTypography>
              </VuiBox>
            </Grid>
          </Grid>
        </Card>

        {/* ─── Trade Table ──────────────────────────────── */}
        <Card sx={{ ...glassCard, overflow: "hidden" }}>
          {/* Header */}
          <VuiBox display="flex" sx={{ bgcolor: "rgba(0,0,0,0.35)", borderBottom: "1px solid rgba(255,255,255,0.08)", px: 2, py: 1.5, width: "100%" }}>
            {columns.map((col) => (
              <VuiBox key={col.key}
                onClick={col.sortable ? () => handleSort(col.sortField) : undefined}
                sx={{ width: col.width, textAlign: col.align || "center", px: 0.5, flexShrink: 0,
                  cursor: col.sortable ? "pointer" : "default", userSelect: "none",
                  "&:hover": col.sortable ? { "& .sort-icon": { opacity: 1 } } : {},
                }}
              >
                <VuiBox display="flex" alignItems="center" justifyContent={col.align === "left" ? "flex-start" : "center"} gap={0.3}>
                  <VuiTypography variant="caption" fontWeight="bold"
                    sx={{ color: sortKey === col.sortField ? CYAN : "#a0aec0",
                      fontSize: "0.65rem", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    {col.label}
                  </VuiTypography>
                  {col.sortable && (
                    <IoSwapVertical size={10} className="sort-icon"
                      color={sortKey === col.sortField ? CYAN : "#555"}
                      style={{ opacity: sortKey === col.sortField ? 1 : 0.4, transition: "opacity 0.2s" }}
                    />
                  )}
                </VuiBox>
              </VuiBox>
            ))}
          </VuiBox>

          {/* Body */}
          <VuiBox sx={{ maxHeight: 520, overflowY: "auto", width: "100%",
            "&::-webkit-scrollbar": { width: 5 }, "&::-webkit-scrollbar-thumb": { bgcolor: "rgba(255,255,255,0.12)", borderRadius: 4 }
          }}>
            {loading ? (
              <VuiBox py={6} textAlign="center">
                <VuiTypography color="text">Loading trades...</VuiTypography>
              </VuiBox>
            ) : sortedTrades.length === 0 ? (
              <VuiBox py={6} textAlign="center">
                <IoDocumentText size={40} color="#555" style={{ marginBottom: 8 }} />
                <VuiTypography color="text" variant="button">No trades found</VuiTypography>
              </VuiBox>
            ) : (
              sortedTrades.map((trade, idx) => {
                const pnl = trade.pnl || 0;
                const isOpen = trade.status === "OPEN";
                const rowTint = isOpen ? `${CYAN}06` : pnl > 0 ? `${GREEN}06` : pnl < 0 ? `${RED}06` : "transparent";
                return (
                  <VuiBox key={trade.id} display="flex" alignItems="center"
                    sx={{ px: 2, py: 0.9, width: "100%",
                      bgcolor: rowTint,
                      borderBottom: "1px solid rgba(255,255,255,0.04)",
                      transition: "background 0.15s",
                      "&:hover": { bgcolor: "rgba(255,255,255,0.04)" },
                    }}
                  >
                    {columns.map((col) => (
                      <VuiBox key={col.key}
                        sx={{ width: col.width, textAlign: col.align || "center", px: 0.5, overflow: "hidden", flexShrink: 0 }}>
                        {renderCell(trade, col.key)}
                      </VuiBox>
                    ))}
                  </VuiBox>
                );
              })
            )}
          </VuiBox>

          {/* Footer */}
          <VuiBox p={2} display="flex" justifyContent="space-between" alignItems="center"
            sx={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
            <VuiBox display="flex" alignItems="center" gap={2}>
              <VuiTypography variant="caption" color="text">
                Showing {sortedTrades.length} trades
              </VuiTypography>
              <Select value={limit} onChange={(e) => setLimit(e.target.value)}
                displayEmpty size="small"
                sx={{ ...selectStyle, minWidth: 80, height: 30, fontSize: "0.75rem", "& .MuiSelect-select": { py: 0.5, color: "white !important" } }}
                MenuProps={menuProps}>
                <MenuItem value={10}>10</MenuItem>
                <MenuItem value={20}>20</MenuItem>
                <MenuItem value={50}>50</MenuItem>
                <MenuItem value={100}>100</MenuItem>
                <MenuItem value={200}>200</MenuItem>
                <MenuItem value={500}>500</MenuItem>
              </Select>
            </VuiBox>
            <VuiBox display="flex" gap={1}>
              {trades.filter(t => t.is_paper_trade).length > 0 && (
                <Chip label={`${trades.filter(t => t.is_paper_trade).length} Paper`} size="small"
                  sx={{ bgcolor: `${GOLD}15`, color: GOLD, fontSize: "0.65rem" }} />
              )}
              <Chip label={`${stats.total_open} Open`} size="small"
                sx={{ bgcolor: `${GREEN}15`, color: GREEN, fontSize: "0.65rem", fontWeight: 600 }} />
              <Chip label={`${stats.total_closed} Closed`} size="small"
                sx={{ bgcolor: "rgba(255,255,255,0.06)", color: "#888", fontSize: "0.65rem" }} />
            </VuiBox>
          </VuiBox>
        </Card>
      </VuiBox>

      {/* ─── Close Trade Dialog ───────────────────────── */}
      <Dialog open={closeDialog.open} onClose={() => setCloseDialog({ open: false, trade: null })}
        PaperProps={{ sx: { bgcolor: "#0f1535", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "16px", minWidth: 400 } }}>
        <DialogTitle sx={{ color: "white", borderBottom: "1px solid rgba(255,255,255,0.08)", fontWeight: 700 }}>
          Close Trade #{closeDialog.trade?.id}?
        </DialogTitle>
        <DialogContent sx={{ pt: 3 }}>
          {closeDialog.trade && (
            <VuiBox>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <VuiTypography variant="button" color="white" fontWeight="bold">
                  {closeDialog.trade.symbol}
                </VuiTypography>
                <Chip label={closeDialog.trade.side} size="small"
                  sx={{ bgcolor: closeDialog.trade.side === "BUY" ? GREEN : RED, color: "white", fontWeight: 700, fontSize: "0.65rem" }} />
              </VuiBox>
              <VuiBox display="grid" gridTemplateColumns="1fr 1fr" gap={1}>
                <VuiTypography variant="caption" color="text">Entry:</VuiTypography>
                <VuiTypography variant="caption" color="white">{formatPrice(closeDialog.trade.entry_price)}</VuiTypography>
                <VuiTypography variant="caption" color="text">Current (Live):</VuiTypography>
                <VuiTypography variant="caption" sx={{ color: CYAN, fontWeight: "bold" }}>
                  {currentPrices[closeDialog.trade.symbol] ? formatPrice(currentPrices[closeDialog.trade.symbol]) : "Fetching..."}
                </VuiTypography>
                <VuiTypography variant="caption" color="text">Quantity:</VuiTypography>
                <VuiTypography variant="caption" color="white">{closeDialog.trade.quantity?.toFixed(4)}</VuiTypography>
              </VuiBox>
              <VuiBox mt={2} p={1.5} sx={{ bgcolor: `${CYAN}0D`, borderRadius: "12px", border: `1px solid ${CYAN}22` }}>
                <VuiTypography variant="caption" sx={{ color: CYAN }}>
                  Trade will close at live market price
                </VuiTypography>
              </VuiBox>
            </VuiBox>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          <Button onClick={() => setCloseDialog({ open: false, trade: null })} sx={{ color: "#888" }}>Cancel</Button>
          <Button onClick={handleCloseTrade} disabled={closing} variant="contained"
            sx={{ bgcolor: RED, borderRadius: "10px", "&:hover": { bgcolor: "#ff5252" }, "&:disabled": { bgcolor: "#555" } }}>
            {closing ? "Closing..." : "Close Trade"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ─── Edit Trade Dialog ────────────────────────── */}
      <Dialog open={editDialog.open} onClose={() => setEditDialog({ open: false, trade: null })}
        PaperProps={{ sx: { bgcolor: "#0f1535", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "16px", minWidth: 420 } }}>
        <DialogTitle sx={{ color: "white", borderBottom: "1px solid rgba(255,255,255,0.08)", fontWeight: 700 }}>
          Edit Trade #{editDialog.trade?.id}
        </DialogTitle>
        <DialogContent sx={{ pt: 3 }}>
          {editDialog.trade && (
            <VuiBox>
              <VuiBox display="flex" alignItems="center" gap={1} mb={2}>
                <VuiTypography variant="button" color="white" fontWeight="bold">
                  {editDialog.trade.symbol}
                </VuiTypography>
                <Chip label={editDialog.trade.side} size="small"
                  sx={{ bgcolor: editDialog.trade.side === "BUY" ? GREEN : RED, color: "white", fontWeight: 700, fontSize: "0.65rem" }} />
                <VuiTypography variant="caption" color="text">@ {formatPrice(editDialog.trade.entry_price)}</VuiTypography>
              </VuiBox>
              <VuiBox display="flex" flexDirection="column" gap={2} mt={2}>
                <TextField label="Stop Loss" type="number" value={editValues.stop_loss}
                  onChange={(e) => setEditValues({ ...editValues, stop_loss: e.target.value })}
                  fullWidth sx={dialogInputStyle}
                  InputProps={{ startAdornment: <VuiTypography sx={{ mr: 1, color: RED }}>$</VuiTypography> }}
                />
                <TextField label="Take Profit" type="number" value={editValues.take_profit}
                  onChange={(e) => setEditValues({ ...editValues, take_profit: e.target.value })}
                  fullWidth sx={dialogInputStyle}
                  InputProps={{ startAdornment: <VuiTypography sx={{ mr: 1, color: GREEN }}>$</VuiTypography> }}
                />
                <TextField label="Trailing Stop (Distance)" type="number" value={editValues.trailing_stop}
                  onChange={(e) => setEditValues({ ...editValues, trailing_stop: e.target.value })}
                  fullWidth sx={dialogInputStyle} helperText="Set to 0 to disable trailing stop"
                  InputProps={{ startAdornment: <VuiTypography sx={{ mr: 1, color: CYAN }}>$</VuiTypography> }}
                  FormHelperTextProps={{ sx: { color: "#666" } }}
                />
              </VuiBox>
            </VuiBox>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          <Button onClick={() => setEditDialog({ open: false, trade: null })} sx={{ color: "#888" }}>Cancel</Button>
          <Button onClick={handleUpdateTrade} disabled={saving} variant="contained"
            sx={{ bgcolor: CYAN, borderRadius: "10px", "&:hover": { bgcolor: "#0066dd" }, "&:disabled": { bgcolor: "#555" } }}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>

      <Footer />
    </DashboardLayout>
  );
}

export default TradeHistory;
