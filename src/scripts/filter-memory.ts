// Only a fresh visit to a list can recall filters. History entries and deep links own their view.
const names = ["tag", "scope", "sort", "month"];

export function listParams(page: string): URLSearchParams {
  const url = new URL(location.href);
  const params = url.searchParams;
  const fresh = history.state?.filterPage !== page;
  if (fresh && !url.hash && !names.some((name) => params.has(name))) {
    try {
      const saved = new URLSearchParams(sessionStorage.getItem("wan-filters-" + page) ?? "");
      for (const name of names) {
        for (const value of saved.getAll(name)) params.append(name, value);
      }
    } catch {
      // Storage is optional.
    }
  }
  if (fresh) history.replaceState({ ...history.state, filterPage: page }, "", url);
  return params;
}

export function rememberFilters(page: string, params: URLSearchParams): void {
  const filters = new URLSearchParams();
  for (const name of names) {
    for (const value of params.getAll(name)) filters.append(name, value);
  }
  try {
    sessionStorage.setItem("wan-filters-" + page, filters.toString());
  } catch {
    // The shareable URL still works.
  }
}
