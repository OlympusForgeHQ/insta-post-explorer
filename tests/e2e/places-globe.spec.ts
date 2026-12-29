import { expect, test, type Page } from "@playwright/test";
import { buildPlacesAreasGeoJson, buildPlacesAreaOutlinesGeoJson } from "../../src/features/places/map-areas";
import type { PlacesMapItem } from "../../src/server/places/map-view";

type CapturedMap = {
  unproject(point: [number, number]): { lng: number; lat: number };
  getContainer(): HTMLElement;
  getCanvas(): HTMLCanvasElement;
  getCenter(): { lat: number; lng: number };
  getProjection(): { type: string } | undefined;
  getSource(id: string): { serialize(): { data?: unknown }; setData(data: unknown): void } | undefined;
  getZoom(): number;
  getBearing(): number;
  getPitch(): number;
  isMoving(): boolean;
  areTilesLoaded(): boolean;
  flyTo(options: { center: [number, number]; duration: number; zoom: number }): void;
  jumpTo(options: { center: [number, number]; zoom: number; bearing?: number; pitch?: number }): void;
  once(event: string, listener: () => void): void;
  project(coordinates: [number, number]): { x: number; y: number };
  queryRenderedFeatures(pointOrOptions: { layers: string[] } | { x: number; y: number }, options?: { layers: string[] }): Array<{
    geometry?: { coordinates?: unknown };
    properties?: { id?: string };
  }>;
};

type MapWindow = Window & { __placesMap?: CapturedMap; __workerUrls?: string[] };

async function prepareMapCapture(page: Page, trackWorker = false) {
  await page.addInitScript((shouldTrackWorker) => {
    const state = window as MapWindow;
    window.localStorage.setItem("places-benchmark", "1");
    state.__placesMap = undefined;
    window.addEventListener("places-map-ready", (event) => {
      state.__placesMap = (event as CustomEvent<CapturedMap>).detail;
    });
    if (!shouldTrackWorker) return;
    state.__workerUrls = [];
    const RealWorker = window.Worker;
    class TrackedWorker extends RealWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        state.__workerUrls?.push(String(url));
        super(url, options);
      }
    }
    window.Worker = TrackedWorker as unknown as typeof Worker;
  }, trackWorker);
}

async function waitForMap(page: Page) {
  await expect(page.locator(".places-globe-canvas canvas")).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const map = (window as MapWindow).__placesMap;
        return Boolean(map?.getSource("places"));
      }),
    )
    .toBe(true);
}

async function waitForInitialViewport(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const map = (window as MapWindow).__placesMap;
          return Boolean(map && Math.abs(map.getZoom() - 1.4) > 0.01 && !map.isMoving());
        }),
      { timeout: 10_000 },
    )
    .toBe(true);
}

async function waitForCamera(page: Page) {
  await expect
    .poll(() => page.evaluate(() => !(window as MapWindow).__placesMap?.isMoving()), { timeout: 10_000 })
    .toBe(true);
}

async function moveTo(page: Page, coordinates: [number, number], zoom: number) {
  await page.evaluate(
    async ({ coordinates: nextCoordinates, zoom: nextZoom }) => {
      const map = (window as MapWindow).__placesMap;
      if (!map) throw new Error("Places map was not captured.");
      await new Promise<void>((resolve) => {
        map.once("moveend", resolve);
        map.flyTo({ center: nextCoordinates, zoom: nextZoom, duration: 0 });
      });
    },
    { coordinates, zoom },
  );
}

async function pointFor(page: Page, placeId: string) {
  await expect
    .poll(
      () =>
        page.evaluate((expectedPlaceId) => {
          const map = (window as MapWindow).__placesMap;
          return Boolean(
            map
              ?.queryRenderedFeatures({ layers: ["places-pins"] })
              .some((candidate) => candidate.properties?.id === expectedPlaceId),
          );
        }, placeId),
      { timeout: 10_000 },
    )
    .toBe(true);
  return page.evaluate((expectedPlaceId) => {
    const map = (window as MapWindow).__placesMap;
    if (!map) throw new Error("Places map was not captured.");
    const feature = map
      .queryRenderedFeatures({ layers: ["places-pins"] })
      .find((candidate) => candidate.properties?.id === expectedPlaceId);
    if (!feature?.geometry?.coordinates || !Array.isArray(feature.geometry.coordinates)) {
      throw new Error(`The expected rendered point is unavailable: ${expectedPlaceId}.`);
    }
    const point = map.project(feature.geometry.coordinates as [number, number]);
    const canvas = map.getCanvas().getBoundingClientRect();
    return { x: canvas.left + point.x, y: canvas.top + point.y };
  }, placeId);
}

test.describe("globe Places continu", () => {
  test("agrandit la même miniature au survol et conserve son ancrage aux bords", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await prepareMapCapture(page);
    await page.goto("/places");
    await waitForMap(page);
    await waitForInitialViewport(page);
    await moveTo(page, [2.3522, 48.8566], 9);
    const preview = page.locator('[data-map-preview-id="places-visual-paris"]');
    await expect(preview).toBeVisible();
    const image = await preview.locator("img").elementHandle();
    const compact = (await preview.boundingBox())!;
    const pin = await pointFor(page, "places-visual-paris");
    await page.mouse.move(pin.x, pin.y);
    await expect(page.locator(".places-callout")).toHaveCount(0);
    await page.mouse.move(1, 1);
    await expect(page.locator(".places-globe-canvas canvas")).not.toHaveCSS("cursor", "pointer");
    await preview.hover();
    await expect.poll(async () => (await preview.boundingBox())!.width).toBeGreaterThan(120);
    expect(await preview.locator("img").evaluate((node, original) => node === original, image)).toBe(true);
    await expect(page.locator(".places-callout")).toHaveCount(0);
    await page.mouse.move(1, 1);
    await expect.poll(async () => Math.abs((await preview.boundingBox())!.width - compact.width)).toBeLessThan(1);
    // Simulate a pin at the upper-left viewport edge; the real button must stay
    // within the map rather than clipping its enlarged preview.
    await page.evaluate(() => {
      const map = (window as MapWindow).__placesMap!;
      const center = map.unproject([map.getContainer().clientWidth - 16, map.getContainer().clientHeight - 16]);
      map.jumpTo({ center: [center.lng, center.lat], zoom: map.getZoom() });
    });
    await expect(preview).toBeVisible();
    await preview.locator(".places-map-preview-name").evaluate(node => { node.textContent = "Une très longue enseigne de pâtisserie avec plusieurs noms et un quartier à proximité du bord"; });
    await preview.focus();
    await expect.poll(() => preview.evaluate(node => {
      const rect = node.getBoundingClientRect(), map = node.closest(".maplibregl-map")!.getBoundingClientRect();
      const name = node.querySelector(".places-map-preview-name")!.getBoundingClientRect();
      return rect.width >= 120 && rect.left >= map.left && rect.top >= map.top && rect.right <= map.right && rect.bottom <= map.bottom && name.top >= map.top && name.bottom <= map.bottom;
    })).toBe(true);
  });

  test("ouvre une miniature dès qu’un point individuel est affiché sans déplacer la carte @mobile", async ({ page }, testInfo) => {
    await prepareMapCapture(page);
    await page.goto("/places");
    await waitForMap(page);
    await waitForInitialViewport(page);
    await moveTo(page, [2.3522, 48.8566], 9);
    await pointFor(page, "places-visual-paris");
    const preview = page.locator('[data-map-preview-id="places-visual-paris"]');
    await expect(preview).toBeVisible();
    await expect.poll(() => preview.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await page.screenshot({ path: testInfo.outputPath("map-preview.png") });
    const camera = () => page.evaluate(() => {
      const map = (window as MapWindow).__placesMap!;
      return { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
    });
    const before = await camera();
    const postId = await preview.getAttribute("data-post-id");
    const responsePromise = page.waitForResponse(response => response.url().endsWith(`/api/posts/${postId}`));
    await preview.click();
    const response = await responsePromise;
    expect(response.ok()).toBe(true);
    expect((await response.json()).id).toBe(postId);
    const dialog = page.getByRole("dialog", { name: "Publication de visual_harness" });
    await expect(dialog).toBeVisible();
    // Motion must not override the translation anchoring the desktop sheet.
    await expect.poll(() => dialog.evaluate(node => {
      const rect = node.getBoundingClientRect();
      return Math.abs(rect.x + rect.width / 2 - innerWidth / 2);
    })).toBeLessThan(2);
    // Compare the outer stacking contexts, including transformed map controls.
    const layers = await page.evaluate(() => {
      const rootLevel = (element: Element) => {
        const ancestors = [];
        for (let node: Element | null = element; node && node !== document.documentElement; node = node.parentElement) ancestors.unshift(node);
        const context = ancestors.find(node => {
          const style = getComputedStyle(node);
          return style.isolation === "isolate" || style.transform !== "none" || Number(style.opacity) < 1 ||
            (["fixed", "sticky"].includes(style.position)) || (style.position !== "static" && style.zIndex !== "auto");
        });
        return context ? Number.parseInt(getComputedStyle(context).zIndex) || 0 : 0;
      };
      return { dialog: rootLevel(document.querySelector('[role="dialog"]')!), controls: [...document.querySelectorAll(".places-topbar,.places-summary,.places-truncated")].map(rootLevel) };
    });
    expect(layers.controls.every(level => level < layers.dialog)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("post-sheet.png") });
    await expect(dialog.getByRole("button", { name: "Fermer le détail" })).toBeInViewport();
    await expect(dialog.getByText("Café du Globe Paris — fixture locale pour le globe")).toBeVisible();
    await dialog.getByRole("button", { name: "Fermer le détail" }).click();
    await expect(dialog).toHaveCount(0);
    expect(await camera()).toEqual(before);
    await expect(preview).toBeFocused();
    const reopenResponse = page.waitForResponse(response => response.url().endsWith(`/api/posts/${postId}`));
    await preview.click();
    expect((await reopenResponse).ok()).toBe(true);
    await expect(dialog).toBeVisible();
    await dialog.getByRole("link", { name: "Voir dans Places" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/placeId=places-visual-paris/);
    await expect(page.getByRole("dialog", { name: "Détail de Café du Globe Paris" })).toBeVisible();
    await moveTo(page, [2.3522, 48.8566], 9);
    await expect(preview).toBeVisible();
  });

  test("garde un globe unique pour les anciens paramètres de vue avec un style vectoriel sans projection", async ({ page }) => {
    await prepareMapCapture(page);
    let checkedProjectionlessStyle = false;

    for (const legacyView of ["map", "globe"]) {
      await page.goto(`/places?view=${legacyView}&q=Santorin`);
      await waitForMap(page);
      if (!checkedProjectionlessStyle) {
        const styleUrl = await page.evaluate(() =>
          performance
            .getEntriesByType("resource")
            .map((entry) => entry.name)
            .find((url) => new URL(url).pathname === "/style.json"),
        );
        if (!styleUrl) throw new Error("The local vector style was not requested.");
        const styleResponse = await page.request.get(styleUrl);
        expect(styleResponse.ok()).toBe(true);
        expect(await styleResponse.json()).not.toHaveProperty("projection");
        checkedProjectionlessStyle = true;
      }
      await expect(page.getByRole("button", { name: "2D" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "3D" })).toHaveCount(0);
      await expect(page).not.toHaveURL(/view=/);
      await expect(page).toHaveURL(/q=Santorin/);
      await expect.poll(() => page.evaluate(() => (window as MapWindow).__placesMap?.getProjection()?.type)).toBe("globe");
    }
  });

  test("charge le worker et les tuiles locales sans fournisseur distant", async ({ page }) => {
    const networkUrls: string[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith("http")) networkUrls.push(request.url());
    });
    await prepareMapCapture(page, true);
    await page.goto("/places");
    await waitForMap(page);

    const worker = await page.request.get("/maplibre/maplibre-gl-worker.mjs");
    expect(worker.status()).toBe(200);
    await expect
      .poll(() => page.evaluate(() => (window as MapWindow).__workerUrls ?? []))
      .toContainEqual(expect.stringContaining("/maplibre/maplibre-gl-worker.mjs"));
    await expect
      .poll(() => networkUrls.find((url) => /\/tiles\/\d+\/\d+\/\d+\.png(?:\?|$)/.test(url)))
      .toBeTruthy();
    const tileUrl = networkUrls.find((url) => /\/tiles\/\d+\/\d+\/\d+\.png(?:\?|$)/.test(url));
    if (!tileUrl) throw new Error("The local tile server did not receive a raster request.");
    expect((await page.request.get(tileUrl)).status()).toBe(200);
    expect((await page.request.get(`${new URL(tileUrl).origin}/healthz`)).status()).toBe(200);
    expect(networkUrls.every((url) => url.startsWith("http://127.0.0.1:"))).toBe(true);
    await expect(page.getByText("Tuiles locales de démonstration")).toBeVisible();
  });

  test("charge les points sans calculer les zones avant une sélection", async ({ page }) => {
    await prepareMapCapture(page);
    await page.goto("/places");
    await waitForMap(page);

    await expect
      .poll(() =>
        page.evaluate(() => {
          const source = (window as MapWindow).__placesMap?.getSource("places");
          const data = source?.serialize().data as { features?: unknown[] } | undefined;
          return data?.features?.length ?? 0;
        }),
      )
      .toBe(180);
    await expect.poll(() => page.evaluate(() => {
      const source = (window as MapWindow).__placesMap?.getSource("places-areas");
      return (source?.serialize().data as { features?: unknown[] } | undefined)?.features?.length ?? 0;
    })).toBe(0);
    await expect(page.getByRole("button", { name: /Zones approximatives/ })).toContainText("2");
  });

  test("sélectionne une vraie zone sans épingle et cadre son rayon, y compris à l’antiméridien", async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await prepareMapCapture(page);
    await page.goto("/places?q=Carnet%20Shanghai");
    await waitForMap(page);
    await waitForInitialViewport(page);
    await expect(page.locator(".places-summary")).toContainText("1 lieu");
    await expect.poll(() => page.evaluate(() => (window as MapWindow).__placesMap?.queryRenderedFeatures({ layers: ["places-area-outline", "places-area-fill", "places-pins"] }).length ?? 0)).toBe(0);
    await expect(page.locator("[data-map-preview-id]")).toHaveCount(0);
    await page.getByRole("button", { name: /Zones approximatives/ }).click();
    await page.locator('.places-drawer [data-place-id="places-visual-shanghai-area"]').click();
    const detail = page.getByRole("dialog", { name: "Détail de Carnet Shanghai" });
    await expect(detail).toBeVisible();
    await expect(detail).toContainText("Zone approximative · rayon ~10 km");
    await waitForCamera(page);
    expect(await page.evaluate(() => (window as MapWindow).__placesMap?.getZoom())).toBeLessThan(12);
    await expect.poll(() => page.evaluate(() => (window as MapWindow).__placesMap!.areTilesLoaded())).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("zone-selected-desktop.png") });
    await expect(page.locator('.places-drawer')).toBeHidden();
    await expect.poll(() => page.evaluate(() => {
      const source = (window as MapWindow).__placesMap!.getSource("places-areas")!;
      return (source.serialize().data as { features: unknown[] }).features.length;
    })).toBe(1);
    const beforeClose = await page.evaluate(() => ({ center: (window as MapWindow).__placesMap!.getCenter(), zoom: (window as MapWindow).__placesMap!.getZoom() }));
    await detail.getByRole("button", { name: "Fermer le détail" }).click();
    await expect(page.getByRole("button", { name: /Zones approximatives/ })).toBeFocused();
    await expect.poll(() => page.evaluate(() => (window as MapWindow).__placesMap!.queryRenderedFeatures({ layers: ["places-area-outline", "places-area-fill"] }).length)).toBe(0);
    expect(await page.evaluate(() => ({ center: (window as MapWindow).__placesMap!.getCenter(), zoom: (window as MapWindow).__placesMap!.getZoom() }))).toEqual(beforeClose);
    await page.getByRole("combobox", { name: "Rechercher un lieu" }).fill("Carnet Pacifique");
    const areaButton = page.getByRole("button", { name: "Sélectionner Carnet Pacifique — Zone approximative · rayon ~50 km" });
    await areaButton.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Détail de Carnet Pacifique" })).toBeVisible();
    await waitForCamera(page);
    const camera = await page.evaluate(() => {
      const map = (window as MapWindow).__placesMap!;
      return { center: map.getCenter(), zoom: map.getZoom(), areas: map.queryRenderedFeatures({ layers: ["places-area-fill"] }).length,
        bothSides: [179.7, 180.1].map(longitude => map.queryRenderedFeatures(map.project([longitude, -17]), { layers: ["places-area-fill"] })
          .some(feature => feature.properties?.id === "places-visual-date-line-area")),
      };
    });
    expect(Math.abs(camera.center.lng)).toBeGreaterThan(179);
    expect(camera.zoom).toBeGreaterThan(4);
    expect(camera.zoom).toBeLessThan(12);
    expect(camera.areas).toBeGreaterThan(0);
    expect(camera.bothSides).toEqual([true, true]);
  });

  test("consulte les zones au toucher sans masquer leur étendue @mobile-only", async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await prepareMapCapture(page);
    await page.goto("/places?q=Carnet");
    await waitForMap(page);
    await waitForInitialViewport(page);
    const zones = page.getByRole("button", { name: /Zones approximatives/ });
    await expect(zones).toContainText("2");
    await zones.tap();
    await expect(page.locator('.places-drawer [data-place-id]')).toHaveCount(2);
    await page.locator(".places-drawer").evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished.catch(() => undefined))));
    await page.screenshot({ path: testInfo.outputPath("zones-list-mobile.png") });
    await page.locator('.places-drawer [data-place-id="places-visual-shanghai-area"]').tap();
    const detail = page.getByRole("dialog", { name: "Détail de Carnet Shanghai" });
    await expect(detail).toBeVisible();
    await expect(page.locator('.places-drawer')).toBeHidden();
    await expect.poll(() => page.evaluate(() => (window as MapWindow).__placesMap!.getZoom())).toBeGreaterThan(7);
    await waitForCamera(page);
    await expect.poll(() => page.evaluate(() => (window as MapWindow).__placesMap!.areTilesLoaded())).toBe(true);
    const center = await page.evaluate(() => {
      const map = (window as MapWindow).__placesMap!;
      const position = map.project([121.47, 31.23]);
      const canvas = map.getCanvas().getBoundingClientRect();
      return { x: canvas.left + position.x, y: canvas.top + position.y };
    });
    const bounds = (await detail.boundingBox())!;
    expect(center.y).toBeLessThan(bounds.y - 12);
    expect(center.y).toBeGreaterThan((await page.locator(".places-stage").boundingBox())!.y + 20);
    await page.screenshot({ path: testInfo.outputPath("zone-selected-mobile.png") });
    await page.setViewportSize({ width: 960, height: 600 });
    await expect.poll(() => page.evaluate(() => {
      const map = (window as MapWindow).__placesMap!;
      const position = map.project([121.47, 31.23]);
      const canvas = map.getCanvas().getBoundingClientRect();
      const sheet = document.querySelector('.places-sheet')!.getBoundingClientRect();
      return canvas.left + position.x > sheet.right + 12;
    })).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("zone-after-rotation.png") });
    // A virtual keyboard can leave less room than the reserved sheet padding.
    await page.setViewportSize({ width: 393, height: 300 });
    await expect.poll(() => page.locator(".places-stage").evaluate(element => element.clientHeight)).toBeLessThan(116);
    await page.setViewportSize({ width: 393, height: 851 });
    await expect(detail).toBeVisible();
    await waitForCamera(page);
    expect(errors).toEqual([]);
    await detail.getByRole("button", { name: "Fermer le détail" }).tap();
    await expect(zones).toBeFocused();
    await zones.tap();
    await page.keyboard.press("Escape");
    await expect(page.locator('.places-drawer')).toBeHidden();
    await expect(zones).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("garde la carte lisible et libre avec 335 zones superposées dont une mondiale", async ({ page }, testInfo) => {
    await prepareMapCapture(page);
    await page.goto("/places?q=Carnet%20Shanghai");
    await waitForMap(page);
    await waitForInitialViewport(page);
    const densePlaces: PlacesMapItem[] = Array.from({ length: 335 }, (_, index) => ({
      id: `dense-${index}`, displayName: `Synthetic area ${index}`, city: null, region: null, country: null, countryCode: null,
      category: "voyage", categoryGroup: "voyage", confidence: 0.5, precision: "APPROXIMATE", reviewStatus: "UNREVIEWED",
      isUserConfirmed: false, postCount: 1, sourceThemes: ["Voyages"], previewThumbnailUrl: null,
      latitude: index < 5 ? 10 : (index % 13) * 10 - 60,
      longitude: index < 5 ? 100 : (index % 31) * 11 - 165,
      approximationRadiusMeters: index === 0 ? Math.PI * 6_371_000 : index < 5 ? 5_000_000 + index * 700_000 : 50_000 + (index % 20) * 100_000,
    }));
    await page.evaluate(({ areas, outlines }) => {
      const map = (window as MapWindow).__placesMap!;
      map.getSource("places-areas")!.setData(areas);
      map.getSource("places-area-outlines")!.setData(outlines);
      map.jumpTo({ center: [10, 30], zoom: 1.4 });
    }, { areas: buildPlacesAreasGeoJson(densePlaces, null), outlines: buildPlacesAreaOutlinesGeoJson(densePlaces, null) });
    await expect.poll(() => page.evaluate(() => (window as MapWindow).__placesMap!.queryRenderedFeatures({ layers: ["places-area-outline"] })
      .some(feature => feature.properties?.id?.startsWith("dense-")))).toBe(false);
    await expect.poll(() => page.evaluate(() => (window as MapWindow).__placesMap!.queryRenderedFeatures({ layers: ["places-area-fill"] }).length)).toBe(0);
    await page.screenshot({ path: testInfo.outputPath("dense-areas-globe.png") });
    await moveTo(page, [121.47, 31.23], 10);
    const center = await page.evaluate(() => {
      const map = (window as MapWindow).__placesMap!;
      const point = map.project([121.47, 31.23]);
      const box = map.getCanvas().getBoundingClientRect();
      return { x: box.x + point.x, y: box.y + point.y };
    });
    await page.mouse.click(center.x, center.y);
    await expect(page).not.toHaveURL(/placeId=/);
    await expect(page.getByRole("dialog", { name: /^Détail de / })).toHaveCount(0);
  });

  test("affiche le callout sans miniature puis sélectionne un point isolé", async ({ page }) => {
    // Pins with usable thumbnails expand their image instead of showing a
    // second callout. Exercise the fallback by failing only post thumbnails.
    await page.route("**/places/earth-dark.png", route => route.abort());
    await prepareMapCapture(page);
    await page.goto("/places");
    await waitForMap(page);
    await waitForInitialViewport(page);
    await moveTo(page, [2.3522, 48.8566], 13);
    await waitForCamera(page);
    const point = await pointFor(page, "places-visual-paris");

    await page.mouse.move(point.x - 40, point.y - 40);
    await page.mouse.move(point.x, point.y, { steps: 8 });
    await expect(page.locator(".places-callout")).toContainText("Café du Globe Paris");
    await page.mouse.click(point.x, point.y);

    const detail = page.getByRole("dialog", { name: "Détail de Café du Globe Paris" });
    await expect(detail).toBeVisible();
    await waitForCamera(page);
    const camera = () => page.evaluate(() => {
      const map = (window as MapWindow).__placesMap;
      if (!map) throw new Error("Places map was not captured.");
      return { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
    });
    // Closing a detail must retain the user's camera, even after inspecting
    // the surrounding streets or opening the same detail again.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await page.evaluate(() => {
        (window as MapWindow).__placesMap?.jumpTo({ center: [2.354, 48.857], zoom: 16, bearing: 25, pitch: 30 });
      });
      const beforeClose = await camera();
      await detail.getByRole("button", { name: "Fermer le détail" }).click();
      await expect(detail).toBeHidden();
      // Cross a render boundary before checking movement triggered by React effects.
      await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      await waitForCamera(page);
      expect(await camera()).toEqual(beforeClose);
      await expect(page).not.toHaveURL(/placeId=/);
      if (attempt === 0) {
        await page.getByRole("button", { name: "Liste", exact: true }).click();
        await page.locator('[data-place-id="places-visual-paris"]').click();
        await expect(detail).toBeVisible();
        await waitForCamera(page);
      }
    }

    // Explicit filtering and incoming place links still frame their target.
    await page.getByRole("combobox", { name: "Rechercher un lieu" }).fill("Santorin");
    await expect.poll(async () => (await camera()).center.lng).toBeCloseTo(25.4615, 4);
    await waitForCamera(page);
    expect((await camera()).center.lat).toBeCloseTo(36.3932, 4);
    await page.goto("/places?placeId=places-visual-paris");
    await waitForMap(page);
    await waitForInitialViewport(page);
    const linkedCamera = await camera();
    expect(linkedCamera.center.lng).toBeCloseTo(2.3522, 4);
    expect(linkedCamera.center.lat).toBeCloseTo(48.8566, 4);
    expect(linkedCamera.zoom).toBeGreaterThanOrEqual(12);
  });

  test("agrandit un cluster sans remplacer le canvas", async ({ page }) => {
    await prepareMapCapture(page);
    await page.goto("/places");
    await waitForMap(page);
    await waitForInitialViewport(page);
    const canvas = page.locator(".places-globe-canvas canvas");
    await canvas.evaluate((element) => element.setAttribute("data-harness-canvas", "stable"));

    await page.evaluate(() => {
      const map = (window as MapWindow).__placesMap;
      if (!map) throw new Error("Places map was not captured.");
      map.jumpTo({ center: [139.6503, 35.6762], zoom: 4 });
    });
    await waitForCamera(page);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const map = (window as MapWindow).__placesMap;
          return Boolean(map?.queryRenderedFeatures({ layers: ["places-clusters"] }).length);
        }),
      )
      .toBe(true);
    const cluster = await page.evaluate(() => {
      const map = (window as MapWindow).__placesMap;
      if (!map) throw new Error("Places map was not captured.");
      const feature = map.queryRenderedFeatures({ layers: ["places-clusters"] })[0];
      if (!feature?.geometry?.coordinates || !Array.isArray(feature.geometry.coordinates)) {
        throw new Error("The deterministic Tokyo cluster was not rendered.");
      }
      const point = map.project(feature.geometry.coordinates as [number, number]);
      const box = map.getCanvas().getBoundingClientRect();
      return { beforeZoom: map.getZoom(), x: box.left + point.x, y: box.top + point.y };
    });

    await page.mouse.click(cluster.x, cluster.y);
    await expect.poll(() => page.evaluate(() => (window as MapWindow).__placesMap?.getZoom() ?? 0)).toBeGreaterThan(cluster.beforeZoom);
    await expect(page.locator('canvas[data-harness-canvas="stable"]')).toBeVisible();
  });

  test("conserve le même canvas pendant rotation et zoom", async ({ page }) => {
    await prepareMapCapture(page);
    await page.goto("/places");
    await waitForMap(page);
    await waitForInitialViewport(page);
    const canvas = page.locator(".places-globe-canvas canvas");
    await canvas.evaluate((element) => element.setAttribute("data-harness-canvas", "gesture"));
    const box = await canvas.boundingBox();
    if (!box) throw new Error("The globe canvas has no bounding box.");
    const before = await page.evaluate(() => {
      const map = (window as MapWindow).__placesMap;
      return map ? { center: map.getCenter(), zoom: map.getZoom() } : null;
    });

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2 + 20);
    await page.mouse.up();
    await page.mouse.wheel(0, -420);

    await expect
      .poll(() =>
        page.evaluate(() => {
          const map = (window as MapWindow).__placesMap;
          return map ? { center: map.getCenter(), zoom: map.getZoom() } : null;
        }),
      )
      .not.toEqual(before);
    await expect(page.locator('canvas[data-harness-canvas="gesture"]')).toBeVisible();
  });

  test("laisse liste et détail utilisables quand WebGL est indisponible", async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
        if (typeof args[0] === "string" && args[0].includes("webgl")) return null;
        return (original as (...values: unknown[]) => unknown).apply(this, args);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    await page.goto("/places?view=globe&q=Santorin");

    await expect(page.getByTestId("places-map-unavailable")).toContainText("WebGL2 indisponible");
    await expect(page.locator(".places-globe-canvas canvas")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "2D" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "3D" })).toHaveCount(0);
    await expect(page).not.toHaveURL(/view=/);

    await page.getByRole("button", { name: /Liste/ }).click();
    await page
      .getByRole("complementary", { name: "Liste des lieux" })
      .getByRole("button", { name: /Terrasse Santorin/ })
      .click();
    await expect(page.getByRole("dialog", { name: "Détail de Terrasse Santorin" })).toBeVisible();
  });

  test("centre la carte sur la position GPS et y revient après un déplacement", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 45.764, longitude: 4.8357, accuracy: 30 });
    await prepareMapCapture(page);
    await page.goto("/places");
    await waitForMap(page);
    await waitForInitialViewport(page);

    const distanceFromUser = () => page.evaluate(() => {
      const map = (window as MapWindow).__placesMap!;
      const { lat, lng } = map.getCenter();
      return map.isMoving() ? Infinity : Math.hypot(lat - 45.764, lng - 4.8357);
    });
    const locate = page.getByRole("button", { name: "Centrer sur ma position" });
    await expect(page.locator(".maplibregl-user-location-dot")).toHaveCount(0);
    await locate.click();
    await expect.poll(distanceFromUser, { timeout: 15_000 }).toBeLessThan(0.001);
    await expect(page.locator(".maplibregl-user-location-dot")).toBeVisible();

    await page.evaluate(() => (window as MapWindow).__placesMap!.jumpTo({ center: [2.35, 48.85], zoom: 12 }));
    await expect.poll(distanceFromUser).toBeGreaterThan(1);
    await locate.click();
    await expect.poll(distanceFromUser, { timeout: 15_000 }).toBeLessThan(0.001);
  });

  test("explique un refus de localisation sans bloquer la carte", async ({ page }) => {
    // Headless Chromium leaves the permission prompt pending, so answer it here.
    await page.addInitScript(() => {
      navigator.geolocation.watchPosition = (_success, error) => {
        setTimeout(() => error?.({ code: 1, message: "denied" } as GeolocationPositionError), 0);
        return 1;
      };
    });
    await prepareMapCapture(page);
    await page.goto("/places");
    await waitForMap(page);
    await page.getByRole("button", { name: "Centrer sur ma position" }).click();
    const message = page.locator(".places-location-error");
    await expect(message).toContainText("Localisation refusée");
    await message.getByRole("button", { name: "Fermer le message" }).click();
    await expect(message).toHaveCount(0);
  });

  test("garde le globe permanent utilisable au toucher @mobile @mobile-only", async ({ page }) => {
    await prepareMapCapture(page);
    await page.goto("/places");
    await waitForMap(page);
    const canvas = page.locator(".places-globe-canvas canvas");
    const box = await canvas.boundingBox();
    if (!box) throw new Error("The globe canvas has no bounding box.");

    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(canvas).toBeVisible();
    await expect(page.getByRole("button", { name: "2D" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "3D" })).toHaveCount(0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
