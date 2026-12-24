/**
 * Tests for the DeepPhe data client. The client was previously only ever mocked
 * by consumers, so its core correctness logic — filter validation/normalization,
 * the primary /filter/count contract, and (critically) the client-side cohort
 * set-intersection fallback — had no direct coverage. A wrong intersection here
 * silently returns the wrong cohort, which the app treats as ground truth.
 *
 * Strategy: mock global.fetch and drive the real exported functions end-to-end.
 * Module-level caches (openapi spec, resolved count path) are reset before each
 * test via jest.resetModules() so tests don't leak state into one another.
 */

const OPENAPI_SPEC = {
  servers: [{ url: "/v1/deepphe-api" }],
  paths: {
    "/deepphe/filter/count": { post: {} },
  },
};

function makeResponse(payload, { ok = true, status = 200, statusText = "OK", contentType = "application/json" } = {}) {
  return {
    ok,
    status,
    statusText,
    headers: {
      get: (header) => (String(header).toLowerCase() === "content-type" ? contentType : null),
    },
    json: async () => payload,
    text: async () => (typeof payload === "string" ? payload : JSON.stringify(payload)),
  };
}

// Installs a fetch mock that always answers the openapi.json probe with the
// shared spec and delegates every other request to the supplied handler.
function setupFetch(handler) {
  global.fetch = jest.fn(async (url, init) => {
    const requestUrl = String(url);
    if (requestUrl.endsWith("/openapi.json")) {
      return makeResponse(OPENAPI_SPEC);
    }
    const response = await handler(requestUrl, init);
    if (!response) {
      throw new Error(`Unexpected fetch in test: ${requestUrl}`);
    }
    return response;
  });
}

function getParam(url, key) {
  return new URL(url, "http://localhost").searchParams.get(key);
}

let client;

beforeEach(() => {
  jest.resetModules();
  client = require("../deepphe-data-api");
});

afterEach(() => {
  delete global.fetch;
});

describe("fetchDeepPheFilterCount — validation", () => {
  beforeEach(() => setupFetch(() => makeResponse({ count: 0 })));

  it("rejects when filters is not a non-empty array", async () => {
    await expect(client.fetchDeepPheFilterCount({ filters: [] })).rejects.toThrow(
      "filters must be a non-empty array"
    );
    await expect(client.fetchDeepPheFilterCount({})).rejects.toThrow("filters must be a non-empty array");
  });

  it("rejects an unsupported filter type", async () => {
    await expect(
      client.fetchDeepPheFilterCount({ filters: [{ type: "bogus", class: "X", instances: ["a"] }] })
    ).rejects.toThrow(/type must be one of/);
  });

  it("rejects a filter with no class", async () => {
    await expect(
      client.fetchDeepPheFilterCount({ filters: [{ type: "omop", class: "  ", instances: ["a"] }] })
    ).rejects.toThrow(/class is required/);
  });

  it("rejects a filter with no instances", async () => {
    await expect(
      client.fetchDeepPheFilterCount({ filters: [{ type: "omop", class: "GENDER", instances: ["", "  "] }] })
    ).rejects.toThrow(/at least one value/);
  });
});

describe("fetchDeepPheFilterCount — primary endpoint", () => {
  it("returns the count payload and posts normalized, de-duplicated instances", async () => {
    let countBody;
    setupFetch((url, init) => {
      if (url.includes("/filter/count") && init?.method === "POST") {
        countBody = JSON.parse(init.body);
        return makeResponse({ count: 5, patient_ids: ["p1", "p2", "p3", "p4", "p5"] });
      }
      return null;
    });

    const result = await client.fetchDeepPheFilterCount({
      filters: [{ type: "omop", class: "GENDER", instances: ["Male", "Male", " Male ", "Female"] }],
    });

    expect(result.count).toBe(5);
    expect(countBody.filters).toEqual([{ type: "omop", class: "GENDER", instances: ["Male", "Female"] }]);
  });

  it("sends noneOf with its classes and their levels, alone and inside anyOf", async () => {
    let countBody;
    setupFetch((url, init) => {
      if (url.includes("/filter/count") && init?.method === "POST") {
        countBody = JSON.parse(init.body);
        return makeResponse({ count: 5, patient_ids: [] });
      }
      return null;
    });
    const noneOf = [{ type: "attributes", class: "Stage@cancer" }];
    const value = { type: "attributes", class: "Stage@cancer", instances: ["StageII"] };

    await client.fetchDeepPheFilterCount({ filters: [{ noneOf }, { anyOf: [value, { noneOf }] }] });

    const sentNoneOf = [{ type: "attributes", class: "Stage", level: "cancer" }];
    expect(countBody.filters).toEqual([
      { noneOf: sentNoneOf },
      {
        anyOf: [{ type: "attributes", class: "Stage", level: "cancer", instances: ["StageII"] }, { noneOf: sentNoneOf }],
      },
    ]);
  });

  it("adds includePatientIds=true to the query when patient IDs are requested", async () => {
    let countUrl;
    setupFetch((url, init) => {
      if (url.includes("/filter/count") && init?.method === "POST") {
        countUrl = url;
        return makeResponse({ count: 2, patient_ids: ["p1", "p2"] });
      }
      return null;
    });

    await client.fetchDeepPheFilterCount({
      filters: [{ type: "omop", class: "GENDER", instances: ["Male"] }],
      includePatientIds: true,
    });

    expect(getParam(countUrl, "includePatientIds")).toBe("true");
  });
});

describe("fetchDeepPheFilterCount — client-side intersection fallback", () => {
  it("intersects per-filter patient sets when the count endpoint lacks the value column", async () => {
    setupFetch((url, init) => {
      // Primary count endpoint fails with the sqlite "no such column: value"
      // error, which (with an attributes filter present) triggers the fallback.
      if (url.includes("/filter/count") && init?.method === "POST") {
        return makeResponse("no such column: value", { ok: false, status: 500, contentType: "text/plain" });
      }
      // Per-filter patient lookups used by the fallback.
      if (url.includes("/attributes/instances/patients")) {
        const groupname = getParam(url, "groupname");
        if (groupname === "BEHAVIOR") {
          return makeResponse({ rows: [{ value: "Malignant", patient_ids: ["p1", "p2", "p3"] }] });
        }
        if (groupname === "HISTOLOGY") {
          return makeResponse({ rows: [{ value: "Ductal", patient_ids: ["p3", "p2", "p4"] }] });
        }
      }
      return null;
    });

    const result = await client.fetchDeepPheFilterCount({
      filters: [
        { type: "attributes", class: "BEHAVIOR", instances: ["Malignant"] },
        { type: "attributes", class: "HISTOLOGY", instances: ["Ductal"] },
      ],
      includePatientIds: true,
    });

    // Intersection of {p1,p2,p3} and {p2,p3,p4} is {p2,p3}, returned sorted.
    expect(result.count).toBe(2);
    expect(result.patient_ids).toEqual(["p2", "p3"]);
    expect(result.timing.itemCounts).toEqual([3, 3]);
  });

  it("only matches rows whose value matches the requested instances", async () => {
    setupFetch((url, init) => {
      if (url.includes("/filter/count") && init?.method === "POST") {
        return makeResponse("no such column: value", { ok: false, status: 500, contentType: "text/plain" });
      }
      if (url.includes("/attributes/instances/patients")) {
        return makeResponse({
          rows: [
            { value: "Malignant", patient_ids: ["p1", "p2"] },
            { value: "Benign", patient_ids: ["p9"] },
          ],
        });
      }
      return null;
    });

    const result = await client.fetchDeepPheFilterCount({
      filters: [{ type: "attributes", class: "BEHAVIOR", instances: ["Malignant"] }],
      includePatientIds: true,
    });

    // The "Benign" row (p9) must be excluded — only "Malignant" was requested.
    expect(result.count).toBe(2);
    expect(result.patient_ids).toEqual(["p1", "p2"]);
  });
});

describe("attribute filters for one level", () => {
  it("sends the attribute's own name and the level", async () => {
    let batchBody;
    setupFetch((url, init) => {
      if (url.includes("/filter/count/batch") && init?.method === "POST") {
        batchBody = JSON.parse(init.body);
        return makeResponse({ results: [{ count: 1 }] });
      }
      return null;
    });

    await client.fetchDeepPheFilterCountBatch([
      {
        filters: [
          { type: "attributes", class: "Grade@cancer", instances: ["Grade3"] },
          { type: "attributes", class: "Grade@tumor", instances: ["Grade2"] },
          { type: "attributes", class: "Grade", instances: ["Grade1"] },
        ],
      },
    ]);

    expect(batchBody.queries[0].filters).toEqual([
      { type: "attributes", class: "Grade", level: "cancer", instances: ["Grade3"] },
      { type: "attributes", class: "Grade", level: "tumor", instances: ["Grade2"] },
      { type: "attributes", class: "Grade", instances: ["Grade1"] },
    ]);
  });

  const countFromRows = (rows) => {
    setupFetch((url, init) => {
      if (url.includes("/filter/count") && init?.method === "POST") {
        return makeResponse("no such column: value", { ok: false, status: 500, contentType: "text/plain" });
      }
      return url.includes("/attributes/instances/patients") && getParam(url, "groupname") === "Grade"
        ? makeResponse({ rows })
        : null;
    });
    return client.fetchDeepPheFilterCount({
      filters: [{ type: "attributes", class: "Grade@tumor", instances: ["Grade3"] }],
      includePatientIds: true,
    });
  };

  it("counts only that level's rows in the fallback", async () => {
    const result = await countFromRows([
      { level: "cancer", classUri: "Grade3", patient_ids: ["p1", "p2"] },
      { level: "tumor", classUri: "Grade3", patient_ids: ["p2", "p3"] },
    ]);
    expect(result.patient_ids).toEqual(["p2", "p3"]);
  });

  it("fails instead of counting both levels when the rows have none", async () => {
    await expect(countFromRows([{ classUri: "Grade3", patient_ids: ["p1"] }])).rejects.toThrow();
  });
});

describe("fetchDeepPheFilterCountBatch", () => {
  it("returns an empty array for no queries without hitting the network", async () => {
    setupFetch(() => null);
    await expect(client.fetchDeepPheFilterCountBatch([])).resolves.toEqual([]);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("posts the normalized queries and returns the positional results array", async () => {
    let batchBody;
    setupFetch((url, init) => {
      if (url.includes("/filter/count/batch") && init?.method === "POST") {
        batchBody = JSON.parse(init.body);
        return makeResponse({ results: [{ count: 1 }, { count: 2 }] });
      }
      return null;
    });

    const results = await client.fetchDeepPheFilterCountBatch([
      { filters: [{ type: "omop", class: "GENDER", instances: ["Male"] }] },
      { filters: [{ type: "omop", class: "RACE", instances: ["White"] }] },
    ]);

    expect(results).toEqual([{ count: 1 }, { count: 2 }]);
    expect(batchBody.queries).toHaveLength(2);
    expect(batchBody.queries[0].filters[0].class).toBe("GENDER");
  });

  it("throws when the batch response is missing a results array", async () => {
    setupFetch((url, init) => {
      if (url.includes("/filter/count/batch") && init?.method === "POST") {
        return makeResponse({ notResults: true });
      }
      return null;
    });

    await expect(
      client.fetchDeepPheFilterCountBatch([
        { filters: [{ type: "omop", class: "GENDER", instances: ["Male"] }] },
      ])
    ).rejects.toThrow(/missing results array/);
  });

  const makeQueries = (n) =>
    Array.from({ length: n }, (_, i) => ({
      filters: [{ type: "omop", class: "AGE_AT_DX", instances: [String(i)] }],
    }));

  // Answers each batch POST with one result per query, echoing the query's instance as its count.
  function setupEchoBatch({ delayFor } = {}) {
    const bodies = [];
    let inFlight = 0;
    let maxInFlight = 0;
    setupFetch(async (url, init) => {
      if (url.includes("/filter/count/batch") && init?.method === "POST") {
        const body = JSON.parse(init.body);
        bodies.push(body);
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, delayFor ? delayFor(body) : 0));
        inFlight -= 1;
        return makeResponse({
          results: body.queries.map((q) => ({ count: Number(q.filters[0].instances[0]) })),
        });
      }
      return null;
    });
    return { bodies, getMaxInFlight: () => maxInFlight };
  }

  it("sends a small first chunk, then chunks of 2000, a few at once, and keeps results in order", async () => {
    // Later chunks answer first, so ordering must not depend on arrival order.
    const { bodies, getMaxInFlight } = setupEchoBatch({
      delayFor: (body) => 40 - Number(body.queries[0].filters[0].instances[0]) / 100,
    });

    const results = await client.fetchDeepPheFilterCountBatch(makeQueries(6101));

    expect(bodies[0].queries).toHaveLength(500);
    expect(bodies.map((b) => b.queries.length).sort((a, b) => a - b)).toEqual([500, 1601, 2000, 2000]);
    expect(getMaxInFlight()).toBeGreaterThan(1);
    expect(getMaxInFlight()).toBeLessThanOrEqual(4);
    expect(results.map((r) => r.count)).toEqual(Array.from({ length: 6101 }, (_, i) => i));
  });

  it("falls back to chunks of 500 when the API refuses a larger batch", async () => {
    const sizes = [];
    setupFetch(async (url, init) => {
      if (url.includes("/filter/count/batch") && init?.method === "POST") {
        const body = JSON.parse(init.body);
        sizes.push(body.queries.length);
        if (body.queries.length > 500) {
          return makeResponse(
            { error: `Batch size ${body.queries.length} exceeds maximum of 500` },
            { ok: false, status: 400, statusText: "Bad Request" }
          );
        }
        return makeResponse({ results: body.queries.map((q) => ({ count: Number(q.filters[0].instances[0]) })) });
      }
      return null;
    });
    const seen = [];

    const results = await client.fetchDeepPheFilterCountBatch(makeQueries(3100), {
      onChunk: (start, chunkResults) => seen.push([start, chunkResults.length]),
    });

    expect(results.map((r) => r.count)).toEqual(Array.from({ length: 3100 }, (_, i) => i));
    expect(seen.reduce((sum, [, length]) => sum + length, 0)).toBe(3100);
    expect(Math.max(...seen.map(([, length]) => length))).toBe(500);

    // Once refused, later calls go straight to 500.
    sizes.length = 0;
    await client.fetchDeepPheFilterCountBatch(makeQueries(1500));
    expect(Math.max(...sizes)).toBe(500);
  });

  it("reports each chunk as it arrives, before the whole batch is done", async () => {
    const { bodies } = setupEchoBatch({
      delayFor: (body) => 40 - Number(body.queries[0].filters[0].instances[0]) / 100,
    });
    const seen = [];

    const results = await client.fetchDeepPheFilterCountBatch(makeQueries(1201), {
      onChunk: (start, chunkResults) => seen.push([start, chunkResults.map((r) => r.count)]),
    });

    expect(bodies).toHaveLength(2);
    expect(seen.map(([start]) => start).sort((a, b) => a - b)).toEqual([0, 500]);
    seen.forEach(([start, counts]) => {
      expect(counts).toEqual(results.slice(start, start + counts.length).map((r) => r.count));
    });
    expect(seen.reduce((sum, [, counts]) => sum + counts.length, 0)).toBe(1201);
  });

  it("does not let a failing onChunk listener fail the counts", async () => {
    setupEchoBatch();
    const results = await client.fetchDeepPheFilterCountBatch(makeQueries(3), {
      onChunk: () => {
        throw new Error("listener bug");
      },
    });
    expect(results.map((r) => r.count)).toEqual([0, 1, 2]);
  });

  it("stops sending chunks once shouldContinue returns false", async () => {
    const { bodies } = setupEchoBatch({ delayFor: () => 5 });
    let keepGoing = true;

    const pending = client.fetchDeepPheFilterCountBatch(makeQueries(20000), {
      shouldContinue: () => keepGoing,
    });
    keepGoing = false;

    await expect(pending).rejects.toThrow(/cancelled/);
    // The first round (at most 4 chunks) may already be in flight; nothing after it is sent.
    expect(bodies.length).toBeLessThanOrEqual(4);
  });

  it("throws when a chunk's results array is shorter than the chunk", async () => {
    setupFetch((url, init) => {
      if (url.includes("/filter/count/batch") && init?.method === "POST") {
        return makeResponse({ results: [{ count: 1 }] });
      }
      return null;
    });

    await expect(client.fetchDeepPheFilterCountBatch(makeQueries(3))).rejects.toThrow(
      /missing results array/
    );
  });
});

describe("fetchDeepPheFilterSummary", () => {
  it("de-duplicates and trims patient IDs into the request body", async () => {
    let summaryBody;
    setupFetch((url, init) => {
      if (url.includes("/filter/summary") && init?.method === "POST") {
        summaryBody = JSON.parse(init.body);
        return makeResponse([{ patient_id: "p1" }]);
      }
      return null;
    });

    await client.fetchDeepPheFilterSummary(["p1", " p1 ", "p2", ""]);

    expect(summaryBody).toEqual({ patient_ids: ["p1", "p2"] });
  });

  it("rejects when no patient IDs are supplied", async () => {
    setupFetch(() => null);
    await expect(client.fetchDeepPheFilterSummary([])).rejects.toThrow(/at least one patient ID/);
    await expect(client.fetchDeepPheFilterSummary(["", "  "])).rejects.toThrow(/at least one patient ID/);
  });
});
