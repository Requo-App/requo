const FULL_PAGE_CACHE_MAX_PAGES = 5;
const FORWARD_PAGE_CACHE_WINDOW = 1;
const BACKWARD_PAGE_CACHE_WINDOW = 0;

/**
 * Which list pages to warm in the Data Cache around the current page.
 * Single home for the helper previously copied into the inquiries, quotes,
 * invoices, and payments list routes.
 */
export function getCachedPageWindow(currentPage: number, totalPages: number) {
  if (totalPages <= FULL_PAGE_CACHE_MAX_PAGES) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  // Callers clamp today; clamp here too so the window never contains a
  // page outside [1, totalPages] (page 0 / negatives / beyond-the-end).
  const clampedPage = Math.min(Math.max(currentPage, 1), totalPages);
  const pages = new Set<number>([clampedPage]);

  for (let offset = 1; offset <= BACKWARD_PAGE_CACHE_WINDOW; offset += 1) {
    const page = clampedPage - offset;

    if (page >= 1) {
      pages.add(page);
    }
  }

  for (let offset = 1; offset <= FORWARD_PAGE_CACHE_WINDOW; offset += 1) {
    const page = clampedPage + offset;

    if (page <= totalPages) {
      pages.add(page);
    }
  }

  return Array.from(pages).sort((left, right) => left - right);
}
