import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  useLocation,
} from "react-router-dom";
import { Github, ArrowUpRight, Play, Pause } from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import Home from "./Home";
import Incidents from "./Incidents";
import Lab from "./Lab";
import "@fontsource-variable/manrope";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "./style.css";
import "./observatory/story.css";
import Ambience from "./console/Ambience";
import { Wait } from "./ui";
import "./console/environment.css";

const Dashboard = lazy(() => import("./Dashboard"));
const links = [
  ["/", "Overview"],
  ["/dashboard", "Dashboard"],
  ["/incidents", "Incidents"],
  ["/lab", "Reliability Lab"],
];
const configured = import.meta.env.VITE_GITHUB_URL || "";
const repo = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/i.test(configured)
  ? configured
  : "https://github.com/Sushil2k4/Dhruba-AI";
function App() {
  const loc = useLocation();
  const [paused, pause] = useState(false);
  const current = links.find((l) => l[0] === loc.pathname) ?? links[0];
  const home = current[0] === "/";
  const incidentId = new URLSearchParams(loc.search).get("id");
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title =
      "Dhruba AI · " + (home ? "Constant Amidst Chaos." : current[1]);
  }, [loc.pathname, incidentId, home, current]);
  return (
    <MotionConfig reducedMotion={paused ? "always" : "user"}>
      <div
        className={home ? "experience" : "console"}
        data-paused={paused ? "" : undefined}
      >
        {!home && <Ambience />}
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header>
          <div className="wrap bar">
            <Link to="/" className="brand">
              <img width="36" src="/star.svg" alt="" />
              <span>Dhruba AI</span>
            </Link>
            <nav aria-label="Main">
              {links.map(([path, label]) => (
                <NavLink key={path} to={path}>
                  {label}
                  {path === current[0] && (
                    <motion.span
                      className="route-marker"
                      aria-hidden="true"
                      layoutId="route-marker"
                      transition={{
                        duration: paused ? 0 : 0.32,
                        ease: [0.22, 0.7, 0.2, 1],
                      }}
                    />
                  )}
                </NavLink>
              ))}
            </nav>
            {!home && (
              <button
                className="hold"
                aria-label={paused ? "Resume motion" : "Pause motion"}
                title={paused ? "Resume motion" : "Pause motion"}
                onClick={() => pause(!paused)}
              >
                {paused ? <Play size={15} /> : <Pause size={15} />}
              </button>
            )}
            <a className="github" href={repo} target="_blank" rel="noreferrer">
              <Github size={16} /> GitHub <ArrowUpRight size={15} />
            </a>
          </div>
        </header>
        <main id="main" key={loc.pathname}>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <Suspense
                  fallback={
                    <div className="wrap page">
                      <Wait />
                    </div>
                  }
                >
                  <Dashboard paused={paused} />
                </Suspense>
              }
            />
            <Route path="/incidents" element={<Incidents />} />
            <Route path="/lab" element={<Lab />} />
            <Route path="*" element={<Home paused={paused} pause={pause} />} />
          </Routes>
        </main>
        <footer>
          <div className="wrap row">
            <span>Dhruba AI &nbsp; / &nbsp; Constant Amidst Chaos.</span>
            <a href="http://localhost:8000/docs">API documentation ↗</a>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
