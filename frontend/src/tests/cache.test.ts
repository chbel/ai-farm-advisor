import { afterEach, describe, expect, it, vi } from "vitest";
import { clearCache, getCached, post } from "../api/client";

function mockFetch() {
  const fn = vi.fn(async () => new Response(JSON.stringify({ ok: true }), {
    status: 200, headers: { "Content-Type": "application/json" },
  }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("getCached", () => {
  afterEach(() => { clearCache(); vi.unstubAllGlobals(); });

  it("shares one request between widgets", async () => {
    const fetch = mockFetch();
    await Promise.all([getCached("/advisor/farms/1/plan"), getCached("/advisor/farms/1/plan")]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("forgets cached views after any change", async () => {
    const fetch = mockFetch();
    await getCached("/advisor/farms/1/plan");
    await post("/farms/1/fields", { name: "x" });
    await getCached("/advisor/farms/1/plan");
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
