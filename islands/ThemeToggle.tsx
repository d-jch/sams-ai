import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";

export default function ThemeToggle() {
  const isLight = useSignal(false);

  // Sync signal from DOM after hydration (anti-FOUC script may have changed it)
  useEffect(() => {
    isLight.value = document.documentElement.getAttribute("data-theme") ===
      "light";
  }, []);

  // Persist to localStorage and update DOM
  useEffect(() => {
    const theme = isLight.value ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("theme", theme);
    } catch (_) {
      // storage unavailable
    }
  }, [isLight.value]);

  return (
    <label class="swap swap-rotate">
      <input
        type="checkbox"
        value="light"
        class="theme-controller"
        checked={isLight.value}
        onChange={() => {
          isLight.value = !isLight.value;
        }}
      />
      {/* moon — shown when unchecked (dark theme) */}
      <svg
        class="swap-off w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
      {/* sun — shown when checked (light theme) */}
      <svg
        class="swap-on w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="12" cy="12" r="5" />
        <line x1="12" y1="1" x2="12" y2="3" />
        <line x1="12" y1="21" x2="12" y2="23" />
        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
        <line x1="1" y1="12" x2="3" y2="12" />
        <line x1="21" y1="12" x2="23" y2="12" />
        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
      </svg>
    </label>
  );
}
