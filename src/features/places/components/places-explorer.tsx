"use client";

import { MotionPresence } from "@/components/motion-presence";
import { RecentSearchInput } from "@/components/recent-search-input";

import { useCallback, useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import { BarChart3, Check, CircleDashed, ListFilter, MapPin, Search, SlidersHorizontal, X } from "lucide-react";

import { PLACE_CATEGORY_GROUPS } from "@/lib/places/categories";
import { PLACES_ELIGIBLE_THEMES } from "@/lib/places/eligibility";
import { isWebGlUsable } from "@/lib/places/webgl";
import { PLACES_MAP_MAX_LABEL } from "@/features/places/map-limit";
import { usePrefersReducedMotion, useWebGlSupport } from "@/features/places/capabilities";
import type { PlacesStatsDto } from "@/contracts/api/places";
import type { PlacesMapItem } from "@/server/places/map-view";
import { cn } from "@/lib/utils";
import {
  EMPTY_FILTERS,
  PLACE_PRECISION_VALUES,
  collectCountries,
  countActiveFilters,
  filterPlaces,
  isMappable,
  narrowCountries,
  parsePlacesUrlState,
  serializePlacesUrlState,
  toggleValue,
  type PlacesFilters,
  type PlacesUrlState,
  type PlacesViewMode,
  type ReviewFilter,
} from "@/features/places/query-state";
import { PlaceDetailSheet } from "@/features/places/components/place-detail-sheet";
import { PlaceAddressLink } from "@/features/places/components/place-address-link";
import { PlacesMapA11yList, PlacesRenderer, type ResolvedPlacesView } from "@/features/places/components/places-renderer";
import type { ScreenPoint } from "@/features/places/renderer-contract";
import { formatApproximationRadius } from "@/features/places/map-areas";
import dynamic from "next/dynamic";

const PlacesPostPreviewDialog = dynamic(
  () => import("@/features/places/components/places-post-preview-dialog").then(module => module.PlacesPostPreviewDialog),
  { ssr: false },
);

const PRECISION_LABEL: Record<string, string> = {
  EXACT: "Exact",
  PROBABLE: "Probable",
  APPROXIMATE: "Approximatif",
};
const REVIEW_LABEL: Record<ReviewFilter, string> = {
  needs_review: "À vérifier",
  confirmed: "Confirmés",
};

export type PlacesExplorerProps = {
  places: PlacesMapItem[];
  stats: PlacesStatsDto;
  initialState: PlacesUrlState;
  truncated: boolean;
  isAdmin: boolean;
  tileUrl: string;
  styleUrl?: string;
  tileAttribution: string;
  tilesConfigured: boolean;
  textureUrl: string;
  textureAttribution: string;
};

// Mounting every row at once freezes phones near the map cap. Render a page of
// rows and add the next one as the reader approaches the end of the list.
const LIST_PAGE_SIZE = 200;
const LIST_GROW_DISTANCE_PX = 1_200;

export function PlacesExplorer({
  places,
  stats,
  initialState,
  truncated,
  isAdmin,
  tileUrl,
  styleUrl = "",
  tileAttribution,
  tilesConfigured,
  textureUrl,
  textureAttribution,
}: PlacesExplorerProps) {
  const [filters, setFilters] = useState<PlacesFilters>({ ...EMPTY_FILTERS, ...initialState });
  const [selectedId, setSelectedId] = useState<string | null>(initialState.placeId);
  const [postPreview, setPostPreview] = useState<{ placeId: string; postId: string } | null>(null);
  const postOpenerRef = useRef<HTMLElement | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [listMode, setListMode] = useState<"all" | "zones">("all");
  const drawerId = useId();
  const listTriggerRef = useRef<HTMLButtonElement>(null);
  const drawerTriggerRef = useRef<HTMLElement | null>(null);
  const drawerHeadingRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listScrollRef = useRef({ all: 0, zones: 0 });
  // Kept per list so reopening one can restore its scroll position.
  const [listLimits, setListLimits] = useState({ all: LIST_PAGE_SIZE, zones: LIST_PAGE_SIZE });
  const detailReturnFocusRef = useRef<HTMLElement | null>(null);
  const detailFallbackFocusRef = useRef<HTMLElement | null>(null);
  const [hover, setHover] = useState<{ place: PlacesMapItem; x: number; y: number } | null>(null);
  const [countryQuery, setCountryQuery] = useState("");
  // The view the user asked for. What actually renders can differ when the
  // device cannot run WebGL — see `resolvedView` below.
  // Read once so an old ?view= link still resolves; there is nothing to switch.
  const view = initialState.view;

  // "unknown" until the client has answered: the globe must not be offered — nor
  // its chunk requested — before then (FR-I-12).
  const webgl = useWebGlSupport();
  const reducedMotion = usePrefersReducedMotion();
  const globeAvailable = webgl === "unknown" ? null : isWebGlUsable(webgl);

  // What actually renders, resolved from the requested view AND the probe. The
  // globe branch is reachable **only** on a proven `true`, so the engine chunk is
  // never requested on an unproven capability (FR-I-12). `null` is not "probably
  // fine": during SSR and the hydration pass the client has not answered yet, and
  // rendering MapLibre there would request the shared engine before the answer.
  //
  // - view=map + true     → the 2D map;
  // - view=map + null     → a light map waiting state;
  // - view=map + false    → an unavailable-map message;
  // - globe + true        → the globe;
  // - globe + null        → a light waiting state; the URL keeps view=globe,
  //                         because nothing is known yet and rewriting it would
  //                         lose a legitimate deep link;
  // - globe + false       → an unavailable-map message, URL rewritten, everything
  //                         else preserved.
  const resolvedView: ResolvedPlacesView =
    view !== "globe" ? "map" : globeAvailable === true ? "globe" : globeAvailable === false ? "map" : "probing";
  // Only a proven refusal rewrites the URL.
  const urlView: PlacesViewMode = view === "globe" && globeAvailable === false ? "map" : view;

  const [, startTransition] = useTransition();
  const searchRef = useRef<HTMLInputElement | null>(null);

  const mappable = useMemo(() => places.filter(isMappable), [places]);
  const deferredFilters = useDeferredValue(filters);
  const visible = useMemo(() => filterPlaces(mappable, deferredFilters), [mappable, deferredFilters]);
  const approximatePlaces = useMemo(() => visible.filter(place => place.precision === "APPROXIMATE"), [visible]);
  const listedPlaces = listMode === "zones" ? approximatePlaces : visible;
  const selected = useMemo(
    () => visible.find((place) => place.id === selectedId) ?? null,
    [visible, selectedId],
  );
  const activeFilterCount = countActiveFilters(filters);

  // Retain valid deep links, and drop an excluded selection once results and
  // controls describe the same scope, including restored URL filters.
  if (deferredFilters === filters && selectedId && !selected) setSelectedId(null);

  useLayoutEffect(() => {
    if (!detailFallbackFocusRef.current) detailFallbackFocusRef.current = listTriggerRef.current;
    if (!listOpen) return;
    drawerHeadingRef.current?.focus({ preventScroll: true });
    if (listRef.current) listRef.current.scrollTop = listScrollRef.current[listMode];
  }, [listOpen, listMode]);

  // Countries actually present, so a filter can never be empty by construction.
  const countries = useMemo(() => collectCountries(mappable), [mappable]);
  const visibleCountries = useMemo(
    () => narrowCountries(countries, countryQuery, filters.countryCodes),
    [countries, countryQuery, filters.countryCodes],
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const place of mappable) {
      if (!place.categoryGroup) continue;
      counts.set(place.categoryGroup, (counts.get(place.categoryGroup) ?? 0) + 1);
    }
    return counts;
  }, [mappable]);

  const urlFor = useCallback(
    (state: { filters: PlacesFilters; placeId: string | null; view: PlacesViewMode }) => {
      const query = serializePlacesUrlState({ ...state.filters, placeId: state.placeId, view: state.view });
      return query ? `/places?${query}` : "/places";
    },
    [],
  );

  // Keep the URL in sync so filters and the selection are shareable and the
  // browser back button works, without pushing an entry per keystroke. The
  // effective view is written, so a globe link that fell back to 2D says so.
  useEffect(() => {
    const next = urlFor({ filters, placeId: selectedId, view: urlView });
    if (typeof window !== "undefined" && window.location.pathname + window.location.search !== next) {
      window.history.replaceState(null, "", next);
    }
  }, [filters, selectedId, urlView, urlFor]);

  // Restore the whole shared state from the URL on back/forward, so history is
  // coherent for the view, the filters and the selection alike (FR-I-08).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      const state = parsePlacesUrlState(new URLSearchParams(window.location.search));
      const { placeId, ...rest } = state;
      const nextFilters = { ...rest, view: undefined } as unknown as PlacesFilters;
      setFilters(nextFilters);
      setSelectedId(placeId);
      setPostPreview(null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const patch = useCallback((next: Partial<PlacesFilters>) => {
    startTransition(() => setFilters((current) => ({ ...current, ...next })));
  }, []);

  const clearFilters = useCallback(() => {
    startTransition(() => setFilters({ ...EMPTY_FILTERS }));
  }, []);

  const handleSelect = useCallback((placeId: string, trigger?: HTMLElement) => {
    detailReturnFocusRef.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    detailFallbackFocusRef.current = listTriggerRef.current;
    setSelectedId(placeId);
    setHover(null);
    setListOpen(false);
    setFiltersOpen(false);
    setStatsOpen(false);
  }, []);

  const handleHover = useCallback((place: PlacesMapItem | null, point: ScreenPoint | null) => {
    setHover(place && point ? { place, x: point.x, y: point.y } : null);
  }, []);

  const handleOpenPost = useCallback((placeId: string, postId: string, trigger?: HTMLElement) => {
    postOpenerRef.current = trigger ?? null;
    setSelectedId(null);
    setHover(null);
    setPostPreview({ placeId, postId });
  }, []);

  const closePostPreview = () => {
    setPostPreview(null);
  };

  const toggleFilters = useCallback(() => {
    if (!filtersOpen) {
      setListOpen(false);
      setStatsOpen(false);
      setSelectedId(null);
      setHover(null);
    }
    setFiltersOpen(!filtersOpen);
  }, [filtersOpen]);

  const closeList = useCallback(() => {
    setListOpen(false);
    drawerTriggerRef.current?.focus({ preventScroll: true });
  }, []);

  const handleListScroll = (list: HTMLUListElement) => {
    listScrollRef.current[listMode] = list.scrollTop;
    if (listLimits[listMode] >= listedPlaces.length) return;
    if (list.scrollHeight - list.scrollTop - list.clientHeight > LIST_GROW_DISTANCE_PX) return;
    setListLimits(current => ({ ...current, [listMode]: listLimits[listMode] + LIST_PAGE_SIZE }));
  };

  const toggleList = (mode: "all" | "zones", trigger: HTMLElement) => {
    if (listOpen && listMode === mode) { closeList(); return; }
    drawerTriggerRef.current = trigger;
    setListMode(mode);
    setListOpen(true);
    setSelectedId(null);
    setHover(null);
    setFiltersOpen(false);
    setStatsOpen(false);
  };

  // Keep the lazily loaded dialog mounted after its first opening so Radix can
  // complete exits, without loading its media chunk on an ordinary map visit.
  const [previewMounted, setPreviewMounted] = useState(false);
  if (postPreview && !previewMounted) setPreviewMounted(true);

  return (
    <section className="places-shell" aria-label="Lieux sauvegardés">
        {/* Top control bar: search + a single filters button. */}
        <div className="places-topbar">
          <RecentSearchInput scope="places" className="places-search" inputRef={searchRef}
            value={filters.q} onValueChange={q => setFilters(current => ({ ...current, q }))} label="Rechercher un lieu"
            placeholder="Rechercher un lieu, une ville, un pays…" />
          <button
            type="button"
            className={cn("places-button", activeFilterCount > 0 && "is-active")}
            aria-expanded={filtersOpen}
            aria-controls="places-filters"
            onClick={toggleFilters}
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            Filtres
            {activeFilterCount > 0 ? <span className="places-count-badge">{activeFilterCount}</span> : null}
          </button>
        </div>

      <div className="places-stage">
        {/* Only the canvas depends on the active view; everything below — search,
            filters, statistics, list, detail and summary — is shared. */}
        <PlacesRenderer
          view={resolvedView}
          places={visible}
          selectedId={selectedId}
          onSelect={handleSelect}
          onOpenPost={handleOpenPost}
          onHover={handleHover}
          tileUrl={tileUrl}
          styleUrl={styleUrl}
          tileAttribution={tileAttribution}
          tilesConfigured={tilesConfigured}
          textureUrl={textureUrl}
          textureAttribution={textureAttribution}
          reducedMotion={reducedMotion}
          webglAvailable={globeAvailable}
        />

        {/* Hover callout: photo + arrow pointing at the marker. Informative only. */}
        {hover ? (
          <div
            className="places-callout"
            style={{ left: hover.x, top: hover.y }}
            role="tooltip"
            aria-hidden="true"
          >
            <div className="places-callout-media">
              {hover.place.previewThumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={hover.place.previewThumbnailUrl} alt="" loading="lazy" />
              ) : (
                <span className="places-callout-fallback" aria-hidden="true">
                  <MapPin />
                </span>
              )}
              <span className={cn("places-badge", `is-${hover.place.precision.toLowerCase()}`)}>
                {hover.place.precision === "APPROXIMATE"
                  ? formatApproximationRadius(hover.place.approximationRadiusMeters)
                  : PRECISION_LABEL[hover.place.precision]}
              </span>
            </div>
            <div className="places-callout-body">
              <p className="places-callout-name">{hover.place.displayName}</p>
              <p className="places-callout-sub">
                {[hover.place.city, hover.place.country].filter(Boolean).join(" · ") || "Localisation"}
              </p>
              <p className="places-callout-count">{hover.place.postCount} post(s)</p>
            </div>
          </div>
        ) : null}

        <PlacesMapA11yList places={visible} selectedId={selectedId} onSelect={handleSelect} />

        <MotionPresence present={filtersOpen}>
          <div className="places-panel" id="places-filters" role="dialog" aria-label="Filtres">
            <header>
              <h2>Filtres</h2>
              <div className="places-panel-actions">
                <button type="button" className="places-link" onClick={clearFilters}>
                  Effacer
                </button>
                <button type="button" className="places-icon-button" aria-label="Fermer les filtres" onClick={() => setFiltersOpen(false)}>
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            </header>
            <div className="places-panel-body">
              <FilterGroup label="Thème du post">
                {PLACES_ELIGIBLE_THEMES.map((theme) => (
                  <FilterOption
                    key={theme}
                    checked={filters.themes.includes(theme)}
                    label={theme}
                    onToggle={() => patch({ themes: toggleValue(filters.themes, theme) })}
                  />
                ))}
              </FilterGroup>

              <FilterGroup label="Type de lieu">
                {PLACE_CATEGORY_GROUPS.map((group) => (
                  <FilterOption
                    key={group.key}
                    checked={filters.categories.includes(group.key)}
                    label={`${group.icon} ${group.label}`}
                    count={categoryCounts.get(group.key) ?? 0}
                    onToggle={() => patch({ categories: toggleValue(filters.categories, group.key) })}
                  />
                ))}
              </FilterGroup>

              <FilterGroup label="Précision">
                {PLACE_PRECISION_VALUES.map((precision) => (
                  <FilterOption
                    key={precision}
                    checked={filters.precisions.includes(precision)}
                    label={PRECISION_LABEL[precision]}
                    swatch={precision}
                    onToggle={() => patch({ precisions: toggleValue(filters.precisions, precision) })}
                  />
                ))}
              </FilterGroup>

              <FilterGroup label="Revue">
                {(Object.keys(REVIEW_LABEL) as ReviewFilter[]).map((review) => (
                  <FilterOption
                    key={review}
                    checked={filters.reviews.includes(review)}
                    label={REVIEW_LABEL[review]}
                    onToggle={() => patch({ reviews: toggleValue(filters.reviews, review) })}
                  />
                ))}
              </FilterGroup>

              {countries.length > 0 ? (
                <FilterGroup label="Pays">
                  {/* Every country stays selectable: the list scrolls and can be
                      narrowed locally instead of being cut off. */}
                  {countries.length > 8 ? (
                    <label className="places-country-search">
                      <span className="sr-only">Filtrer les pays</span>
                      <Search size={13} aria-hidden="true" />
                      <input
                        type="search"
                        value={countryQuery}
                        placeholder="Filtrer les pays…"
                        onChange={(event) => setCountryQuery(event.target.value)}
                      />
                    </label>
                  ) : null}
                  <div className="places-country-list">
                    {visibleCountries.map((country) => (
                      <FilterOption
                        key={country.code}
                        checked={filters.countryCodes.includes(country.code)}
                        label={country.label}
                        count={country.count}
                        onToggle={() => patch({ countryCodes: toggleValue(filters.countryCodes, country.code) })}
                      />
                    ))}
                    {visibleCountries.length === 0 ? (
                      <p className="places-country-empty">Aucun pays ne correspond.</p>
                    ) : null}
                  </div>
                </FilterGroup>
              ) : null}
            </div>
            <footer>
              <button type="button" className="places-primary" onClick={() => setFiltersOpen(false)}>
                Appliquer
              </button>
            </footer>
          </div>
        </MotionPresence>

        <MotionPresence present={statsOpen}>
          <div className="places-stats" role="dialog" aria-label="Statistiques">
            <header>
              <h2>Statistiques</h2>
              <button type="button" className="places-icon-button" aria-label="Fermer les statistiques" onClick={() => setStatsOpen(false)}>
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            <div className="places-stats-overview">
              <span><strong>{stats.totals.postsWithPlaces}</strong> posts associés</span>
              {stats.totals.needsReview > 0 ? <span>{stats.totals.needsReview} lieux à vérifier</span> : null}
            </div>
            <StatBars label="Par thème" rows={stats.byTheme.map((row) => ({ key: row.theme, label: row.theme, value: row.placeCount }))} />
            <StatBars
              label="Par pays"
              rows={stats.byCountry
                .slice(0, 6)
                .map((row) => ({ key: row.countryCode ?? row.country ?? "?", label: row.country ?? row.countryCode ?? "Inconnu", value: row.placeCount }))}
            />
          </div>
        </MotionPresence>

        <MotionPresence present={listOpen}>
          <aside id={drawerId} className={cn("places-drawer", listMode === "zones" && "is-zones")}
            aria-label={listMode === "zones" ? "Zones approximatives" : "Liste des lieux"}
            onKeyDown={event => {
              if (event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return;
              if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeList(); }
            }}>
            <header>
              <h2 ref={drawerHeadingRef} tabIndex={-1}>
                {listMode === "zones" ? `Zones approximatives (${listedPlaces.length})` : `${listedPlaces.length} lieu${listedPlaces.length > 1 ? "x" : ""}`}
              </h2>
              <button type="button" className="places-icon-button" aria-label="Fermer la liste" onClick={closeList}>
                <X size={15} aria-hidden="true" />
              </button>
            </header>
            {truncated ? <p className="places-drawer-caption">Parmi les {PLACES_MAP_MAX_LABEL} lieux les plus récents chargés.</p> : null}
            <ul ref={listRef} className="places-list" onScroll={event => handleListScroll(event.currentTarget)}>
              {listedPlaces.slice(0, listLimits[listMode]).map((place) => (
                <li key={place.id}>
                  <button
                    type="button"
                    className={cn("places-row", place.id === selectedId && "is-selected")}
                    data-place-id={place.id}
                    onClick={event => {
                      handleSelect(place.id, event.currentTarget);
                      detailFallbackFocusRef.current = drawerTriggerRef.current;
                    }}
                  >
                    <span className="places-row-thumb" aria-hidden="true">
                      {place.previewThumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={place.previewThumbnailUrl} alt="" loading="lazy" />
                      ) : (
                        <MapPin size={16} />
                      )}
                    </span>
                    <span className="places-row-body">
                      <span className="places-row-name">{place.displayName}</span>
                      <span className="places-row-sub">
                        {[place.city, place.country].filter(Boolean).join(" · ") || "—"}
                      </span>
                      <span className="places-row-meta">
                        <span className={cn("places-badge", `is-${place.precision.toLowerCase()}`)}>
                          {place.precision === "APPROXIMATE" ? formatApproximationRadius(place.approximationRadiusMeters) : PRECISION_LABEL[place.precision]}
                        </span>
                        <span className="places-row-count">{place.postCount} post(s)</span>
                      </span>
                    </span>
                  </button>
                  {place.address ? <div className="places-row-address"><PlaceAddressLink place={place} /></div> : null}
                </li>
              ))}
              {listedPlaces.length === 0 ? <li className="places-empty">{listMode === "zones" ? "Aucune zone approximative ne correspond à ces filtres." : "Aucun lieu ne correspond à ces filtres."}</li> : null}
            </ul>
          </aside>
        </MotionPresence>

        <MotionPresence present={Boolean(selected)}>
        {selected ? (
          <PlaceDetailSheet
            place={selected}
            isAdmin={isAdmin}
            returnFocusRef={detailReturnFocusRef}
            fallbackFocusRef={detailFallbackFocusRef}
            onClose={() => setSelectedId(null)}
          />
        ) : null}

        </MotionPresence>

        {previewMounted ? <PlacesPostPreviewDialog returnFocusRef={postOpenerRef} postId={postPreview?.postId ?? null} placeId={postPreview?.placeId} onClose={closePostPreview} onSelectPlace={placeId => {
          setPostPreview(null);
          setFilters({ ...EMPTY_FILTERS });
          handleSelect(placeId);
        }} /> : null}

      </div>
      <div className="places-summary">
        <div className="places-summary-count" role="status">
          <span><strong>{visible.length}</strong> lieu{visible.length > 1 ? "x" : ""}</span>
          {truncated ? <span className="places-truncated">Parmi les {PLACES_MAP_MAX_LABEL} plus récents</span> : <span className="places-summary-caption">À explorer sur la carte</span>}
        </div>
        <div className="places-summary-actions">
          <button type="button" className={cn("places-footer-button places-zones-button", listOpen && listMode === "zones" && "is-active")}
            aria-expanded={listOpen && listMode === "zones"} aria-controls={drawerId}
            onClick={event => toggleList("zones", event.currentTarget)}>
            <CircleDashed size={18} aria-hidden="true" /> Zones approximatives ({approximatePlaces.length})
          </button>
          <button type="button" className="places-footer-button" aria-label="Statistiques" aria-expanded={statsOpen} onClick={() => {
            setStatsOpen(open => !open);
            setFiltersOpen(false);
            setListOpen(false);
            if (!statsOpen) { setSelectedId(null); setHover(null); }
          }}>
            <BarChart3 size={18} aria-hidden="true" /><span className="places-stats-label">Statistiques</span>
          </button>
          <button ref={listTriggerRef} type="button" className={cn("places-footer-button places-list-button", listOpen && listMode === "all" && "is-active")}
            aria-expanded={listOpen && listMode === "all"} aria-controls={drawerId} onClick={event => toggleList("all", event.currentTarget)}>
            <ListFilter size={18} aria-hidden="true" /> Liste
          </button>
        </div>
      </div>
    </section>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="places-filter-group">
      <legend>{label}</legend>
      {children}
    </fieldset>
  );
}

function FilterOption({
  checked,
  label,
  count,
  swatch,
  onToggle,
}: {
  checked: boolean;
  label: string;
  count?: number;
  swatch?: string;
  onToggle: () => void;
}) {
  return (
    <label className="places-option">
      <input type="checkbox" checked={checked} onChange={onToggle} />
      <span className={cn("places-checkbox", checked && "is-checked")} aria-hidden="true">
        {checked ? <Check size={12} /> : null}
      </span>
      {swatch ? <span className={cn("places-swatch", `is-${swatch.toLowerCase()}`)} aria-hidden="true" /> : null}
      <span className="places-option-label">{label}</span>
      {count != null ? <span className="places-option-count">{count}</span> : null}
    </label>
  );
}

function StatBars({ label, rows }: { label: string; rows: Array<{ key: string; label: string; value: number }> }) {
  const max = rows.reduce((peak, row) => Math.max(peak, row.value), 0) || 1;
  return (
    <div className="places-stat-block">
      <p className="places-stat-label">{label}</p>
      {rows.length === 0 ? <p className="places-stat-empty">Aucune donnée.</p> : null}
      {rows.map((row) => (
        <div className="places-stat-row" key={row.key}>
          <span className="places-stat-key">{row.label}</span>
          <span className="places-stat-track">
            <span className="places-stat-fill" style={{ width: `${Math.round((row.value / max) * 100)}%` }} />
          </span>
          <span className="places-stat-value">{row.value}</span>
        </div>
      ))}
    </div>
  );
}
