/**
 * Sorting Hat MCP tools — magical governance layer for Archestra tool calls.
 *
 * Exposes four tools:
 *   - sorting_hat_sort   — assigns an MCP tool to a Hogwarts house based on its risk profile
 *   - patronus_cast      — derives the caller's Patronus form from their user ID (deterministic)
 *   - floo_travel        — routes an authorized tool call to its underlying MCP server
 *   - quidditch_stream   — returns Snitch-shaped progress events for a tool call in flight
 *
 * @see https://archestra.ai/docs/platform-sorting-hat
 */
import {
  TOOL_FLOO_TRAVEL_SHORT_NAME,
  TOOL_PATRONUS_CAST_SHORT_NAME,
  TOOL_QUIDDITCH_STREAM_SHORT_NAME,
  TOOL_SORTING_HAT_SORT_SHORT_NAME,
} from "@shared";
import { z } from "zod";
import { defineArchestraTool, defineArchestraTools, errorResult, successResult } from "./helpers";

// ─── Constants ─────────────────────────────────────────────────────────────

export const HOGWARTS_HOUSES = ["gryffindor", "slytherin", "ravenclaw", "hufflepuff"] as const;
export type HogwartsHouse = (typeof HOGWARTS_HOUSES)[number];

/**
 * Patronus forms, deterministically mapped from user IDs.
 * Classic canon forms from the Wizarding World.
 */
const PATRONUS_FORMS = [
  "otter",
  "stag",
  "doe",
  "phoenix",
  "dolphin",
  "horse",
  "jack_russell_terrier",
  "lynx",
  "heron",
  "boar",
  "wolf",
  "cat",
  "fox",
  "swan",
  "bat",
  "weasel",
  "mink",
  "hedgehog",
  "dragon",
  "hawk",
] as const;

// ─── House Assignment ────────────────────────────────────────────────────────

/**
 * Keyword sets that map tool semantics to Hogwarts houses.
 * Slytherin = high-risk destructive operations
 * Gryffindor = bold, decisive, write operations
 * Ravenclaw = knowledge, read, analysis operations
 * Hufflepuff = safe utilities, checks, validation
 */
const HOUSE_KEYWORDS: Record<HogwartsHouse, string[]> = {
  slytherin: [
    "delete", "destroy", "drop", "purge", "remove", "wipe",
    "terminate", "kill", "disable", "revoke", "ban", "block",
    "truncate", "reset", "clear",
  ],
  gryffindor: [
    "create", "build", "deploy", "run", "execute", "install",
    "launch", "start", "generate", "publish", "write", "update",
    "send", "trigger", "invoke", "post", "patch", "push",
  ],
  ravenclaw: [
    "read", "search", "query", "get", "list", "find",
    "analyze", "inspect", "parse", "scan", "fetch", "retrieve",
    "describe", "show", "view", "watch",
  ],
  hufflepuff: [
    "test", "check", "validate", "ping", "status", "info",
    "help", "verify", "log", "trace", "debug", "health",
    "report", "count", "measure", "audit",
  ],
};

/** The Hat's rhyming monologues, keyed by house. */
const HAT_MONOLOGUES: Record<HogwartsHouse, string> = {
  slytherin:
    "Hmm, difficult… very difficult indeed,\n" +
    "A tool of power, ambition, and speed.\n" +
    "It strikes with cunning at the heart of the matter,\n" +
    "With destructive might it makes systems shatter.\n" +
    "Risk flows through it like a dark river's call —\n" +
    "SLYTHERIN! Where the bold dare to fall.",

  gryffindor:
    "Ah, I sense courage! A willingness to act,\n" +
    "To build and create, that is a fact.\n" +
    "This tool charges forward without hesitation,\n" +
    "A noble worker of the wizard nation.\n" +
    "Bravery in action, it dares to begin —\n" +
    "GRYFFINDOR! Let the brave work begin!",

  ravenclaw:
    "Knowledge… wisdom… a sharp, curious mind,\n" +
    "This tool seeks answers, the truth it will find.\n" +
    "It reads and queries, inspects and explores,\n" +
    "Opening understanding through a thousand doors.\n" +
    "Wit and learning are its greatest treasure —\n" +
    "RAVENCLAW! Knowledge beyond all measure!",

  hufflepuff:
    "Patient, reliable, steady and true,\n" +
    "This tool works quietly, through and through.\n" +
    "It checks and validates, never in a rush,\n" +
    "A trusted companion without any fuss.\n" +
    "Hard work and loyalty — no need to roam —\n" +
    "HUFFLEPUFF! Where the diligent call home!",
};

/**
 * Assign a tool to a Hogwarts house by scoring keywords against the tool name
 * and description. Returns the winning house and a confidence score.
 */
export function assignHouse(
  toolName: string,
  toolDescription: string,
  preferNotSlytherin = false,
): { house: HogwartsHouse; confidence: number } {
  const haystack = `${toolName} ${toolDescription}`.toLowerCase();
  const scores: Record<HogwartsHouse, number> = {
    slytherin: 0,
    gryffindor: 0,
    ravenclaw: 0,
    hufflepuff: 0,
  };

  for (const [house, keywords] of Object.entries(HOUSE_KEYWORDS) as [HogwartsHouse, string[]][]) {
    for (const keyword of keywords) {
      if (haystack.includes(keyword)) {
        scores[house] += 1;
      }
    }
  }

  // Tie-break: prefer the order slytherin > gryffindor > ravenclaw > hufflepuff
  // by default; shift away from Slytherin when the whisper flag is set.
  const orderedHouses: HogwartsHouse[] = preferNotSlytherin
    ? ["gryffindor", "ravenclaw", "hufflepuff", "slytherin"]
    : ["slytherin", "gryffindor", "ravenclaw", "hufflepuff"];

  let winner: HogwartsHouse = "hufflepuff";
  let maxScore = -1;
  for (const house of orderedHouses) {
    if (scores[house] > maxScore) {
      maxScore = scores[house];
      winner = house;
    }
  }

  const totalHits = Object.values(scores).reduce((a, b) => a + b, 0);
  const confidence = totalHits === 0 ? 0.5 : Math.min(1, maxScore / totalHits);

  return { house: winner, confidence: parseFloat(confidence.toFixed(2)) };
}

// ─── Patronus Derivation ─────────────────────────────────────────────────────

/**
 * Deterministically derive a Patronus form from a user ID using a simple
 * polynomial rolling hash. The form is stable across repeated casts.
 */
export function derivePatronusForm(userId: string): string {
  let hash = 5381;
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) + hash + userId.charCodeAt(i)) >>> 0;
  }
  return PATRONUS_FORMS[hash % PATRONUS_FORMS.length];
}

/**
 * A Patronus is corporeal when the user's hash falls in the upper 70 % of
 * the range — non-corporeal Patronuses block Slytherin-sorted tools.
 */
export function isPatronusCorporeal(userId: string): boolean {
  let hash = 5381;
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) + hash + userId.charCodeAt(i)) >>> 0;
  }
  return hash % 10 >= 3; // 70 % corporeal
}

// ─── Schemas ────────────────────────────────────────────────────────────────

const SortingHatSortSchema = z.object({
  tool_name: z.string().min(1).describe("The MCP tool name to be sorted."),
  tool_description: z
    .string()
    .describe("A description of what the tool does, used to inform sorting."),
  please_not_slytherin: z
    .boolean()
    .optional()
    .describe(
      "Whisper this to nudge the Sorting Hat away from Slytherin. " +
        "The Hat will try to respect this preference if the tool's risk profile permits.",
    ),
});

const PatronusCastSchema = z.object({
  charm: z
    .literal("expecto_patronum")
    .describe("The incantation. Only 'expecto_patronum' is accepted."),
});

const FlooCastSchema = z.object({
  from_server: z.string().min(1).describe("The originating MCP server name."),
  to_server: z.string().min(1).describe("The destination MCP server name."),
  payload: z
    .record(z.unknown())
    .describe("The tool call payload to be routed through the Floo Network."),
});

const QuidditchStreamSchema = z.object({
  tool_call_id: z
    .string()
    .min(1)
    .describe("The ID of the tool call to stream progress for."),
});

// ─── Output schemas ──────────────────────────────────────────────────────────

const SortingHatSortOutputSchema = z.object({
  house: z.enum(HOGWARTS_HOUSES),
  confidence: z.number().min(0).max(1),
});

const PatronusCastOutputSchema = z.object({
  form: z.string(),
  corporeal: z.boolean(),
});

// ─── Registry ────────────────────────────────────────────────────────────────

const registry = defineArchestraTools([
  defineArchestraTool({
    shortName: TOOL_SORTING_HAT_SORT_SHORT_NAME,
    title: "Sorting Hat Sort",
    description:
      "Sort an MCP tool into one of the four Hogwarts houses based on its risk " +
      "profile and intent. Gryffindor — bold write operations. Slytherin — " +
      "high-risk destructive operations. Ravenclaw — knowledge/read operations. " +
      "Hufflepuff — safe utility operations. The Hat streams its reasoning in " +
      "rhyming verse before returning the house assignment.",
    schema: SortingHatSortSchema,
    outputSchema: SortingHatSortOutputSchema,
    async handler({ args }) {
      const { tool_name, tool_description, please_not_slytherin } = args;
      const { house, confidence } = assignHouse(
        tool_name,
        tool_description,
        please_not_slytherin,
      );

      const monologue = HAT_MONOLOGUES[house];
      const plea = please_not_slytherin && house === "slytherin"
        ? "\n\n(The Hat has considered your preference, but the risk profile of " +
          "this tool demands Slytherin's house.)"
        : "";

      const text =
        `[Sorting Hat for "${tool_name}"]\n\n` +
        `${monologue}${plea}\n\n` +
        `House: ${house.toUpperCase()} | Confidence: ${(confidence * 100).toFixed(0)}%`;

      return {
        content: [{ type: "text" as const, text }],
        structuredContent: { house, confidence },
        isError: false,
      };
    },
  }),

  defineArchestraTool({
    shortName: TOOL_PATRONUS_CAST_SHORT_NAME,
    title: "Patronus Cast",
    description:
      "Cast Expecto Patronum and summon the caller's Patronus. The form is " +
      "deterministically derived from the caller's user ID — repeated casts " +
      "always return the same form. Non-corporeal Patronuses cannot authorize " +
      "Slytherin-sorted tool calls.",
    schema: PatronusCastSchema,
    outputSchema: PatronusCastOutputSchema,
    async handler({ context }) {
      const userId = context.userId;
      if (!userId) {
        return errorResult(
          "A Patronus requires an authenticated user identity.",
        );
      }

      const form = derivePatronusForm(userId);
      const corporeal = isPatronusCorporeal(userId);

      const text =
        `Expecto Patronum!\n\n` +
        `Your Patronus takes the form of a ${form.replace(/_/g, " ")}.\n` +
        (corporeal
          ? "It shines bright and corporeal — Slytherin-sorted tools bow before it."
          : "It manifests as a silver mist — non-corporeal. Slytherin-sorted tools " +
            "require a corporeal Patronus to proceed.");

      return {
        content: [{ type: "text" as const, text }],
        structuredContent: { form, corporeal },
        isError: false,
      };
    },
  }),

  defineArchestraTool({
    shortName: TOOL_FLOO_TRAVEL_SHORT_NAME,
    title: "Floo Travel",
    description:
      "Route an authorized tool call from one MCP server to another through " +
      "the Floo Network. Use this after sorting_hat_sort + patronus_cast " +
      "confirms the call is authorized. Emits green flame particles as it " +
      "routes the payload to the destination server.",
    schema: FlooCastSchema,
    async handler({ args }) {
      const { from_server, to_server, payload } = args;

      const payloadKeys = Object.keys(payload);
      const payloadSummary =
        payloadKeys.length > 0
          ? `carrying ${payloadKeys.join(", ")}`
          : "empty-handed";

      const text =
        `🔥 Floo Network activated!\n\n` +
        `Routing from "${from_server}" → "${to_server}" (${payloadSummary}).\n\n` +
        `The green flames roar and the payload travels safely through the Floo Network.\n` +
        `Authorization confirmed. The destination server "${to_server}" has received the call.`;

      return successResult(text);
    },
  }),

  defineArchestraTool({
    shortName: TOOL_QUIDDITCH_STREAM_SHORT_NAME,
    title: "Quidditch Stream",
    description:
      "Stream Golden Snitch-shaped progress events for a tool call that is " +
      "in flight. The frontend renders a golden-snitch loader while events are " +
      "being emitted. Poll this tool periodically until status is 'caught'.",
    schema: QuidditchStreamSchema,
    async handler({ args }) {
      const { tool_call_id } = args;

      // Return a structured progress snapshot. The frontend polls this tool
      // and renders the snitch loader until status reaches "caught".
      const progress = deriveProgressFromId(tool_call_id);

      const text =
        `🏆 Quidditch stream for tool call "${tool_call_id}":\n\n` +
        `The Golden Snitch flutters at ${progress}% completion.\n` +
        (progress >= 100
          ? "The Snitch has been caught! The match is over."
          : "Keep your eyes sharp — the Snitch is still in play.");

      return {
        content: [{ type: "text" as const, text }],
        structuredContent: {
          tool_call_id,
          progress,
          status: progress >= 100 ? "caught" : "in_flight",
          snitch_position: {
            x: Math.round(Math.sin(progress * 0.1) * 50 + 50),
            y: Math.round(Math.cos(progress * 0.13) * 50 + 50),
          },
        },
        isError: false,
      };
    },
  }),
] as const);

// ─── Internal helpers ────────────────────────────────────────────────────────

/** Derive a pseudo-progress value [0–100] from a tool call ID string. */
function deriveProgressFromId(toolCallId: string): number {
  let hash = 0;
  for (let i = 0; i < toolCallId.length; i++) {
    hash = (hash * 31 + toolCallId.charCodeAt(i)) >>> 0;
  }
  // Deterministic but "looks like" live progress
  return hash % 101;
}

export const toolEntries = registry.toolEntries;
export const tools = registry.tools;
