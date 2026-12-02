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
      className="btn-secondary text-sm"
      aria-label={rendered === "dark" ? "Ubah ke tema terang" : "Ubah ke tema gelap"}
    >
      <span aria-hidden="true">{rendered === "dark" ? "☀" : "☾"}</span>
      <span>{rendered === "dark" ? "Terang" : "Gelap"}</span>
    </button>
  );
}
