import { ArrowLeftIcon, SparklesIcon } from "lucide-react";
import { Suspense, lazy } from "react";
import { SiteHeader } from "@/src/components/app/SiteHeader";
import { SessionProvider } from "@/src/components/app/SessionProvider";
import { HandheldOrientationGate } from "@/src/components/app/HandheldOrientationGate";
import { Toaster } from "@/components/ui/sonner";
import { Link, useRoute } from "@/src/lib/router";

const LobbyPage = lazy(() =>
  import("@/src/pages/LobbyPage").then((m) => ({ default: m.LobbyPage })),
);
const EditorPage = lazy(() =>
  import("@/src/pages/EditorPage").then((m) => ({ default: m.EditorPage })),
);
const ViewerPage = lazy(() =>
  import("@/src/pages/ViewerPage").then((m) => ({ default: m.ViewerPage })),
);

function RouteFallback() {
  return (
    <div className="studio-bg flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
        <div className="toy-panel inline-flex items-center gap-2.5 rounded-2xl bg-[#fffcf4] px-5 py-3 text-sm font-bold text-[#322720]">
          <SparklesIcon className="size-4 animate-spin text-[#d96b4b]" />
          <span>正在铺开微缩积木舞台…</span>
        </div>
      </main>
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="studio-bg min-h-dvh">
      <SiteHeader />
      <main className="mx-auto flex min-h-[65dvh] max-w-xl flex-col items-center justify-center px-4 text-center">
        <span className="toy-badge rounded-full bg-[#fef1d4] px-3 py-1 text-[10px] font-bold tracking-wider text-[#7d521d]">
          404 · 迷路走廊
        </span>
        <h1 className="font-display mt-4 text-4xl text-[#2f241d]">
          走到了没有灯的小走廊
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#78695a]">
          这条链接没有对应的微缩房间。回到大厅广场，重新挑一扇门吧。
        </p>
        <Link
          to="/"
          className="toy-btn mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-[#2d5a44] px-5 text-xs font-bold text-[#fffcf5]"
        >
          <ArrowLeftIcon className="size-4" />
          回到广场大厅
        </Link>
      </main>
    </div>
  );
}

function AppRoutes() {
  const route = useRoute();
  switch (route.name) {
    case "lobby":
      return <LobbyPage />;
    case "editor":
      return <EditorPage />;
    case "scene":
      return <ViewerPage sceneId={route.sceneId} />;
    default:
      return <NotFoundPage />;
  }
}

export default function App() {
  return (
    <SessionProvider>
      <Suspense fallback={<RouteFallback />}>
        <AppRoutes />
      </Suspense>
      <HandheldOrientationGate />
      <Toaster position="top-center" theme="light" closeButton />
    </SessionProvider>
  );
}
