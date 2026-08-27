/** 余弦相似度（向量需同维度） */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom ? dot / denom : 0;
}

/** 从 JSON 文本解析向量；非法或非数字数组返回 null */
export function parseVector(s: string | null | undefined): number[] | null {
  if (!s) return null;
  try {
    const arr = JSON.parse(s);
    if (Array.isArray(arr) && arr.every((n) => typeof n === 'number')) return arr as number[];
    return null;
  } catch {
    return null;
  }
}
