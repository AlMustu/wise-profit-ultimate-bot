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

import { useEffect, useState } from "react";

// react-router-dom components
import { useLocation, NavLink } from "react-router-dom";

// prop-types is a library for typechecking of props.
import PropTypes from "prop-types";

// @mui material components
import List from "@mui/material/List";
import Divider from "@mui/material/Divider";
import Link from "@mui/material/Link";
import Icon from "@mui/material/Icon";
import Collapse from "@mui/material/Collapse";

// Vision UI Dashboard React components
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import VuiButton from "components/VuiButton";

// Vision UI Dashboard React example components
import SidenavCollapse from "examples/Sidenav/SidenavCollapse";
import SystemStatusCard from "examples/Sidenav/SystemStatusCard";
import TradingModeToggle from "examples/Sidenav/TradingModeToggle";

// Custom styles for the Sidenav
import SidenavRoot from "examples/Sidenav/SidenavRoot";
import sidenavLogoLabel from "examples/Sidenav/styles/sidenav";

// Vision UI Dashboard React context
import { useVisionUIController, setMiniSidenav, setTransparentSidenav } from "context";

// Vision UI Dashboard React icons
import { IoShieldCheckmarkSharp, IoChevronDown, IoChevronUp } from "react-icons/io5";

// function Sidenav({ color, brand, brandName, routes, ...rest }) {
function Sidenav({ color, brandName, routes, ...rest }) {
  const [controller, dispatch] = useVisionUIController();
  const { miniSidenav, transparentSidenav } = controller;
  const location = useLocation();
  const { pathname } = location;
  const collapseName = pathname.split("/").slice(1)[0];
  
  // Track which categories are expanded
  const [expandedCategories, setExpandedCategories] = useState({});

  const closeSidenav = () => setMiniSidenav(dispatch, true);
  
  // Toggle category expansion
  const toggleCategory = (categoryKey) => {
    setExpandedCategories(prev => ({
      ...prev,
      [categoryKey]: !prev[categoryKey]
    }));
  };
  
  // Auto-expand category containing active route on mount
  useEffect(() => {
    if (routes) {
      let currentCategory = null;
      routes.forEach((item) => {
        if (item.type === "title") {
          currentCategory = item.key;
        } else if (item.type === "collapse" && item.key === collapseName && currentCategory) {
          setExpandedCategories(prev => ({ ...prev, [currentCategory]: true }));
        }
      });
    }
  }, [collapseName, routes]);

  useEffect(() => {
    // A function that sets the mini state of the sidenav.
    function handleMiniSidenav() {
      setMiniSidenav(dispatch, window.innerWidth < 1200);
    }

    /** 
     The event listener that's calling the handleMiniSidenav function when resizing the window.
    */
    window.addEventListener("resize", handleMiniSidenav);

    // Call the handleMiniSidenav function to set the state with the initial value.
    handleMiniSidenav();

    // Remove event listener on cleanup
    return () => window.removeEventListener("resize", handleMiniSidenav);
  }, [dispatch, location]);

  useEffect(() => {
    if (window.innerWidth < 1440) {
      setTransparentSidenav(dispatch, false);
    }
  }, []);

  // Group routes by category
  const groupedRoutes = () => {
    const groups = [];
    let currentGroup = null;

    (routes || []).forEach((item) => {
      if (item.type === "title") {
        if (currentGroup) {
          groups.push(currentGroup);
        }
        currentGroup = {
          type: "category",
          title: item.title,
          key: item.key,
          items: []
        };
      } else if (item.type === "collapse" && currentGroup) {
        currentGroup.items.push(item);
      } else if (item.type === "divider") {
        if (currentGroup) {
          groups.push(currentGroup);
          currentGroup = null;
        }
        groups.push({ type: "divider", key: item.key });
      }
    });

    if (currentGroup) {
      groups.push(currentGroup);
    }

    return groups;
  };

  // Render a single route item
  const renderRouteItem = (item) => {
    const { name, icon, noCollapse, key, route, href } = item;

    if (href) {
      return (
        <Link
          href={href}
          key={key}
          target="_blank"
          rel="noreferrer"
          sx={{ textDecoration: "none" }}
        >
          <SidenavCollapse
            color={color}
            name={name}
            icon={icon}
            active={key === collapseName}
            noCollapse={noCollapse}
          />
        </Link>
      );
    }
    
    return (
      <NavLink to={route} key={key}>
        <SidenavCollapse
          color={color}
          key={key}
          name={name}
          icon={icon}
          active={key === collapseName}
          noCollapse={noCollapse}
        />
      </NavLink>
    );
  };

  // Render grouped routes with collapsible categories
  const renderRoutes = groupedRoutes().map((group) => {
    if (group.type === "divider") {
      return <Divider light key={group.key} />;
    }

    if (group.type === "category") {
      const isExpanded = expandedCategories[group.key] || false;
      const hasActiveItem = group.items.some(item => item.key === collapseName);

      return (
        <VuiBox key={group.key}>
          {/* Category Header - Clickable */}
          <VuiBox
            onClick={() => toggleCategory(group.key)}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              cursor: "pointer",
              pl: 3,
              pr: 2,
              mt: 2,
              mb: 0.5,
              ml: 1,
              mr: 1,
              py: 1,
              borderRadius: "8px",
              backgroundColor: isExpanded ? "rgba(0, 117, 255, 0.1)" : "transparent",
              border: hasActiveItem ? "1px solid rgba(0, 117, 255, 0.3)" : "1px solid transparent",
              transition: "all 0.2s ease",
              "&:hover": {
                backgroundColor: "rgba(0, 117, 255, 0.15)"
              }
            }}
          >
            <VuiTypography
              color={isExpanded || hasActiveItem ? "white" : "text"}
              display="block"
              variant="xxs"
              fontWeight="bold"
              textTransform="uppercase"
              letterSpacing={1.5}
              sx={{ opacity: isExpanded || hasActiveItem ? 0.9 : 0.5 }}
            >
              {group.title}
            </VuiTypography>
            <VuiBox color={isExpanded ? "info" : "text"} sx={{ opacity: 0.7 }}>
              {isExpanded ? <IoChevronUp size={14} /> : <IoChevronDown size={14} />}
            </VuiBox>
          </VuiBox>

          {/* Collapsible Items */}
          <Collapse in={isExpanded} timeout="auto" unmountOnExit>
            <List sx={{ pl: 1 }}>
              {group.items.map(renderRouteItem)}
            </List>
          </Collapse>
        </VuiBox>
      );
    }

    return null;
  });

  return (
    <SidenavRoot {...rest} variant="permanent" ownerState={{ transparentSidenav, miniSidenav }}>
      <VuiBox
        pt={3.5}
        pb={0.5}
        px={4}
        textAlign="center"
        sx={{
          overflow: "unset !important",
        }}
      >
        <VuiBox
          display={{ xs: "block", xl: "none" }}
          position="absolute"
          top={0}
          right={0}
          p={1.625}
          onClick={closeSidenav}
          sx={{ cursor: "pointer" }}
        >
          <VuiTypography variant="h6" color="text">
            <Icon sx={{ fontWeight: "bold" }}>close</Icon>
          </VuiTypography>
        </VuiBox>
        <VuiBox component={NavLink} to="/" display="flex" alignItems="center">
          <VuiBox
            sx={
              ((theme) => sidenavLogoLabel(theme, { miniSidenav }),
              {
                display: "flex",
                alignItems: "center",
                margin: "0 auto",
              })
            }
          >
            <VuiBox
              display="flex"
              sx={
                ((theme) => sidenavLogoLabel(theme, { miniSidenav, transparentSidenav }),
                {
                  mr: miniSidenav || (miniSidenav && transparentSidenav) ? 0 : 1,
                  color: "#0075FF"
                })
              }
            >
              <IoShieldCheckmarkSharp size="20px" />
            </VuiBox>
            <VuiTypography
              variant="button"
              textGradient={false}
              color="white"
              fontSize={12}
              letterSpacing={3}
              fontWeight="bold"
              sx={
                ((theme) => sidenavLogoLabel(theme, { miniSidenav, transparentSidenav }),
                {
                  opacity: miniSidenav || (miniSidenav && transparentSidenav) ? 0 : 1,
                  maxWidth: miniSidenav || (miniSidenav && transparentSidenav) ? 0 : "100%",
                  margin: "0 auto",
                  textTransform: "uppercase"
                })
              }
            >
              WISEPROFIT
            </VuiTypography>
          </VuiBox>
        </VuiBox>
      </VuiBox>
      <Divider light />
      <List sx={{ pt: 0, pb: 2 }}>{renderRoutes}</List>
      <VuiBox
        my={2}
        mx={2}
        mt="auto"
      >
        <TradingModeToggle />
        <VuiBox mt={2}>
          <SystemStatusCard />
        </VuiBox>
      </VuiBox>
    </SidenavRoot>
  );
}

// Setting default values for the props of Sidenav
Sidenav.defaultProps = {
  color: "info",
  // brand: "",
};

// Typechecking props for the Sidenav
Sidenav.propTypes = {
  color: PropTypes.oneOf(["primary", "secondary", "info", "success", "warning", "error", "dark"]),
  // brand: PropTypes.string,
  brandName: PropTypes.string.isRequired,
  routes: PropTypes.arrayOf(PropTypes.object).isRequired,
};

export default Sidenav;
