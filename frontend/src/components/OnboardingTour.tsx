import { useState, useEffect } from "react";
import { Joyride } from "react-joyride";

const TOUR_KEY = "mrt-onboarding-done";

const steps = [
  {
    target: "[data-tour='sidebar-nav']",
    content: "Navigate between pages using the sidebar menu.",
    placement: "right" as const,
  },
  {
    target: "[data-tour='search-btn']",
    content: "Search pages and stations with ⌘K.",
  },
  {
    target: "[data-tour='notifications']",
    content: "Real-time notifications appear here.",
  },
  {
    target: "[data-tour='language']",
    content: "Switch between English and Indonesian.",
  },
  { target: "[data-tour='theme']", content: "Toggle light and dark mode." },
  { target: "[data-tour='user-menu']", content: "Access profile and logout." },
];

export function OnboardingTour() {
  const [run, setRun] = useState(false);
  const [visible, setVisible] = useState(steps);

  useEffect(() => {
    if (!localStorage.getItem(TOUR_KEY)) {
      const timer = setTimeout(() => {
        // On a phone the sidebar, search and language are hidden.
        setVisible(steps.filter((s) => document.querySelector(s.target)?.checkVisibility()));
        setRun(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  return (
    <Joyride
      steps={visible}
      options={{ skipBeacon: true, closeButtonAction: "skip", primaryColor: "#0b7a82" }}
      run={run}
      continuous
      onEvent={(event) => {
        if (event.status === "finished" || event.status === "skipped") {
          localStorage.setItem(TOUR_KEY, "true");
          setRun(false);
        }
      }}
    />
  );
}
