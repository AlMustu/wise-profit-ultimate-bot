import httpx
import logging
import asyncio
import json
from typing import List, Dict, Union

# Conditional imports to prevent crashes if unchecked dependencies fail
try:
    from twilio.rest import Client as TwilioClient
except ImportError:
    TwilioClient = None

try:
    from fastapi_mail import FastMail, MessageSchema, ConnectionConfig, MessageType
    from pydantic import EmailStr
except ImportError:
    FastMail = None

try:
    from pywebpush import webpush, WebPushException
except ImportError:
    webpush = None

logger = logging.getLogger("WP_Notifications")

class NotificationService:
    """
    Handles alerts via Telegram, WhatsApp, Email, and Push Notifications.
    """
    
    def __init__(self):
        self.telegram_token = None
        self.telegram_chat_id = None
        
        # WhatsApp (Twilio)
        self.twilio_client = None
        self.twilio_from = None
        self.twilio_to = None
        
        # Email
        self.mail_config = None
        self.email_recipients = []
        
        # Push
        self.vapid_private_key = None
        self.vapid_claims = {"sub": "mailto:admin@wiseprofit.com"}
        self.push_subscriptions = []

    def update_credentials(self, config: Dict):
        """
        Updates credentials for all services from a config dictionary.
        """
        # Telegram
        self.telegram_token = config.get("telegram_token")
        self.telegram_chat_id = config.get("telegram_chat_id")
        
        # WhatsApp (Twilio)
        if TwilioClient and config.get("twilio_sid") and config.get("twilio_token"):
            try:
                self.twilio_client = TwilioClient(config.get("twilio_sid"), config.get("twilio_token"))
                self.twilio_from = config.get("twilio_from") # e.g. "whatsapp:+14155238886"
                self.twilio_to = config.get("twilio_to")       # e.g. "whatsapp:+1234567890"
            except Exception as e:
                logger.error(f"Twilio Init Failed: {e}")

        # Email
        if FastMail and config.get("smtp_host"):
            try:
                self.mail_config = ConnectionConfig(
                    MAIL_USERNAME=config.get("smtp_user"),
                    MAIL_PASSWORD=config.get("smtp_password"),
                    MAIL_FROM=config.get("smtp_from", "noreply@wiseprofit.com"),
                    MAIL_PORT=int(config.get("smtp_port", 587)),
                    MAIL_SERVER=config.get("smtp_host"),
                    MAIL_STARTTLS=True,
                    MAIL_SSL_TLS=False,
                    USE_CREDENTIALS=True
                )
                if config.get("email_recipients"):
                    self.email_recipients = config.get("email_recipients").split(",")
            except Exception as e:
                logger.error(f"Email Config Failed: {e}")

        # Push (VAPID)
        self.vapid_private_key = config.get("vapid_private_key")
        # Load subscriptions if stored persistently (mock for now or passed in)

    async def broadcast(self, message: str, title: str = "Wise Profit Alert", level: str = "INFO", attachment_path: str = None):
        """
        Sends the message to all configured channels based on level.
        Critical -> All Channels
        Info -> Telegram/Push only
        """
        tasks = []
        
        # 1. Telegram (Always)
        tasks.append(self.send_telegram_message(message))
        
        # 2. Push (Always)
        tasks.append(self.send_push_notification(title, message))
        
        # 3. WhatsApp (Critical or Trade)
        if level in ["CRITICAL", "TRADE"]:
             tasks.append(self.send_whatsapp_message(message))
             
        # 4. Email (Reports or Critical)
        if level in ["REPORT", "CRITICAL"]:
             tasks.append(self.send_email(title, message, attachment_path))
             
        await asyncio.gather(*tasks)

    async def send_telegram_message(self, message: str):
        if not self.telegram_token or not self.telegram_chat_id: return False
        try:
            url = f"https://api.telegram.org/bot{self.telegram_token}/sendMessage"
            payload = {"chat_id": self.telegram_chat_id, "text": message, "parse_mode": "HTML"}
            async with httpx.AsyncClient() as client:
                await client.post(url, json=payload)
        except Exception as e:
            logger.error(f"Telegram failed: {e}")

    async def send_whatsapp_message(self, message: str):
        if not self.twilio_client or not self.twilio_from or not self.twilio_to: return False
        try:
            # Twilio is synchronous client usually, run in executor
            loop = asyncio.get_running_loop()
            await loop.run_in_executor(None, lambda: self.twilio_client.messages.create(
                from_=self.twilio_from,
                body=message,
                to=self.twilio_to
            ))
            return True
        except Exception as e:
            logger.error(f"WhatsApp failed: {e}")
            return False

    async def send_email(self, subject: str, body: str, attachment_path: str = None):
        if not self.mail_config or not self.email_recipients: return False
        try:
            message = MessageSchema(
                subject=subject,
                recipients=self.email_recipients,
                body=body,
                subtype=MessageType.html,
                attachments=[attachment_path] if attachment_path else []
            )
            fm = FastMail(self.mail_config)
            await fm.send_message(message)
            return True
        except Exception as e:
            logger.error(f"Email failed: {e}")
            return False

    async def send_push_notification(self, title: str, body: str):
        if not webpush or not self.vapid_private_key: return False
        # In a real app, subscribe endpoints are stored in DB. 
        # Here we assume self.push_subscriptions is populated via API.
        for sub in self.push_subscriptions:
            try:
                webpush(
                    subscription_info=sub,
                    data=json.dumps({"title": title, "body": body}),
                    vapid_private_key=self.vapid_private_key,
                    vapid_claims=self.vapid_claims
                )
            except WebPushException:
                pass # Expired sub
            except Exception as e:
                logger.error(f"Push failed: {e}")

    def format_trade_alert(self, trade_data: dict, event_type: str = "ENTRY"):
        symbol = trade_data.get('symbol')
        price = trade_data.get('entry_price') or trade_data.get('exit_price')
        emoji = "🚀" if event_type == "ENTRY" else "💰" if event_type == "EXIT" else "⚠️"
        
        msg = f"<b>{emoji} {event_type}: {symbol}</b>\n"
        msg += f"Price: ${price:.2f}\n"
        if event_type == "ENTRY":
            msg += f"Score: {trade_data.get('confluence_score'):.1f}%\n"
        elif event_type == "EXIT":
            msg += f"PnL: {trade_data.get('pnl_percentage', 0):.2f}%\n"
        return msg

notification_service = NotificationService()
