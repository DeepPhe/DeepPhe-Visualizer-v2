/**
 * @jest-environment node
 */
// Count batches are sent gzipped when the browser supports it. These tests run in a node environment,
// which has CompressionStream, Blob.stream and Response like a modern browser.
const zlib = require("zlib");

const OPENAPI_SPEC = { servers: [{ url: "/v1/deepphe-api" }], paths: {} };

const makeResponse = (payload, { ok = true, status = 200, statusText = "OK" } = {}) => ({
  ok,
  status,
  statusText,
  headers: { get: (header) => (String(header).toLowerCase() === "content-type" ? "application/json" : null) },
  json: async () => payload,
  text: async () => JSON.stringify(payload),
});

const makeQueries = (n) =>
  Array.from({ length: n }, (_, i) => ({
    filters: [{ type: "omop", class: "AGE_AT_DX", instances: [String(i)] }],
  }));

const readBody = async (init) => {
  if (typeof init.body === "string") {
    return { gzipped: false, json: JSON.parse(init.body) };
  }
  const bytes = Buffer.from(await init.body.arrayBuffer());
  return { gzipped: true, json: JSON.parse(zlib.gunzipSync(bytes).toString("utf8")) };
};

// Jest's node sandbox hides some of the globals a browser has; supply them from Node itself.
const installBrowserGlobals = () => {
  const { Blob: NodeBlob } = require("buffer");
  const { CompressionStream: NodeCompressionStream } = require("stream/web");
  global.Blob = NodeBlob;
  global.CompressionStream = NodeCompressionStream;
  global.FormData = global.FormData || class FormData {};
  global.Response = class Response {
    constructor(stream) {
      this.stream = stream;
    }
    async blob() {
      const chunks = [];
      const reader = this.stream.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }
      return new NodeBlob(chunks);
    }
  };
};

let client;
beforeEach(() => {
  installBrowserGlobals();
  jest.resetModules();
  client = require("../deepphe-data-api");
});

describe("fetchDeepPheFilterCountBatch request bodies", () => {
  it("sends each chunk gzipped, with the same queries a plain body would carry", async () => {
    expect(client.canGzipRequestBodies()).toBe(true);
    const seen = [];
    global.fetch = jest.fn(async (url, init) => {
      if (String(url).endsWith("/openapi.json")) return makeResponse(OPENAPI_SPEC);
      const { gzipped, json } = await readBody(init);
      seen.push({ gzipped, headers: init.headers, queries: json.queries });
      return makeResponse({ results: json.queries.map((q) => ({ count: Number(q.filters[0].instances[0]) })) });
    });

    const results = await client.fetchDeepPheFilterCountBatch(makeQueries(1201));

    expect(results.map((r) => r.count)).toEqual(Array.from({ length: 1201 }, (_, i) => i));
    expect(seen).toHaveLength(3);
    seen.forEach(({ gzipped, headers }) => {
      expect(gzipped).toBe(true);
      expect(headers["Content-Encoding"]).toBe("gzip");
      expect(headers["Content-Type"]).toBe("application/json");
    });
    // Chunks arrive in any order; every query is sent exactly once.
    expect(
      seen
        .flatMap((s) => s.queries)
        .map((q) => Number(q.filters[0].instances[0]))
        .sort((a, b) => a - b)
    ).toEqual(Array.from({ length: 1201 }, (_, i) => i));
  });

  it("resends a refused gzipped chunk as plain JSON and stops using gzip", async () => {
    const seen = [];
    global.fetch = jest.fn(async (url, init) => {
      if (String(url).endsWith("/openapi.json")) return makeResponse(OPENAPI_SPEC);
      const { gzipped, json } = await readBody(init);
      seen.push(gzipped);
      if (gzipped) {
        return makeResponse({ error: "unsupported" }, { ok: false, status: 415, statusText: "Unsupported Media Type" });
      }
      return makeResponse({ results: json.queries.map((q) => ({ count: Number(q.filters[0].instances[0]) })) });
    });

    const results = await client.fetchDeepPheFilterCountBatch(makeQueries(1100), { });
    expect(results).toHaveLength(1100);
    expect(results[1099].count).toBe(1099);

    seen.length = 0;
    await client.fetchDeepPheFilterCountBatch(makeQueries(3));
    expect(seen).toEqual([false]);
  });
});
