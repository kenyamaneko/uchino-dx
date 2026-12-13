/** 間接部門の業務。ビジネスに関わらず共通。導入しやすさの順位は1が最も導入しやすい。 */
export type IndirectTask = {
  readonly id: string;
  readonly category: string;
  readonly name: string;
  readonly checkContent: string;
  readonly adoptionEaseRank: number;
};
