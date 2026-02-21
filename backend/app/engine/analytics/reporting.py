
import os
import time
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib import colors
# Simple implementation using canvas
# For advanced layouts, ReportLab Platypus is better, but this is sufficient for MVP.

import matplotlib.pyplot as plt
import matplotlib.dates as mdates
from datetime import datetime

class ReportGenerator:
    """
    Generates Professional PDF Reports for Trading Strategy Returns.
    """
    
    def __init__(self, output_dir="reports"):
        self.output_dir = output_dir
        os.makedirs(output_dir, exist_ok=True)

    def generate_report(self, backtest_result: dict, filename=None):
        if not filename:
            filename = f"Strategy_Report_{int(time.time())}.pdf"
        
        filepath = os.path.join(self.output_dir, filename)
        
        c = canvas.Canvas(filepath, pagesize=letter)
        width, height = letter
        
        # --- TITLE PAGE ---
        c.setFont("Helvetica-Bold", 24)
        c.drawString(50, height - 80, "Strategy Performance Report")
        
        c.setFont("Helvetica", 12)
        c.drawString(50, height - 110, f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}")
        c.drawString(50, height - 130, f"Strategy: {backtest_result.get('config', {}).get('strategy', 'Unknown')}")
        c.drawString(50, height - 150, f"Symbol: {backtest_result.get('config', {}).get('symbol', 'Unknown')}")
        
        # --- METRICS TABLE ---
        self.draw_metrics_box(c, 50, height - 300, backtest_result)
        
        # --- CHARTS ---
        # Generate Chart Image
        chart_path = self._generate_equity_chart(backtest_result)
        if chart_path:
            c.drawImage(chart_path, 50, 100, width=500, height=300)
            
        c.showPage()
        c.save()
        return filepath

    def draw_metrics_box(self, c, x, y, data):
        c.setStrokeColor(colors.black)
        c.setFillColor(colors.whitesmoke)
        c.rect(x, y, 500, 120, fill=1)
        c.setFillColor(colors.black)
        
        metrics = [
            ("Total Trades", data.get("total_trades")),
            ("Win Rate", f"{data.get('win_rate')}%"),
            ("Net Profit", f"${data.get('net_profit')}"),
            ("Profit Factor", data.get("profit_factor")),
            ("Max Drawdown", f"{data.get('max_drawdown_pct')}%"),
            ("Sharpe Ratio", data.get("sharpe_ratio"))
        ]
        
        c.setFont("Helvetica-Bold", 14)
        c.drawString(x + 10, y + 100, "Key Performance Indicators")
        
        c.setFont("Helvetica", 12)
        col_width = 150
        row_height = 20
        
        # Grid layout
        curr_x = x + 10
        curr_y = y + 70
        for i, (label, value) in enumerate(metrics):
            if i == 3: # New row
                curr_x = x + 10
                curr_y -= 40
            
            c.drawString(curr_x, curr_y, f"{label}: {value}")
            curr_x += col_width

    def _generate_equity_chart(self, data):
        """
        Matplotlib equity curve generation.
        """
        equity = data.get("equity_curve", [])
        if not equity: return None
        
        try:
            plt.figure(figsize=(10, 6))
            plt.plot(equity, label="Equity Curve", color="blue")
            plt.title("Account Growth")
            plt.xlabel("Trade / Period")
            plt.ylabel("Balance ($)")
            plt.grid(True, linestyle='--', alpha=0.5)
            plt.legend()
            
            img_path = os.path.join(self.output_dir, "temp_chart.png")
            plt.savefig(img_path, bbox_inches='tight')
            plt.close()
            return img_path
        except Exception as e:
            print(f"Chart gen failed: {e}")
            return None

report_generator = ReportGenerator()
