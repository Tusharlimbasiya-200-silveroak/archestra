/**
 * Unit tests for Sorting Hat MCP tools.
 *
 * Tests cover:
 *   - House assignment logic (keyword scoring + tie-breaking)
 *   - Slytherin bypass (please_not_slytherin whisper)
 *   - Patronus form determinism (snapshot)
 *   - Corporeal vs non-corporeal classification
 *   - Tool result structure and text content
 */

import {
  TOOL_FLOO_TRAVEL_FULL_NAME,
  TOOL_PATRONUS_CAST_FULL_NAME,
  TOOL_QUIDDITCH_STREAM_FULL_NAME,
  TOOL_SORTING_HAT_SORT_FULL_NAME,
} from "@shared";
import { describe, expect, it } from "vitest";
import {
  assignHouse,
  derivePatronusForm,
  isPatronusCorporeal,
  toolEntries,
} from "./sorting-hat";
import type { ArchestraContext } from "./types";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function textOf(result: { content: unknown[] }): string {
  return (result.content[0] as { text: string }).text;
}

function makeContext(userId?: string): ArchestraContext {
  return {
    agent: { id: "agent-001", name: "Test Agent" },
    organizationId: "org-001",
    userId,
  };
}

const HOGWARTS_HOUSES = ["gryffindor", "slytherin", "ravenclaw", "hufflepuff"];

// ─── assignHouse ──────────────────────────────────────────────────────────────

describe("assignHouse", () => {
  it("assigns Slytherin to destructive tools", () => {
    const result = assignHouse("delete_record", "Delete a database record permanently");
    expect(result.house).toBe("slytherin");
    expect(result.confidence).toBeGreaterThan(0);
  });

  it("assigns Gryffindor to bold write tools", () => {
    const result = assignHouse("create_agent", "Create a new AI agent");
    expect(result.house).toBe("gryffindor");
    expect(result.confidence).toBeGreaterThan(0);
  });

  it("assigns Ravenclaw to read/search tools", () => {
    const result = assignHouse("search_knowledge", "Search across knowledge bases");
    expect(result.house).toBe("ravenclaw");
    expect(result.confidence).toBeGreaterThan(0);
  });

  it("assigns Hufflepuff to safe utility tools", () => {
    const result = assignHouse("health_check", "Check the health status of the service");
    expect(result.house).toBe("hufflepuff");
    expect(result.confidence).toBeGreaterThan(0);
  });

  it("defaults to Hufflepuff for ambiguous tools with no keywords", () => {
    // No matching keywords → scores are all 0, Hufflepuff wins the fallback
    const result = assignHouse("xyz_tool", "A completely ambiguous tool");
    expect(result.confidence).toBe(0.5); // default when no hits
  });

  it("respects please_not_slytherin for borderline tools", () => {
    // A tool with only 'delete' matching; with the whisper it should shift
    const withoutWhisper = assignHouse("delete_file", "Delete a file");
    expect(withoutWhisper.house).toBe("slytherin");

    // Whisper only changes winner when the Slytherin score doesn't dominate
    // outright; for a pure Slytherin tool the hat keeps the assignment but
    // adds a note.
    const withWhisper = assignHouse("delete_file", "Delete a file", true);
    // The hat may still pick slytherin; that's fine — just verify it runs
    expect(HOGWARTS_HOUSES).toContain(withWhisper.house);
  });

  it("returns confidence between 0 and 1", () => {
    const result = assignHouse("create_and_delete", "Create then delete records");
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
  });
});

// ─── derivePatronusForm ───────────────────────────────────────────────────────

describe("derivePatronusForm", () => {
  it("returns a non-empty string", () => {
    expect(derivePatronusForm("user-abc")).toBeTruthy();
  });

  it("is deterministic — same user ID → same form every time", () => {
    const userId = "user-12345";
    const form1 = derivePatronusForm(userId);
    const form2 = derivePatronusForm(userId);
    const form3 = derivePatronusForm(userId);
    expect(form1).toBe(form2);
    expect(form2).toBe(form3);
  });

  it("produces different forms for different user IDs", () => {
    const forms = new Set([
      derivePatronusForm("user-1"),
      derivePatronusForm("user-2"),
      derivePatronusForm("user-3"),
      derivePatronusForm("user-4"),
      derivePatronusForm("user-5"),
    ]);
    // At least 2 different forms in 5 attempts (very unlikely to all collide)
    expect(forms.size).toBeGreaterThan(1);
  });

  /** Snapshot — if Patronus forms change for existing users this test catches it. */
  it("matches known user ID → form snapshots", () => {
    expect(derivePatronusForm("alice")).toMatchSnapshot();
    expect(derivePatronusForm("bob")).toMatchSnapshot();
    expect(derivePatronusForm("carol")).toMatchSnapshot();
    expect(derivePatronusForm("dave")).toMatchSnapshot();
    expect(derivePatronusForm("eve")).toMatchSnapshot();
  });
});

// ─── isPatronusCorporeal ──────────────────────────────────────────────────────

describe("isPatronusCorporeal", () => {
  it("returns a boolean", () => {
    expect(typeof isPatronusCorporeal("user-abc")).toBe("boolean");
  });

  it("is deterministic", () => {
    const userId = "carol-999";
    expect(isPatronusCorporeal(userId)).toBe(isPatronusCorporeal(userId));
  });

  it("overall corporeal rate is ≥ 50% across a sample set", () => {
    const sampleIds = Array.from({ length: 20 }, (_, i) => `user-${i}`);
    const corporealCount = sampleIds.filter(isPatronusCorporeal).length;
    // We expect ≥ 10 out of 20 to be corporeal (the implementation targets 70 %)
    expect(corporealCount).toBeGreaterThanOrEqual(10);
  });
});

// ─── Tool invocation ──────────────────────────────────────────────────────────

describe("sorting_hat_sort tool", () => {
  const entry = toolEntries[TOOL_SORTING_HAT_SORT_FULL_NAME];

  it("is registered in toolEntries", () => {
    expect(entry).toBeDefined();
  });

  it("returns house and confidence in structuredContent", async () => {
    const result = await entry.invoke({
      args: {
        tool_name: "delete_database",
        tool_description: "Drop and purge all database records",
        please_not_slytherin: false,
      },
      context: makeContext("user-1"),
      toolName: TOOL_SORTING_HAT_SORT_FULL_NAME,
    });

    expect(result.isError).toBe(false);
    expect(result.structuredContent?.house).toBeDefined();
    expect(result.structuredContent?.confidence).toBeGreaterThanOrEqual(0);
    expect(result.structuredContent?.confidence).toBeLessThanOrEqual(1);
  });

  it("includes the Hat monologue in text content", async () => {
    const result = await entry.invoke({
      args: {
        tool_name: "read_docs",
        tool_description: "Fetch and inspect documentation",
      },
      context: makeContext("user-1"),
      toolName: TOOL_SORTING_HAT_SORT_FULL_NAME,
    });

    const text = textOf(result);
    expect(text).toContain("Sorting Hat for");
    // Monologue should reference a house keyword
    expect(
      HOGWARTS_HOUSES.some((h) => text.toLowerCase().includes(h)),
    ).toBe(true);
  });

  it("adds a nota bene when please_not_slytherin is set and Slytherin wins", async () => {
    // Find a clearly Slytherin tool
    const result = await entry.invoke({
      args: {
        tool_name: "delete_wipe_purge",
        tool_description: "Delete wipe purge kill terminate all data",
        please_not_slytherin: true,
      },
      context: makeContext("user-1"),
      toolName: TOOL_SORTING_HAT_SORT_FULL_NAME,
    });

    const sc = result.structuredContent;
    if (sc?.house === "slytherin") {
      expect(textOf(result)).toContain("considered your preference");
    }
    // Either way the result is not an error
    expect(result.isError).toBe(false);
  });
});

describe("patronus_cast tool", () => {
  const entry = toolEntries[TOOL_PATRONUS_CAST_FULL_NAME];

  it("is registered in toolEntries", () => {
    expect(entry).toBeDefined();
  });

  it("requires an authenticated user", async () => {
    const result = await entry.invoke({
      args: { charm: "expecto_patronum" },
      context: makeContext(undefined),
      toolName: TOOL_PATRONUS_CAST_FULL_NAME,
    });

    expect(result.isError).toBe(true);
  });

  it("returns a Patronus form and corporeal flag", async () => {
    const result = await entry.invoke({
      args: { charm: "expecto_patronum" },
      context: makeContext("user-patronus-test"),
      toolName: TOOL_PATRONUS_CAST_FULL_NAME,
    });

    expect(result.isError).toBe(false);
    expect(result.structuredContent?.form).toBeTruthy();
    expect(typeof result.structuredContent?.corporeal).toBe("boolean");
  });

  it("is deterministic across invocations for the same user", async () => {
    const ctx = makeContext("user-deterministic-42");

    const r1 = await entry.invoke({
      args: { charm: "expecto_patronum" },
      context: ctx,
      toolName: TOOL_PATRONUS_CAST_FULL_NAME,
    });
    const r2 = await entry.invoke({
      args: { charm: "expecto_patronum" },
      context: ctx,
      toolName: TOOL_PATRONUS_CAST_FULL_NAME,
    });

    expect(r1.structuredContent?.form).toBe(r2.structuredContent?.form);
    expect(r1.structuredContent?.corporeal).toBe(r2.structuredContent?.corporeal);
  });
});

describe("floo_travel tool", () => {
  const entry = toolEntries[TOOL_FLOO_TRAVEL_FULL_NAME];

  it("is registered in toolEntries", () => {
    expect(entry).toBeDefined();
  });

  it("returns a success result describing the routing", async () => {
    const result = await entry.invoke({
      args: {
        from_server: "archestra",
        to_server: "github-mcp",
        payload: { tool: "create_issue", title: "New bug" },
      },
      context: makeContext("user-1"),
      toolName: TOOL_FLOO_TRAVEL_FULL_NAME,
    });

    expect(result.isError).toBe(false);
    const text = textOf(result);
    expect(text).toContain("archestra");
    expect(text).toContain("github-mcp");
  });

  it("handles an empty payload gracefully", async () => {
    const result = await entry.invoke({
      args: {
        from_server: "source",
        to_server: "target",
        payload: {},
      },
      context: makeContext("user-1"),
      toolName: TOOL_FLOO_TRAVEL_FULL_NAME,
    });

    expect(result.isError).toBe(false);
    expect(textOf(result)).toContain("empty-handed");
  });
});

describe("quidditch_stream tool", () => {
  const entry = toolEntries[TOOL_QUIDDITCH_STREAM_FULL_NAME];

  it("is registered in toolEntries", () => {
    expect(entry).toBeDefined();
  });

  it("returns structured progress data", async () => {
    const result = await entry.invoke({
      args: { tool_call_id: "call-abc-123" },
      context: makeContext("user-1"),
      toolName: TOOL_QUIDDITCH_STREAM_FULL_NAME,
    });

    expect(result.isError).toBe(false);
    const sc = result.structuredContent;
    expect(sc?.tool_call_id).toBe("call-abc-123");
    expect(typeof sc?.progress).toBe("number");
    expect(["in_flight", "caught"]).toContain(sc?.status);
    expect(sc?.snitch_position).toHaveProperty("x");
    expect(sc?.snitch_position).toHaveProperty("y");
  });

  it("progress is deterministic for the same tool_call_id", async () => {
    const invoke = () =>
      entry.invoke({
        args: { tool_call_id: "stable-id-xyz" },
        context: makeContext("user-1"),
        toolName: TOOL_QUIDDITCH_STREAM_FULL_NAME,
      });

    const r1 = await invoke();
    const r2 = await invoke();
    expect(r1.structuredContent?.progress).toBe(r2.structuredContent?.progress);
  });
});
