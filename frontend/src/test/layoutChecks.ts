import type { Page } from "@playwright/test";

/** はみ出している要素の説明。 */
export async function findElementsOutsideViewportWidth(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth;
    const tolerance = 1;
    const outside: string[] = [];
    function isInsideScrollContainer(element: Element): boolean {
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        const { overflowX } = getComputedStyle(parent);
        if (overflowX === "auto" || overflowX === "scroll") return true;
      }
      return false;
    }
    for (const element of document.body.querySelectorAll("*")) {
      if (element.closest("svg") && element.tagName !== "svg") continue;
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (isInsideScrollContainer(element)) continue;
      if (rect.right > viewportWidth + tolerance || rect.left < -tolerance) {
        outside.push(
          `${element.tagName.toLowerCase()}.${element.className} (${Math.round(rect.left)}〜${Math.round(rect.right)})`,
        );
      }
    }
    if (document.documentElement.scrollWidth > viewportWidth + tolerance)
      outside.push("ページ全体が横にスクロールする");
    return outside;
  });
}

/** 重なっている要素の組の説明。selector に当たる要素のうち、一方がもう一方を含むものは除く。 */
export async function findOverlappingElements(page: Page, selector: string): Promise<string[]> {
  return page.evaluate((target) => {
    const tolerance = 1;
    const elements = [...document.querySelectorAll(target)].filter((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
    const describe = (element: Element) =>
      `${element.tagName.toLowerCase()}.${element.className}「${(element.textContent ?? "").slice(0, 20)}」`;
    const overlaps: string[] = [];
    for (let i = 0; i < elements.length; i += 1) {
      for (let j = i + 1; j < elements.length; j += 1) {
        const first = elements[i];
        const second = elements[j];
        if (!first || !second || first.contains(second) || second.contains(first)) continue;
        const a = first.getBoundingClientRect();
        const b = second.getBoundingClientRect();
        const overlapWidth = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const overlapHeight = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (overlapWidth > tolerance && overlapHeight > tolerance)
          overlaps.push(`${describe(first)} と ${describe(second)}`);
      }
    }
    return overlaps;
  }, selector);
}
