import type { Business, BusinessForm, BusinessModel, Industry } from "../domain/businessChoices";
import type { DiagnosisInput } from "../domain/diagnosisInput";
import type { IndirectTask } from "../domain/indirectTask";
import type { BusinessProduct, IndirectProduct } from "../domain/products";
import type { BusinessChoicesReader } from "../port/businessChoicesReader";
import type { BusinessProductReader } from "../port/businessProductReader";
import type { DiagnosisInputReader } from "../port/diagnosisInputReader";
import type { IndirectProductReader } from "../port/indirectProductReader";
import type { IndirectTaskReader } from "../port/indirectTaskReader";

/** 渡した選択肢を返す、メモリ上のビジネス選択肢の読み取り元。isFailing を真にすると、データベースの接続失敗を再現する。 */
export class FakeBusinessChoicesReader implements BusinessChoicesReader {
  isFailing = false;

  constructor(
    private readonly choices: {
      industries: Industry[];
      businessModels: BusinessModel[];
      businessForms: BusinessForm[];
      businesses: Business[];
    },
  ) {}

  async listIndustries(): Promise<Industry[]> {
    this.failIfUnavailable();
    return this.choices.industries;
  }

  async listBusinessModels(): Promise<BusinessModel[]> {
    this.failIfUnavailable();
    return this.choices.businessModels;
  }

  async listBusinessForms(): Promise<BusinessForm[]> {
    this.failIfUnavailable();
    return this.choices.businessForms;
  }

  async listBusinesses(): Promise<Business[]> {
    this.failIfUnavailable();
    return this.choices.businesses;
  }

  private failIfUnavailable(): void {
    if (this.isFailing) throw new Error("D1_ERROR: データベースに接続できない");
  }
}

/** 渡した診断入力をビジネスIDごとに返す、メモリ上の診断入力の読み取り元。 */
export class FakeDiagnosisInputReader implements DiagnosisInputReader {
  constructor(private readonly diagnosisInputs: ReadonlyMap<string, DiagnosisInput>) {}

  async findDiagnosisInput(businessId: string): Promise<DiagnosisInput | undefined> {
    return this.diagnosisInputs.get(businessId);
  }
}

/** 渡した間接業務を返す、メモリ上の間接業務の読み取り元。 */
export class FakeIndirectTaskReader implements IndirectTaskReader {
  constructor(private readonly indirectTasks: IndirectTask[]) {}

  async listIndirectTasks(): Promise<IndirectTask[]> {
    return this.indirectTasks;
  }
}

/** 渡したビジネス別製品を返す、メモリ上のビジネス別製品の読み取り元。 */
export class FakeBusinessProductReader implements BusinessProductReader {
  constructor(private readonly products: BusinessProduct[]) {}

  async listBusinessProducts(): Promise<BusinessProduct[]> {
    return this.products;
  }
}

/** 渡した候補製品を返す、メモリ上の間接部門向けの候補製品の読み取り元。 */
export class FakeIndirectProductReader implements IndirectProductReader {
  constructor(private readonly products: IndirectProduct[]) {}

  async listIndirectProducts(): Promise<IndirectProduct[]> {
    return this.products;
  }
}
