import { useEffect, useState } from "react";

type Scheme = "light" | "dark";

function getSystemScheme(): Scheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getRenderedScheme(): Scheme {
  if (typeof document === "undefined") return "light";
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta?.content === "light" || meta?.content === "dark") {
    return meta.content;
  }
  return getSystemScheme();
}

export function ThemeToggle() {
  const [rendered, setRendered] = useState<Scheme>(() => getRenderedScheme());

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== "color-scheme") return;
      const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
      const next = e.newValue === "light" || e.newValue === "dark" ? e.newValue : "light dark";
      if (meta) meta.content = next;
      setRendered(getRenderedScheme());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const handleToggle = () => {
    const target: Scheme = rendered === "dark" ? "light" : "dark";
    const system = getSystemScheme();
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');

    try {
      if (target === system) {
        localStorage.removeItem("color-scheme");
        if (meta) meta.content = "light dark";
      } else {
        localStorage.setItem("color-scheme", target);
        if (meta) meta.content = target;
      }
    } catch {
      if (meta) meta.content = target;
    }
    setRendered(target);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      className="btn-tertiary min-h-[40px] px-3 text-xs sm:text-sm"
      aria-label={rendered === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap"}
      title={rendered === "dark" ? "Ganti ke tema terang" : "Ganti ke tema gelap"}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {rendered === "dark" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </>
        ) : (
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        )}
      </svg>
      <span className="hidden sm:inline">{rendered === "dark" ? "Terang" : "Gelap"}</span>
    </button>
  );
}
