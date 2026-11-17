import { HEIGHT_TIER_MAX, validatePartSpec } from "./schema.mjs";

const SYSTEM_PROMPT = `你是「奇遇角落 NookVerse」的参数化家具建模助手。你只输出一个 JSON 对象，不要 Markdown、不要解释。
输出必须符合下面的 PartSpec 结构：
{
  "name": "中文名称（<=20字）",
  "category": "座椅/桌几/收纳/灯具/软装/绿植/器物 之一",
  "layer": "rug | furniture | prop",
  "footprint": [宽格数, 深格数],
  "heightTier": "flat | low | medium | high",
  "surfaceHeight": 可选，仅家具。台面高度（米），必须 <= 部件最高点,
  "primitives": [
    {
      "kind": "roundedBox | cylinder | sphere | torus | capsule",
      "position": [x, y, z],
      "rotation": [xDeg, yDeg, zDeg], // 可选
      "color": "#RRGGBB",
      // roundedBox: "size": [宽,高,深], 可选 "radius" 0~0.2
      // cylinder: "radius", "height", "radialSegments" 可选
      // sphere: "radius", "segments" 可选
      // torus: "radius", "tube", "arc" 可选
      // capsule: "radius", "length"
    }
  ]
}
硬性规则：
1. 原点在部件底面中心，y 向上；所有图元 y >= 0，最高点不得超过高度档上限。
2. 所有图元必须收在 footprint 内：x ∈ [-宽/2, 宽/2]，z ∈ [-深/2, 深/2]。
3. 高度档上限：flat=0.06，low=0.5，medium=1.0，high=1.8 米。
4. 地毯只能是 flat，且厚度 <= 0.06；摆件不能有 surfaceHeight；家具可以有。
5. 使用 3~14 个图元。颜色用低饱和 HEX，以暖白、米色、浅木、雾绿、陶土为主，适合哑光白模。
6. 不要输出 id、source、prompt、createdAt；这些由服务端补齐。`;

const MOCK_WARNING = "未配置 DEEPSEEK_API_KEY，已返回本地生成的示例部件。";
const PALETTES = [
  ["#f3ede2", "#ddd1bf", "#c9a78c", "#a8997e"],
  ["#efe9dd", "#d9cdb9", "#b9c3b0", "#8e9a83"],
  ["#f5f0e6", "#d8ccba", "#bfa67a", "#8d7f68"],
  ["#ece8df", "#d3c8b7", "#9aa3a8", "#767f85"],
];

function paletteFor(prompt) {
  let sum = 0;
  for (const char of prompt) sum += char.codePointAt(0) ?? 0;
  return PALETTES[sum % PALETTES.length];
}

function inferCategory(prompt, layer) {
  if (/灯/.test(prompt)) return "灯具";
  if (/植物|绿植|盆栽|花/.test(prompt)) return "绿植";
  if (/地毯|毯/.test(prompt)) return "软装";
  if (/沙发|椅|凳|座/.test(prompt)) return "座椅";
  if (/床|榻/.test(prompt)) return "床榻";
  if (/架|柜|收纳|书柜/.test(prompt)) return "收纳";
  if (/桌|台|几/.test(prompt)) return "桌几";
  if (layer === "rug") return "软装";
  if (layer === "prop") return "器物";
  return "家具";
}

function shortName(prompt) {
  const cleaned = prompt.replace(/[，。！？、；：""''（）\s]/g, " ").trim();
  const value = cleaned.slice(0, 18) || "新部件";
  return `AI · ${value}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function flatRug(w, d, colors) {
  const pw = Math.max(0.3, w - 0.08);
  const pd = Math.max(0.3, d - 0.08);
  return [
    {
      kind: "roundedBox",
      position: [0, 0.015, 0],
      size: [pw, 0.03, pd],
      radius: 0.04,
      color: colors[0],
    },
    {
      kind: "roundedBox",
      position: [0, 0.034, 0],
      size: [Math.max(0.2, pw - 0.22), 0.008, Math.max(0.2, pd - 0.22)],
      radius: 0.03,
      color: colors[1],
    },
    {
      kind: "torus",
      position: [0, 0.04, 0],
      radius: Math.min(pw, pd) / 3.4,
      tube: 0.009,
      rotation: [90, 0, 0],
      color: colors[2],
    },
  ];
}

function tableLike(w, d, tierMax, colors) {
  const top = clamp(tierMax * 0.78, 0.3, tierMax - 0.08);
  const topW = Math.max(0.3, w - 0.16);
  const topD = Math.max(0.3, d - 0.16);
  const legH = top - 0.04;
  const px = topW / 2 - 0.12;
  const pz = topD / 2 - 0.1;
  return {
    primitives: [
      {
        kind: "roundedBox",
        position: [0, top, 0],
        size: [topW, 0.07, topD],
        radius: 0.03,
        color: colors[0],
      },
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => ({
        kind: "cylinder",
        position: [sx * px, legH / 2, sz * pz],
        radius: 0.035,
        height: legH,
        color: colors[3],
      })),
      {
        kind: "roundedBox",
        position: [0, Math.max(0.08, top * 0.22), 0],
        size: [Math.max(0.2, topW - 0.3), 0.035, 0.035],
        radius: 0.01,
        color: colors[3],
      },
    ],
    surfaceHeight: top + 0.035,
  };
}

function seating(w, d, tierMax, colors) {
  const backH = clamp(tierMax * 0.72, 0.32, tierMax - 0.06);
  const seatTop = clamp(tierMax * 0.42, 0.26, tierMax * 0.62);
  const seatW = Math.max(0.4, w - 0.16);
  const seatD = Math.max(0.4, d - 0.16);
  return {
    primitives: [
      {
        kind: "roundedBox",
        position: [0, seatTop - 0.09, 0.04],
        size: [seatW, 0.18, seatD],
        radius: 0.07,
        color: colors[1],
      },
      {
        kind: "roundedBox",
        position: [0, backH / 2 + 0.08, -d / 2 + 0.18],
        size: [seatW, backH, Math.min(0.2, d * 0.24)],
        radius: 0.06,
        color: colors[0],
      },
      {
        kind: "cylinder",
        position: [-seatW / 2 + 0.08, 0.08, 0],
        radius: 0.03,
        height: 0.16,
        color: colors[3],
      },
      {
        kind: "cylinder",
        position: [seatW / 2 - 0.08, 0.08, 0],
        radius: 0.03,
        height: 0.16,
        color: colors[3],
      },
    ],
    surfaceHeight: seatTop,
  };
}

function shelf(w, d, tierMax, colors) {
  const h = clamp(tierMax * 0.8, 0.5, tierMax - 0.06);
  const depth = Math.min(0.44, d - 0.12);
  return {
    primitives: [
      {
        kind: "roundedBox",
        position: [-w / 2 + 0.07, h / 2, 0],
        size: [0.08, h, depth],
        radius: 0.015,
        color: colors[1],
      },
      {
        kind: "roundedBox",
        position: [w / 2 - 0.07, h / 2, 0],
        size: [0.08, h, depth],
        radius: 0.015,
        color: colors[1],
      },
      ...[0.18, 0.5, 0.82].map((ratio) => ({
        kind: "roundedBox",
        position: [0, h * ratio, 0],
        size: [Math.max(0.3, w - 0.2), 0.045, depth - 0.02],
        radius: 0.01,
        color: colors[0],
      })),
      {
        kind: "roundedBox",
        position: [0, h / 2, -depth / 2],
        size: [Math.max(0.3, w - 0.24), h - 0.1, 0.03],
        radius: 0.01,
        color: colors[2],
      },
    ],
    surfaceHeight: h,
  };
}

function lamp(w, d, tierMax, colors) {
  const h = clamp(tierMax * 0.78, 0.6, tierMax - 0.08);
  const shadeH = Math.min(0.34, h * 0.24);
  return {
    primitives: [
      {
        kind: "cylinder",
        position: [0, 0.02, 0],
        radius: Math.min(0.18, w / 3),
        height: 0.04,
        color: colors[3],
      },
      {
        kind: "cylinder",
        position: [0, h / 2, 0],
        radius: 0.022,
        height: h - 0.04,
        color: colors[3],
      },
      {
        kind: "cylinder",
        position: [0, h - shadeH / 2, 0],
        radius: Math.min(0.26, w / 2 - 0.06, d / 2 - 0.06),
        height: shadeH,
        color: colors[0],
      },
      {
        kind: "sphere",
        position: [0, h - shadeH, 0],
        radius: Math.min(0.08, w / 4),
        color: colors[2],
      },
    ],
  };
}

function bedLike(w, d, tierMax, colors) {
  const baseH = 0.3;
  const headH = clamp(tierMax * 0.62, 0.5, tierMax - 0.06);
  return {
    primitives: [
      {
        kind: "roundedBox",
        position: [0, baseH / 2, 0],
        size: [w - 0.1, baseH, d - 0.1],
        radius: 0.06,
        color: colors[1],
      },
      {
        kind: "roundedBox",
        position: [0, baseH + 0.07, 0],
        size: [w - 0.2, 0.14, d - 0.2],
        radius: 0.07,
        color: colors[0],
      },
      {
        kind: "roundedBox",
        position: [0, headH / 2, -d / 2 + 0.08],
        size: [w - 0.24, headH, 0.08],
        radius: 0.025,
        color: colors[2],
      },
      {
        kind: "roundedBox",
        position: [0, baseH + 0.18, -d / 2 + 0.3],
        size: [Math.min(0.7, w / 3), 0.1, 0.36],
        radius: 0.05,
        color: colors[2],
      },
    ],
    surfaceHeight: baseH + 0.14,
  };
}

function propLike(w, d, tierMax, colors, prompt) {
  const radius = Math.min(0.14, w / 3.4, d / 3.4);
  const h = clamp(tierMax * 0.55, 0.2, tierMax - 0.06);
  if (/植物|绿植|盆栽|花/.test(prompt)) {
    return {
      primitives: [
        {
          kind: "cylinder",
          position: [0, 0.08, 0],
          radius,
          height: 0.16,
          color: colors[1],
        },
        {
          kind: "sphere",
          position: [0, Math.min(h, 0.38), 0],
          radius: Math.min(radius * 1.6, w / 2 - 0.02, d / 2 - 0.02),
          color: colors[2],
        },
        {
          kind: "sphere",
          position: [radius * 0.8, Math.min(h, 0.48), 0.02],
          radius: Math.min(radius * 1.1, w / 2 - 0.02),
          color: colors[3],
        },
      ],
    };
  }
  if (/灯/.test(prompt)) {
    return lamp(Math.min(w, 0.9), Math.min(d, 0.9), Math.min(tierMax, 0.7), colors);
  }
  return {
    primitives: [
      {
        kind: "cylinder",
        position: [0, 0.02, 0],
        radius: Math.min(radius * 1.1, w / 2, d / 2),
        height: 0.04,
        color: colors[3],
      },
      {
        kind: "cylinder",
        position: [0, h / 2 + 0.04, 0],
        radius,
        height: h,
        color: colors[0],
      },
      {
        kind: "torus",
        position: [0, h + 0.04, 0],
        radius: radius * 0.7,
        tube: Math.min(0.012, radius / 5),
        rotation: [90, 0, 0],
        color: colors[2],
      },
      {
        kind: "sphere",
        position: [0, clamp(h * 0.7, 0.12, h), 0],
        radius: Math.min(radius * 0.55, w / 3),
        color: colors[1],
      },
    ],
  };
}

function simpleBlock(w, d, tierMax, colors, layer) {
  const height = Math.min(Math.max(0.08, tierMax * 0.4), tierMax);
  return {
    primitives: [
      {
        kind: "roundedBox",
        position: [0, height / 2, 0],
        size: [Math.max(0.2, w - 0.16), height, Math.max(0.2, d - 0.16)],
        radius: Math.min(0.05, height / 4),
        color: colors[0],
      },
      {
        kind: "roundedBox",
        position: [0, height + 0.015, 0],
        size: [Math.max(0.16, w - 0.24), 0.03, Math.max(0.16, d - 0.24)],
        radius: 0.02,
        color: colors[2],
      },
    ],
    ...(layer === "furniture" && height > 0.2 ? { surfaceHeight: height + 0.03 } : {}),
  };
}

export function mockPart({ prompt, footprint, heightTier, layer, category }) {
  const [w, d] = footprint;
  const tierMax = HEIGHT_TIER_MAX[heightTier];
  const colors = paletteFor(prompt);
  let body;
  if (layer === "rug") {
    body = { primitives: flatRug(w, d, colors) };
  } else if (layer === "prop") {
    body = propLike(w, d, tierMax, colors, prompt);
  } else if (/灯/.test(prompt)) {
    body = lamp(w, d, tierMax, colors);
  } else if (/沙发|椅|凳|座/.test(prompt)) {
    body = seating(w, d, tierMax, colors);
  } else if (/架|柜|收纳|书柜/.test(prompt)) {
    body = shelf(w, d, tierMax, colors);
  } else if (/床|榻/.test(prompt)) {
    body = bedLike(w, d, tierMax, colors);
  } else if (/桌|台|几/.test(prompt)) {
    body = tableLike(w, d, tierMax, colors);
  } else {
    body = tableLike(w, d, tierMax, colors);
  }

  let candidate = {
    name: shortName(prompt),
    category: category || inferCategory(prompt, layer),
    layer,
    footprint,
    heightTier,
    primitives: body.primitives,
    ...(body.surfaceHeight !== undefined ? { surfaceHeight: body.surfaceHeight } : {}),
  };
  let checked = validatePartSpec({ ...candidate, id: "ai-draft" }, { forceId: "ai-draft" });
  if (!checked.ok) {
    candidate = {
      name: shortName(prompt),
      category: category || inferCategory(prompt, layer),
      layer,
      footprint,
      heightTier,
      ...simpleBlock(w, d, tierMax, colors, layer),
    };
    checked = validatePartSpec({ ...candidate, id: "ai-draft" }, { forceId: "ai-draft" });
  }
  if (!checked.ok) {
    // 最后一道保底：任何合法档位至少能容纳一个贴地扁盒。
    candidate = {
      name: shortName(prompt),
      category: category || inferCategory(prompt, layer),
      layer,
      footprint,
      heightTier,
      primitives: [
        {
          kind: "roundedBox",
          position: [0, 0.01, 0],
          size: [Math.max(0.2, w - 0.2), 0.02, Math.max(0.2, d - 0.2)],
          radius: 0.02,
          color: colors[0],
        },
      ],
    };
    checked = validatePartSpec({ ...candidate, id: "ai-draft" }, { forceId: "ai-draft" });
  }
  if (!checked.ok) throw new Error("mock_generator_failed");
  return checked.spec;
}

function extractJson(content) {
  if (typeof content !== "string") return null;
  let text = content.trim();
  text = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

function buildUserPrompt({ prompt, footprint, heightTier, layer }) {
  const layerLabel = layer === "rug" ? "地毯" : layer === "furniture" ? "家具" : "摆件";
  const [w, d] = footprint;
  return [
    `用户描述：${prompt}`,
    `目标规格：${w}×${d} 格，高度档 ${heightTier}（上限 ${HEIGHT_TIER_MAX[heightTier]} 米），层级 ${layerLabel}。`,
    `请只返回 JSON PartSpec。`,
  ].join("\n");
}

export class AiError extends Error {
  constructor(code, status = 502, issues) {
    super(code);
    this.code = code;
    this.status = status;
    this.issues = issues;
  }
}

/**
 * 调用 DeepSeek；输出必须过 PartSpec 白名单与边界校验。
 * 没有 Key 时返回本地确定性 mock，保证离线演示可用。
 */
export async function generatePart(input, { apiKey, baseUrl, model, fetchImpl } = {}) {
  const prompt = input.prompt;
  const layer = input.layer;
  const heightTier = layer === "rug" ? "flat" : input.heightTier;
  const footprint = input.footprint;
  const category = input.category;

  if (!apiKey) {
    return {
      spec: mockPart({ prompt, footprint, heightTier, layer, category }),
      source: "mock",
      warning: MOCK_WARNING,
    };
  }

  const doFetch = fetchImpl ?? fetch;
  const endpoint = `${(baseUrl || "https://api.deepseek.com").replace(/\/+$/, "")}/chat/completions`;
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: buildUserPrompt({ prompt, footprint, heightTier, layer }) },
  ];

  const callModel = async (extraMessages = []) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    let response;
    try {
      response = await doFetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: model || "deepseek-chat",
          messages: [...messages, ...extraMessages],
          temperature: 0.45,
          max_tokens: 1800,
          stream: false,
          response_format: { type: "json_object" },
        }),
        signal: controller.signal,
      });
    } catch {
      throw new AiError("ai_unavailable", 502);
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) {
      throw new AiError("ai_unavailable", 502);
    }
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new AiError("ai_invalid_output", 502);
    }
    const content = payload?.choices?.[0]?.message?.content;
    return { content, parsed: extractJson(content) };
  };

  let result = await callModel();
  let issues = [];
  const merge = (parsed) => ({
    ...parsed,
    name: typeof parsed?.name === "string" && parsed.name.trim() ? parsed.name : shortName(prompt),
    category:
      typeof parsed?.category === "string" && parsed.category.trim()
        ? parsed.category
        : category || inferCategory(prompt, layer),
    layer,
    footprint,
    heightTier,
    primitives: parsed?.primitives,
    ...(layer === "furniture" && parsed?.surfaceHeight !== undefined
      ? { surfaceHeight: parsed.surfaceHeight }
      : {}),
    source: "parametric",
    prompt,
    createdAt: new Date().toISOString(),
  });

  let checked = result.parsed
    ? validatePartSpec(merge(result.parsed), { forceId: "ai-draft" })
    : { ok: false, issues: ["模型未返回可解析的 JSON"] };
  if (!checked.ok) {
    issues = checked.issues;
    const repair = await callModel([
      { role: "assistant", content: result.content ?? "" },
      {
        role: "user",
        content: `上面的 JSON 未通过校验：\n${issues.slice(0, 8).join("\n")}\n请修正后只输出 JSON PartSpec，保持 footprint=${footprint.join("×")}、heightTier=${heightTier}、layer=${layer}。`,
      },
    ]);
    checked = repair.parsed
      ? validatePartSpec(merge(repair.parsed), { forceId: "ai-draft" })
      : { ok: false, issues: ["模型未返回可解析的 JSON"] };
    if (!checked.ok) {
      throw new AiError("ai_invalid_output", 502, checked.issues);
    }
  }

  return { spec: checked.spec, source: "deepseek" };
}
