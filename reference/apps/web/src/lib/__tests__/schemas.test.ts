import { describe, expect, it } from "vitest";

import { jobSchema } from "../schemas";

describe("jobSchema", () => {
  it("accepts an API job", () => {
    const job = {
      id: "01a20e04-3cff-72b2-9ecd-ab851dcee060",
      kind: "system.ping",
      status: "succeeded",
      result: { pong: true },
      error: null,
    };
    expect(jobSchema.parse(job).status).toBe("succeeded");
  });

  it("rejects an unknown status", () => {
    expect(() =>
      jobSchema.parse({ id: "x", kind: "k", status: "weird", result: null, error: null }),
    ).toThrow();
  });
});
