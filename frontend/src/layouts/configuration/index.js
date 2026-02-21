import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Grid, Switch, Divider, CircularProgress, Alert, Snackbar,
  Chip, Slider, Tabs, Tab, Dialog, DialogTitle, DialogContent, DialogActions,
  LinearProgress, Tooltip, Badge, Table, TableHead, TableRow, TableCell, TableBody,
  Select, MenuItem, TextField,
} from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";
import VuiInput from "components/VuiInput";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import {
  IoSettingsSharp, IoShieldCheckmark, IoSearch, IoKeySharp, IoFlash,
  IoRefresh, IoCheckmarkCircle, IoCloseCircle, IoTrash, IoAdd,
  IoWarning, IoPlayCircle, IoStopCircle, IoSwapHorizontal,
  IoRocket, IoAlert, IoHelpCircle, IoDownload, IoCloudUpload,
  IoReload, IoTime, IoSpeedometer, IoArrowUp, IoArrowDown,
  IoSave, IoShield, IoEye, IoNotifications, IoCog,
  IoGlobe, IoLogoDiscord, IoMail, IoPulse, IoCode,
  IoWallet, IoTrendingUp, IoTrendingDown, IoRepeat,
  IoGrid, IoLink, IoHeart, IoCopy, IoConstruct,
  IoDocumentText, IoServer, IoLockClosed, IoAnalytics,
  IoSend, IoCheckmark, IoClose, IoList,
} from "react-icons/io5";
import { ENDPOINTS, apiGet, apiPost, apiPut, apiDelete } from "config/api";

/* ───── colour constants ───── */
const CYAN   = "#0075FF";
const GREEN  = "#01B574";
const RED    = "#FF6B6B";
const GOLD   = "#FFD700";
const PURPLE = "#A855F7";
const TEAL   = "#4ECDC4";
const ORANGE = "#FF9800";
const PINK   = "#EC4899";
const LIME   = "#84CC16";

/* ───── glassmorphism helpers ───── */
const glassCard = {
  background: "linear-gradient(127.09deg, rgba(6,11,40,0.94) 19.41%, rgba(10,14,35,0.49) 76.65%)",
  backdropFilter: "blur(120px)",
  borderRadius: "20px",
  border: "1px solid rgba(255,255,255,0.08)",
  p: 3,
};
const accentCard = (color) => ({
  background: `linear-gradient(135deg, ${color}18 0%, ${color}08 100%)`,
  border: `1px solid ${color}30`,
  borderRadius: "16px",
  p: 2.5,
});
const iconBox = (color) => ({
  width: 42, height: 42, borderRadius: "12px",
  display: "flex", alignItems: "center", justifyContent: "center",
  background: `linear-gradient(135deg, ${color}30, ${color}10)`,
  border: `1px solid ${color}40`,
  color,
});
const miniIconBox = (color) => ({ ...iconBox(color), width: 32, height: 32, borderRadius: "10px" });

/* ───── risk presets ───── */
const RISK_PRESETS = {
  Conservative: { risk_per_trade: 0.5, max_daily_loss: 50, stop_loss_pct: 0.005, take_profit_pct: 0.01, trailing_stop: true, max_drawdown: 5, max_open_positions: 2, max_consecutive_losses: 2, cooldown_minutes: 60, sizing_method: "fixed_dollar", max_position_size: 500, max_per_asset: 10, max_correlated_positions: 2 },
  Moderate:     { risk_per_trade: 1.0, max_daily_loss: 150, stop_loss_pct: 0.015, take_profit_pct: 0.03, trailing_stop: true, max_drawdown: 10, max_open_positions: 5, max_consecutive_losses: 3, cooldown_minutes: 30, sizing_method: "risk_percent", max_position_size: 2000, max_per_asset: 20, max_correlated_positions: 3 },
  Aggressive:   { risk_per_trade: 2.5, max_daily_loss: 500, stop_loss_pct: 0.025, take_profit_pct: 0.05, trailing_stop: false, max_drawdown: 20, max_open_positions: 10, max_consecutive_losses: 5, cooldown_minutes: 10, sizing_method: "kelly", max_position_size: 5000, max_per_asset: 30, max_correlated_positions: 5 },
};

/* ───── all 11 strategy engines ───── */
const ALL_STRATEGIES = [
  { key: "SMC", label: "ICT / Smart Money Concepts", desc: "Order Blocks, FVG, BOS", color: CYAN },
  { key: "HARMONICS", label: "Harmonic Patterns", desc: "Gartley, Butterfly, Bat", color: PURPLE },
  { key: "ASTRO", label: "Financial Astrology", desc: "Lunar Phases, Retrogrades", color: GOLD },
  { key: "SENTIMENT", label: "AI Sentiment Analysis", desc: "News, Social Media", color: TEAL },
  { key: "VOL_PROFILE", label: "Volume Profile (VPVR)", desc: "Point of Control (POC)", color: ORANGE },
  { key: "LINREG", label: "Linear Regression", desc: "Mean Reversion Channels", color: LIME },
  { key: "MTF_FILTER", label: "Multi-Timeframe Filter", desc: "Higher-TF trend alignment", color: PINK },
  { key: "KILL_ZONES", label: "ICT Kill Zones", desc: "London, NY, Asia sessions", color: RED },
  { key: "PATTERNS", label: "Chart Patterns", desc: "H&S, Wedges, Triangles", color: "#8B5CF6" },
  { key: "SNR", label: "Support & Resistance", desc: "Dynamic S/R zones", color: "#06B6D4" },
  { key: "DIVERGENCE", label: "RSI/MACD Divergence", desc: "Hidden & regular divergence", color: "#F59E0B" },
];

/* ───── exchanges for add-key dialog ───── */
const EXCHANGE_LIST = [
  "binance", "kucoin", "bybit", "okx", "kraken", "bitget",
  "coinbase", "gate", "mexc", "huobi", "alpaca",
];

/* ═══════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════ */
function Configuration() {
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ open: false, msg: "", sev: "success" });
  const notify = (msg, sev = "success") => setToast({ open: true, msg, sev });

  /* ── config state ── */
  const [config, setConfig] = useState({
    strategy: { styles: {}, weights: {}, confluence_threshold: 75, timeframe: "5m", assets: [], min_price: 0, max_price: 100000 },
    risk: { initial_capital: 10000, sizing_method: "fixed_dollar", restricted_assets: [] },
    exchanges: { binance: {}, mt5: {}, kucoin: {}, alpaca: {}, finnhub: {} },
    scanner: {
      enabled: true, top_coins_limit: 100, min_market_cap: 10_000_000,
      min_volume_24h: 1_000_000, scan_interval_minutes: 5,
      use_multi_source: true, fallback_on_error: true,
      include_crypto: true, include_forex: true, include_stocks: true,
    },
    data_sources: {
      market_data_apis: ["coingecko", "coincap", "coinpaprika"],
      exchange_priority: ["binance", "kucoin", "bybit", "okx", "gate", "mexc", "kraken", "bitget", "huobi", "coinbase"],
      news_apis: ["cryptopanic", "newsapi", "finnhub"],
      cache_ttl_minutes: 15, retry_attempts: 3, retry_delay_seconds: 5,
    },
    stealth: { enabled: false, max_delay_ms: 2500, fracture_orders: false, min_fracture_size: 1000, use_fake_comments: false },
    confluence: { min_confidence_to_trade: 0.65, technical_weight: 0.5, sentiment_weight: 0.3, fundamental_weight: 0.2 },
    notifications: { telegram_enabled: false, telegram_token: "", telegram_chat_id: "" },
  });

  /* ── saved snapshot for dirty detection ── */
  const [savedConfig, setSavedConfig] = useState(null);
  const [lastSaved, setLastSaved] = useState(null);
  const isDirty = savedConfig ? JSON.stringify(config) !== JSON.stringify(savedConfig) : false;

  /* ── api-key state ── */
  const [apiKeys, setApiKeys] = useState([]);
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [addKeyOpen, setAddKeyOpen] = useState(false);
  const [newKey, setNewKey] = useState({ exchange: "binance", exchange_name: "Binance", api_key: "", api_secret: "", passphrase: "", label: "" });
  const [testingKey, setTestingKey] = useState(null);
  const [testingAll, setTestingAll] = useState(false);

  /* ── trading-mode state ── */
  const [tradingMode, setTradingMode] = useState("demo");
  const [modeLoading, setModeLoading] = useState(false);

  /* ── kill-switch state ── */
  const [systemStatus, setSystemStatus] = useState("ACTIVE");
  const [killLoading, setKillLoading] = useState(false);

  /* ── data-source health ── */
  const [dsHealth, setDsHealth] = useState({});
  const [healthLoading, setHealthLoading] = useState(false);

  /* ── advanced alert config ── */
  const [alertConfig, setAlertConfig] = useState(null);
  const [alertSaving, setAlertSaving] = useState(false);
  const [alertTesting, setAlertTesting] = useState(false);

  /* ── webhook config ── */
  const [webhookConfig, setWebhookConfig] = useState(null);
  const [webhookSaving, setWebhookSaving] = useState(false);
  const [webhookHistory, setWebhookHistory] = useState([]);

  /* ── paper trading ── */
  const [paperConfig, setPaperConfig] = useState(null);

  /* ── copy trading ── */
  const [copyConfig, setCopyConfig] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);

  /* ── DCA bots ── */
  const [dcaBots, setDcaBots] = useState([]);
  const [dcaCreateOpen, setDcaCreateOpen] = useState(false);
  const [newDca, setNewDca] = useState({ symbol: "BTC/USDT", investment_per_order: 100, frequency_hours: 24, total_orders: 30 });

  /* ── Grid bots ── */
  const [gridBots, setGridBots] = useState([]);
  const [gridCreateOpen, setGridCreateOpen] = useState(false);
  const [newGrid, setNewGrid] = useState({ symbol: "BTC/USDT", lower_price: 20000, upper_price: 50000, grid_count: 10, total_investment: 1000 });

  /* ── system health ── */
  const [sysHealth, setSysHealth] = useState(null);
  const [healthRefreshing, setHealthRefreshing] = useState(false);

  /* ── audit log ── */
  const [auditLog, setAuditLog] = useState([]);

  /* ── confirmation dialog ── */
  const [confirmDialog, setConfirmDialog] = useState({ open: false, title: "", body: "", color: RED, onConfirm: null });

  /* ── predator target (controlled) ── */
  const [predatorTarget, setPredatorTarget] = useState(500);

  /* ── restricted assets input ── */
  const [restrictedInput, setRestrictedInput] = useState("");

  /* ── file import ref ── */
  const fileInputRef = useRef(null);

  /* ════════ FETCH HELPERS ════════ */
  const fetchConfig = useCallback(async () => {
    try {
      const data = await apiGet(ENDPOINTS.SETTINGS.BASE);
      const merged = {
        ...config, ...data,
        strategy: { ...config.strategy, ...data.strategy },
        risk: { ...config.risk, ...data.risk },
        scanner: { ...config.scanner, ...data.scanner },
        data_sources: { ...config.data_sources, ...data.data_sources },
        stealth: { ...config.stealth, ...data.stealth },
        confluence: { ...config.confluence, ...data.confluence },
        notifications: { ...config.notifications, ...data.notifications },
        exchanges: { ...config.exchanges, ...data.exchanges },
      };
      setConfig(merged);
      setSavedConfig(merged);
      if (merged.risk?.restricted_assets) setRestrictedInput(merged.risk.restricted_assets.join(", "));
    } catch {
      notify("Error loading settings — Is backend running?", "error");
    } finally { setLoading(false); }
  }, []);

  const fetchApiKeys = useCallback(async () => {
    setLoadingKeys(true);
    try { const data = await apiGet(ENDPOINTS.SETTINGS.API_KEYS); setApiKeys(Array.isArray(data?.keys) ? data.keys : Array.isArray(data) ? data : []); } catch { /* silent */ }
    setLoadingKeys(false);
  }, []);

  const fetchTradingMode = useCallback(async () => {
    try { const data = await apiGet(ENDPOINTS.SETTINGS.TRADING_MODE); setTradingMode(data.mode || "demo"); } catch { /* silent */ }
  }, []);

  const fetchStatus = useCallback(async () => {
    try { const data = await apiGet(ENDPOINTS.SETTINGS.STATUS); setSystemStatus(data.status || "ACTIVE"); } catch { /* silent */ }
  }, []);

  const fetchDsHealth = useCallback(async () => {
    setHealthLoading(true);
    try { const data = await apiGet("/api/scanner/data-sources/"); setDsHealth(data.sources || {}); } catch { /* silent */ }
    setHealthLoading(false);
  }, []);

  const fetchAlertConfig = useCallback(async () => {
    try { const data = await apiGet(ENDPOINTS.ADVANCED.ALERTS_CONFIG); setAlertConfig(data); } catch { /* silent */ }
  }, []);

  const fetchWebhookConfig = useCallback(async () => {
    try { const data = await apiGet(ENDPOINTS.ADVANCED.WEBHOOKS_CONFIG); setWebhookConfig(data); } catch { /* silent */ }
  }, []);

  const fetchWebhookHistory = useCallback(async () => {
    try { const data = await apiGet(ENDPOINTS.ADVANCED.WEBHOOKS_HISTORY); setWebhookHistory(Array.isArray(data?.history) ? data.history : Array.isArray(data) ? data : []); } catch { /* silent */ }
  }, []);

  const fetchPaperTrading = useCallback(async () => {
    try { const data = await apiGet(ENDPOINTS.ADVANCED.PAPER_TRADING); setPaperConfig(data); } catch { /* silent */ }
  }, []);

  const fetchCopyTrading = useCallback(async () => {
    try { const data = await apiGet(ENDPOINTS.ADVANCED.COPY_TRADING); setCopyConfig(data); } catch { /* silent */ }
  }, []);

  const fetchLeaderboard = useCallback(async () => {
    try { const data = await apiGet(ENDPOINTS.ADVANCED.COPY_LEADERBOARD); setLeaderboard(Array.isArray(data?.leaderboard) ? data.leaderboard : Array.isArray(data) ? data : []); } catch { /* silent */ }
  }, []);

  const fetchDcaBots = useCallback(async () => {
    try { const data = await apiGet(ENDPOINTS.ADVANCED.BOTS_DCA_LIST); setDcaBots(Array.isArray(data?.bots) ? data.bots : Array.isArray(data) ? data : []); } catch { /* silent */ }
  }, []);

  const fetchGridBots = useCallback(async () => {
    try { const data = await apiGet(ENDPOINTS.ADVANCED.BOTS_GRID_LIST); setGridBots(Array.isArray(data?.bots) ? data.bots : Array.isArray(data) ? data : []); } catch { /* silent */ }
  }, []);

  const fetchSysHealth = useCallback(async () => {
    setHealthRefreshing(true);
    try { const data = await apiGet(ENDPOINTS.ADVANCED.HEALTH_DETAILED); setSysHealth(data); } catch { /* silent */ }
    setHealthRefreshing(false);
  }, []);

  const fetchAuditLog = useCallback(async () => {
    try { const data = await apiGet(ENDPOINTS.ADVANCED.AUDIT_LOG); setAuditLog(Array.isArray(data?.events) ? data.events : Array.isArray(data) ? data : []); } catch { /* silent */ }
  }, []);

  /* ── initial load ── */
  useEffect(() => {
    fetchConfig();
    fetchApiKeys();
    fetchTradingMode();
    fetchStatus();
  }, [fetchConfig, fetchApiKeys, fetchTradingMode, fetchStatus]);

  /* ── auto-refresh status every 30s ── */
  useEffect(() => {
    const iv = setInterval(fetchStatus, 30_000);
    return () => clearInterval(iv);
  }, [fetchStatus]);

  /* ── Ctrl+S keyboard shortcut ── */
  useEffect(() => {
    const handler = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); saveConfig(); } };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [config]);

  /* ── lazy load data when tab changes ── */
  useEffect(() => {
    if (tab === 5) { fetchAlertConfig(); }
    if (tab === 6) { fetchWebhookConfig(); fetchWebhookHistory(); }
    if (tab === 7) { fetchDcaBots(); fetchGridBots(); fetchPaperTrading(); fetchCopyTrading(); }
    if (tab === 8) { fetchSysHealth(); fetchAuditLog(); }
  }, [tab]);

  /* ════════ SAVE CONFIG ════════ */
  const saveConfig = async () => {
    setSaving(true);
    try {
      await apiPost(ENDPOINTS.SETTINGS.BASE, config);
      setSavedConfig({ ...config });
      setLastSaved(new Date());
      notify("Configuration saved successfully!");
    } catch { notify("Error saving settings", "error"); }
    setSaving(false);
  };

  /* ════════ EXPORT / IMPORT / RESET ════════ */
  const exportConfig = async () => {
    try {
      const data = await apiPost(ENDPOINTS.SETTINGS.EXPORT);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `wise-profit-config-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify("Config exported!");
    } catch { notify("Export failed", "error"); }
  };

  const importConfig = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      await apiPost(ENDPOINTS.SETTINGS.IMPORT, payload);
      notify("Config imported — reloading...");
      setTimeout(() => fetchConfig(), 500);
    } catch { notify("Import failed — invalid JSON?", "error"); }
    e.target.value = "";
  };

  const resetConfig = () => {
    setConfirmDialog({
      open: true, title: "Reset to Defaults?", color: RED,
      body: "This will overwrite ALL settings with system defaults. This action cannot be undone.",
      onConfirm: async () => {
        try {
          await apiPost(ENDPOINTS.SETTINGS.RESET);
          notify("Config reset to defaults — reloading...");
          setTimeout(() => { fetchConfig(); fetchTradingMode(); fetchStatus(); }, 500);
        } catch { notify("Reset failed", "error"); }
      },
    });
  };

  /* ════════ CONFIG HELPER ════════ */
  const upd = (section, key, subkey, value) => {
    setConfig((prev) => {
      const n = { ...prev };
      if (subkey) {
        if (!n[section]) n[section] = {};
        if (!n[section][key]) n[section][key] = {};
        n[section][key] = { ...n[section][key], [subkey]: value };
      } else {
        if (!n[section]) n[section] = {};
        n[section] = { ...n[section], [key]: value };
      }
      return n;
    });
  };

  /* ════════ API-KEY ACTIONS ════════ */
  const addApiKey = async () => {
    try {
      const data = await apiPost(ENDPOINTS.SETTINGS.API_KEYS, newKey);
      setApiKeys((p) => [...p, data.key]);
      setAddKeyOpen(false);
      setNewKey({ exchange: "binance", exchange_name: "Binance", api_key: "", api_secret: "", passphrase: "", label: "" });
      notify("API key added!");
    } catch { notify("Failed to add API key", "error"); }
  };

  const confirmDeleteKey = (id, label) => {
    setConfirmDialog({
      open: true, title: "Delete API Key?", color: RED,
      body: `Remove "${label || id}" and its connection? This cannot be undone.`,
      onConfirm: async () => {
        try {
          await apiDelete(`${ENDPOINTS.SETTINGS.API_KEY_DELETE}/${id}`);
          setApiKeys((p) => p.filter((k) => k.id !== id));
          notify("API key deleted");
        } catch { notify("Failed to delete API key", "error"); }
      },
    });
  };

  const testApiKey = async (id) => {
    setTestingKey(id);
    try {
      const data = await apiGet(`${ENDPOINTS.SETTINGS.API_KEY_TEST}/${id}/test`);
      if (data.success) {
        notify(`Connected! Balance: $${data.balance ?? "N/A"}`);
        setApiKeys((p) => p.map((k) => k.id === id ? { ...k, status: "connected", balance: data.balance } : k));
      } else {
        notify(data.message || "Connection test failed", "warning");
        setApiKeys((p) => p.map((k) => k.id === id ? { ...k, status: "error" } : k));
      }
    } catch { notify("Connection test error", "error"); }
    setTestingKey(null);
  };

  const testAllKeys = async () => {
    if (apiKeys.length === 0) return;
    setTestingAll(true);
    let ok = 0, fail = 0;
    for (const k of apiKeys) {
      try {
        const data = await apiGet(`${ENDPOINTS.SETTINGS.API_KEY_TEST}/${k.id}/test`);
        setApiKeys((p) => p.map((x) => x.id === k.id ? { ...x, status: data.success ? "connected" : "error", balance: data.balance } : x));
        if (data.success) ok++; else fail++;
      } catch { fail++; }
    }
    setTestingAll(false);
    notify(`Test complete: ${ok} connected, ${fail} failed`);
  };

  /* ════════ TRADING MODE ════════ */
  const confirmToggleMode = () => {
    const next = tradingMode === "demo" ? "real" : "demo";
    if (next === "real") {
      setConfirmDialog({
        open: true, title: "Switch to REAL Mode?", color: ORANGE,
        body: "Real mode uses ACTUAL FUNDS. Make sure your API keys and risk settings are correct. Are you sure?",
        onConfirm: () => doToggleMode(next),
      });
    } else doToggleMode(next);
  };

  const doToggleMode = async (next) => {
    setModeLoading(true);
    try {
      await apiPost(ENDPOINTS.SETTINGS.TRADING_MODE, { mode: next });
      setTradingMode(next);
      notify(`Switched to ${next.toUpperCase()} mode`);
    } catch { notify("Failed to switch mode", "error"); }
    setModeLoading(false);
  };

  /* ════════ PANIC / RESUME ════════ */
  const confirmPanic = () => {
    setConfirmDialog({
      open: true, title: "ACTIVATE KILL SWITCH?", color: RED,
      body: "This will IMMEDIATELY halt all trading and attempt to CLOSE ALL OPEN POSITIONS. This is an emergency action.",
      onConfirm: async () => {
        setKillLoading(true);
        try {
          await apiPost(ENDPOINTS.SETTINGS.PANIC);
          setSystemStatus("HALTED");
          notify("KILL SWITCH ACTIVATED — Trading halted!", "error");
        } catch { notify("Panic trigger failed", "error"); }
        setKillLoading(false);
      },
    });
  };

  const triggerResume = async () => {
    setKillLoading(true);
    try {
      await apiPost(ENDPOINTS.SETTINGS.RESUME);
      setSystemStatus("ACTIVE");
      notify("System resumed — Trading enabled!");
    } catch { notify("Resume failed", "error"); }
    setKillLoading(false);
  };

  /* ════════ ALERT CONFIG ACTIONS ════════ */
  const saveAlertConfig = async () => {
    setAlertSaving(true);
    try {
      await apiPut(ENDPOINTS.ADVANCED.ALERTS_CONFIG, alertConfig);
      notify("Alert config saved!");
    } catch { notify("Failed to save alert config", "error"); }
    setAlertSaving(false);
  };

  const testAlerts = async () => {
    setAlertTesting(true);
    try {
      const data = await apiPost(ENDPOINTS.ADVANCED.ALERTS_TEST);
      notify(data.message || "Test alert sent!");
    } catch { notify("Alert test failed", "error"); }
    setAlertTesting(false);
  };

  /* ════════ WEBHOOK CONFIG ACTIONS ════════ */
  const saveWebhookConfig = async () => {
    setWebhookSaving(true);
    try {
      await apiPut(ENDPOINTS.ADVANCED.WEBHOOKS_CONFIG, webhookConfig);
      notify("Webhook config saved!");
    } catch { notify("Failed to save webhook config", "error"); }
    setWebhookSaving(false);
  };

  /* ════════ PAPER TRADING ACTIONS ════════ */
  const savePaperConfig = async () => {
    try {
      await apiPut(ENDPOINTS.ADVANCED.PAPER_TRADING, paperConfig);
      notify("Paper trading config saved!");
    } catch { notify("Failed to save", "error"); }
  };

  /* ════════ COPY TRADING ACTIONS ════════ */
  const saveCopyConfig = async () => {
    try {
      await apiPut(ENDPOINTS.ADVANCED.COPY_TRADING, copyConfig);
      notify("Copy trading config saved!");
    } catch { notify("Failed to save", "error"); }
  };

  /* ════════ DCA BOT ACTIONS ════════ */
  const createDcaBot = async () => {
    try {
      await apiPost(ENDPOINTS.ADVANCED.BOTS_DCA_CREATE, newDca);
      notify("DCA bot created!");
      setDcaCreateOpen(false);
      fetchDcaBots();
    } catch { notify("Failed to create DCA bot", "error"); }
  };

  const toggleDcaBot = async (id) => {
    try {
      await apiPost(ENDPOINTS.ADVANCED.BOTS_DCA_TOGGLE(id));
      fetchDcaBots();
      notify("Bot toggled");
    } catch { notify("Toggle failed", "error"); }
  };

  const deleteDcaBot = (id) => {
    setConfirmDialog({
      open: true, title: "Delete DCA Bot?", color: RED,
      body: "This will permanently remove the bot and stop all scheduled buys.",
      onConfirm: async () => {
        try { await apiDelete(ENDPOINTS.ADVANCED.BOTS_DCA_DELETE(id)); fetchDcaBots(); notify("Bot deleted"); } catch { notify("Delete failed", "error"); }
      },
    });
  };

  /* ════════ GRID BOT ACTIONS ════════ */
  const createGridBot = async () => {
    try {
      await apiPost(ENDPOINTS.ADVANCED.BOTS_GRID_CREATE, newGrid);
      notify("Grid bot created!");
      setGridCreateOpen(false);
      fetchGridBots();
    } catch { notify("Failed to create Grid bot", "error"); }
  };

  /* ════════ EXCHANGE PRIORITY ════════ */
  const moveExchange = (idx, dir) => {
    const list = [...(config.data_sources?.exchange_priority || [])];
    const t = idx + dir;
    if (t < 0 || t >= list.length) return;
    [list[idx], list[t]] = [list[t], list[idx]];
    upd("data_sources", "exchange_priority", null, list);
  };

  /* ════════ CLAMP HELPER ════════ */
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* ════════ RISK SCORE GAUGE ════════ */
  const riskScore = (() => {
    const r = config.risk || {};
    let score = 50;
    score += (r.risk_per_trade || 1) * 8;
    score += (r.max_daily_loss || 100) > 300 ? 15 : 0;
    score -= r.trailing_stop ? 10 : 0;
    score -= (r.max_open_positions || 5) <= 3 ? 10 : 0;
    score += ((r.stop_loss_pct || 0.01) * 100) > 3 ? 10 : 0;
    return clamp(Math.round(score), 0, 100);
  })();
  const riskLabel = riskScore < 40 ? "Conservative" : riskScore < 65 ? "Moderate" : "Aggressive";
  const riskColor = riskScore < 40 ? GREEN : riskScore < 65 ? GOLD : RED;

  /* ════════ STRATEGY COUNTS ════════ */
  const enabledStrategies = Object.values(config.strategy?.styles || {}).filter(Boolean).length;
  const totalStrategies = ALL_STRATEGIES.length;

  /* ══════════════════════════════════════
     TAB DEFINITIONS
     ══════════════════════════════════════ */
  const tabDefs = [
    { label: "Strategy",      icon: <IoRocket size={15} />,          badge: enabledStrategies },
    { label: "Risk",          icon: <IoShieldCheckmark size={15} />,  badge: null },
    { label: "Scanner",       icon: <IoSearch size={15} />,           badge: null },
    { label: "API Keys",      icon: <IoKeySharp size={15} />,         badge: apiKeys.length },
    { label: "Controls",      icon: <IoFlash size={15} />,            badge: null },
    { label: "Notifications", icon: <IoNotifications size={15} />,    badge: null },
    { label: "Webhooks",      icon: <IoCode size={15} />,             badge: null },
    { label: "Bots",          icon: <IoRepeat size={15} />,           badge: dcaBots.length + gridBots.length || null },
    { label: "System",        icon: <IoServer size={15} />,           badge: null },
    { label: "Advanced",      icon: <IoCog size={15} />,              badge: null },
  ];

  /* ══════════════════════════════════════
     RENDER — LOADING
     ══════════════════════════════════════ */
  if (loading) return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox display="flex" justifyContent="center" py={10}><CircularProgress sx={{ color: CYAN }} /></VuiBox>
    </DashboardLayout>
  );

  /* ══════════════════════════════════════
     RENDER — MAIN
     ══════════════════════════════════════ */
  return (
    <DashboardLayout>
      <DashboardNavbar />
      <VuiBox py={3}>

        {/* ─── HEADER ROW ─── */}
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
          <VuiBox display="flex" alignItems="center" gap={2}>
            <VuiBox sx={iconBox(CYAN)}><IoSettingsSharp size={22} /></VuiBox>
            <VuiBox>
              <VuiBox display="flex" alignItems="center" gap={1}>
                <VuiTypography variant="h4" color="white" fontWeight="bold">Engine Settings</VuiTypography>
                {isDirty && (
                  <Chip label="UNSAVED" size="small" sx={{
                    bgcolor: `${ORANGE}25`, color: ORANGE, border: `1px solid ${ORANGE}50`,
                    fontWeight: 700, fontSize: 10, height: 20,
                    animation: "pulse 2s infinite",
                    "@keyframes pulse": { "0%,100%": { opacity: 1 }, "50%": { opacity: 0.5 } },
                  }} />
                )}
              </VuiBox>
              <VuiBox display="flex" alignItems="center" gap={1}>
                <VuiTypography variant="caption" color="text">Full configuration hub — strategies, risk, keys, alerts, bots & more</VuiTypography>
                {lastSaved && (
                  <VuiTypography variant="caption" sx={{ color: "#a0aec060", fontSize: 10 }}>
                    &nbsp;| Last saved: {lastSaved.toLocaleTimeString()}
                  </VuiTypography>
                )}
              </VuiBox>
            </VuiBox>
          </VuiBox>

          <VuiBox display="flex" gap={1} alignItems="center" flexWrap="wrap">
            <Chip label={systemStatus} size="small" sx={{
              bgcolor: systemStatus === "ACTIVE" ? `${GREEN}25` : `${RED}25`,
              color: systemStatus === "ACTIVE" ? GREEN : RED,
              border: `1px solid ${systemStatus === "ACTIVE" ? GREEN : RED}50`,
              fontWeight: 700, fontSize: 11,
            }} />
            <Tooltip title="Export Config"><span>
              <VuiButton variant="outlined" color="white" size="small" onClick={exportConfig} sx={{ minWidth: 36, p: 0.7 }}>
                <IoDownload size={16} />
              </VuiButton>
            </span></Tooltip>
            <Tooltip title="Import Config"><span>
              <VuiButton variant="outlined" color="white" size="small" onClick={() => fileInputRef.current?.click()} sx={{ minWidth: 36, p: 0.7 }}>
                <IoCloudUpload size={16} />
              </VuiButton>
            </span></Tooltip>
            <input ref={fileInputRef} type="file" accept=".json" hidden onChange={importConfig} />
            <Tooltip title="Reset to Defaults"><span>
              <VuiButton variant="outlined" color="error" size="small" onClick={resetConfig} sx={{ minWidth: 36, p: 0.7 }}>
                <IoReload size={16} />
              </VuiButton>
            </span></Tooltip>
            <VuiButton variant="contained" color="info" onClick={saveConfig} disabled={saving} sx={{ minWidth: 130 }}>
              {saving ? <CircularProgress size={16} sx={{ color: "#fff" }} /> : <><IoSave size={14} />&nbsp;Save</>}
            </VuiButton>
          </VuiBox>
        </VuiBox>

        {/* ─── TABS ─── */}
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto"
          sx={{
            mb: 3,
            bgcolor: "transparent",
            background: "linear-gradient(127.09deg, rgba(6,11,40,0.94) 19.41%, rgba(10,14,35,0.49) 76.65%)",
            backdropFilter: "blur(120px)",
            borderRadius: "16px",
            border: "1px solid rgba(255,255,255,0.08)",
            px: 1,
            "& .MuiTab-root": { color: "#a0aec0", textTransform: "none", fontWeight: 600, fontSize: 13, minHeight: 48, gap: 0.6, transition: "all 0.2s" },
            "& .MuiTab-root:hover": { color: "#fff", bgcolor: "rgba(255,255,255,0.04)" },
            "& .Mui-selected": { color: "#fff !important" },
            "& .MuiTabs-indicator": { background: `linear-gradient(90deg, ${CYAN}, ${TEAL})`, height: 3, borderRadius: 2 },
            "& .MuiTabs-scrollButtons": { color: "#a0aec0", "&.Mui-disabled": { opacity: 0.2 } },
          }}>
          {tabDefs.map((t, i) => (
            <Tab key={i} icon={t.icon} iconPosition="start"
              label={t.badge != null && t.badge > 0
                ? <Badge badgeContent={t.badge} color="info" sx={{ "& .MuiBadge-badge": { fontSize: 10, minWidth: 16, height: 16 } }}>{t.label}</Badge>
                : t.label}
            />
          ))}
        </Tabs>

        {/* ═══════════════════════════
           TAB 0 — STRATEGY
           ═══════════════════════════ */}
        {tab === 0 && (
          <Grid container spacing={3}>
            {/* Strategy Logic Engines — all 11 */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(PURPLE)}><IoRocket size={18} /></VuiBox>
                    <VuiBox>
                      <VuiTypography variant="h5" color="white" fontWeight="bold">Strategy Logic Engines</VuiTypography>
                      <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>
                        {enabledStrategies}/{totalStrategies} active
                      </VuiTypography>
                    </VuiBox>
                  </VuiBox>
                  <VuiBox display="flex" gap={1}>
                    <VuiButton variant="outlined" color="success" size="small"
                      onClick={() => { ALL_STRATEGIES.forEach((s) => upd("strategy", "styles", s.key, true)); }}>
                      Enable All
                    </VuiButton>
                    <VuiButton variant="outlined" color="error" size="small"
                      onClick={() => { ALL_STRATEGIES.forEach((s) => upd("strategy", "styles", s.key, false)); }}>
                      Disable All
                    </VuiButton>
                  </VuiBox>
                </VuiBox>
                <Grid container spacing={2}>
                  {ALL_STRATEGIES.map((item) => (
                    <Grid item xs={12} sm={6} lg={4} key={item.key}>
                      <VuiBox sx={accentCard(item.color)}>
                        <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                          <VuiBox>
                            <VuiTypography variant="button" color="white" fontWeight="bold">{item.label}</VuiTypography>
                            <VuiTypography variant="caption" sx={{ color: "#a0aec0", display: "block" }}>{item.desc}</VuiTypography>
                          </VuiBox>
                          <Switch checked={!!config.strategy?.styles?.[item.key]}
                            onChange={(e) => upd("strategy", "styles", item.key, e.target.checked)}
                            sx={{ "& .MuiSwitch-thumb": { bgcolor: config.strategy?.styles?.[item.key] ? item.color : undefined } }} />
                        </VuiBox>
                      </VuiBox>
                    </Grid>
                  ))}
                </Grid>
              </VuiBox>
            </Grid>

            {/* Confluence Threshold + Timeframe */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={1}>
                  <VuiBox sx={miniIconBox(TEAL)}><IoSpeedometer size={16} /></VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Confluence Threshold</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Minimum score (0-100) to trigger a trade</VuiTypography>
                  </VuiBox>
                </VuiBox>
                <Slider value={config.strategy?.confluence_threshold ?? 75}
                  onChange={(_, v) => upd("strategy", "confluence_threshold", null, v)}
                  min={10} max={100} step={5}
                  marks={[{ value: 10, label: "10" }, { value: 50, label: "50" }, { value: 75, label: "75" }, { value: 100, label: "100" }]}
                  sx={{ color: TEAL, mt: 1, "& .MuiSlider-markLabel": { color: "#a0aec0" } }} />
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={1.5}>
                  <VuiBox sx={miniIconBox(CYAN)}><IoTime size={16} /></VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Default Timeframe</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Chart timeframe for analysis</VuiTypography>
                  </VuiBox>
                </VuiBox>
                <VuiBox display="flex" gap={1} flexWrap="wrap">
                  {["1m", "5m", "15m", "1h", "4h", "1d"].map((tf) => (
                    <Chip key={tf} label={tf} onClick={() => upd("strategy", "timeframe", null, tf)}
                      sx={{
                        cursor: "pointer", fontWeight: 700, color: "#fff", px: 1.5,
                        bgcolor: config.strategy?.timeframe === tf ? `${CYAN}30` : "rgba(255,255,255,0.06)",
                        border: `1px solid ${config.strategy?.timeframe === tf ? CYAN : "rgba(255,255,255,0.1)"}`,
                        "&:hover": { bgcolor: `${CYAN}45` },
                      }} />
                  ))}
                </VuiBox>
              </VuiBox>
            </Grid>

            {/* Strategy Weights */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={1}>
                  <VuiBox sx={miniIconBox(GOLD)}><IoSwapHorizontal size={16} /></VuiBox>
                  <VuiTypography variant="h5" color="white" fontWeight="bold">Strategy Weight Tuning</VuiTypography>
                </VuiBox>
                <VuiTypography variant="caption" sx={{ color: "#a0aec0", mb: 1.5, display: "block" }}>Adjust importance of each factor (0.0 - 5.0)</VuiTypography>
                <Grid container spacing={2}>
                  {Object.keys(config.strategy?.weights || {}).map((wKey) => (
                    <Grid item xs={6} sm={4} md={3} key={wKey}>
                      <VuiBox sx={accentCard(TEAL)}>
                        <VuiTypography variant="caption" color="white" fontWeight="bold" sx={{ display: "block", mb: 0.5 }}>
                          {wKey.replace("WEIGHT_", "").replace(/_/g, " ")}
                        </VuiTypography>
                        <VuiInput type="number" inputProps={{ step: 0.1, min: 0, max: 5 }}
                          value={config.strategy.weights[wKey] ?? 1}
                          onChange={(e) => upd("strategy", "weights", wKey, clamp(parseFloat(e.target.value) || 0, 0, 5))} />
                      </VuiBox>
                    </Grid>
                  ))}
                  {Object.keys(config.strategy?.weights || {}).length === 0 && (
                    <Grid item xs={12}>
                      <VuiTypography variant="body2" sx={{ color: "#a0aec0", textAlign: "center", py: 3 }}>
                        No weights yet. Enable strategies above and save to populate.
                      </VuiTypography>
                    </Grid>
                  )}
                </Grid>
              </VuiBox>
            </Grid>

            {/* Price Filter + Custom Asset List */}
            <Grid item xs={12} md={4}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="h6" color="white" fontWeight="bold" mb={1}>Price Filter</VuiTypography>
                <VuiBox mb={1.5}>
                  <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Min Price ($)</VuiTypography>
                  <VuiInput type="number" value={config.strategy?.min_price ?? 0}
                    onChange={(e) => upd("strategy", "min_price", null, Math.max(0, parseFloat(e.target.value) || 0))} />
                </VuiBox>
                <VuiBox>
                  <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Max Price ($)</VuiTypography>
                  <VuiInput type="number" value={config.strategy?.max_price ?? 100000}
                    onChange={(e) => upd("strategy", "max_price", null, Math.max(0, parseFloat(e.target.value) || 0))} />
                </VuiBox>
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={8}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={1}>
                  <VuiBox sx={miniIconBox(PINK)}><IoSearch size={16} /></VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Custom Asset List</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Comma-separated. Leave empty for auto-scan.</VuiTypography>
                  </VuiBox>
                </VuiBox>
                <VuiInput multiline rows={3}
                  value={config.strategy?.assets?.join(", ") || ""}
                  onChange={(e) => upd("strategy", "assets", null, e.target.value.split(",").map((s) => s.trim()).filter(Boolean))}
                  placeholder="BTC/USDT, ETH/USDT, AAPL, XAUUSD..." />
              </VuiBox>
            </Grid>
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 1 — RISK MANAGEMENT
           ═══════════════════════════ */}
        {tab === 1 && (
          <Grid container spacing={3}>
            {/* Risk Score Gauge */}
            <Grid item xs={12} md={4}>
              <VuiBox sx={{ ...glassCard, textAlign: "center" }}>
                <VuiTypography variant="h6" color="white" mb={2}>Risk Profile</VuiTypography>
                <VuiBox sx={{ position: "relative", display: "inline-flex" }}>
                  <CircularProgress variant="determinate" value={riskScore} size={120} thickness={6}
                    sx={{ color: riskColor, "& .MuiCircularProgress-circle": { strokeLinecap: "round" } }} />
                  <VuiBox sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                    <VuiTypography variant="h3" sx={{ color: riskColor, fontWeight: 800 }}>{riskScore}</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0", fontSize: 10 }}>/100</VuiTypography>
                  </VuiBox>
                </VuiBox>
                <VuiTypography variant="button" sx={{ color: riskColor, mt: 1, display: "block", fontWeight: 700 }}>{riskLabel}</VuiTypography>
              </VuiBox>
            </Grid>

            {/* Risk Presets */}
            <Grid item xs={12} md={8}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="h6" color="white" mb={2}>Quick Presets</VuiTypography>
                <Grid container spacing={2}>
                  {Object.entries(RISK_PRESETS).map(([name, preset]) => {
                    const c = name === "Conservative" ? GREEN : name === "Moderate" ? GOLD : RED;
                    return (
                      <Grid item xs={12} sm={4} key={name}>
                        <VuiBox sx={{ ...accentCard(c), cursor: "pointer", textAlign: "center", transition: "all 0.2s", "&:hover": { transform: "translateY(-2px)", border: `1px solid ${c}` } }}
                          onClick={() => setConfig((p) => ({ ...p, risk: { ...p.risk, ...preset } }))}>
                          <VuiTypography variant="button" sx={{ color: c, fontWeight: 800 }}>{name}</VuiTypography>
                          <VuiTypography variant="caption" sx={{ color: "#a0aec0", display: "block", mt: 0.5 }}>
                            {preset.risk_per_trade}% risk · ${preset.max_daily_loss} max loss
                          </VuiTypography>
                          <VuiTypography variant="caption" sx={{ color: "#a0aec070", display: "block" }}>
                            {preset.max_open_positions} positions · {preset.cooldown_minutes}min cooldown
                          </VuiTypography>
                        </VuiBox>
                      </Grid>
                    );
                  })}
                </Grid>
              </VuiBox>
            </Grid>

            {/* Core Risk Fields */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(RED)}><IoShieldCheckmark size={18} /></VuiBox>
                  <VuiTypography variant="h5" color="white" fontWeight="bold">Risk Parameters</VuiTypography>
                </VuiBox>
                <Grid container spacing={2}>
                  {[
                    { key: "risk_per_trade", label: "Risk/Trade (%)", def: 1, min: 0.1, max: 25, step: 0.1, color: CYAN, tip: "Max % of account risked per position" },
                    { key: "max_daily_loss", label: "Max Daily Loss ($)", def: 100, min: 1, max: 100000, step: 1, color: RED, tip: "Stop trading if daily loss exceeds this" },
                    { key: "stop_loss_pct", label: "Stop Loss (%)", def: 1, min: 0.1, max: 50, step: 0.1, color: ORANGE, tip: "Default SL distance", pctConvert: true },
                    { key: "take_profit_pct", label: "Take Profit (%)", def: 2, min: 0.1, max: 100, step: 0.1, color: GREEN, tip: "Default TP distance", pctConvert: true },
                    { key: "max_drawdown", label: "Max Drawdown (%)", def: 10, min: 1, max: 50, step: 1, color: PINK, tip: "Halt if drawdown exceeds this" },
                    { key: "max_open_positions", label: "Max Open Positions", def: 5, min: 1, max: 50, step: 1, color: PURPLE, tip: "Max simultaneous positions" },
                    { key: "max_consecutive_losses", label: "Max Consec. Losses", def: 3, min: 1, max: 20, step: 1, color: GOLD, tip: "Cooldown after this many losses" },
                    { key: "cooldown_minutes", label: "Cooldown (min)", def: 30, min: 0, max: 1440, step: 5, color: TEAL, tip: "Wait time after loss streak" },
                  ].map((f) => {
                    const raw = config.risk?.[f.key] ?? (f.pctConvert ? f.def / 100 : f.def);
                    const display = f.pctConvert ? (raw * 100) : raw;
                    return (
                      <Grid item xs={6} sm={4} md={3} key={f.key}>
                        <VuiBox sx={accentCard(f.color)}>
                          <VuiBox display="flex" alignItems="center" gap={0.5} mb={0.5}>
                            <VuiTypography variant="caption" color="white" fontWeight="bold">{f.label}</VuiTypography>
                            <Tooltip title={f.tip} arrow><IoHelpCircle size={12} color="#a0aec0" /></Tooltip>
                          </VuiBox>
                          <VuiInput type="number" inputProps={{ step: f.step, min: f.min, max: f.max }}
                            value={Number(display.toFixed(2))}
                            onChange={(e) => {
                              let v = clamp(parseFloat(e.target.value) || 0, f.min, f.max);
                              upd("risk", f.key, null, f.pctConvert ? v / 100 : v);
                            }} />
                        </VuiBox>
                      </Grid>
                    );
                  })}
                  {/* Trailing Stop Toggle */}
                  <Grid item xs={6} sm={4} md={3}>
                    <VuiBox sx={accentCard(LIME)}>
                      <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                        <VuiBox>
                          <VuiTypography variant="caption" color="white" fontWeight="bold">Trailing Stop</VuiTypography>
                          <VuiTypography variant="caption" sx={{ color: "#a0aec0", display: "block", fontSize: 10 }}>Auto-adjust SL as price moves</VuiTypography>
                        </VuiBox>
                        <Switch checked={!!config.risk?.trailing_stop} onChange={(e) => upd("risk", "trailing_stop", null, e.target.checked)} />
                      </VuiBox>
                    </VuiBox>
                  </Grid>
                  {/* Auto Resume Toggle */}
                  <Grid item xs={6} sm={4} md={3}>
                    <VuiBox sx={accentCard(TEAL)}>
                      <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                        <VuiBox>
                          <VuiTypography variant="caption" color="white" fontWeight="bold">Auto Resume</VuiTypography>
                          <VuiTypography variant="caption" sx={{ color: "#a0aec0", display: "block", fontSize: 10 }}>Resume after cooldown expires</VuiTypography>
                        </VuiBox>
                        <Switch checked={!!config.risk?.auto_resume} onChange={(e) => upd("risk", "auto_resume", null, e.target.checked)} />
                      </VuiBox>
                    </VuiBox>
                  </Grid>
                </Grid>
              </VuiBox>
            </Grid>

            {/* Position Sizing & Allocation */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(PURPLE)}><IoWallet size={18} /></VuiBox>
                  <VuiTypography variant="h5" color="white" fontWeight="bold">Position Sizing & Allocation</VuiTypography>
                </VuiBox>
                <Grid container spacing={2}>
                  {[
                    { key: "initial_capital", label: "Initial Capital ($)", def: 10000, min: 100, max: 10_000_000, step: 100, color: GOLD, tip: "Account starting capital" },
                    { key: "max_position_size", label: "Max Position Size ($)", def: 1000, min: 10, max: 1_000_000, step: 10, color: CYAN, tip: "Max dollars per position" },
                    { key: "min_position_size", label: "Min Position Size ($)", def: 100, min: 1, max: 100_000, step: 1, color: TEAL, tip: "Minimum dollar amount per trade" },
                    { key: "max_position_percent", label: "Max Position (%)", def: 10, min: 1, max: 100, step: 1, color: PURPLE, tip: "Max position as % of account" },
                    { key: "max_per_asset", label: "Max Per Asset (%)", def: 20, min: 1, max: 100, step: 1, color: ORANGE, tip: "Max % allocation per single asset" },
                    { key: "max_per_sector", label: "Max Per Sector (%)", def: 40, min: 5, max: 100, step: 5, color: PINK, tip: "Max % allocation per sector" },
                    { key: "max_correlated_positions", label: "Max Correlated Pos.", def: 3, min: 1, max: 20, step: 1, color: RED, tip: "Max positions with high correlation" },
                    { key: "correlation_threshold", label: "Correlation Threshold", def: 0.85, min: 0.1, max: 1, step: 0.05, color: LIME, tip: "Threshold to consider assets correlated" },
                    { key: "max_daily_loss_percent", label: "Daily Loss Limit (%)", def: 5, min: 0.5, max: 50, step: 0.5, color: RED, tip: "Max daily loss as % of account" },
                  ].map((f) => (
                    <Grid item xs={6} sm={4} md={3} key={f.key}>
                      <VuiBox sx={accentCard(f.color)}>
                        <VuiBox display="flex" alignItems="center" gap={0.5} mb={0.5}>
                          <VuiTypography variant="caption" color="white" fontWeight="bold">{f.label}</VuiTypography>
                          <Tooltip title={f.tip} arrow><IoHelpCircle size={12} color="#a0aec0" /></Tooltip>
                        </VuiBox>
                        <VuiInput type="number" inputProps={{ step: f.step, min: f.min, max: f.max }}
                          value={config.risk?.[f.key] ?? f.def}
                          onChange={(e) => upd("risk", f.key, null, clamp(parseFloat(e.target.value) || 0, f.min, f.max))} />
                      </VuiBox>
                    </Grid>
                  ))}
                  {/* Sizing Method */}
                  <Grid item xs={6} sm={4} md={3}>
                    <VuiBox sx={accentCard(CYAN)}>
                      <VuiBox display="flex" alignItems="center" gap={0.5} mb={0.5}>
                        <VuiTypography variant="caption" color="white" fontWeight="bold">Sizing Method</VuiTypography>
                        <Tooltip title="How position sizes are calculated" arrow><IoHelpCircle size={12} color="#a0aec0" /></Tooltip>
                      </VuiBox>
                      <VuiBox display="flex" gap={0.5} flexWrap="wrap">
                        {["fixed_dollar", "risk_percent", "kelly", "volatility"].map((m) => (
                          <Chip key={m} label={m.replace("_", " ")} size="small"
                            onClick={() => upd("risk", "sizing_method", null, m)}
                            sx={{
                              cursor: "pointer", fontWeight: 700, fontSize: 10, color: "#fff",
                              bgcolor: config.risk?.sizing_method === m ? `${CYAN}30` : "rgba(255,255,255,0.06)",
                              border: `1px solid ${config.risk?.sizing_method === m ? CYAN : "rgba(255,255,255,0.1)"}`,
                            }} />
                        ))}
                      </VuiBox>
                    </VuiBox>
                  </Grid>
                </Grid>
              </VuiBox>
            </Grid>

            {/* Restricted Assets */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={1}>
                  <VuiBox sx={miniIconBox(RED)}><IoClose size={16} /></VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Restricted Assets (Blacklist)</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Comma-separated list of assets the bot must NEVER trade.</VuiTypography>
                  </VuiBox>
                </VuiBox>
                <VuiInput placeholder="LUNA, FTT, UST..."
                  value={restrictedInput}
                  onChange={(e) => {
                    setRestrictedInput(e.target.value);
                    upd("risk", "restricted_assets", null, e.target.value.split(",").map((s) => s.trim()).filter(Boolean));
                  }} />
                {(config.risk?.restricted_assets || []).length > 0 && (
                  <VuiBox display="flex" gap={0.5} mt={1} flexWrap="wrap">
                    {config.risk.restricted_assets.map((a) => (
                      <Chip key={a} label={a} size="small" onDelete={() => {
                        const updated = config.risk.restricted_assets.filter((x) => x !== a);
                        upd("risk", "restricted_assets", null, updated);
                        setRestrictedInput(updated.join(", "));
                      }} sx={{ bgcolor: `${RED}20`, color: RED, fontWeight: 700, fontSize: 10, "& .MuiChip-deleteIcon": { color: RED } }} />
                    ))}
                  </VuiBox>
                )}
              </VuiBox>
            </Grid>

            {/* Extra risk params from config */}
            {(() => {
              const knownKeys = ["risk_per_trade", "max_daily_loss", "stop_loss_pct", "take_profit_pct", "max_drawdown", "max_open_positions", "max_consecutive_losses", "cooldown_minutes", "trailing_stop", "auto_resume", "initial_capital", "max_position_size", "min_position_size", "max_position_percent", "max_per_asset", "max_per_sector", "max_correlated_positions", "correlation_threshold", "max_daily_loss_percent", "sizing_method", "restricted_assets"];
              const extra = Object.entries(config.risk || {}).filter(([k]) => !knownKeys.includes(k));
              return extra.length > 0 ? (
                <Grid item xs={12}>
                  <VuiBox sx={glassCard}>
                    <VuiTypography variant="h6" color="white" fontWeight="bold" mb={1}>Additional Risk Parameters</VuiTypography>
                    <Grid container spacing={2}>
                      {extra.map(([k, v]) => (
                        <Grid item xs={6} sm={4} md={3} key={k}>
                          <VuiBox sx={accentCard(TEAL)}>
                            <VuiTypography variant="caption" color="white" fontWeight="bold" display="block" mb={0.5}>
                              {k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                            </VuiTypography>
                            {typeof v === "boolean"
                              ? <Switch checked={v} onChange={(e) => upd("risk", k, null, e.target.checked)} />
                              : <VuiInput type="number" value={v} onChange={(e) => upd("risk", k, null, parseFloat(e.target.value) || 0)} />}
                          </VuiBox>
                        </Grid>
                      ))}
                    </Grid>
                  </VuiBox>
                </Grid>
              ) : null;
            })()}
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 2 — SCANNER & DATA
           ═══════════════════════════ */}
        {tab === 2 && (
          <Grid container spacing={3}>
            {/* Scanner toggles */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(TEAL)}><IoSearch size={18} /></VuiBox>
                    <VuiTypography variant="h5" color="white" fontWeight="bold">Market Scanner</VuiTypography>
                  </VuiBox>
                  <VuiButton variant="outlined" color="info" size="small" onClick={fetchDsHealth} disabled={healthLoading}>
                    {healthLoading ? <CircularProgress size={14} sx={{ color: CYAN }} /> : <IoRefresh size={14} />}&nbsp;Check Health
                  </VuiButton>
                </VuiBox>
                <Grid container spacing={2}>
                  {[
                    { key: "enabled", label: "Enable Scanner", desc: "Auto-scan markets", color: GREEN },
                    { key: "use_multi_source", label: "Multi-Source Mode", desc: "Multiple APIs with fallback", color: CYAN },
                    { key: "fallback_on_error", label: "Auto Fallback", desc: "Switch source on errors", color: ORANGE },
                  ].map((s) => (
                    <Grid item xs={12} md={4} key={s.key}>
                      <VuiBox sx={accentCard(s.color)}>
                        <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                          <VuiBox>
                            <VuiTypography variant="button" color="white" fontWeight="bold">{s.label}</VuiTypography>
                            <VuiTypography variant="caption" sx={{ color: "#a0aec0", display: "block" }}>{s.desc}</VuiTypography>
                          </VuiBox>
                          <Switch checked={config.scanner?.[s.key] ?? true} onChange={(e) => upd("scanner", s.key, null, e.target.checked)} />
                        </VuiBox>
                      </VuiBox>
                    </Grid>
                  ))}
                </Grid>
              </VuiBox>
            </Grid>

            {/* Sliders */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="h6" color="white" mb={1}>
                  Top Coins: <b style={{ color: CYAN }}>{config.scanner?.top_coins_limit || 100}</b>
                </VuiTypography>
                <Slider value={config.scanner?.top_coins_limit || 100} onChange={(_, v) => upd("scanner", "top_coins_limit", null, v)}
                  min={20} max={200} step={10}
                  marks={[{ value: 20, label: "20" }, { value: 100, label: "100" }, { value: 200, label: "200" }]}
                  sx={{ color: CYAN, "& .MuiSlider-markLabel": { color: "#a0aec0" } }} />
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="h6" color="white" mb={1}>
                  Scan Interval: <b style={{ color: CYAN }}>{config.scanner?.scan_interval_minutes || 5} min</b>
                </VuiTypography>
                <Slider value={config.scanner?.scan_interval_minutes || 5} onChange={(_, v) => upd("scanner", "scan_interval_minutes", null, v)}
                  min={1} max={60} step={1}
                  marks={[{ value: 1, label: "1m" }, { value: 5, label: "5m" }, { value: 15, label: "15m" }, { value: 60, label: "1h" }]}
                  sx={{ color: CYAN, "& .MuiSlider-markLabel": { color: "#a0aec0" } }} />
              </VuiBox>
            </Grid>

            {/* Numeric fields */}
            <Grid item xs={12} md={3}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="button" color="white" fontWeight="bold">Min Market Cap ($)</VuiTypography>
                <VuiInput type="number" value={config.scanner?.min_market_cap || 10_000_000}
                  onChange={(e) => upd("scanner", "min_market_cap", null, Math.max(0, parseInt(e.target.value) || 0))} sx={{ mt: 1 }} />
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={3}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="button" color="white" fontWeight="bold">Min 24h Volume ($)</VuiTypography>
                <VuiInput type="number" value={config.scanner?.min_volume_24h || 1_000_000}
                  onChange={(e) => upd("scanner", "min_volume_24h", null, Math.max(0, parseInt(e.target.value) || 0))} sx={{ mt: 1 }} />
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={2}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="button" color="white" fontWeight="bold">Cache (min)</VuiTypography>
                <VuiInput type="number" value={config.data_sources?.cache_ttl_minutes || 15}
                  onChange={(e) => upd("data_sources", "cache_ttl_minutes", null, clamp(parseInt(e.target.value) || 1, 1, 1440))} sx={{ mt: 1 }} />
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={2}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="button" color="white" fontWeight="bold">Retries</VuiTypography>
                <VuiInput type="number" value={config.data_sources?.retry_attempts || 3}
                  onChange={(e) => upd("data_sources", "retry_attempts", null, clamp(parseInt(e.target.value) || 1, 1, 10))} sx={{ mt: 1 }} />
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={2}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="button" color="white" fontWeight="bold">Retry Delay (s)</VuiTypography>
                <VuiInput type="number" value={config.data_sources?.retry_delay_seconds || 5}
                  onChange={(e) => upd("data_sources", "retry_delay_seconds", null, clamp(parseInt(e.target.value) || 1, 1, 120))} sx={{ mt: 1 }} />
              </VuiBox>
            </Grid>

            {/* Asset Types + News APIs */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="h6" color="white" mb={1.5}>Asset Types to Scan</VuiTypography>
                <VuiBox display="flex" gap={2} flexWrap="wrap">
                  {[
                    { key: "include_crypto", label: "Crypto", color: GOLD },
                    { key: "include_forex", label: "Forex", color: CYAN },
                    { key: "include_stocks", label: "Stocks", color: GREEN },
                  ].map((a) => (
                    <Chip key={a.key} label={a.label} onClick={() => upd("scanner", a.key, null, !config.scanner?.[a.key])}
                      sx={{
                        cursor: "pointer", fontWeight: 700, color: "#fff", px: 1,
                        bgcolor: config.scanner?.[a.key] ? `${a.color}30` : "rgba(255,255,255,0.06)",
                        border: `1px solid ${config.scanner?.[a.key] ? a.color : "rgba(255,255,255,0.1)"}`,
                        "&:hover": { bgcolor: `${a.color}45` },
                      }} />
                  ))}
                </VuiBox>
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="h6" color="white" mb={1.5}>News API Sources</VuiTypography>
                <VuiBox display="flex" gap={1} flexWrap="wrap">
                  {["cryptopanic", "newsapi", "finnhub", "reuters", "bloomberg"].map((src) => {
                    const active = (config.data_sources?.news_apis || []).includes(src);
                    return (
                      <Chip key={src} label={src} onClick={() => {
                        const cur = config.data_sources?.news_apis || [];
                        upd("data_sources", "news_apis", null, active ? cur.filter((s) => s !== src) : [...cur, src]);
                      }} sx={{
                        cursor: "pointer", fontWeight: 700, color: "#fff", px: 1,
                        bgcolor: active ? `${TEAL}30` : "rgba(255,255,255,0.06)",
                        border: `1px solid ${active ? TEAL : "rgba(255,255,255,0.1)"}`,
                        "&:hover": { bgcolor: `${TEAL}45` },
                      }} />
                    );
                  })}
                </VuiBox>
              </VuiBox>
            </Grid>

            {/* Exchange Priority */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(PURPLE)}><IoSwapHorizontal size={18} /></VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Exchange Priority Order</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Higher = tried first. Use arrows to reorder.</VuiTypography>
                  </VuiBox>
                </VuiBox>
                <VuiBox display="flex" flexDirection="column" gap={1}>
                  {(config.data_sources?.exchange_priority || []).map((ex, idx) => (
                    <VuiBox key={ex} display="flex" alignItems="center" gap={1.5}
                      sx={{ ...accentCard(idx === 0 ? GOLD : TEAL), py: 1.2, px: 2 }}>
                      <VuiTypography variant="caption" sx={{ color: idx === 0 ? GOLD : "#a0aec0", fontWeight: 800, minWidth: 20 }}>#{idx + 1}</VuiTypography>
                      <VuiTypography variant="button" color="white" fontWeight="bold" sx={{ flex: 1 }}>
                        {ex.charAt(0).toUpperCase() + ex.slice(1)}
                      </VuiTypography>
                      <VuiBox display="flex" gap={0.3}>
                        <VuiButton variant="text" size="small" onClick={() => moveExchange(idx, -1)} disabled={idx === 0}
                          sx={{ minWidth: 28, p: 0.3, color: "#a0aec0" }}><IoArrowUp size={14} /></VuiButton>
                        <VuiButton variant="text" size="small" onClick={() => moveExchange(idx, 1)}
                          disabled={idx === (config.data_sources?.exchange_priority || []).length - 1}
                          sx={{ minWidth: 28, p: 0.3, color: "#a0aec0" }}><IoArrowDown size={14} /></VuiButton>
                      </VuiBox>
                    </VuiBox>
                  ))}
                </VuiBox>
              </VuiBox>
            </Grid>

            {/* Data Source Health */}
            {Object.keys(dsHealth).length > 0 && (
              <Grid item xs={12}>
                <VuiBox sx={{ ...glassCard, border: `1px solid ${CYAN}30` }}>
                  <VuiTypography variant="h6" color="white" mb={1.5}>Data Source Health</VuiTypography>
                  <Grid container spacing={1}>
                    {Object.entries(dsHealth).map(([src, ok]) => (
                      <Grid item xs={6} sm={4} md={3} key={src}>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                          {ok ? <IoCheckmarkCircle color={GREEN} size={18} /> : <IoCloseCircle color={RED} size={18} />}
                          <VuiTypography variant="caption" sx={{ color: ok ? GREEN : RED }}>{src}</VuiTypography>
                        </VuiBox>
                      </Grid>
                    ))}
                  </Grid>
                </VuiBox>
              </Grid>
            )}
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 3 — API KEYS & EXCHANGES
           ═══════════════════════════ */}
        {tab === 3 && (
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(GOLD)}><IoKeySharp size={18} /></VuiBox>
                    <VuiTypography variant="h5" color="white" fontWeight="bold">API Key Manager</VuiTypography>
                  </VuiBox>
                  <VuiBox display="flex" gap={1}>
                    {apiKeys.length > 0 && (
                      <VuiButton variant="outlined" color="success" size="small" onClick={testAllKeys} disabled={testingAll}>
                        {testingAll ? <CircularProgress size={14} sx={{ color: GREEN }} /> : <IoFlash size={14} />}&nbsp;Test All
                      </VuiButton>
                    )}
                    <VuiButton variant="outlined" color="info" size="small" onClick={fetchApiKeys} disabled={loadingKeys}>
                      <IoRefresh size={14} />&nbsp;Refresh
                    </VuiButton>
                    <VuiButton variant="contained" color="info" size="small" onClick={() => setAddKeyOpen(true)}>
                      <IoAdd size={14} />&nbsp;Add Key
                    </VuiButton>
                  </VuiBox>
                </VuiBox>
                {(loadingKeys || testingAll) && <LinearProgress sx={{ mb: 2, bgcolor: "rgba(255,255,255,0.05)", "& .MuiLinearProgress-bar": { bgcolor: CYAN } }} />}
                {apiKeys.length === 0 ? (
                  <VuiBox textAlign="center" py={4}>
                    <IoKeySharp size={40} color="#a0aec0" style={{ opacity: 0.3 }} />
                    <VuiTypography variant="body2" sx={{ color: "#a0aec0", mt: 1 }}>No API keys configured. Add one to connect to exchanges.</VuiTypography>
                  </VuiBox>
                ) : (
                  <Grid container spacing={2}>
                    {apiKeys.map((k) => {
                      const sc = k.status === "connected" ? GREEN : k.status === "error" ? RED : ORANGE;
                      return (
                        <Grid item xs={12} md={6} key={k.id}>
                          <VuiBox sx={accentCard(sc)}>
                            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                              <VuiBox>
                                <VuiTypography variant="button" color="white" fontWeight="bold">
                                  {k.exchange_name || k.exchange} {k.label && `— ${k.label}`}
                                </VuiTypography>
                                <VuiBox display="flex" alignItems="center" gap={0.5} mt={0.3}>
                                  <Chip label={k.status || "pending"} size="small" sx={{ bgcolor: `${sc}25`, color: sc, fontWeight: 700, fontSize: 10, height: 20 }} />
                                  {k.balance != null && <VuiTypography variant="caption" sx={{ color: GREEN }}>&nbsp;${k.balance}</VuiTypography>}
                                  {k.created_at && (
                                    <VuiTypography variant="caption" sx={{ color: "#a0aec060", fontSize: 9, ml: 1 }}>
                                      Added {new Date(k.created_at).toLocaleDateString()}
                                    </VuiTypography>
                                  )}
                                </VuiBox>
                              </VuiBox>
                              <VuiBox display="flex" gap={0.5}>
                                <Tooltip title="Test Connection"><span>
                                  <VuiButton variant="outlined" color="info" size="small" onClick={() => testApiKey(k.id)} disabled={testingKey === k.id} sx={{ minWidth: 36, p: 0.5 }}>
                                    {testingKey === k.id ? <CircularProgress size={14} sx={{ color: CYAN }} /> : <IoFlash size={14} />}
                                  </VuiButton>
                                </span></Tooltip>
                                <Tooltip title="Delete"><span>
                                  <VuiButton variant="outlined" color="error" size="small" onClick={() => confirmDeleteKey(k.id, k.label || k.exchange_name)} sx={{ minWidth: 36, p: 0.5 }}>
                                    <IoTrash size={14} />
                                  </VuiButton>
                                </span></Tooltip>
                              </VuiBox>
                            </VuiBox>
                            <VuiTypography variant="caption" sx={{ color: "#a0aec0", fontFamily: "monospace" }}>
                              Key: {k.api_key ? `${k.api_key.slice(0, 8)}...` : "N/A"} &nbsp;|&nbsp; Secret: {k.api_secret}
                            </VuiTypography>
                          </VuiBox>
                        </Grid>
                      );
                    })}
                  </Grid>
                )}
              </VuiBox>
            </Grid>

            {/* Direct Exchange Configs */}
            <Grid item xs={12} md={4}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiTypography variant="h6" sx={{ color: GOLD }} fontWeight="bold">BINANCE / BYBIT</VuiTypography>
                  <Switch checked={!!config.exchanges?.binance?.enabled} onChange={(e) => upd("exchanges", "binance", "enabled", e.target.checked)} />
                </VuiBox>
                <VuiInput placeholder="API Key" value={config.exchanges?.binance?.api_key || ""}
                  onChange={(e) => upd("exchanges", "binance", "api_key", e.target.value)} sx={{ mb: 1.5 }} />
                <VuiInput placeholder="API Secret" type="password" value={config.exchanges?.binance?.secret || ""}
                  onChange={(e) => upd("exchanges", "binance", "secret", e.target.value)} />
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={4}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiTypography variant="h6" sx={{ color: TEAL }} fontWeight="bold">KUCOIN</VuiTypography>
                  <Switch checked={!!config.exchanges?.kucoin?.enabled} onChange={(e) => upd("exchanges", "kucoin", "enabled", e.target.checked)} />
                </VuiBox>
                <VuiInput placeholder="API Key" value={config.exchanges?.kucoin?.api_key || ""}
                  onChange={(e) => upd("exchanges", "kucoin", "api_key", e.target.value)} sx={{ mb: 1.5 }} />
                <VuiInput placeholder="API Secret" type="password" value={config.exchanges?.kucoin?.secret || ""}
                  onChange={(e) => upd("exchanges", "kucoin", "secret", e.target.value)} sx={{ mb: 1.5 }} />
                <VuiInput placeholder="Passphrase" type="password" value={config.exchanges?.kucoin?.passphrase || ""}
                  onChange={(e) => upd("exchanges", "kucoin", "passphrase", e.target.value)} />
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={4}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiTypography variant="h6" sx={{ color: CYAN }} fontWeight="bold">METATRADER 5</VuiTypography>
                  <Switch checked={!!config.exchanges?.mt5?.enabled} onChange={(e) => upd("exchanges", "mt5", "enabled", e.target.checked)} />
                </VuiBox>
                <VuiInput placeholder="Login ID" value={config.exchanges?.mt5?.login || ""}
                  onChange={(e) => upd("exchanges", "mt5", "login", e.target.value)} sx={{ mb: 1.5 }} />
                <VuiInput placeholder="Server" value={config.exchanges?.mt5?.server || ""}
                  onChange={(e) => upd("exchanges", "mt5", "server", e.target.value)} sx={{ mb: 1.5 }} />
                <VuiInput placeholder="Password" type="password" value={config.exchanges?.mt5?.password || ""}
                  onChange={(e) => upd("exchanges", "mt5", "password", e.target.value)} />
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiTypography variant="h6" sx={{ color: GREEN }} fontWeight="bold">ALPACA (Stocks)</VuiTypography>
                  <Switch checked={!!config.exchanges?.alpaca?.enabled} onChange={(e) => upd("exchanges", "alpaca", "enabled", e.target.checked)} />
                </VuiBox>
                <VuiInput placeholder="API Key" value={config.exchanges?.alpaca?.api_key || ""}
                  onChange={(e) => upd("exchanges", "alpaca", "api_key", e.target.value)} sx={{ mb: 1.5 }} />
                <VuiInput placeholder="API Secret" type="password" value={config.exchanges?.alpaca?.secret || ""}
                  onChange={(e) => upd("exchanges", "alpaca", "secret", e.target.value)} sx={{ mb: 1.5 }} />
                <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                  <VuiTypography variant="caption" color="white">Paper Trading</VuiTypography>
                  <Switch checked={!!config.exchanges?.alpaca?.paper} onChange={(e) => upd("exchanges", "alpaca", "paper", e.target.checked)} />
                </VuiBox>
              </VuiBox>
            </Grid>
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiTypography variant="h6" sx={{ color: ORANGE }} fontWeight="bold" mb={2}>FINNHUB (Market Data)</VuiTypography>
                <VuiInput placeholder="Finnhub API Key" value={config.exchanges?.finnhub?.api_key || ""}
                  onChange={(e) => upd("exchanges", "finnhub", "api_key", e.target.value)} />
              </VuiBox>
            </Grid>

            {/* Add Key Dialog */}
            <Dialog open={addKeyOpen} onClose={() => setAddKeyOpen(false)} maxWidth="sm" fullWidth
              PaperProps={{ sx: { bgcolor: "#0f1535", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "16px" } }}>
              <DialogTitle sx={{ color: "#fff" }}>Add API Key</DialogTitle>
              <DialogContent>
                <VuiBox display="flex" flexDirection="column" gap={2} mt={1}>
                  <VuiBox>
                    <VuiTypography variant="caption" color="text" mb={0.5} display="block">Exchange</VuiTypography>
                    <VuiBox display="flex" gap={1} flexWrap="wrap">
                      {EXCHANGE_LIST.map((ex) => (
                        <Chip key={ex} label={ex.charAt(0).toUpperCase() + ex.slice(1)}
                          onClick={() => setNewKey((p) => ({ ...p, exchange: ex, exchange_name: ex.charAt(0).toUpperCase() + ex.slice(1) }))}
                          sx={{
                            cursor: "pointer", fontWeight: 700, color: "#fff",
                            bgcolor: newKey.exchange === ex ? `${CYAN}30` : "rgba(255,255,255,0.06)",
                            border: `1px solid ${newKey.exchange === ex ? CYAN : "rgba(255,255,255,0.1)"}`,
                          }} />
                      ))}
                    </VuiBox>
                  </VuiBox>
                  <VuiInput placeholder="Label (optional)" value={newKey.label}
                    onChange={(e) => setNewKey((p) => ({ ...p, label: e.target.value }))} />
                  <VuiInput placeholder="API Key" value={newKey.api_key}
                    onChange={(e) => setNewKey((p) => ({ ...p, api_key: e.target.value }))} />
                  <VuiInput placeholder="API Secret" type="password" value={newKey.api_secret}
                    onChange={(e) => setNewKey((p) => ({ ...p, api_secret: e.target.value }))} />
                  <VuiInput placeholder="Passphrase (if required)" value={newKey.passphrase}
                    onChange={(e) => setNewKey((p) => ({ ...p, passphrase: e.target.value }))} />
                </VuiBox>
              </DialogContent>
              <DialogActions sx={{ p: 2 }}>
                <VuiButton variant="outlined" color="white" onClick={() => setAddKeyOpen(false)}>Cancel</VuiButton>
                <VuiButton variant="contained" color="info" onClick={addApiKey} disabled={!newKey.api_key || !newKey.api_secret}>Add Key</VuiButton>
              </DialogActions>
            </Dialog>
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 4 — TRADING CONTROLS
           ═══════════════════════════ */}
        {tab === 4 && (
          <Grid container spacing={3}>
            {/* Trading Mode */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(tradingMode === "real" ? GREEN : PURPLE)}><IoSwapHorizontal size={18} /></VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h5" color="white" fontWeight="bold">Trading Mode</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Switch between demo and real trading</VuiTypography>
                  </VuiBox>
                </VuiBox>
                <VuiBox sx={{ ...accentCard(tradingMode === "real" ? GREEN : PURPLE), textAlign: "center", py: 4 }}>
                  <VuiTypography variant="h2" sx={{ color: tradingMode === "real" ? GREEN : PURPLE, fontWeight: 800, mb: 1 }}>
                    {tradingMode.toUpperCase()}
                  </VuiTypography>
                  <VuiTypography variant="body2" sx={{ color: "#a0aec0", mb: 3 }}>
                    {tradingMode === "real" ? "Real money is being used. Be cautious." : "Paper trading — no real funds at risk."}
                  </VuiTypography>
                  <VuiButton variant="contained" color={tradingMode === "real" ? "warning" : "success"}
                    onClick={confirmToggleMode} disabled={modeLoading} sx={{ minWidth: 180 }}>
                    {modeLoading ? <CircularProgress size={18} sx={{ color: "#fff" }} /> : `Switch to ${tradingMode === "demo" ? "REAL" : "DEMO"}`}
                  </VuiButton>
                </VuiBox>
                {tradingMode === "real" && (
                  <VuiBox mt={2} display="flex" alignItems="center" gap={1} sx={{ bgcolor: `${ORANGE}15`, borderRadius: "10px", p: 1.5 }}>
                    <IoWarning color={ORANGE} size={18} />
                    <VuiTypography variant="caption" sx={{ color: ORANGE }}>REAL MODE — trades use actual funds.</VuiTypography>
                  </VuiBox>
                )}
              </VuiBox>
            </Grid>

            {/* Kill Switch */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(systemStatus === "ACTIVE" ? GREEN : RED)}>
                    {systemStatus === "ACTIVE" ? <IoPlayCircle size={18} /> : <IoStopCircle size={18} />}
                  </VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h5" color="white" fontWeight="bold">Emergency Kill Switch</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Halt all trading &amp; liquidate positions</VuiTypography>
                  </VuiBox>
                </VuiBox>
                <VuiBox sx={{ ...accentCard(systemStatus === "ACTIVE" ? GREEN : RED), textAlign: "center", py: 4 }}>
                  <VuiTypography variant="h2" sx={{ color: systemStatus === "ACTIVE" ? GREEN : RED, fontWeight: 800, mb: 1 }}>
                    {systemStatus}
                  </VuiTypography>
                  <VuiTypography variant="body2" sx={{ color: "#a0aec0", mb: 3 }}>
                    {systemStatus === "ACTIVE" ? "System is running normally" : "ALL TRADING IS HALTED"}
                  </VuiTypography>
                  {systemStatus === "ACTIVE" ? (
                    <VuiButton variant="contained" color="error" onClick={confirmPanic} disabled={killLoading} sx={{ minWidth: 180 }}>
                      {killLoading ? <CircularProgress size={18} sx={{ color: "#fff" }} /> : <><IoAlert size={16} />&nbsp;ACTIVATE KILL SWITCH</>}
                    </VuiButton>
                  ) : (
                    <VuiButton variant="contained" color="success" onClick={triggerResume} disabled={killLoading} sx={{ minWidth: 180 }}>
                      {killLoading ? <CircularProgress size={18} sx={{ color: "#fff" }} /> : <><IoPlayCircle size={16} />&nbsp;RESUME TRADING</>}
                    </VuiButton>
                  )}
                </VuiBox>
              </VuiBox>
            </Grid>

            {/* Predator Target */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(GOLD)}><IoFlash size={18} /></VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h5" color="white" fontWeight="bold">Predator Mode — Daily Target</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Set the daily profit target for the Wealth Manager</VuiTypography>
                  </VuiBox>
                </VuiBox>
                <Grid container spacing={2} alignItems="flex-end">
                  <Grid item xs={12} sm={4}>
                    <VuiBox sx={accentCard(GOLD)}>
                      <VuiTypography variant="caption" color="white" fontWeight="bold" display="block" mb={0.5}>Target ($)</VuiTypography>
                      <VuiInput type="number" value={predatorTarget}
                        onChange={(e) => setPredatorTarget(clamp(parseFloat(e.target.value) || 0, 1, 1_000_000))}
                        inputProps={{ min: 1, step: 10 }} />
                    </VuiBox>
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <VuiButton variant="contained" color="warning" onClick={async () => {
                      try {
                        await apiPost(ENDPOINTS.SETTINGS.PREDATOR_TARGET, { target: predatorTarget });
                        notify(`Predator target set to $${predatorTarget}`);
                      } catch { notify("Failed to set target", "error"); }
                    }}>Set Target</VuiButton>
                  </Grid>
                </Grid>
              </VuiBox>
            </Grid>
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 5 — NOTIFICATIONS HUB
           ═══════════════════════════ */}
        {tab === 5 && (
          <Grid container spacing={3}>
            {/* Alert Channels */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(CYAN)}><IoNotifications size={18} /></VuiBox>
                    <VuiBox>
                      <VuiTypography variant="h5" color="white" fontWeight="bold">Notification Channels</VuiTypography>
                      <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Get alerts on trades, signals &amp; system events</VuiTypography>
                    </VuiBox>
                  </VuiBox>
                  <VuiBox display="flex" gap={1}>
                    <VuiButton variant="outlined" color="info" size="small" onClick={testAlerts} disabled={alertTesting}>
                      {alertTesting ? <CircularProgress size={14} sx={{ color: CYAN }} /> : <IoSend size={14} />}&nbsp;Test
                    </VuiButton>
                    <VuiButton variant="contained" color="info" size="small" onClick={saveAlertConfig} disabled={alertSaving}>
                      {alertSaving ? <CircularProgress size={14} sx={{ color: "#fff" }} /> : <IoSave size={14} />}&nbsp;Save
                    </VuiButton>
                  </VuiBox>
                </VuiBox>

                <Grid container spacing={3}>
                  {/* Telegram */}
                  <Grid item xs={12} md={6} lg={3}>
                    <VuiBox sx={accentCard(CYAN)}>
                      <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                          <IoSend size={18} color={CYAN} />
                          <VuiTypography variant="button" color="white" fontWeight="bold">Telegram</VuiTypography>
                        </VuiBox>
                        <Switch checked={alertConfig?.telegram_enabled ?? config.notifications?.telegram_enabled ?? false}
                          onChange={(e) => {
                            if (alertConfig) setAlertConfig((p) => ({ ...p, telegram_enabled: e.target.checked }));
                            upd("notifications", "telegram_enabled", null, e.target.checked);
                          }} />
                      </VuiBox>
                      <VuiInput placeholder="Bot Token" type="password"
                        value={alertConfig?.telegram_bot_token ?? config.notifications?.telegram_token ?? ""}
                        onChange={(e) => {
                          if (alertConfig) setAlertConfig((p) => ({ ...p, telegram_bot_token: e.target.value }));
                          upd("notifications", "telegram_token", null, e.target.value);
                        }} sx={{ mb: 1 }} />
                      <VuiInput placeholder="Chat ID"
                        value={alertConfig?.telegram_chat_id ?? config.notifications?.telegram_chat_id ?? ""}
                        onChange={(e) => {
                          if (alertConfig) setAlertConfig((p) => ({ ...p, telegram_chat_id: e.target.value }));
                          upd("notifications", "telegram_chat_id", null, e.target.value);
                        }} />
                    </VuiBox>
                  </Grid>

                  {/* Discord */}
                  <Grid item xs={12} md={6} lg={3}>
                    <VuiBox sx={accentCard(PURPLE)}>
                      <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                          <IoLogoDiscord size={18} color={PURPLE} />
                          <VuiTypography variant="button" color="white" fontWeight="bold">Discord</VuiTypography>
                        </VuiBox>
                        <Switch checked={alertConfig?.discord_enabled ?? false}
                          onChange={(e) => alertConfig && setAlertConfig((p) => ({ ...p, discord_enabled: e.target.checked }))} />
                      </VuiBox>
                      <VuiInput placeholder="Webhook URL"
                        value={alertConfig?.discord_webhook_url ?? ""}
                        onChange={(e) => alertConfig && setAlertConfig((p) => ({ ...p, discord_webhook_url: e.target.value }))} />
                    </VuiBox>
                  </Grid>

                  {/* Email */}
                  <Grid item xs={12} md={6} lg={3}>
                    <VuiBox sx={accentCard(ORANGE)}>
                      <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1.5}>
                        <VuiBox display="flex" alignItems="center" gap={1}>
                          <IoMail size={18} color={ORANGE} />
                          <VuiTypography variant="button" color="white" fontWeight="bold">Email</VuiTypography>
                        </VuiBox>
                        <Switch checked={alertConfig?.email_enabled ?? false}
                          onChange={(e) => alertConfig && setAlertConfig((p) => ({ ...p, email_enabled: e.target.checked }))} />
                      </VuiBox>
                      <VuiInput placeholder="Email Address"
                        value={alertConfig?.email_address ?? ""}
                        onChange={(e) => alertConfig && setAlertConfig((p) => ({ ...p, email_address: e.target.value }))} />
                    </VuiBox>
                  </Grid>

                  {/* Push */}
                  <Grid item xs={12} md={6} lg={3}>
                    <VuiBox sx={accentCard(GREEN)}>
                      <VuiBox display="flex" alignItems="center" gap={1} mb={1.5}>
                        <IoPulse size={18} color={GREEN} />
                        <VuiTypography variant="button" color="white" fontWeight="bold">Browser Push</VuiTypography>
                      </VuiBox>
                      <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>
                        Push notifications are auto-enabled when VAPID keys are configured in the backend.
                      </VuiTypography>
                    </VuiBox>
                  </Grid>
                </Grid>
              </VuiBox>
            </Grid>

            {/* Per-Event Toggles */}
            {alertConfig && (
              <Grid item xs={12}>
                <VuiBox sx={glassCard}>
                  <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                    <VuiBox sx={miniIconBox(TEAL)}><IoList size={16} /></VuiBox>
                    <VuiTypography variant="h6" color="white" fontWeight="bold">Alert Event Toggles</VuiTypography>
                  </VuiBox>
                  <Grid container spacing={2}>
                    {[
                      { key: "alert_on_signal", label: "New Signal Detected", desc: "When confluence engine generates a signal", color: CYAN },
                      { key: "alert_on_trade", label: "Trade Executed", desc: "When a position is opened or closed", color: GREEN },
                      { key: "alert_on_tp_sl", label: "TP/SL Hit", desc: "When take profit or stop loss triggers", color: GOLD },
                      { key: "alert_on_circuit_breaker", label: "Circuit Breaker", desc: "When risk circuit breaker activates", color: RED },
                      { key: "alert_on_daily_summary", label: "Daily Summary", desc: "End of day performance report", color: PURPLE },
                    ].map((evt) => (
                      <Grid item xs={12} sm={6} md={4} key={evt.key}>
                        <VuiBox sx={accentCard(evt.color)}>
                          <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                            <VuiBox>
                              <VuiTypography variant="button" color="white" fontWeight="bold">{evt.label}</VuiTypography>
                              <VuiTypography variant="caption" sx={{ color: "#a0aec0", display: "block" }}>{evt.desc}</VuiTypography>
                            </VuiBox>
                            <Switch checked={alertConfig?.[evt.key] ?? true}
                              onChange={(e) => setAlertConfig((p) => ({ ...p, [evt.key]: e.target.checked }))} />
                          </VuiBox>
                        </VuiBox>
                      </Grid>
                    ))}
                  </Grid>
                </VuiBox>
              </Grid>
            )}

            {/* Telegram Setup Guide */}
            <Grid item xs={12}>
              <VuiBox sx={{ ...accentCard(TEAL) }}>
                <VuiTypography variant="button" color="white" fontWeight="bold" mb={0.5} display="block">How to set up Telegram notifications</VuiTypography>
                <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>
                  1. Message @BotFather on Telegram and /newbot&nbsp;&nbsp;2. Copy the Bot Token above&nbsp;&nbsp;
                  3. Start a chat with your bot&nbsp;&nbsp;4. Visit api.telegram.org/bot&lt;TOKEN&gt;/getUpdates&nbsp;&nbsp;
                  5. Copy Chat ID above&nbsp;&nbsp;6. Enable toggle &amp; save
                </VuiTypography>
              </VuiBox>
            </Grid>
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 6 — TRADINGVIEW WEBHOOKS
           ═══════════════════════════ */}
        {tab === 6 && (
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(ORANGE)}><IoCode size={18} /></VuiBox>
                    <VuiBox>
                      <VuiTypography variant="h5" color="white" fontWeight="bold">TradingView Webhook</VuiTypography>
                      <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Receive signals from TradingView alerts</VuiTypography>
                    </VuiBox>
                  </VuiBox>
                  <VuiButton variant="contained" color="info" size="small" onClick={saveWebhookConfig} disabled={webhookSaving}>
                    {webhookSaving ? <CircularProgress size={14} sx={{ color: "#fff" }} /> : <IoSave size={14} />}&nbsp;Save
                  </VuiButton>
                </VuiBox>

                {webhookConfig ? (
                  <VuiBox>
                    {[
                      { key: "enabled", label: "Enable Webhooks", desc: "Accept incoming TradingView signals", color: GREEN },
                      { key: "auto_execute", label: "Auto Execute", desc: "Automatically place trades from signals", color: ORANGE },
                    ].map((s) => (
                      <VuiBox key={s.key} sx={{ ...accentCard(s.color), mb: 1.5 }}>
                        <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                          <VuiBox>
                            <VuiTypography variant="button" color="white" fontWeight="bold">{s.label}</VuiTypography>
                            <VuiTypography variant="caption" sx={{ color: "#a0aec0", display: "block" }}>{s.desc}</VuiTypography>
                          </VuiBox>
                          <Switch checked={!!webhookConfig[s.key]}
                            onChange={(e) => setWebhookConfig((p) => ({ ...p, [s.key]: e.target.checked }))} />
                        </VuiBox>
                      </VuiBox>
                    ))}
                    <VuiBox sx={accentCard(CYAN)} mb={1.5}>
                      <VuiTypography variant="caption" color="white" fontWeight="bold" display="block" mb={0.5}>Secret Key</VuiTypography>
                      <VuiInput type="password" value={webhookConfig.secret_key || ""}
                        onChange={(e) => setWebhookConfig((p) => ({ ...p, secret_key: e.target.value }))} />
                    </VuiBox>
                    <VuiBox sx={accentCard(GOLD)}>
                      <VuiTypography variant="caption" color="white" fontWeight="bold" display="block" mb={0.5}>Default Order Size (USD)</VuiTypography>
                      <VuiInput type="number" value={webhookConfig.default_size_usd || 100}
                        onChange={(e) => setWebhookConfig((p) => ({ ...p, default_size_usd: parseFloat(e.target.value) || 100 }))} />
                    </VuiBox>
                  </VuiBox>
                ) : (
                  <VuiBox textAlign="center" py={4}>
                    <CircularProgress size={24} sx={{ color: CYAN }} />
                    <VuiTypography variant="caption" color="text" display="block" mt={1}>Loading webhook config...</VuiTypography>
                  </VuiBox>
                )}
              </VuiBox>
            </Grid>

            {/* Webhook History */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiTypography variant="h6" color="white" fontWeight="bold">Recent Webhook Activity</VuiTypography>
                  <VuiButton variant="outlined" color="info" size="small" onClick={fetchWebhookHistory}>
                    <IoRefresh size={14} />&nbsp;Refresh
                  </VuiButton>
                </VuiBox>
                {webhookHistory.length > 0 ? (
                  <VuiBox sx={{ maxHeight: 360, overflowY: "auto" }}>
                    {webhookHistory.slice(0, 20).map((w, i) => (
                      <VuiBox key={i} sx={{ ...accentCard(w.executed ? GREEN : ORANGE), mb: 1, py: 1.2, px: 2 }}>
                        <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                          <VuiBox>
                            <VuiTypography variant="button" color="white" fontWeight="bold">{w.symbol || w.action || "Signal"}</VuiTypography>
                            <VuiTypography variant="caption" sx={{ color: "#a0aec0", display: "block" }}>
                              {w.timestamp ? new Date(w.timestamp).toLocaleString() : ""}
                            </VuiTypography>
                          </VuiBox>
                          <Chip label={w.executed ? "Executed" : "Received"} size="small"
                            sx={{ bgcolor: w.executed ? `${GREEN}25` : `${ORANGE}25`, color: w.executed ? GREEN : ORANGE, fontWeight: 700, fontSize: 10 }} />
                        </VuiBox>
                      </VuiBox>
                    ))}
                  </VuiBox>
                ) : (
                  <VuiBox textAlign="center" py={4}>
                    <IoCode size={40} color="#a0aec0" style={{ opacity: 0.3 }} />
                    <VuiTypography variant="body2" sx={{ color: "#a0aec0", mt: 1 }}>No webhook history yet.</VuiTypography>
                  </VuiBox>
                )}
              </VuiBox>
            </Grid>

            {/* Setup Guide */}
            <Grid item xs={12}>
              <VuiBox sx={accentCard(TEAL)}>
                <VuiTypography variant="button" color="white" fontWeight="bold" mb={0.5} display="block">TradingView Setup</VuiTypography>
                <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>
                  1. In TradingView, create an alert on your strategy&nbsp;&nbsp;
                  2. Set Webhook URL to: <b style={{ color: TEAL }}>http://your-server:8000/api/advanced/webhooks/receive</b>&nbsp;&nbsp;
                  3. Set the JSON message body with action, symbol, side, quantity&nbsp;&nbsp;
                  4. Include your secret key in the payload for authentication
                </VuiTypography>
              </VuiBox>
            </Grid>
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 7 — BOTS (DCA, Grid, Paper, Copy)
           ═══════════════════════════ */}
        {tab === 7 && (
          <Grid container spacing={3}>
            {/* DCA Bots */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(GREEN)}><IoRepeat size={18} /></VuiBox>
                    <VuiBox>
                      <VuiTypography variant="h5" color="white" fontWeight="bold">DCA Bots</VuiTypography>
                      <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Dollar-cost averaging automation</VuiTypography>
                    </VuiBox>
                  </VuiBox>
                  <VuiBox display="flex" gap={1}>
                    <VuiButton variant="outlined" color="info" size="small" onClick={fetchDcaBots}><IoRefresh size={14} /></VuiButton>
                    <VuiButton variant="contained" color="info" size="small" onClick={() => setDcaCreateOpen(true)}>
                      <IoAdd size={14} />&nbsp;Create DCA Bot
                    </VuiButton>
                  </VuiBox>
                </VuiBox>
                {dcaBots.length > 0 ? (
                  <Grid container spacing={2}>
                    {dcaBots.map((bot) => (
                      <Grid item xs={12} md={6} key={bot.id}>
                        <VuiBox sx={accentCard(bot.active ? GREEN : ORANGE)}>
                          <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                            <VuiBox>
                              <VuiTypography variant="button" color="white" fontWeight="bold">{bot.symbol}</VuiTypography>
                              <Chip label={bot.active ? "Active" : "Paused"} size="small" sx={{ ml: 1, bgcolor: bot.active ? `${GREEN}25` : `${ORANGE}25`, color: bot.active ? GREEN : ORANGE, fontWeight: 700, fontSize: 10 }} />
                            </VuiBox>
                            <VuiBox display="flex" gap={0.5}>
                              <VuiButton variant="outlined" color={bot.active ? "warning" : "success"} size="small" onClick={() => toggleDcaBot(bot.id)} sx={{ minWidth: 36, p: 0.5 }}>
                                {bot.active ? <IoStopCircle size={14} /> : <IoPlayCircle size={14} />}
                              </VuiButton>
                              <VuiButton variant="outlined" color="error" size="small" onClick={() => deleteDcaBot(bot.id)} sx={{ minWidth: 36, p: 0.5 }}>
                                <IoTrash size={14} />
                              </VuiButton>
                            </VuiBox>
                          </VuiBox>
                          <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>
                            ${bot.investment_per_order}/order · Every {bot.frequency_hours}h · {bot.orders_completed || 0}/{bot.total_orders} orders
                          </VuiTypography>
                        </VuiBox>
                      </Grid>
                    ))}
                  </Grid>
                ) : (
                  <VuiBox textAlign="center" py={3}>
                    <VuiTypography variant="body2" sx={{ color: "#a0aec0" }}>No DCA bots configured.</VuiTypography>
                  </VuiBox>
                )}
              </VuiBox>
            </Grid>

            {/* Grid Bots */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(PURPLE)}><IoGrid size={18} /></VuiBox>
                    <VuiBox>
                      <VuiTypography variant="h5" color="white" fontWeight="bold">Grid Bots</VuiTypography>
                      <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Automated grid trading strategies</VuiTypography>
                    </VuiBox>
                  </VuiBox>
                  <VuiBox display="flex" gap={1}>
                    <VuiButton variant="outlined" color="info" size="small" onClick={fetchGridBots}><IoRefresh size={14} /></VuiButton>
                    <VuiButton variant="contained" color="info" size="small" onClick={() => setGridCreateOpen(true)}>
                      <IoAdd size={14} />&nbsp;Create Grid Bot
                    </VuiButton>
                  </VuiBox>
                </VuiBox>
                {gridBots.length > 0 ? (
                  <Grid container spacing={2}>
                    {gridBots.map((bot) => (
                      <Grid item xs={12} md={6} key={bot.id}>
                        <VuiBox sx={accentCard(PURPLE)}>
                          <VuiTypography variant="button" color="white" fontWeight="bold">{bot.symbol}</VuiTypography>
                          <VuiTypography variant="caption" sx={{ color: "#a0aec0", display: "block" }}>
                            Range: ${bot.lower_price} — ${bot.upper_price} · {bot.grid_count} grids · ${bot.total_investment} invested
                          </VuiTypography>
                        </VuiBox>
                      </Grid>
                    ))}
                  </Grid>
                ) : (
                  <VuiBox textAlign="center" py={3}>
                    <VuiTypography variant="body2" sx={{ color: "#a0aec0" }}>No Grid bots configured.</VuiTypography>
                  </VuiBox>
                )}
              </VuiBox>
            </Grid>

            {/* Paper Trading */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(TEAL)}><IoDocumentText size={18} /></VuiBox>
                  <VuiTypography variant="h5" color="white" fontWeight="bold">Paper Trading</VuiTypography>
                </VuiBox>
                {paperConfig ? (
                  <VuiBox>
                    <VuiBox sx={{ ...accentCard(TEAL), mb: 1.5 }}>
                      <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                        <VuiTypography variant="button" color="white" fontWeight="bold">Enable Paper Trading</VuiTypography>
                        <Switch checked={!!paperConfig.enabled}
                          onChange={(e) => setPaperConfig((p) => ({ ...p, enabled: e.target.checked }))} />
                      </VuiBox>
                    </VuiBox>
                    <VuiBox sx={accentCard(GOLD)} mb={1.5}>
                      <VuiTypography variant="caption" color="white" fontWeight="bold" display="block" mb={0.5}>Virtual Balance ($)</VuiTypography>
                      <VuiInput type="number" value={paperConfig.virtual_balance || 10000}
                        onChange={(e) => setPaperConfig((p) => ({ ...p, virtual_balance: parseFloat(e.target.value) || 10000 }))} />
                    </VuiBox>
                    <VuiBox display="flex" gap={1}>
                      <VuiButton variant="contained" color="info" onClick={savePaperConfig}>Save</VuiButton>
                      <VuiButton variant="outlined" color="warning" onClick={() => {
                        setPaperConfig((p) => ({ ...p, reset_balance: true }));
                        savePaperConfig();
                      }}>Reset Balance</VuiButton>
                    </VuiBox>
                  </VuiBox>
                ) : (
                  <VuiTypography variant="caption" color="text">Loading paper trading config...</VuiTypography>
                )}
              </VuiBox>
            </Grid>

            {/* Copy Trading */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(PINK)}><IoCopy size={18} /></VuiBox>
                  <VuiTypography variant="h5" color="white" fontWeight="bold">Copy Trading</VuiTypography>
                </VuiBox>
                {copyConfig ? (
                  <VuiBox>
                    <VuiBox sx={{ ...accentCard(PINK), mb: 1.5 }}>
                      <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                        <VuiTypography variant="button" color="white" fontWeight="bold">Enable Copy Trading</VuiTypography>
                        <Switch checked={!!copyConfig.enabled}
                          onChange={(e) => setCopyConfig((p) => ({ ...p, enabled: e.target.checked }))} />
                      </VuiBox>
                    </VuiBox>
                    <VuiBox sx={accentCard(CYAN)} mb={1.5}>
                      <VuiTypography variant="caption" color="white" fontWeight="bold" display="block" mb={0.5}>Copy Percentage (%)</VuiTypography>
                      <VuiInput type="number" value={copyConfig.copy_percentage || 100}
                        onChange={(e) => setCopyConfig((p) => ({ ...p, copy_percentage: clamp(parseFloat(e.target.value) || 0, 1, 100) }))}
                        inputProps={{ min: 1, max: 100 }} />
                    </VuiBox>
                    <VuiBox sx={accentCard(GOLD)} mb={1.5}>
                      <VuiTypography variant="caption" color="white" fontWeight="bold" display="block" mb={0.5}>Max Position Size ($)</VuiTypography>
                      <VuiInput type="number" value={copyConfig.max_position_size || 1000}
                        onChange={(e) => setCopyConfig((p) => ({ ...p, max_position_size: parseFloat(e.target.value) || 1000 }))} />
                    </VuiBox>
                    <VuiButton variant="contained" color="info" onClick={saveCopyConfig}>Save</VuiButton>
                  </VuiBox>
                ) : (
                  <VuiTypography variant="caption" color="text">Loading copy trading config...</VuiTypography>
                )}
              </VuiBox>
            </Grid>

            {/* DCA Create Dialog */}
            <Dialog open={dcaCreateOpen} onClose={() => setDcaCreateOpen(false)} maxWidth="sm" fullWidth
              PaperProps={{ sx: { bgcolor: "#0f1535", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "16px" } }}>
              <DialogTitle sx={{ color: "#fff" }}>Create DCA Bot</DialogTitle>
              <DialogContent>
                <VuiBox display="flex" flexDirection="column" gap={2} mt={1}>
                  <VuiBox>
                    <VuiTypography variant="caption" color="text" display="block" mb={0.5}>Symbol</VuiTypography>
                    <VuiInput value={newDca.symbol} onChange={(e) => setNewDca((p) => ({ ...p, symbol: e.target.value }))} placeholder="BTC/USDT" />
                  </VuiBox>
                  <VuiBox>
                    <VuiTypography variant="caption" color="text" display="block" mb={0.5}>Investment Per Order ($)</VuiTypography>
                    <VuiInput type="number" value={newDca.investment_per_order} onChange={(e) => setNewDca((p) => ({ ...p, investment_per_order: parseFloat(e.target.value) || 100 }))} />
                  </VuiBox>
                  <VuiBox>
                    <VuiTypography variant="caption" color="text" display="block" mb={0.5}>Frequency (hours)</VuiTypography>
                    <VuiInput type="number" value={newDca.frequency_hours} onChange={(e) => setNewDca((p) => ({ ...p, frequency_hours: parseFloat(e.target.value) || 24 }))} />
                  </VuiBox>
                  <VuiBox>
                    <VuiTypography variant="caption" color="text" display="block" mb={0.5}>Total Orders</VuiTypography>
                    <VuiInput type="number" value={newDca.total_orders} onChange={(e) => setNewDca((p) => ({ ...p, total_orders: parseInt(e.target.value) || 30 }))} />
                  </VuiBox>
                </VuiBox>
              </DialogContent>
              <DialogActions sx={{ p: 2 }}>
                <VuiButton variant="outlined" color="white" onClick={() => setDcaCreateOpen(false)}>Cancel</VuiButton>
                <VuiButton variant="contained" color="info" onClick={createDcaBot}>Create</VuiButton>
              </DialogActions>
            </Dialog>

            {/* Grid Create Dialog */}
            <Dialog open={gridCreateOpen} onClose={() => setGridCreateOpen(false)} maxWidth="sm" fullWidth
              PaperProps={{ sx: { bgcolor: "#0f1535", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "16px" } }}>
              <DialogTitle sx={{ color: "#fff" }}>Create Grid Bot</DialogTitle>
              <DialogContent>
                <VuiBox display="flex" flexDirection="column" gap={2} mt={1}>
                  <VuiBox>
                    <VuiTypography variant="caption" color="text" display="block" mb={0.5}>Symbol</VuiTypography>
                    <VuiInput value={newGrid.symbol} onChange={(e) => setNewGrid((p) => ({ ...p, symbol: e.target.value }))} placeholder="BTC/USDT" />
                  </VuiBox>
                  <VuiBox>
                    <VuiTypography variant="caption" color="text" display="block" mb={0.5}>Lower Price ($)</VuiTypography>
                    <VuiInput type="number" value={newGrid.lower_price} onChange={(e) => setNewGrid((p) => ({ ...p, lower_price: parseFloat(e.target.value) || 0 }))} />
                  </VuiBox>
                  <VuiBox>
                    <VuiTypography variant="caption" color="text" display="block" mb={0.5}>Upper Price ($)</VuiTypography>
                    <VuiInput type="number" value={newGrid.upper_price} onChange={(e) => setNewGrid((p) => ({ ...p, upper_price: parseFloat(e.target.value) || 0 }))} />
                  </VuiBox>
                  <VuiBox>
                    <VuiTypography variant="caption" color="text" display="block" mb={0.5}>Grid Count</VuiTypography>
                    <VuiInput type="number" value={newGrid.grid_count} onChange={(e) => setNewGrid((p) => ({ ...p, grid_count: parseInt(e.target.value) || 10 }))} />
                  </VuiBox>
                  <VuiBox>
                    <VuiTypography variant="caption" color="text" display="block" mb={0.5}>Total Investment ($)</VuiTypography>
                    <VuiInput type="number" value={newGrid.total_investment} onChange={(e) => setNewGrid((p) => ({ ...p, total_investment: parseFloat(e.target.value) || 1000 }))} />
                  </VuiBox>
                </VuiBox>
              </DialogContent>
              <DialogActions sx={{ p: 2 }}>
                <VuiButton variant="outlined" color="white" onClick={() => setGridCreateOpen(false)}>Cancel</VuiButton>
                <VuiButton variant="contained" color="info" onClick={createGridBot}>Create</VuiButton>
              </DialogActions>
            </Dialog>
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 8 — SYSTEM HEALTH & AUDIT
           ═══════════════════════════ */}
        {tab === 8 && (
          <Grid container spacing={3}>
            {/* System Health */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(GREEN)}><IoServer size={18} /></VuiBox>
                    <VuiBox>
                      <VuiTypography variant="h5" color="white" fontWeight="bold">System Health</VuiTypography>
                      <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Real-time infrastructure status</VuiTypography>
                    </VuiBox>
                  </VuiBox>
                  <VuiButton variant="outlined" color="info" size="small" onClick={fetchSysHealth} disabled={healthRefreshing}>
                    {healthRefreshing ? <CircularProgress size={14} sx={{ color: CYAN }} /> : <IoRefresh size={14} />}&nbsp;Refresh
                  </VuiButton>
                </VuiBox>
                {sysHealth ? (
                  <Grid container spacing={2}>
                    {[
                      { label: "API Status", value: sysHealth.api_status || sysHealth.status || "OK", color: GREEN, icon: <IoGlobe size={18} /> },
                      { label: "Database", value: sysHealth.database || sysHealth.db_status || "Connected", color: GREEN, icon: <IoServer size={18} /> },
                      { label: "API Latency", value: sysHealth.api_latency ? `${sysHealth.api_latency}ms` : "N/A", color: (sysHealth.api_latency || 0) < 200 ? GREEN : ORANGE, icon: <IoPulse size={18} /> },
                      { label: "Memory Usage", value: sysHealth.memory_usage || sysHealth.memory || "N/A", color: CYAN, icon: <IoSpeedometer size={18} /> },
                      { label: "CPU Usage", value: sysHealth.cpu_usage || sysHealth.cpu || "N/A", color: PURPLE, icon: <IoAnalytics size={18} /> },
                      { label: "Uptime", value: sysHealth.uptime || "N/A", color: TEAL, icon: <IoTime size={18} /> },
                      { label: "Workers", value: sysHealth.workers || sysHealth.worker_status || "N/A", color: GOLD, icon: <IoConstruct size={18} /> },
                      { label: "Last Error", value: sysHealth.last_error || "None", color: sysHealth.last_error && sysHealth.last_error !== "None" ? RED : GREEN, icon: <IoWarning size={18} /> },
                    ].map((m, i) => (
                      <Grid item xs={6} sm={4} md={3} key={i}>
                        <VuiBox sx={accentCard(m.color)}>
                          <VuiBox display="flex" alignItems="center" gap={1} mb={0.5}>
                            <VuiBox sx={miniIconBox(m.color)}>{m.icon}</VuiBox>
                            <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>{m.label}</VuiTypography>
                          </VuiBox>
                          <VuiTypography variant="button" sx={{ color: m.color, fontWeight: 800, wordBreak: "break-all" }}>{m.value}</VuiTypography>
                        </VuiBox>
                      </Grid>
                    ))}
                  </Grid>
                ) : (
                  <VuiBox textAlign="center" py={4}>
                    <IoServer size={40} color="#a0aec0" style={{ opacity: 0.3 }} />
                    <VuiTypography variant="body2" sx={{ color: "#a0aec0", mt: 1 }}>Click Refresh to load system health data.</VuiTypography>
                  </VuiBox>
                )}
              </VuiBox>
            </Grid>

            {/* Audit Log */}
            <Grid item xs={12}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <VuiBox display="flex" alignItems="center" gap={1.5}>
                    <VuiBox sx={iconBox(GOLD)}><IoDocumentText size={18} /></VuiBox>
                    <VuiBox>
                      <VuiTypography variant="h5" color="white" fontWeight="bold">Audit Log</VuiTypography>
                      <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>All system events &amp; actions</VuiTypography>
                    </VuiBox>
                  </VuiBox>
                  <VuiButton variant="outlined" color="info" size="small" onClick={fetchAuditLog}>
                    <IoRefresh size={14} />&nbsp;Refresh
                  </VuiButton>
                </VuiBox>
                {auditLog.length > 0 ? (
                  <VuiBox sx={{ maxHeight: 400, overflowY: "auto" }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          {["Time", "Event", "Details", "User"].map((h) => (
                            <TableCell key={h} sx={{ color: "#a0aec0", borderBottom: "1px solid rgba(255,255,255,0.06)", fontWeight: 700, fontSize: 11 }}>{h}</TableCell>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {auditLog.slice(0, 50).map((e, i) => (
                          <TableRow key={i} sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.03)" } }}>
                            <TableCell sx={{ color: "#a0aec0", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 10, whiteSpace: "nowrap" }}>
                              {e.timestamp ? new Date(e.timestamp).toLocaleString() : "—"}
                            </TableCell>
                            <TableCell sx={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                              <Chip label={e.event || e.type || "action"} size="small" sx={{
                                bgcolor: `${CYAN}20`, color: CYAN, fontWeight: 700, fontSize: 10, height: 20,
                              }} />
                            </TableCell>
                            <TableCell sx={{ color: "#fff", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 11, maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis" }}>
                              {e.details || e.message || "—"}
                            </TableCell>
                            <TableCell sx={{ color: "#a0aec0", borderBottom: "1px solid rgba(255,255,255,0.04)", fontSize: 11 }}>
                              {e.user || "system"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </VuiBox>
                ) : (
                  <VuiBox textAlign="center" py={4}>
                    <IoDocumentText size={40} color="#a0aec0" style={{ opacity: 0.3 }} />
                    <VuiTypography variant="body2" sx={{ color: "#a0aec0", mt: 1 }}>No audit events recorded yet.</VuiTypography>
                  </VuiBox>
                )}
              </VuiBox>
            </Grid>
          </Grid>
        )}

        {/* ═══════════════════════════
           TAB 9 — ADVANCED
           ═══════════════════════════ */}
        {tab === 9 && (
          <Grid container spacing={3}>
            {/* Stealth / Ghost Protocol */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(PURPLE)}><IoEye size={18} /></VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h5" color="white" fontWeight="bold">Stealth Protocol</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>Hide trading activity from exchange detection</VuiTypography>
                  </VuiBox>
                </VuiBox>
                {[
                  { key: "enabled", label: "Enable Stealth Mode", desc: "Add random delays & disguise orders", color: PURPLE },
                  { key: "fracture_orders", label: "Fracture Orders (Iceberg)", desc: "Split large orders into smaller pieces", color: TEAL },
                  { key: "use_fake_comments", label: "Fake Order Comments", desc: "Disguise bot orders as manual trades", color: ORANGE },
                ].map((s) => (
                  <VuiBox key={s.key} sx={{ ...accentCard(s.color), mb: 1.5 }}>
                    <VuiBox display="flex" justifyContent="space-between" alignItems="center">
                      <VuiBox>
                        <VuiTypography variant="button" color="white" fontWeight="bold">{s.label}</VuiTypography>
                        <VuiTypography variant="caption" sx={{ color: "#a0aec0", display: "block" }}>{s.desc}</VuiTypography>
                      </VuiBox>
                      <Switch checked={!!config.stealth?.[s.key]} onChange={(e) => upd("stealth", s.key, null, e.target.checked)} />
                    </VuiBox>
                  </VuiBox>
                ))}
                <Grid container spacing={2} mt={0.5}>
                  <Grid item xs={6}>
                    <VuiBox sx={accentCard(CYAN)}>
                      <VuiTypography variant="caption" color="white" fontWeight="bold" display="block" mb={0.5}>Max Delay (ms)</VuiTypography>
                      <VuiInput type="number" value={config.stealth?.max_delay_ms ?? 2500}
                        onChange={(e) => upd("stealth", "max_delay_ms", null, clamp(parseInt(e.target.value) || 0, 0, 30000))}
                        inputProps={{ step: 100, min: 0, max: 30000 }} />
                    </VuiBox>
                  </Grid>
                  <Grid item xs={6}>
                    <VuiBox sx={accentCard(GOLD)}>
                      <VuiTypography variant="caption" color="white" fontWeight="bold" display="block" mb={0.5}>Min Fracture Size ($)</VuiTypography>
                      <VuiInput type="number" value={config.stealth?.min_fracture_size ?? 1000}
                        onChange={(e) => upd("stealth", "min_fracture_size", null, clamp(parseInt(e.target.value) || 100, 100, 100000))}
                        inputProps={{ step: 100, min: 100, max: 100000 }} />
                    </VuiBox>
                  </Grid>
                </Grid>
              </VuiBox>
            </Grid>

            {/* Confluence Engine Weights */}
            <Grid item xs={12} md={6}>
              <VuiBox sx={glassCard}>
                <VuiBox display="flex" alignItems="center" gap={1.5} mb={2}>
                  <VuiBox sx={iconBox(TEAL)}><IoSpeedometer size={18} /></VuiBox>
                  <VuiBox>
                    <VuiTypography variant="h5" color="white" fontWeight="bold">Confluence Engine</VuiTypography>
                    <VuiTypography variant="caption" sx={{ color: "#a0aec0" }}>How signals are weighted together (sum ~1.0)</VuiTypography>
                  </VuiBox>
                </VuiBox>
                {[
                  { key: "min_confidence_to_trade", label: "Min Confidence to Trade", min: 0.1, max: 1.0, step: 0.05, color: GOLD, tip: "Minimum confluence score (0-1) to open a trade" },
                  { key: "technical_weight", label: "Technical Analysis Weight", min: 0, max: 1, step: 0.05, color: CYAN, tip: "Weight for technical indicators" },
                  { key: "sentiment_weight", label: "Sentiment Weight", min: 0, max: 1, step: 0.05, color: PINK, tip: "Weight for news/social sentiment" },
                  { key: "fundamental_weight", label: "Fundamental Weight", min: 0, max: 1, step: 0.05, color: GREEN, tip: "Weight for fundamental data" },
                ].map((f) => (
                  <VuiBox key={f.key} sx={{ ...accentCard(f.color), mb: 1.5 }}>
                    <VuiBox display="flex" alignItems="center" gap={0.5} mb={0.5}>
                      <VuiTypography variant="caption" color="white" fontWeight="bold">{f.label}</VuiTypography>
                      <Tooltip title={f.tip} arrow><IoHelpCircle size={12} color="#a0aec0" /></Tooltip>
                    </VuiBox>
                    <VuiBox display="flex" alignItems="center" gap={2}>
                      <Slider value={config.confluence?.[f.key] ?? 0.5}
                        onChange={(_, v) => upd("confluence", f.key, null, v)}
                        min={f.min} max={f.max} step={f.step}
                        sx={{ color: f.color, flex: 1 }} />
                      <VuiTypography variant="button" sx={{ color: f.color, fontWeight: 800, minWidth: 40, textAlign: "right" }}>
                        {(config.confluence?.[f.key] ?? 0.5).toFixed(2)}
                      </VuiTypography>
                    </VuiBox>
                  </VuiBox>
                ))}
                {/* Weight Sum Indicator */}
                {(() => {
                  const sum = (config.confluence?.technical_weight || 0) + (config.confluence?.sentiment_weight || 0) + (config.confluence?.fundamental_weight || 0);
                  const sumOk = Math.abs(sum - 1.0) < 0.05;
                  return (
                    <VuiBox display="flex" alignItems="center" gap={1} mt={1} sx={{ bgcolor: sumOk ? `${GREEN}15` : `${ORANGE}15`, borderRadius: "10px", p: 1.2 }}>
                      {sumOk ? <IoCheckmarkCircle color={GREEN} size={16} /> : <IoWarning color={ORANGE} size={16} />}
                      <VuiTypography variant="caption" sx={{ color: sumOk ? GREEN : ORANGE }}>
                        Weight sum: {sum.toFixed(2)} {sumOk ? "(good)" : "— should be close to 1.0"}
                      </VuiTypography>
                    </VuiBox>
                  );
                })()}
              </VuiBox>
            </Grid>
          </Grid>
        )}

      </VuiBox>

      {/* ─── CONFIRMATION DIALOG ─── */}
      <Dialog open={confirmDialog.open} onClose={() => setConfirmDialog((p) => ({ ...p, open: false }))} maxWidth="xs" fullWidth
        PaperProps={{ sx: { bgcolor: "#0f1535", border: `1px solid ${confirmDialog.color}40`, borderRadius: "16px" } }}>
        <DialogTitle sx={{ color: confirmDialog.color, fontWeight: 700 }}>{confirmDialog.title}</DialogTitle>
        <DialogContent>
          <VuiTypography variant="body2" sx={{ color: "#a0aec0" }}>{confirmDialog.body}</VuiTypography>
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <VuiButton variant="outlined" color="white" onClick={() => setConfirmDialog((p) => ({ ...p, open: false }))}>Cancel</VuiButton>
          <VuiButton variant="contained" sx={{ bgcolor: confirmDialog.color, "&:hover": { bgcolor: confirmDialog.color } }}
            onClick={() => { setConfirmDialog((p) => ({ ...p, open: false })); confirmDialog.onConfirm?.(); }}>
            Confirm
          </VuiButton>
        </DialogActions>
      </Dialog>

      {/* ─── SNACKBAR ─── */}
      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
        <Alert onClose={() => setToast((p) => ({ ...p, open: false }))} severity={toast.sev} sx={{ width: "100%" }}>
          {toast.msg}
        </Alert>
      </Snackbar>
    </DashboardLayout>
  );
}

export default Configuration;
