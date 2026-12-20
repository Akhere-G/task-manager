import { afterEach, beforeEach } from "vitest";

export function useViewport(viewport: "desktop" | "mobile") {
  const original = window.matchMedia;
  beforeEach(() => {
    window.matchMedia = (query) => ({
      ...original(query),
      matches: viewport === "mobile",
    });
  });
  afterEach(() => {
    window.matchMedia = original;
  });
}
