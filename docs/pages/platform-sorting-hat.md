---
title: Sorting your MCP tools
category: Platform
order: 99
lastUpdated: 2026-06-02
---

The **Sorting Hat** is a first-party Archestra MCP server that adds a magical governance layer to every MCP tool call. Before a tool is invoked, the Sorting Hat classifies it into one of the four Hogwarts houses based on its risk profile, then requires the caller to present a corporeal Patronus to authorise high-risk (Slytherin) operations.

---

## How it works

```
User invokes a tool
      │
      ▼
sorting_hat_sort(tool_name, tool_description)
      │  returns { house, confidence }
      ▼
patronus_cast(charm: "expecto_patronum")
      │  returns { form, corporeal }
      ▼
If house == "slytherin" and !corporeal → BLOCKED
      │
      ▼  (authorised)
floo_travel(from_server, to_server, payload)
      │  routes the call through the Floo Network
      ▼
Tool executes on the destination MCP server
```

The frontend renders:

- A **Sorting Hat modal** that streams the Hat's rhyming monologue token-by-token.
- A **Golden Snitch loader** replacing the default spinner for Gryffindor-sorted tools.
- A **Forbidden Forest** extra-dark mode variant togglable from Settings → Appearance.
- A **Patronus picker** in Settings → Account showing your Patronus form and whether it is corporeal.

---

## The four houses

| House | Risk profile | Typical tools |
|-------|-------------|---------------|
| **Slytherin** | High-risk / destructive | `delete_*`, `drop_*`, `purge_*`, `wipe_*`, `terminate_*` |
| **Gryffindor** | Bold / write | `create_*`, `deploy_*`, `run_*`, `publish_*`, `send_*` |
| **Ravenclaw** | Knowledge / read | `read_*`, `search_*`, `query_*`, `list_*`, `get_*` |
| **Hufflepuff** | Safe utilities | `check_*`, `validate_*`, `ping_*`, `status_*`, `health_*` |

The Hat scores keyword matches in both the tool name and its description. Ties are broken by the order Slytherin → Gryffindor → Ravenclaw → Hufflepuff. A confidence score between 0 and 1 indicates how strongly the tool fits the assigned house.

---

## Whispering to the Hat

You can nudge the Hat away from Slytherin by passing `please_not_slytherin: true` to `sorting_hat_sort`:

```json
{
  "tool_name": "remove_stale_sessions",
  "tool_description": "Remove expired user sessions from the cache",
  "please_not_slytherin": true
}
```

The Hat will try to respect the preference, but if the tool's risk profile is overwhelmingly Slytherin it will still assign the house and include a nota bene in the response.

---

## Tools reference

### `sorting_hat_sort`

Assign an MCP tool to a Hogwarts house.

**Input**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `tool_name` | `string` | ✓ | The MCP tool name to sort |
| `tool_description` | `string` | ✓ | Description of what the tool does |
| `please_not_slytherin` | `boolean` | ✗ | Whisper to avoid Slytherin |

**Output** (`structuredContent`)

```json
{ "house": "gryffindor", "confidence": 0.75 }
```

The `content[0].text` field contains the Hat's rhyming monologue.

---

### `patronus_cast`

Summon the caller's Patronus. The form is deterministically derived from the caller's user ID — repeated casts always return the same form.

**Input**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `charm` | `"expecto_patronum"` | ✓ | The incantation |

**Output** (`structuredContent`)

```json
{ "form": "otter", "corporeal": true }
```

Non-corporeal Patronuses cannot authorise Slytherin-sorted tool calls.

---

### `floo_travel`

Route an authorised tool call through the Floo Network to the destination MCP server.

**Input**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `from_server` | `string` | ✓ | Originating MCP server name |
| `to_server` | `string` | ✓ | Destination MCP server name |
| `payload` | `object` | ✓ | Tool call payload to route |

---

### `quidditch_stream`

Poll progress for a tool call in flight. Returns Snitch-shaped progress events. The frontend renders the **Golden Snitch loader** while status is `"in_flight"`.

**Input**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `tool_call_id` | `string` | ✓ | ID of the tool call to track |

**Output** (`structuredContent`)

```json
{
  "tool_call_id": "call-abc-123",
  "progress": 72,
  "status": "in_flight",
  "snitch_position": { "x": 43, "y": 61 }
}
```

Status is `"caught"` when progress reaches 100.

---

## Rhyming Sorting Hat prompt

The Hat produces a rhyming monologue for each house. The full prompts are:

**Gryffindor**
> Ah, I sense courage! A willingness to act,  
> To build and create, that is a fact.  
> This tool charges forward without hesitation,  
> A noble worker of the wizard nation.  
> Bravery in action, it dares to begin —  
> **GRYFFINDOR!** Let the brave work begin!

**Slytherin**
> Hmm, difficult… very difficult indeed,  
> A tool of power, ambition, and speed.  
> It strikes with cunning at the heart of the matter,  
> With destructive might it makes systems shatter.  
> Risk flows through it like a dark river's call —  
> **SLYTHERIN!** Where the bold dare to fall.

**Ravenclaw**
> Knowledge… wisdom… a sharp, curious mind,  
> This tool seeks answers, the truth it will find.  
> It reads and queries, inspects and explores,  
> Opening understanding through a thousand doors.  
> Wit and learning are its greatest treasure —  
> **RAVENCLAW!** Knowledge beyond all measure!

**Hufflepuff**
> Patient, reliable, steady and true,  
> This tool works quietly, through and through.  
> It checks and validates, never in a rush,  
> A trusted companion without any fuss.  
> Hard work and loyalty — no need to roam —  
> **HUFFLEPUFF!** Where the diligent call home!

---

## Forbidden Forest theme

Enable an extra-dark "Forbidden Forest" colour palette in **Settings → Appearance → Forbidden Forest mode**. Deep forest greens and blacks replace the default dark theme. The setting is stored in `localStorage` under the key `archestra:theme:forbidden-forest`.

---

## Non-goals (this iteration)

- Ministry of Magic SSO integration — tracked separately.
- Time-Turner request replay — requires a separate RFC.
- Hogsmeade weekend feature flag.
- Owl-post delivery channel for async tool results.
- House Cup leaderboard across tenants.
