import { useEffect, useState } from "react";

export function useSidebar() {
  const [collapsed, setCollapsed] = useState(() =>
    localStorage.getItem("sidebar_collapsed") === "true"
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem("sidebar_collapsed", String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    const onRoute = () => setMobileOpen(false);
    window.addEventListener("popstate", onRoute);
    return () => window.removeEventListener("popstate", onRoute);
  }, []);

  return { collapsed, toggle: () => setCollapsed(c => !c), mobileOpen, setMobileOpen };
}