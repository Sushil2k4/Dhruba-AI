import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  useLocation,
} from "react-router-dom";
import { Github, ArrowUpRight } from "lucide-react";
import { MotionConfig, motion } from "framer-motion";
import Home from "./Home";
import { lazy, Suspense, useEffect } from "react";
const Dashboard = lazy(() => import("./Dashboard"));
import Incidents from "./Incidents";
import Lab from "./Lab";
import "@fontsource-variable/manrope";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./style.css";

function App() {
  const loc = useLocation();
  useEffect(() => {
    // Browsers can return a Promise from scrollTo. React expects a cleanup function or void.
    window.scrollTo(0, 0);
  }, [loc.pathname, loc.search]);
  const configured = import.meta.env.VITE_GITHUB_URL || "";
  const repo = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/i.test(configured)
    ? configured
    : "";
  return (
    <MotionConfig reducedMotion="user">
      <header>
        <div className="wrap bar">
          <Link to="/" className="brand">
            <img width="36" src="/star.svg" alt="" />
            Dhruba AI
          </Link>
          <nav>
            {["Overview", "Dashboard", "Incidents", "Reliability Lab"].map(
              (n, i) => (
                <NavLink
                  key={n}
                  to={["/", "/dashboard", "/incidents", "/lab"][i]}
                >
                  {n}
                </NavLink>
              ),
            )}
          </nav>
          <a
            className="github"
            href={
              repo || "https://github.com/search?q=dhruba-ai&type=repositories"
            }
            title={repo ? "View repository" : "Search GitHub for Dhruba AI"}
            target="_blank"
            rel="noreferrer"
          >
            <Github size={17} /> GitHub <ArrowUpRight size={15} />
          </a>
        </div>
      </header>
      <motion.main
        key={loc.pathname}
        initial={{ y: 4 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <Routes>
          <Route
            path="/dashboard"
            element={
              <Suspense
                fallback={<div className="wrap page">Loading dashboard…</div>}
              >
                <Dashboard />
              </Suspense>
            }
          />
          <Route path="/incidents" element={<Incidents />} />
          <Route path="/lab" element={<Lab />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </motion.main>
      <footer>
        <div className="wrap flex flex-wrap justify-between gap-3">
          <div>Dhruba AI &nbsp; / &nbsp; Constant Amidst Chaos.</div>
          <a href="http://localhost:8000/docs">API documentation ↗</a>
        </div>
      </footer>
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
