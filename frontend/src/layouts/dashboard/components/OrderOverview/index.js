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

import React, { useState, useEffect } from "react";

// @mui material components
import Card from "@mui/material/Card";

// Vision UI Dashboard React components
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";

// React icons
import { IoRocketSharp, IoShieldCheckmarkSharp, IoPulseSharp, IoFlashSharp } from "react-icons/io5";
import { BsCheckCircleFill } from "react-icons/bs";

// Vision UI Dashboard React example components
import TimelineItem from "examples/Timeline/TimelineItem";

// Vision UI Dashboard theme imports
import palette from "assets/theme/base/colors";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

const ICON_MAP = {
  signal: <IoRocketSharp size="16px" color={palette.info.main} />,
  risk: <IoShieldCheckmarkSharp size="16px" color={palette.success.main} />,
  execution: <IoFlashSharp size="16px" color={palette.warning.main} />,
  alert: <IoPulseSharp size="16px" color={palette.error.main} />,
  compliance: <IoShieldCheckmarkSharp size="16px" color={palette.info.main} />,
};

function ExecutionAudit() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const response = await fetch(`${API_BASE}/api/dashboard/audit/events?limit=6`);
        if (response.ok) {
          const data = await response.json();
          setEvents(Array.isArray(data) ? data : Array.isArray(data?.events) ? data.events : []);
        }
      } catch (error) {
        console.warn("Audit event fetch failed:", error);
        setEvents([{ type: "signal", title: "Waiting for trading engine...", timestamp: new Date().toISOString() }]);
      } finally {
        setLoading(false);
      }
    };

    fetchEvents();
    const interval = setInterval(fetchEvents, 5000);
    return () => clearInterval(interval);
  }, []);

  const formatTimestamp = (isoString) => {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "JUST NOW";
    if (diffMins < 60) return `${diffMins} MINS AGO`;
    return `${Math.floor(diffMins / 60)} HOURS AGO`;
  };

  return (
    <Card className="h-100">
      <VuiBox mb="16px">
        <VuiTypography variant="lg" fontWeight="bold" mb="5px" color="white">
          Execution Audit
        </VuiTypography>
        <VuiBox mb={2}>
          <VuiBox display="flex" alignItems="center">
            <BsCheckCircleFill color="green" size="15px" mr="5px" />
            <VuiTypography variant="button" color="text" fontWeight="medium" ml="5px" mr="2px">
              {loading ? "CONNECTING" : "LIVE"}
            </VuiTypography>{" "}
            <VuiTypography variant="button" color="text" fontWeight="regular">
              {" "}
              Alpha Monitoring Active
            </VuiTypography>
          </VuiBox>
        </VuiBox>
      </VuiBox>
      <VuiBox>
        {events.map((event, index) => (
          <TimelineItem
            key={index}
            icon={ICON_MAP[event.type] || ICON_MAP.signal}
            title={event.title}
            dateTime={formatTimestamp(event.timestamp)}
          />
        ))}
      </VuiBox>
    </Card>
  );
}

export default ExecutionAudit;
