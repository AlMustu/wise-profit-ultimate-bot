import logging
from typing import Dict, List

logger = logging.getLogger("SwarmConsensus")

class SwarmConsensus:
    """
    The 'Boardroom' of AI Agents.
    Aggregates votes from diverse specialized models to form a Consensus.
    """
    
    def get_consensus(self, tech_vote: float, fund_vote: float, sent_vote: float, fractal_vote: float, alt_vote: float = 0.0) -> Dict:
        """
        Inputs: Votes normalized between -1.0 (Strong Sell) to +1.0 (Strong Buy).
        Alt Vote is optional (0.0 if not applicable).
        """
        
        # Weighted Consensus
        # Fractals and Tech are 'Timing' (40%)
        # Fundamentals are 'Direction' (30%)
        # Sentiment is 'Catalyst' (20%)
        # Alt Data is 'Alpha' (10%)
        
        # Adjust weights if Alt Data is present
        w_tech = 0.20
        w_fractal = 0.20
        w_fund = 0.30
        w_sent = 0.30
        w_alt = 0.0
        
        if alt_vote != 0.0:
            w_sent = 0.20
            w_alt = 0.10
        
        weighted_score = (
            (tech_vote * w_tech) + 
            (fractal_vote * w_fractal) + 
            (fund_vote * w_fund) + 
            (sent_vote * w_sent) +
            (alt_vote * w_alt)
        )
        
        agreement = 0
        votes = [tech_vote, fund_vote, sent_vote, fractal_vote, alt_vote]
        positive_votes = sum(1 for v in votes if v > 0.1)
        negative_votes = sum(1 for v in votes if v < -0.1)
        
        # Check Disagreement (e.g. Tech says Buy, Fund says Sell)
        if positive_votes > 0 and negative_votes > 0:
            status = "CONFLICT"
        elif abs(weighted_score) < 0.2:
            status = "NEUTRAL"
        else:
            status = "CONSENSUS"
            
        return {
            "score": weighted_score,
            "status": status,
            "votes": {
                "tech": tech_vote,
                "fractal": fractal_vote,
                "fund": fund_vote,
                "sent": sent_vote,
                "alt": alt_vote
            }
        }

swarm = SwarmConsensus()
