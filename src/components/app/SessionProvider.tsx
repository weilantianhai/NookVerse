import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Loader2Icon, LogInIcon } from "lucide-react";
import { BrandLogo, BrandMark } from "@/src/components/app/BrandLogo";
import { resolveSession, type ResolvedSession } from "@/src/lib/api";

interface SessionContextValue {
  status: "loading" | "ready";
  session: ResolvedSession | null;
  refresh: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

function LoginGate() {
  const returnPath =
    typeof window === "undefined"
      ? "/"
      : `${window.location.pathname}${window.location.search}`;
  return (
    <main className="studio-bg flex min-h-dvh items-center justify-center px-6">
      <section className="toy-panel w-full max-w-md rounded-3xl p-8">
        <BrandLogo size="lg" showTagline />
        <h1 className="font-display mt-6 text-3xl leading-tight text-[#2f241d]">
          推开门，布置你的微缩角落
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#78695a]">
          使用 Qoder 访客身份登录后，即可自由建造并保存房间，还可以拜访广场里的其他空间。
        </p>
        <a
          href={`/__qoder_auth/start?return_path=${encodeURIComponent(returnPath)}`}
          className="toy-btn mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2d5a44] text-sm font-bold text-[#fffcf5] hover:bg-[#356950]"
        >
          <LogInIcon className="size-4" />
          使用 Qoder 登录
        </a>
      </section>
    </main>
  );
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<"loading" | "ready">("loading");
  const [session, setSession] = useState<ResolvedSession | null>(null);

  const load = useCallback(async (force: boolean) => {
    setStatus("loading");
    const resolved = await resolveSession(force);
    setSession(resolved);
    setStatus("ready");
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const refresh = useCallback(async () => {
    await load(true);
  }, [load]);

  if (status === "loading" || !session) {
    return (
      <main className="studio-bg flex min-h-dvh flex-col items-center justify-center gap-4 text-[#78695a]">
        <div className="animate-toy-float">
          <BrandMark size="lg" />
        </div>
        <div className="flex items-center gap-2 text-xs font-bold tracking-[0.22em]">
          <Loader2Icon className="size-4 animate-spin text-[#2d5a44]" />
          <span>正在打开奇遇角落…</span>
        </div>
      </main>
    );
  }

  if (session.mode === "database" && !session.user) {
    return <LoginGate />;
  }

  return (
    <SessionContext.Provider value={{ status, session, refresh }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
