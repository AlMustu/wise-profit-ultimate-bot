# Wise Profit Ultimate Bot - Quick Start Guide

## ⚡ 1-Click Startup (Easiest Way)

**Simply double-click `START_HERE.bat` from Windows Explorer!**

This will:
- Start the backend server on port 8000
- Start the frontend on port 3000 (opens browser automatically)
- Both run in separate windows

**To stop everything:** Double-click `STOP_ALL.bat`

---

## 🚀 Manual Startup (Alternative)


### Step 1: Start the Backend Server
```bash
cd backend
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The backend API will be available at: **http://localhost:8000**
API Documentation: **http://localhost:8000/docs**

### Step 2: Start the Frontend (In a New Terminal)
```bash
cd frontend
npm start
```

The frontend will open automatically at: **http://localhost:3000**

---

## 📱 Using the Application

### Navigation

The sidebar now includes:

1. **Dashboard** - Original Vision UI dashboard
2. **Trading Section:**
   - **Crypto Signals** - View crypto trading signals with detailed reasoning
   - **CFD Configuration** - Configure MT4/MT5 or other CFD brokers
3. **Tables, Billing, Profile** - Other Vision UI pages

### Crypto Trading Signals Page

1. Click **"Crypto Signals"** in the sidebar
2. The page will automatically fetch a signal for BTC/USDT (1h timeframe)
3. Click **"Refresh Signal"** to get a new analysis
4. View:
   - **Signal Overview**: BUY/SELL/NEUTRAL, Strength, Confidence
   - **Score Breakdown**: Technical, Sentiment, Fundamental scores
   - **Technical Analysis**: Detailed technical reasoning (EMA, RSI, Order Blocks, FVGs)
   - **Sentiment Analysis**: Twitter, news, funding rate analysis
   - **Confluence Summary**: Why the trade is valid
   - **Risk Assessment**: Risk factors and trade decision

### CFD Configuration Page

1. Click **"CFD Configuration"** in the sidebar
2. Configure your broker:
   - Select broker type (MT4, MT5, cTrader, REST API)
   - Enter API credentials
   - Set leverage
   - Enable/disable auto-trading
3. Click **"Save Configuration"**

---

## 🧪 Testing the Integration

### Test 1: Health Check
```bash
curl http://localhost:8000/api/health
```

Expected response:
```json
{
  "status": "healthy",
  "services": ["database", "market_data", "execution_engine"]
}
```

### Test 2: Get Crypto Signal
```bash
curl "http://localhost:8000/api/crypto/analyze/BTC/USDT?timeframe=1h"
```

### Test 3: Frontend Signal Display
1. Open http://localhost:3000
2. Click "Crypto Signals" in sidebar
3. Verify signal loads with detailed reasoning

---

## 🎨 Theme Customization (Later)

The Vision UI theme is currently used as-is. All custom pages follow the theme's design system:
- Card backgrounds use `colors.gradients.cardDark`
- Typography uses `VuiTypography` components
- Buttons use `VuiButton` components
- All colors from `assets/theme/base/colors`

---

## 📂 Project Structure

```
Wise Profit Ultimate bot/
├── backend/                    # Python/FastAPI backend
│   ├── main.py                # Entry point
│   ├── app/
│   │   ├── api/              # REST endpoints
│   │   │   ├── auth.py
│   │   │   └── crypto.py     # Crypto signals API
│   │   └── engine/           # Trading logic
│   │       ├── confluence_engine.py
│   │       ├── technical_analysis.py
│   │       ├── sentiment_analysis.py
│   │       └── crypto_exchange.py
│   └── requirements.txt
│
└── frontend/                  # React/Vision UI frontend
    ├── src/
    │   ├── layouts/
    │   │   ├── crypto-trading/   # NEW: Crypto signals page
    │   │   ├── cfd-config/       # NEW: CFD setup page
    │   │   └── dashboard/        # Original dashboard
    │   ├── routes.js             # Updated routes
    │   └── App.js               # Updated branding
    └── package.json
```

---

## 🔧 Troubleshooting

### Backend won't start
- Ensure Python packages are installed: `pip install -r backend/requirements.txt`
- Check if port 8000 is available

### Frontend won't start
- Ensure Node packages are installed: `cd frontend && npm install --legacy-peer-deps`
- Check if port 3000 is available

### CORS errors
- Backend already configured for `localhost:3000`
- If using different port, update `main.py` origins

### No signal data showing
- Verify backend is running on port 8000
- Check browser console (F12) for errors
- Verify API endpoint: http://localhost:8000/api/crypto/analyze/BTC/USDT

---

## ✅ What's Working Now

- ✅ Backend API with crypto signal analysis
- ✅ Frontend displays signals with detailed reasoning
- ✅ CFD configuration page (UI ready, backend pending)
- ✅ Vision UI theme integrated
- ✅ Navigation and routing

## 🔜 Next Steps

- Real-time WebSocket updates
- CFD broker backend integration
- Backtesting system
- Alert notifications
- Advanced risk controls
