use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct NewsEvent {
    pub headline: String,
    pub source: String,
    pub timestamp: i64,
}

pub struct EventSniper {
    pub keywords: Vec<String>,
}

impl EventSniper {
    pub fn new() -> Self {
        EventSniper {
            keywords: vec![
                "CPI".to_string(), 
                "Rate Hike".to_string(), 
                "Inflation".to_string()
            ]
        }
    }

    pub fn parse_signal(&self, headline: &str) -> Option<String> {
        // Fast string matching (simulating regex optimization)
        if headline.contains("CPI higher") {
            return Some("SELL_RISK".to_string());
        }
        if headline.contains("Rate Cut") {
            return Some("BUY_RISK".to_string());
        }
        
        None
    }
}
