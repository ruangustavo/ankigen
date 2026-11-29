const namedEntities = new Map([
  ["&nbsp;", " "],
  ["&amp;", "&"],
  ["&lt;", "<"],
  ["&gt;", ">"],
  ["&quot;", '"'],
  ["&#39;", "'"],
]);

export function stripHtml(html: string): string {
  return html
    .replaceAll(/<[^>]*>/gu, "")
    .replaceAll(/&(?:nbsp|amp|lt|gt|quot|#39);/gu, (entity) => namedEntities.get(entity) ?? entity)
    .trim();
}
