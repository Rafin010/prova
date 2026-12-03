const MOTION_KEY = "prova-reduced-motion";

export function isReducedMotion(): boolean {
  try {
    return localStorage.getItem(MOTION_KEY) === "1";
  } catch {
    return false;
  }
}

export function applyReducedMotion(reduced: boolean) {
  document.documentElement.classList.toggle("reduce-motion", reduced);
}

export function setReducedMotion(reduced: boolean) {
  try {
    if (reduced) localStorage.setItem(MOTION_KEY, "1");
    else localStorage.removeItem(MOTION_KEY);
  } catch {
    /* private mode: apply for this session only */
  }
  applyReducedMotion(reduced);
}
