export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "刚刚";
  const minutes = Math.max(0, Math.floor((Date.now() - then) / 60_000));
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} 天前`;
  const date = new Date(then);
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

export function initials(name: string): string {
  const clean = name.trim();
  if (!clean) return "小";
  return clean.slice(0, 2);
}

export function avatarHue(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 360;
  return hash;
}

function parseHex(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

/** amount > 0 提亮，< 0 压暗。 */
export function shadeColor(hex: string, amount: number): string {
  try {
    const [r, g, b] = parseHex(hex);
    const mix = (channel: number) => {
      const target = amount >= 0 ? 255 : 0;
      const ratio = Math.abs(amount);
      return Math.round(channel + (target - channel) * ratio);
    };
    return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
  } catch {
    return hex;
  }
}

export function withAlpha(hex: string, alpha: number): string {
  try {
    const [r, g, b] = parseHex(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } catch {
    return hex;
  }
}
