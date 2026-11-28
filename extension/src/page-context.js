export const MAX_CAPTURED_PAGES = 4;

export function upsertCapturedPage(pages, page) {
  const existingIndex = pages.findIndex((item) => item.url === page.url);
  if (existingIndex >= 0) {
    const nextPages = [...pages];
    nextPages[existingIndex] = { ...page, id: pages[existingIndex].id };
    return { pages: nextPages, added: true, replaced: true };
  }
  if (pages.length >= MAX_CAPTURED_PAGES) return { pages, added: false, replaced: false };
  return { pages: [...pages, page], added: true, replaced: false };
}

export function pagesForMessage(pages, includePageContext = true) {
  return includePageContext ? [...pages] : [];
}
