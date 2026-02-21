/*!

=========================================================
* Vision UI Free React - v1.0.0
=========================================================

* Product Page: https://www.creative-tim.com/product/vision-ui-free-react
* Copyright 2021 Creative Tim (https://www.creative-tim.com/)
* Licensed under MIT (https://github.com/creativetimofficial/vision-ui-free-react/blob/master LICENSE.md)

* Design and Coded by Simmmple & Creative Tim

=========================================================

* The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

*/

/** 
  All of the routes for the Vision UI Dashboard React are added here,
  You can add a new route, customize the routes and delete the routes here.

  Once you add a new route on this file it will be visible automatically on
  the Sidenav.

  For adding a new route you can follow the existing routes in the routes array.
  1. The `type` key with the `collapse` value is used for a route.
  2. The `type` key with the `title` value is used for a title inside the Sidenav. 
  3. The `type` key with the `divider` value is used for a divider between Sidenav items.
  4. The `name` key is used for the name of the route on the Sidenav.
  5. The `key` key is used for the key of the route (It will help you with the key prop inside a loop).
  6. The `icon` key is used for the icon of the route on the Sidenav, you have to add a node.
  7. The `collapse` key is used for making a collapsible item on the Sidenav that has other routes
  inside (nested routes), you need to pass the nested routes inside an array as a value for the `collapse` key.
  8. The `route` key is used to store the route location which is used for the react router.
  9. The `href` key is used to store the external links location.
  10. The `title` key is only for the item with the type of `title` and its used for the title text on the Sidenav.
  10. The `component` key is used to store the component of its route.
*/

// Vision UI Dashboard React layouts
import Dashboard from "layouts/dashboard";
import Tables from "layouts/tables";
import Billing from "layouts/billing";
import RTL from "layouts/rtl";
import Profile from "layouts/profile";
import SignIn from "layouts/authentication/sign-in";
import SignUp from "layouts/authentication/sign-up";

// Wise Profit Trading Pages
import CryptoTrading from "layouts/crypto-trading";
import CFDConfig from "layouts/cfd-config";
import Portfolio from "layouts/portfolio";
import Performance from "layouts/performance";
import Configuration from "layouts/configuration";


// Vision UI Dashboard React icons
import { IoRocketSharp } from "react-icons/io5";
import { IoIosDocument } from "react-icons/io";
import { BsFillPersonFill } from "react-icons/bs";
import { IoBuild } from "react-icons/io5";
import { BsCreditCardFill } from "react-icons/bs";
import { IoStatsChart } from "react-icons/io5";
import { IoHome } from "react-icons/io5";
import { IoWallet } from "react-icons/io5";
import { IoSettings, IoKey, IoShield, IoFlash, IoDocument, IoCog, IoNotifications, IoAnalytics, IoCube } from "react-icons/io5";


// Institutional Layouts
import {
  MarketScanner, DataFeeds, MacroEconomic,
  BacktestEngine, AlphaResearch, Compliance, SystemHealth, RiskManager, OrderManager, Reports,
  TradingBots, AlertCenter, AnalyticsHub, StrategyBuilder, PredictionEngine, WealthDashboard
} from "layouts/institutional";
import TradeHistory from "layouts/institutional/TradeHistory";
import Homeworld from "layouts/institutional/Homeworld"; // Import Homeworld

// API Management
import ApiManagement from "layouts/api-management";

// Citadel Layout
import Citadel from "layouts/citadel";

const routes = [
  // --- COMMAND CENTER ---
  { type: "title", title: "Command Center", key: "command-section" },
  {
    type: "collapse",
    name: "Dashboard",
    key: "dashboard",
    route: "/dashboard",
    icon: <IoHome size="15px" color="inherit" />,
    component: Dashboard,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Homeworld (God Mode)",
    key: "homeworld",
    route: "/homeworld",
    icon: <IoCube size="15px" color="inherit" />,
    component: Homeworld,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Portfolio Hub",
    key: "portfolio",
    route: "/portfolio",
    icon: <IoWallet size="15px" color="inherit" />,
    component: Portfolio,
    noCollapse: true,
  },



  // --- INTELLIGENCE DIVISION ---
  { type: "title", title: "Intelligence Division", key: "intelligence-section" },
  {
    type: "collapse",
    name: "WISE PROFIT INTELLIGENCE",
    key: "citadel",
    route: "/citadel",
    icon: <IoCube size="15px" color="inherit" />,
    component: Citadel,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Market Scanner",
    key: "market-scanner",
    route: "/scanner",
    icon: <IoRocketSharp size="15px" color="inherit" />,
    component: MarketScanner,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Prediction Engine",
    key: "prediction-engine",
    route: "/prediction",
    icon: <IoRocketSharp size="15px" color="inherit" />,
    component: PredictionEngine,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Wealth Manager",
    key: "wealth-manager",
    route: "/wealth",
    icon: <IoWallet size="15px" color="inherit" />,
    component: WealthDashboard,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Alpha Research",
    key: "alpha-research",
    route: "/research",
    icon: <IoIosDocument size="15px" color="inherit" />,
    component: AlphaResearch,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Trade History",
    key: "trade-history",
    route: "/trades",
    icon: <IoIosDocument size="15px" color="inherit" />,
    component: TradeHistory,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Data Feeds",
    key: "data-feeds",
    route: "/feeds",
    icon: <IoStatsChart size="15px" color="inherit" />,
    component: DataFeeds,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Risk Manager",
    key: "risk-manager",
    route: "/risk",
    icon: <IoShield size="15px" color="inherit" />,
    component: RiskManager,
    noCollapse: true,
  },


  // --- EXECUTION HUB ---
  { type: "title", title: "Execution Hub", key: "execution-section" },
  {
    type: "collapse",
    name: "Backtest Engine",
    key: "backtest",
    route: "/backtest",
    icon: <IoBuild size="15px" color="inherit" />,
    component: BacktestEngine,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Order Manager",
    key: "order-manager",
    route: "/orders",
    icon: <IoFlash size="15px" color="inherit" />,
    component: OrderManager,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Live AI Signals",
    key: "crypto-trading",
    route: "/crypto-trading",
    icon: <IoRocketSharp size="15px" color="inherit" />,
    component: CryptoTrading,
    noCollapse: true,
  },

  // --- RISK & GOVERNANCE ---
  { type: "title", title: "Risk & Governance", key: "risk-section" },
  {
    type: "collapse",
    name: "Compliance Desk",
    key: "compliance",
    route: "/compliance",
    icon: <BsFillPersonFill size="15px" color="inherit" />,
    component: Compliance,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Reports & Analytics",
    key: "reports",
    route: "/reports",
    icon: <IoDocument size="15px" color="inherit" />,
    component: Reports,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Engine Settings",
    key: "configuration",
    route: "/configuration",
    icon: <IoSettings size="15px" color="inherit" />,
    component: Configuration,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Performance Audit",
    key: "performance",
    route: "/performance",
    icon: <IoStatsChart size="15px" color="inherit" />,
    component: Performance,
    noCollapse: true,
  },

  // --- SYSTEM INFRASTRUCTURE ---
  { type: "title", title: "System Infra", key: "system-section" },
  {
    type: "collapse",
    name: "Health Monitor",
    key: "health",
    route: "/health",
    icon: <IoBuild size="15px" color="inherit" />,
    component: SystemHealth,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "API Management",
    key: "api-management",
    route: "/api-management",
    icon: <IoKey size="15px" color="inherit" />,
    component: ApiManagement,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Trading Bots",
    key: "bots",
    route: "/bots",
    icon: <IoCog size="15px" color="inherit" />,
    component: TradingBots,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Alert Center",
    key: "alerts",
    route: "/alerts",
    icon: <IoNotifications size="15px" color="inherit" />,
    component: AlertCenter,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Analytics Hub",
    key: "analytics",
    route: "/analytics",
    icon: <IoAnalytics size="15px" color="inherit" />,
    component: AnalyticsHub,
    noCollapse: true,
  },
  {
    type: "collapse",
    name: "Strategy Lab",
    key: "strategy",
    route: "/strategy",
    icon: <IoCube size="15px" color="inherit" />,
    component: StrategyBuilder,
    noCollapse: true,
  },
];

export default routes;
