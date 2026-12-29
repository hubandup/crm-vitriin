"use client";

import { useTransition } from "react";
import { setTheme } from "@/app/(app)/actions";
import { IconMoon, IconSun } from "@/components/icons";

/** Bascule entre le thème sombre et le thème clair. L'effet est immédiat, le serveur mémorise ensuite le choix. */
export function ThemeToggle() {
  const [, startTransition] = useTransition();

  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "clair" ? "sombre" : "clair";
    root.dataset.theme = next;
    startTransition(async () => {
      await setTheme(next);
    });
  };

  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label="Changer de thème : sombre ou clair">
      <span>
        <i>
          <span className="moon">
            <IconMoon />
          </span>
          <span className="sun">
            <IconSun />
          </span>
        </i>
      </span>
    </button>
  );
}
