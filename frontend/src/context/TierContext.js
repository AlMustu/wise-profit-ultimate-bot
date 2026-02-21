
import { createContext, useContext, useState, useEffect } from "react";

// The Hedge Fund Tier System
const TierContext = createContext();

export const TierProvider = ({ children }) => {
    // Default to "PRO" for the Owner (User), but switchable for testing
    // Values: "FREE", "PRO", "INSTITUTIONAL"
    const [tier, setTier] = useState("PRO");

    const features = {
        FREE: {
            maxPairs: 3,
            aiModels: ["Technical"],
            stealthMode: false,
            astrology: false,
            realtimeSpeed: "1m",
        },
        PRO: {
            maxPairs: 50,
            aiModels: ["Technical", "Fundamental", "Sentiment", "Swarm"],
            stealthMode: true,
            astrology: true,
            realtimeSpeed: "1s",
        },
        INSTITUTIONAL: {
            maxPairs: 9999,
            aiModels: ["ALL", "Satellite", "DarkPool"],
            stealthMode: true,
            astrology: true,
            realtimeSpeed: "tick",
        }
    };

    const currentFeatures = features[tier] || features.FREE;

    // Simulator for Admin Panel toggle
    const upgradeTier = (newTier) => setTier(newTier);

    return (
        <TierContext.Provider value={{ tier, features: currentFeatures, upgradeTier }}>
            {children}
        </TierContext.Provider>
    );
};

export const useTier = () => useContext(TierContext);
