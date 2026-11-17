import { useEffect, useState } from "react";

export const HANDHELD_LANDSCAPE_QUERY =
  "(orientation: landscape) and (max-width: 1023px) and (max-height: 600px)";
export const HANDHELD_PORTRAIT_QUERY =
  "(any-pointer: coarse) and (orientation: portrait) and (max-width: 767px)";

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setMatches(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}
