/** 向量化能力抽象：把文本批量转为归一化向量 */
export interface EmbeddingProvider {
  name: string;
  /** 输出向量维度 */
  dimension: number;
  embed(texts: string[]): Promise<number[][]>;
}
