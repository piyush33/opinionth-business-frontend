// When any picture fails to load (a deleted upload, an old host, a bad
// link), show a neutral tile instead of the browser's broken-image icon.
// One capture listener covers every <img>, including next/image.
const FALLBACK = "/image-missing.svg";

export function installImageFallback() {
  if (typeof window === "undefined" || (window as any).__imgFallback) return;
  (window as any).__imgFallback = true;
  window.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || img.dataset.fallback) return;
      img.dataset.fallback = "1";
      img.removeAttribute("srcset");
      img.src = FALLBACK;
      img.alt = img.alt ? `${img.alt} (image unavailable)` : "";
    },
    true,
  );
}
