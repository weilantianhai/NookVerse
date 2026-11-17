import {
  useCallback,
  useEffect,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import { BRAND_EN, BRAND_FULL } from "@/src/lib/brand";

export type AppRoute =
  | { name: "lobby" }
  | { name: "editor" }
  | { name: "scene"; sceneId: string }
  | { name: "notFound" };

const listeners = new Set<() => void>();
let listening = false;

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  if (!listening && typeof window !== "undefined") {
    window.addEventListener("popstate", notify);
    listening = true;
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function parseRoute(pathname: string): AppRoute {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return { name: "lobby" };
  if (path === "/room") return { name: "editor" };
  const scene = path.match(/^\/room\/([^/]+)$/);
  if (scene) return { name: "scene", sceneId: decodeURIComponent(scene[1]) };
  return { name: "notFound" };
}

export function useRoute(): AppRoute {
  const pathname = useSyncExternalStore(
    subscribe,
    () => window.location.pathname,
    () => "/",
  );
  return parseRoute(pathname);
}

export function navigate(to: string, { replace = false } = {}) {
  if (typeof window === "undefined") return;
  if (window.location.pathname === to) return;
  if (replace) window.history.replaceState(null, "", to);
  else window.history.pushState(null, "", to);
  notify();
  window.scrollTo({ top: 0, behavior: "instant" });
}

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  children: ReactNode;
}

export function Link({ to, children, onClick, ...props }: LinkProps) {
  const handleClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigate(to);
    },
    [onClick, to],
  );

  return (
    <a href={to} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${BRAND_EN}` : `${BRAND_FULL} · 3D 房间搭配`;
    return () => {
      document.title = `${BRAND_FULL} · 3D 房间搭配`;
    };
  }, [title]);
}
