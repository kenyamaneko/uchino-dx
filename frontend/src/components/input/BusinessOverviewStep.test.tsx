import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { API_PATHS, type BusinessChoicesResponse } from "@uchino-dx/api-contract";
import { HttpResponse, http } from "msw";
import { describe, expect } from "vitest";
import { startDiagnosis } from "../../test/inputOperations";
import { server } from "../../test/mockServer";
import { renderApp } from "../../test/renderApp";
import { defineCase } from "../../test/testCase";

const GIVEN_BUSINESSES =
  "ビジネスが、製造業の「石材加工」「パン製造」と、卸売業、小売業の「ＥＣサイト運営」「雑貨小売」のとき";

// 案内の言い回しを確かめの対象にしないため、どの文字列も受け付ける。
const PLACEHOLDER = expect.any(String);

function buildBusiness(id: string, name: string, industryId: string) {
  return { id, name, industryId, businessModelId: "test-model", hasSalesForm: false, hasContractForm: false };
}

const businessChoices: BusinessChoicesResponse = {
  industries: [
    { id: "test-industry-manufacturing", code: "E", name: "製造業" },
    { id: "test-industry-retail", code: "I", name: "卸売業、小売業" },
  ],
  businessModels: [{ id: "test-model", name: "モノ生産型" }],
  businessForms: [],
  businesses: [
    buildBusiness("test-business-stone", "石材加工", "test-industry-manufacturing"),
    buildBusiness("test-business-bread", "パン製造", "test-industry-manufacturing"),
    buildBusiness("test-business-ec", "ＥＣサイト運営", "test-industry-retail"),
    buildBusiness("test-business-goods", "雑貨小売", "test-industry-retail"),
  ],
};

async function openBusinessOverview(): Promise<UserEvent> {
  server.use(http.get(API_PATHS.businessChoices, () => HttpResponse.json(businessChoices)));
  const { user } = renderApp();
  await startDiagnosis(user);
  await screen.findByRole("combobox", { name: "小分類" });
  return user;
}

async function selectIndustry(user: UserEvent, name: string): Promise<void> {
  const select = screen.getByRole("combobox", { name: "大分類" });
  await user.selectOptions(select, within(select).getByRole("option", { name }));
}

async function searchBusiness(user: UserEvent, text: string): Promise<void> {
  await user.type(screen.getByRole("searchbox", { name: "小分類の検索" }), text);
}

function listBusinessCandidates(): string[] {
  const select = screen.getByRole("combobox", { name: "小分類" });
  return within(select)
    .getAllByRole("option")
    .map((option) => option.textContent ?? "");
}

describe("[診断の入力]ビジネスの検索", () => {
  defineCase(
    {
      steps: [
        {
          Given: GIVEN_BUSINESSES,
          When: ["ビジネスの検索欄「小分類の検索」がある事業概要の入力画面を開く"],
          Then: "事業概要の「小分類」は、順に「石材加工 — 製造業」「パン製造 — 製造業」「ＥＣサイト運営 — 卸売業、小売業」「雑貨小売 — 卸売業、小売業」になる",
        },
      ],
    },
    async () => {
      await openBusinessOverview();

      expect(listBusinessCandidates()).toEqual([
        PLACEHOLDER,
        "石材加工 — 製造業",
        "パン製造 — 製造業",
        "ＥＣサイト運営 — 卸売業、小売業",
        "雑貨小売 — 卸売業、小売業",
      ]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: GIVEN_BUSINESSES,
          When: ["事業概要のビジネスの検索で、検索欄「小分類の検索」に「製造業」を入力する"],
          Then: "事業概要の「小分類」は、順に「石材加工 — 製造業」「パン製造 — 製造業」になる",
        },
      ],
    },
    async () => {
      const user = await openBusinessOverview();

      await searchBusiness(user, "製造業");

      expect(listBusinessCandidates()).toEqual([PLACEHOLDER, "石材加工 — 製造業", "パン製造 — 製造業"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: GIVEN_BUSINESSES,
          When: ["事業概要のビジネスの検索で、「大分類」の「卸売業、小売業」を選ぶ"],
          Then: "事業概要の「小分類」は、順に「ＥＣサイト運営」「雑貨小売」になる",
        },
      ],
    },
    async () => {
      const user = await openBusinessOverview();

      await selectIndustry(user, "卸売業、小売業");

      expect(listBusinessCandidates()).toEqual([PLACEHOLDER, "ＥＣサイト運営", "雑貨小売"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: GIVEN_BUSINESSES,
          When: [
            "事業概要のビジネスの検索で、「大分類」の「卸売業、小売業」を選ぶ",
            "事業概要のビジネスの検索で、検索欄「小分類の検索」に「雑貨」を入力する",
          ],
          Then: "事業概要の「小分類」は「雑貨小売」だけになる",
        },
      ],
    },
    async () => {
      const user = await openBusinessOverview();

      await selectIndustry(user, "卸売業、小売業");
      await searchBusiness(user, "雑貨");

      expect(listBusinessCandidates()).toEqual([PLACEHOLDER, "雑貨小売"]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: GIVEN_BUSINESSES,
          When: [
            "事業概要のビジネスの検索で、「大分類」の「製造業」を選ぶ",
            "事業概要のビジネスの検索で、検索欄「小分類の検索」に「製造業」を入力する",
          ],
          Then: "事業概要の「小分類」は「一致する候補がありません」だけになる",
        },
      ],
    },
    async () => {
      const user = await openBusinessOverview();

      await selectIndustry(user, "製造業");
      await searchBusiness(user, "製造業");

      expect(listBusinessCandidates()).toEqual([expect.stringContaining("一致する候補")]);
    },
  );

  defineCase(
    {
      steps: [
        {
          Given: GIVEN_BUSINESSES,
          When: ["事業概要のビジネスの検索で、検索欄「小分類の検索」に半角小文字の「ec」を入力する"],
          Then: "事業概要の「小分類」は「ＥＣサイト運営 — 卸売業、小売業」だけになる",
        },
      ],
    },
    async () => {
      const user = await openBusinessOverview();

      await searchBusiness(user, "ec");

      expect(listBusinessCandidates()).toEqual([PLACEHOLDER, "ＥＣサイト運営 — 卸売業、小売業"]);
    },
  );
});
