import { Check, Sparkles, X } from "lucide-react";
import { useStationStore } from "../state/stationStore";

export function DrinkDispensePopup() {
  const drink = useStationStore((state) => state.dispensedDrink);
  const close = useStationStore((state) => state.closeDrinkPopup);

  if (!drink) return null;

  return (
    <div className="fixed bottom-24 right-8 z-50 animate-bounce">
      <div className="flex items-center gap-3 rounded-2xl border border-pink-400/40 bg-slate-900/95 px-4 py-3 text-white shadow-2xl backdrop-blur-xl">
        <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-tr from-pink-500 to-rose-400 text-lg shadow-md shadow-pink-500/40">
          🥤
        </div>
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-pink-300">
            <Sparkles className="size-3" /> 自贩机掉落
          </div>
          <div className="text-sm font-bold text-white">{drink}</div>
          <p className="text-[10px] text-white/60">冰爽入喉，开启春日旅程！</p>
        </div>
        <button
          type="button"
          onClick={close}
          className="ml-2 rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
