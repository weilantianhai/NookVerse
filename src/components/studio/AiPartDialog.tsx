import {
  BoxIcon,
  CheckIcon,
  Loader2Icon,
  SparklesIcon,
  WandSparklesIcon,
  XIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { PartPreview } from "@/src/components/scene/PartPreview";
import { PartGlyph } from "@/src/components/studio/PartGlyph";
import { generatePart, saveMyPart } from "@/src/lib/api";
import { useSceneStore } from "@/src/store/useSceneStore";
import {
  FOOTPRINT_LABEL,
  HEIGHT_TIER_LABEL,
  HEIGHT_TIER_MAX,
  LAYER_META,
  type Footprint,
  type HeightTier,
  type PartLayer,
  type PartSpec,
} from "@/src/types/scene";
import { cn } from "@/lib/utils";

const FOOTPRINTS: Footprint[] = [
  [1, 1],
  [2, 1],
  [2, 2],
];
const TIERS: HeightTier[] = ["flat", "low", "medium", "high"];
const PROMPT_EXAMPLES = [
  "一张矮矮的胡桃木圆茶几，带一圈奶油色桌沿",
  "一盏宣纸罩细杆落地灯，底座圆润",
  "给沙发配一只焦糖橘色亚麻抱枕",
];

function FootprintMini({ footprint }: { footprint: Footprint }) {
  return (
    <span
      className="grid gap-[3px]"
      style={{
        gridTemplateColumns: `repeat(${footprint[0]}, 9px)`,
        gridTemplateRows: `repeat(${footprint[1]}, 9px)`,
      }}
      aria-hidden="true"
    >
      {Array.from({ length: footprint[0] * footprint[1] }, (_, index) => (
        <span
          key={index}
          className="rounded-[2px] border border-current bg-current/30"
        />
      ))}
    </span>
  );
}

export function AiPartDialog({
  open,
  onOpenChange,
  onConfirmed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirmed?: (spec: PartSpec) => void;
}) {
  const addCustomPart = useSceneStore((state) => state.addCustomPart);
  const aiLayers: PartLayer[] = ["rug", "furniture", "prop"];
  const [layer, setLayer] = useState<PartLayer>("furniture");
  const [footprint, setFootprint] = useState<Footprint>([1, 1]);
  const [tier, setTier] = useState<HeightTier>("low");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{
    spec: PartSpec;
    source: "deepseek" | "mock";
    warning?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const effectiveTier: HeightTier = layer === "rug" ? "flat" : tier;
  const canGenerate = prompt.trim().length > 0 && !loading;
  const specTitle = result?.spec.name ?? "等待施法生成";

  const example = useMemo(
    () => PROMPT_EXAMPLES[Math.floor(Math.random() * PROMPT_EXAMPLES.length)],
    [],
  );

  const handleGenerate = async () => {
    if (!canGenerate) {
      toast.error("先用一句话描述你想要的部件。");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const generated = await generatePart({
        prompt: prompt.trim(),
        layer,
        footprint,
        heightTier: effectiveTier,
      });
      setResult({
        spec: generated.spec,
        source: generated.source,
        ...(generated.warning ? { warning: generated.warning } : {}),
      });
      if (generated.source === "mock") {
        toast.info("当前使用本地兜底建模，预览仍可正常入库。");
      }
    } catch (generationError) {
      const message =
        generationError instanceof Error
          ? generationError.message
          : "生成失败，请稍后重试。";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!result) return;
    setConfirming(true);
    try {
      const saved = await saveMyPart(result.spec);
      addCustomPart(saved);
      toast.success(`「${saved.name}」已存入个人部件库`);
      onOpenChange(false);
      setResult(null);
      setPrompt("");
      onConfirmed?.(saved);
    } catch (confirmError) {
      toast.error(
        confirmError instanceof Error ? confirmError.message : "入库失败，请重试。",
      );
    } finally {
      setConfirming(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="game-panel-cream max-h-[92dvh] max-w-5xl overflow-y-auto rounded-[30px] border-0 bg-[#f7f3e4] p-0 sm:max-w-5xl handheld-landscape:max-h-[94dvh]"
      >
        <div className="grid lg:grid-cols-[minmax(0,1fr)_390px] handheld-landscape:grid-cols-[minmax(0,1fr)_280px]">
          <div className="p-6 sm:p-7 handheld-landscape:p-4">
            <DialogHeader>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#fef1c7] px-3 py-1 text-[10px] font-bold text-[#8a5c14]">
                <SparklesIcon className="size-3 text-[#d96b4b]" />
                AI 灵感造物工坊
              </span>
              <DialogTitle className="font-display mt-2.5 text-2xl text-[#36312a]">
                用一句话，造一件专属手办家具
              </DialogTitle>
              <DialogDescription className="max-w-lg text-xs leading-5 text-[#867969]">
                设定摆放层级与尺寸规格，再描述造型和配色；生成的部件会立刻进入你的个人部件盒。
              </DialogDescription>
            </DialogHeader>

            <div className="mt-6 space-y-5">
              <fieldset>
                <legend className="mb-2 text-xs font-bold text-[#36312a]">
                  1. 选择所在层级
                </legend>
                <div className="grid grid-cols-3 gap-2.5">
                  {aiLayers.map((value) => {
                    const active = layer === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => {
                          setLayer(value);
                          if (value === "rug") setTier("flat");
                          setResult(null);
                        }}
                        className={cn(
                          "rounded-2xl px-3 py-2.5 text-left transition-all",
                          active
                            ? "bg-[#86b963] text-white shadow-sm ring-2 ring-[#fff9df]"
                            : "bg-[#fbf8ee] text-[#36312a] shadow-xs hover:bg-[#fffdf6]",
                        )}
                      >
                        <span className="block text-sm font-bold">
                          {LAYER_META[value].label}
                        </span>
                        <span
                          className={cn(
                            "mt-0.5 block text-[10px] leading-4",
                            active ? "text-white/85" : "text-[#867969]",
                          )}
                        >
                          {LAYER_META[value].description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-xs font-bold text-[#36312a]">
                  2. 占地规格
                </legend>
                <div className="flex flex-wrap gap-2.5">
                  {FOOTPRINTS.map((value) => {
                    const selected = footprint.join(",") === value.join(",");
                    return (
                      <button
                        key={value.join(",")}
                        type="button"
                        onClick={() => {
                          setFootprint(value);
                          setResult(null);
                        }}
                        className={cn(
                          "flex min-w-28 items-center gap-3 rounded-2xl px-3.5 py-2 text-sm transition-all",
                          selected
                            ? "game-btn-active"
                            : "bg-[#fbf8ee] text-[#36312a] shadow-xs hover:bg-[#fffdf6]",
                        )}
                      >
                        <FootprintMini footprint={value} />
                        <span className="text-left">
                          <span className="block text-xs font-bold">
                            {FOOTPRINT_LABEL[value.join(",")]}
                          </span>
                          <span className="text-[10px] opacity-75">
                            {value[0] * value[1]} 格
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-xs font-bold text-[#36312a]">
                  3. 高度档位
                </legend>
                <div className="flex flex-wrap gap-2">
                  {TIERS.map((value) => {
                    const disabled = layer === "rug" && value !== "flat";
                    const active = effectiveTier === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setTier(value);
                          setResult(null);
                        }}
                        className={cn(
                          "rounded-full px-3.5 py-1.5 text-xs font-bold transition-all",
                          active
                            ? "bg-[#36312a] text-[#faf6ea] shadow-xs"
                            : "bg-[#fbf8ee] text-[#463b31] shadow-xs hover:bg-[#ebe5d3]",
                          disabled && "cursor-not-allowed opacity-35",
                        )}
                      >
                        {HEIGHT_TIER_LABEL[value]} · ≤{HEIGHT_TIER_MAX[value]}m
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <div className="mb-2 flex items-end justify-between">
                  <label
                    htmlFor="ai-prompt"
                    className="text-xs font-bold text-[#36312a]"
                  >
                    4. 描述外观与配色
                  </label>
                  <span className="text-[10px] font-bold tabular-nums text-[#867969]">
                    {prompt.length} / 300
                  </span>
                </div>
                <Textarea
                  id="ai-prompt"
                  value={prompt}
                  onChange={(event) => {
                    setPrompt(event.target.value.slice(0, 300));
                    setResult(null);
                  }}
                  rows={3}
                  placeholder={`例如：${example}`}
                  className="min-h-24 resize-none rounded-2xl border border-[#463b31]/15 bg-[#fbf8ee] text-sm leading-6 focus-visible:border-[#86b963]"
                />
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {PROMPT_EXAMPLES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setPrompt(item);
                        setResult(null);
                      }}
                      className="rounded-full bg-[#ebe5d3] px-2.5 py-1 text-[10px] font-semibold text-[#6b5e50] transition-colors hover:bg-[#fef1c7] hover:text-[#36312a]"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <p className="rounded-2xl bg-[#fde2d8] px-3 py-2 text-xs font-bold text-[#9c2818]">
                  {error}
                </p>
              )}
            </div>

            <DialogFooter className="mt-6 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                disabled={loading || confirming}
                className="h-10 rounded-full bg-[#ebe5d3] px-5 text-xs font-bold text-[#463b31] transition-colors hover:bg-[#dfd7c2]"
              >
                先逛逛
              </button>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={!canGenerate}
                className="game-btn-active inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-xs font-bold disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" />
                    正在塑造手办模型…
                  </>
                ) : (
                  <>
                    <WandSparklesIcon className="size-4" />
                    生成 3D 预览
                  </>
                )}
              </button>
            </DialogFooter>
          </div>

          {/* 右侧：深可可手办转台实时预览（对标参考图四双拼卡片） */}
          <aside className="relative flex flex-col bg-[#36312a] text-[#faf6ea]">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="关闭造物弹窗"
              className="game-close-btn absolute right-4 top-4 z-10 grid size-8 place-items-center rounded-full"
            >
              <XIcon className="size-4" />
            </button>

            <div className="flex items-center justify-between px-5 pr-14 pt-5">
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-[0.2em] text-[#d5cbb8]/75">
                  手办转台预览
                </p>
                <p className="font-display mt-0.5 truncate text-lg text-[#faf6ea]">
                  {specTitle}
                </p>
              </div>
              {result && (
                <span className="rounded-full bg-[#4a4339] px-2.5 py-0.5 text-[10px] font-bold text-[#f6d55c]">
                  {result.source === "deepseek" ? "DeepSeek" : "本地兜底"}
                </span>
              )}
            </div>

            <div className="relative m-4 flex-1 overflow-hidden rounded-[22px] bg-[#f7efe1] shadow-inner">
              {result ? (
                <PartPreview spec={result.spec} className="h-72 w-full handheld-landscape:h-44 lg:h-full" />
              ) : (
                <div className="flex h-64 flex-col items-center justify-center gap-3 px-8 text-center text-[#78695a] handheld-landscape:h-44 lg:h-full">
                  <span className="grid size-14 place-items-center rounded-2xl bg-[#fbf8ee] text-[#6e8f53] shadow-xs">
                    {layer === "rug" ? (
                      <BoxIcon className="size-6" />
                    ) : (
                      <SparklesIcon className="size-6" />
                    )}
                  </span>
                  <p className="text-xs font-medium leading-5">
                    生成后会出现在 2.5D 转台上。
                    <br />
                    按住可 360° 环视细节。
                  </p>
                </div>
              )}
            </div>

            {result && (
              <div className="px-5">
                <div className="mb-3 grid grid-cols-2 gap-2 text-[11px] font-bold">
                  <div className="rounded-xl bg-[#474037] px-2.5 py-1.5 text-[#faf6ea]">
                    <span className="block text-[9px] text-[#c7bdab]">层级</span>
                    {LAYER_META[result.spec.layer].label}
                  </div>
                  <div className="rounded-xl bg-[#474037] px-2.5 py-1.5 text-[#faf6ea]">
                    <span className="block text-[9px] text-[#c7bdab]">占地</span>
                    {FOOTPRINT_LABEL[result.spec.footprint.join(",")]}
                  </div>
                  <div className="rounded-xl bg-[#474037] px-2.5 py-1.5 text-[#faf6ea]">
                    <span className="block text-[9px] text-[#c7bdab]">高度</span>
                    {HEIGHT_TIER_LABEL[result.spec.heightTier]}
                  </div>
                  <div className="rounded-xl bg-[#474037] px-2.5 py-1.5 text-[#faf6ea]">
                    <span className="block text-[9px] text-[#c7bdab]">图元</span>
                    {result.spec.primitives.length} 个
                  </div>
                </div>
                {result.warning && (
                  <p className="mb-2.5 text-[10px] font-semibold leading-4 text-[#f6d55c]">
                    {result.warning}
                  </p>
                )}
                <div className="mb-3 flex items-center gap-2.5">
                  <PartGlyph
                    spec={result.spec}
                    className="size-10 shrink-0 rounded-xl"
                  />
                  <p className="line-clamp-2 text-[10px] font-medium leading-4 text-[#ded6c6]">
                    {result.spec.prompt ?? "参数化生成的部件"}
                  </p>
                </div>
              </div>
            )}

            <div className="p-4 pt-0">
              <button
                type="button"
                disabled={!result || confirming}
                onClick={handleConfirm}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#86b963] text-xs font-bold text-white shadow-md transition-all hover:bg-[#95c772] disabled:opacity-45"
              >
                {confirming ? (
                  <>
                    <Loader2Icon className="size-4 animate-spin" />
                    正在存入部件盒…
                  </>
                ) : (
                  <>
                    <CheckIcon className="size-4" />
                    确认并放入部件盒
                  </>
                )}
              </button>
              <p className="mt-2 text-center text-[10px] font-medium text-[#c7bdab]">
                入库后自动选中，点击网格或拖入即可安放
              </p>
            </div>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
