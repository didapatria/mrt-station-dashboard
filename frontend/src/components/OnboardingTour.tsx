import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Joyride } from "react-joyride";

const TOUR_KEY = "mrt-onboarding-done";

const steps = [
  {
    target: "[data-tour='sidebar-nav']",
    contentKey: "tour.sidebar",
    placement: "right",
  },
  {
    target: "[data-tour='search-btn']",
    contentKey: "tour.search",
  },
  {
    target: "[data-tour='notifications']",
    contentKey: "tour.notifications",
  },
  {
    target: "[data-tour='language']",
    contentKey: "tour.language",
  },
  { target: "[data-tour='theme']", contentKey: "tour.theme" },
  { target: "[data-tour='user-menu']", contentKey: "tour.user" },
] as const;

export function OnboardingTour() {
  const { t } = useTranslation();
  const [run, setRun] = useState(false);
  const [visible, setVisible] = useState<readonly (typeof steps)[number][]>(steps);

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
      steps={visible.map(({ contentKey, ...step }) => ({ ...step, content: t(contentKey) }))}
      locale={{
        back: t("tour.back"),
        close: t("tour.close"),
        last: t("tour.last"),
        next: t("tour.next"),
        skip: t("tour.skip"),
      }}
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
