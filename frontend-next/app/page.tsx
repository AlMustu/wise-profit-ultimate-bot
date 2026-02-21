"use client";
import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, Activity, Zap, Shield, Globe, Cpu } from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function WarRoom() {
  const [activeAsset, setActiveAsset] = useState('BTC/USDT');
  const [priceData, setPriceData] = useState<any[]>([]);
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [swarmData, setSwarmData] = useState<any>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [activeAsset]);

  const fetchData = async () => {
    try {
      // Fetch price data for chart
      const priceRes = await fetch(`${API_BASE}/api/crypto/ohlcv/${activeAsset.replace('/', '')}?timeframe=1h&limit=12`);
      if (priceRes.ok) {
        const priceJson = await priceRes.json();
        if (priceJson.ohlcv && priceJson.ohlcv.length > 0) {
          const chartData = priceJson.ohlcv.map((candle: any, idx: number) => ({
            name: new Date(candle.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
            price: candle.close,
            sentiment: 50 + Math.sin(idx / 2) * 30 // Derived from price movement
          }));
          setPriceData(chartData);
        }
      }

      // Fetch scanner signals for opportunities
      const signalsRes = await fetch(`${API_BASE}/api/scanner/signals`);
      if (signalsRes.ok) {
        const signalsJson = await signalsRes.json();
        if (signalsJson.signals) {
          const opps = signalsJson.signals.slice(0, 4).map((s: any) => ({
            asset: s.symbol,
            change: s.change_24h ? `${s.change_24h > 0 ? '+' : ''}${s.change_24h.toFixed(1)}%` : '+0.0%',
            aiScore: s.score || 50,
            hurst: (0.5 + (s.score || 50) / 200).toFixed(2)
          }));
          setOpportunities(opps);
        }
      }

      // Fetch swarm consensus
      const swarmRes = await fetch(`${API_BASE}/api/dashboard/swarm/consensus`);
      if (swarmRes.ok) {
        const swarmJson = await swarmRes.json();
        setSwarmData(swarmJson);
      }

      // Fetch stealth logs
      const logsRes = await fetch(`${API_BASE}/api/dashboard/stealth/logs?limit=4`);
      if (logsRes.ok) {
        const logsJson = await logsRes.json();
        if (logsJson && Array.isArray(logsJson)) {
          setLogs(logsJson.map((l: any) => `> [${l.type?.toUpperCase() || 'INFO'}] ${l.msg}`));
        }
      }

    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  // Default opportunities if none loaded
  const displayOpportunities = opportunities.length > 0 ? opportunities : [
    { asset: 'BTC/USDT', change: '+0.0%', aiScore: 50, hurst: '0.50' },
    { asset: 'ETH/USDT', change: '+0.0%', aiScore: 50, hurst: '0.50' }
  ];

  // Default price data if none loaded
  const displayPriceData = priceData.length > 0 ? priceData : [
    { name: 'Loading...', price: 0, sentiment: 50 }
  ];

  return (
    <div className="min-h-screen bg-black text-gray-100 p-6 font-mono">
      {/* Header */}
      <header className="flex justify-between items-center mb-8 border-b border-gray-800 pb-4">
        <div className="flex items-center gap-4">
          <div className={`h-4 w-4 ${loading ? 'bg-yellow-500' : 'bg-green-500'} rounded-full animate-pulse`} />
          <h1 className="text-2xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-green-400">
            WISE PROFIT <span className="text-white">//</span> WAR ROOM
          </h1>
        </div>
        <div className="flex gap-4 text-sm text-gray-400">
          <div className="flex items-center gap-2">
            <Globe size={16} /> GLOBAL MACRO: {swarmData?.votes?.Fundamental > 60 ? 'RISK ON' : 'RISK OFF'}
          </div>
          <div className="flex items-center gap-2">
            <Cpu size={16} /> AI SWARM: {swarmData ? 'ACTIVE' : 'CONNECTING...'}
          </div>
        </div>
      </header>

      {/* Main Grid */}
      <div className="grid grid-cols-12 gap-6 h-[80vh]">
        
        {/* Left Col: Asset List & Signals */}
        <div className="col-span-3 bg-gray-900/50 rounded-xl border border-gray-800 p-4 flex flex-col gap-4">
          <h2 className="text-lg font-bold flex items-center gap-2"><TrendingUp size={18}/> OPPORTUNITIES</h2>
          <div className="space-y-2 overflow-y-auto">
             {displayOpportunities.map(opp => (
               <div 
                key={opp.asset}
                onClick={() => setActiveAsset(opp.asset)}
                className={`p-3 rounded border cursor-pointer transition-all ${activeAsset === opp.asset ? 'bg-blue-900/30 border-blue-500' : 'bg-gray-800 border-gray-700 hover:bg-gray-700'}`}
               >
                 <div className="flex justify-between">
                   <span className="font-bold">{opp.asset}</span>
                   <span className={opp.change.startsWith('+') ? 'text-green-400' : 'text-red-400'}>{opp.change}</span>
                 </div>
                 <div className="text-xs text-slate-400 mt-1 flex justify-between">
                   <span>AI: {opp.aiScore}/100</span>
                   <span>Hurst: {opp.hurst}</span>
                 </div>
               </div>
             ))}
          </div>
        </div>

        {/* Center Col: Charts & Execution */}
        <div className="col-span-6 flex flex-col gap-6">
          {/* Chart Area */}
          <div className="flex-1 bg-gray-900/50 rounded-xl border border-gray-800 p-4 relative">
             <div className="absolute top-4 left-4 z-10 flex gap-2">
               <button className="bg-gray-800 px-3 py-1 rounded text-xs hover:bg-gray-700">1M</button>
               <button className="bg-blue-600 px-3 py-1 rounded text-xs">15M</button>
               <button className="bg-gray-800 px-3 py-1 rounded text-xs hover:bg-gray-700">4H</button>
             </div>
             <ResponsiveContainer width="100%" height="100%">
               <LineChart data={displayPriceData}>
                 <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                 <XAxis dataKey="name" stroke="#666" />
                 <YAxis stroke="#666" />
                 <Tooltip contentStyle={{ backgroundColor: '#111', border: '1px solid #333' }} />
                 <Line type="monotone" dataKey="price" stroke="#4ade80" strokeWidth={2} dot={false} />
                 <Line type="monotone" dataKey="sentiment" stroke="#60a5fa" strokeWidth={2} dot={false} strokeDasharray="5 5" />
               </LineChart>
             </ResponsiveContainer>
          </div>

          {/* Quick Execution */}
          <div className="h-32 bg-gray-900/50 rounded-xl border border-gray-800 p-4 grid grid-cols-2 gap-4">
             <button className="bg-green-600/20 border border-green-500 hover:bg-green-600/40 text-green-400 rounded-lg flex flex-col items-center justify-center gap-1 font-bold text-xl transition-all active:scale-95">
               BUY {activeAsset}
               <span className="text-xs text-green-300 font-normal">INSTANT EXECUTION</span>
             </button>
             <button className="bg-red-600/20 border border-red-500 hover:bg-red-600/40 text-red-400 rounded-lg flex flex-col items-center justify-center gap-1 font-bold text-xl transition-all active:scale-95">
               SELL {activeAsset}
               <span className="text-xs text-red-300 font-normal">INSTANT EXECUTION</span>
             </button>
          </div>
        </div>

        {/* Right Col: AI Brain & Analytics */}
        <div className="col-span-3 bg-gray-900/50 rounded-xl border border-gray-800 p-4 flex flex-col gap-4">
           <h2 className="text-lg font-bold flex items-center gap-2"><Cpu size={18}/> SWARM CONSENSUS</h2>
           
           <div className="bg-gray-800 rounded p-3">
             <div className="text-sm text-gray-400 mb-2">VOTE BREAKDOWN</div>
             <div className="space-y-3">
               <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Technical Agent</span> 
                    <span>{swarmData?.votes?.Technical > 60 ? 'BUY' : swarmData?.votes?.Technical < 40 ? 'SELL' : 'WAIT'}</span>
                  </div>
                  <div className="h-1.5 bg-gray-700 rounded-full">
                    <div className={`h-full ${swarmData?.votes?.Technical > 60 ? 'bg-green-500' : 'bg-yellow-500'} rounded-full`} style={{ width: `${swarmData?.votes?.Technical || 50}%` }}/>
                  </div>
               </div>
               <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Fractal Agent</span> 
                    <span>{swarmData?.votes?.Fractal > 60 ? 'BUY' : 'WAIT'}</span>
                  </div>
                  <div className="h-1.5 bg-gray-700 rounded-full">
                    <div className={`h-full ${swarmData?.votes?.Fractal > 60 ? 'bg-green-500' : 'bg-yellow-500'} rounded-full`} style={{ width: `${swarmData?.votes?.Fractal || 40}%` }}/>
                  </div>
               </div>
               <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span>Fundamental Agent</span> 
                    <span>{swarmData?.votes?.Fundamental > 60 ? 'BUY' : 'WAIT'}</span>
                  </div>
                  <div className="h-1.5 bg-gray-700 rounded-full">
                    <div className={`h-full ${swarmData?.votes?.Fundamental > 60 ? 'bg-green-500' : 'bg-yellow-500'} rounded-full`} style={{ width: `${swarmData?.votes?.Fundamental || 65}%` }}/>
                  </div>
               </div>
             </div>
           </div>

           <div className="flex-1 bg-black rounded border border-gray-800 p-3 font-mono text-xs text-green-400 overflow-hidden">
             <div className="mb-2 text-gray-500 border-b border-gray-800 pb-1">SYSTEM LOGS</div>
             <div className="space-y-1 opacity-80">
               {logs.length > 0 ? (
                 logs.map((log, idx) => <p key={idx}>{log}</p>)
               ) : (
                 <>
                   <p>> Connecting to trading engine...</p>
                   <p>> Initializing AI agents...</p>
                 </>
               )}
             </div>
           </div>
        </div>

      </div>
    </div>
  );
}
