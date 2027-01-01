"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
} from "react";

import {
  DIRECTORY_CATEGORIES,
  parseDirectoryCategoryParam,
  type DirectoryCategoryFilter,
  type DirectoryProvider,
  providerMatchesCategory,
  providerMatchesSearch,
} from "../lib/directory";
import { PageContainer } from "./PageContainer";
import ProviderCard from "./ProviderCard";

const filterListeners = new Set<() => void>();

function emitDirectoryFiltersChange() {
  filterListeners.forEach((listener) => listener());
}

function subscribeDirectoryFilters(onStoreChange: () => void) {
  filterListeners.add(onStoreChange);
  window.addEventListener("popstate", onStoreChange);
  return () => {
    filterListeners.delete(onStoreChange);
    window.removeEventListener("popstate", onStoreChange);
  };
}

function getDirectorySearchSnapshot(): string {
  return window.location.search;
}

function getDirectorySearchServerSnapshot(): string {
  return "";
}

function clearDirectoryFilterBootState() {
  const root = document.documentElement;
  delete root.dataset.dirFiltering;
  delete root.dataset.dirCategory;
  delete root.dataset.dirQ;
  root.style.removeProperty("--dir-q");
}

function readDirectoryFilters(locationSearch: string): {
  category: DirectoryCategoryFilter;
  search: string;
} {
  const params = new URLSearchParams(
    locationSearch.startsWith("?") ? locationSearch.slice(1) : locationSearch,
  );
  return {
    category: parseDirectoryCategoryParam(params.get("category")),
    search: params.get("q") ?? "",
  };
}

function writeDirectoryFiltersToLocation(
  category: DirectoryCategoryFilter,
  search: string,
) {
  const url = new URL(window.location.href);
  if (category === "All") url.searchParams.delete("category");
  else url.searchParams.set("category", category);

  if (search) url.searchParams.set("q", search);
  else url.searchParams.delete("q");

  window.history.replaceState(
    null,
    "",
    `${url.pathname}${url.search}${url.hash}`,
  );
  emitDirectoryFiltersChange();
}

/** Notify the filter store after App Router client navigations. */
function DirectorySearchParamsSync() {
  const searchParams = useSearchParams();
  const serialized = searchParams.toString();

  useEffect(() => {
    emitDirectoryFiltersChange();
  }, [serialized]);

  return null;
}

export default function DirectoryPageClient({
  providers,
  updatedAt,
  dataSource = "static",
  loadError = null,
}: {
  providers: DirectoryProvider[];
  updatedAt: string;
  dataSource?: "supabase" | "static";
  loadError?: string | null;
}) {
  const locationSearch = useSyncExternalStore(
    subscribeDirectoryFilters,
    getDirectorySearchSnapshot,
    getDirectorySearchServerSnapshot,
  );
  const { category, search } = readDirectoryFilters(locationSearch);
  const deferredSearch = useDeferredValue(search);

  const filtered = useMemo(() => {
    return providers.filter(
      (provider) =>
        providerMatchesCategory(provider, category) &&
        providerMatchesSearch(provider, deferredSearch)
    );
  }, [providers, category, deferredSearch]);

  const isFiltering = deferredSearch !== search;
  const hasActiveFilters = category !== "All" || search !== "";

  // Unhide only after the client URL snapshot is applied. Clearing during the
  // hydration pass would flash the unfiltered server HTML. Search uses
  // useDeferredValue, so wait until the deferred query matches too.
  useLayoutEffect(() => {
    if (locationSearch !== window.location.search) return;
    if (deferredSearch !== search) return;
    clearDirectoryFilterBootState();
  }, [deferredSearch, locationSearch, search]);

  useLayoutEffect(() => {
    return () => {
      clearDirectoryFilterBootState();
    };
  }, []);

  function selectCategory(next: DirectoryCategoryFilter) {
    writeDirectoryFiltersToLocation(next, search);
  }

  function updateSearch(next: string) {
    writeDirectoryFiltersToLocation(category, next);
  }

  function clearFilters() {
    writeDirectoryFiltersToLocation("All", "");
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200">
      <Suspense fallback={null}>
        <DirectorySearchParamsSync />
      </Suspense>
      <PageContainer>
        <div className="mb-10 max-w-3xl sm:mb-12 lg:mb-14">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Video Analytics Directory
          </h1>
          <p className="mt-3 text-base text-zinc-400 sm:text-lg">
            Curated providers across facial recognition, LPR, object analytics,
            VMS, edge AI hardware, 3D / LiDAR sensing, and AI video intelligence
            for the intelligent video surveillance ecosystem.
          </p>
          <p className="mt-4">
            <Link
              href="/directory/suggest"
              className="text-sm font-medium text-zinc-200 underline decoration-zinc-600 underline-offset-4 transition hover:text-white hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              Missing a provider or see an error? Suggest or claim a listing →
            </Link>
          </p>
          <p className="mt-2 text-xs text-zinc-500">
            Last updated{" "}
            {new Date(updatedAt).toLocaleDateString(undefined, {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
            {dataSource === "supabase" ? " · Live from database" : null}
          </p>
        </div>

        {loadError ? (
          <div
            className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
            role="status"
          >
            {loadError}
          </div>
        ) : null}

        <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
          <aside
            className="lg:w-64 lg:shrink-0"
            aria-label="Directory filters"
          >
            <div className="space-y-6">
              <div>
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Search
                </h2>
                <label htmlFor="directory-search" className="sr-only">
                  Search providers
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-zinc-500"
                    aria-hidden
                  />
                  <input
                    id="directory-search"
                    type="search"
                    placeholder="Search providers…"
                    value={search}
                    onChange={(event) => updateSearch(event.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-3 pl-11 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:border-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-blue-500/40"
                  />
                  <span
                    data-directory-search-prefill=""
                    className="pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 text-sm text-zinc-100"
                    aria-hidden
                  />
                </div>
              </div>

              <div>
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Categories
                </h2>
                <div
                  role="group"
                  aria-label="Filter by category"
                  className="flex flex-wrap gap-2 lg:flex-col lg:gap-1"
                >
                  {DIRECTORY_CATEGORIES.map((cat) => {
                    const selected = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => selectCategory(cat)}
                        aria-pressed={selected}
                        data-directory-category={cat}
                        className={[
                          "rounded-lg px-3 py-2 text-left text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400",
                          selected
                            ? "bg-white text-zinc-950"
                            : "text-zinc-300 hover:bg-zinc-800",
                        ].join(" ")}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {hasActiveFilters ? (
                <p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-sm font-medium text-zinc-200 underline decoration-zinc-600 underline-offset-4 transition hover:text-white hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                  >
                    Clear filters
                  </button>
                </p>
              ) : null}
            </div>
          </aside>

          <main className="min-w-0 flex-1">
            <p
              data-directory-results-pending=""
              className="mb-4 text-sm text-zinc-500"
              role="status"
            >
              Applying filters…
            </p>

            <div data-directory-results="">
              {isFiltering && (
                <p className="mb-4 text-sm text-zinc-500" role="status">
                  Updating results…
                </p>
              )}

              {filtered.length === 0 ? (
                <div
                  className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/40 px-6 py-16 text-left"
                  role="status"
                >
                  <p className="text-lg font-medium text-zinc-200">
                    No providers match your filters
                  </p>
                  <p className="mt-2 text-sm text-zinc-500">
                    Try a different search term or category.
                  </p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-6 rounded-lg border border-zinc-600 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <>
                  <p className="mb-4 text-sm text-zinc-500">
                    Showing {filtered.length} of {providers.length} providers
                  </p>
                  <ul className="directory-grid">
                    {filtered.map((provider) => (
                      <li key={provider.id}>
                        <ProviderCard provider={provider} />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </main>
        </div>
      </PageContainer>
    </div>
  );
}
