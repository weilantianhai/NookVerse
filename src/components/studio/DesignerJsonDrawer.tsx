import {
  BracesIcon,
  ClipboardCheckIcon,
  ClipboardIcon,
  PlayIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { PartPreview } from "@/src/components/scene/PartPreview";
import { presetById } from "@/src/data/presets";
import {
  formatPartJson,
  validatePartSpec,
  type PartSpec,
} from "@/src/types/scene";

export function DesignerJsonDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [raw, setRaw] = useState("");
  const [spec, setSpec] = useState<PartSpec | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const formatted = useMemo(() => (spec ? formatPartJson(spec) : ""), [spec]);

  const parse = (value: string) => {
    setCopied(false);
    setSpec(null);
    setIssues([]);
    let payload: unknown;
    try {
      payload = JSON.parse(value);
    } catch (error) {
      setIssues([
        `JSON 解析失败：${error instanceof Error ? error.message : "格式错误"}`,
      ]);
      return;
    }
    if (
      payload &&
      typeof payload === "object" &&
      "spec" in payload &&
      !("primitives" in payload)
    ) {
      payload = (payload as { spec: unknown }).spec;
    }
    const checked = validatePartSpec(payload);
    if (!checked.ok) {
      setIssues(
        checked.issues.map((issue) => `${issue.path}: ${issue.message}`),
      );
      return;
    }
    setSpec(checked.spec);
    toast.success(`「${checked.spec.name}」通过边界校验`);
  };

  const copy = async () => {
    if (!formatted) return;
    let copiedOk = false;
    try {
      await navigator.clipboard.writeText(formatted);
      copiedOk = true;
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = formatted;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        copiedOk = document.execCommand("copy");
        textarea.remove();
      } catch {
        copiedOk = false;
      }
    }
    if (copiedOk) {
      setCopied(true);
      toast.success("已复制格式化 JSON");
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      toast.error("浏览器未允许剪贴板访问，请手动复制");
    }
  };

  const loadExample = () => {
    const example = presetById("furn-side-table");
    if (!example) return;
    setRaw(formatPartJson(example));
    setSpec(example);
    setIssues([]);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 border-l border-[#463b31]/12 bg-[#f7f3e4] p-0 sm:max-w-xl">
        <SheetHeader className="border-b border-[#463b31]/10 bg-[#fbf8ee] px-5 py-5">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#ebe5d3] px-2.5 py-0.5 text-[9px] font-bold tracking-wider text-[#6b5e50]">
            DESIGNER BLUEPRINT · SHIFT + D
          </span>
          <SheetTitle className="font-display mt-2 text-2xl text-[#36312a]">
            PartSpec 蓝图检视
          </SheetTitle>
          <SheetDescription className="text-xs leading-5 text-[#867969]">
            粘贴或测试参数化部件 JSON，校验占位边界并在 2.5D 转台上实时预览。
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 scrollbar-thin">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-[#36312a]">JSON 数据</span>
              <button
                type="button"
                onClick={loadExample}
                className="text-[11px] font-bold text-[#2d5a44] underline-offset-4 hover:underline"
              >
                载入示例预设
              </button>
            </div>
            <Textarea
              value={raw}
              onChange={(event) => {
                setRaw(event.target.value);
                setSpec(null);
                setIssues([]);
                setCopied(false);
              }}
              rows={9}
              spellCheck={false}
              placeholder='{"name":"...","layer":"furniture","footprint":[1,1],...}'
              className="min-h-44 resize-y rounded-2xl border border-[#463b31]/18 bg-[#fbf8ee] font-mono text-[11px] leading-5"
            />
            <button
              type="button"
              onClick={() => parse(raw)}
              className="game-btn-active mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-full text-xs font-bold"
            >
              <PlayIcon className="size-3.5" />
              校验并预览
            </button>
          </div>

          {issues.length > 0 && (
            <div className="rounded-2xl bg-[#fde2d8] px-3.5 py-3">
              <p className="text-xs font-bold text-[#9c2818]">
                未通过边界校验（{issues.length}）
              </p>
              <ul className="mt-1.5 space-y-1 text-[11px] leading-4 text-[#9c2818]">
                {issues.slice(0, 8).map((issue) => (
                  <li key={issue}>· {issue}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-[#463b31]/10 bg-[#fbf8ee] shadow-xs">
            {spec ? (
              <PartPreview spec={spec} className="h-64 w-full" />
            ) : (
              <div className="flex h-40 flex-col items-center justify-center gap-2 text-[#867969]">
                <BracesIcon className="size-6" />
                <p className="text-xs font-medium">校验通过后将显示 2.5D 模型</p>
              </div>
            )}
          </div>

          {spec && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[#36312a]">{spec.name}</p>
                  <p className="text-[10px] font-medium text-[#867969]">
                    {spec.layer} · {spec.footprint.join("×")} ·{" "}
                    {spec.primitives.length} primitives
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copy}
                  className="game-btn-cream inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold"
                >
                  {copied ? (
                    <ClipboardCheckIcon className="size-3.5 text-[#2d5a44]" />
                  ) : (
                    <ClipboardIcon className="size-3.5" />
                  )}
                  {copied ? "已复制" : "复制 JSON"}
                </button>
              </div>
              <pre className="max-h-64 overflow-auto rounded-2xl bg-[#36312a] p-3 text-[10px] leading-4 text-[#f5ebd9]">
                {formatted}
              </pre>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
