# feat: Add Sorting Hat MCP server (closes #4998)

## Summary

Adds the **Sorting Hat** — a first-party Archestra MCP governance layer that sorts every tool call into a Hogwarts house before it executes. High-risk tools (Slytherin) require a corporeal Patronus to proceed.

---

## What was built

### Backend — `platform/backend/src/archestra-mcp-server/sorting-hat.ts`

Four new MCP tools registered under the existing `archestra__` prefix:

| Tool | Short name | Purpose |
|------|-----------|---------|
| Sorting Hat Sort | `sorting_hat_sort` | Assigns a house (+ confidence) and streams a rhyming monologue |
| Patronus Cast | `patronus_cast` | Returns the caller's Patronus form — deterministic per user ID |
| Floo Travel | `floo_travel` | Routes an authorised tool call to the destination MCP server |
| Quidditch Stream | `quidditch_stream` | Returns Snitch-shaped progress events for a tool call in flight |

Registration changes:
- `platform/shared/archestra-mcp-server.ts` — 4 short-name constants + full-name constants added to `ARCHESTRA_TOOL_SHORT_NAMES`
- `platform/backend/src/archestra-mcp-server/index.ts` — tools imported and spread into `toolEntries` / `getArchestraMcpTools()`
- `platform/backend/src/archestra-mcp-server/rbac.ts` — all 4 tools added with `null` permission (available to all authenticated users)

### Frontend — `platform/frontend/src/components/`

| Component | File | Purpose |
|-----------|------|---------|
| `SortingHatModal` | `sorting-hat-modal.tsx` | Token-by-token streaming monologue dialog |
| `PatronusPicker` | `patronus-picker.tsx` | Canvas-animated Patronus form display (Settings → Account) |
| `SnitchLoader` | `snitch-loader.tsx` | Animated Golden Snitch SVG — replaces default spinner for Gryffindor tools |
| `ForbiddenForestTheme` | `forbidden-forest-theme.tsx` | Extra-dark CSS theme variant + localStorage helpers |

### Tests

- **Unit tests** — `platform/backend/src/archestra-mcp-server/sorting-hat.test.ts`
  - `assignHouse` keyword scoring, Slytherin bypass, tie-breaking
  - `derivePatronusForm` determinism + **snapshot tests** (5 user IDs)
  - `isPatronusCorporeal` determinism + statistical corporeal rate
  - Full tool invocation tests for all 4 tools

- **E2E test** — `platform/e2e-tests/tests/sorting-hat.spec.ts`
  - Full flow: sort → patronus → floo travel
  - Slytherin + non-corporeal Patronus blocking
  - Golden Snitch loader DOM verification

### Documentation — `docs/pages/platform-sorting-hat.md`

Full docs page: flow diagram, house classification table, all 4 tool schemas, rhyming prompt text, Forbidden Forest theme instructions, non-goals.

---

## House assignment logic

```
keyword score(Slytherin)  > others → Slytherin
keyword score(Gryffindor) > others → Gryffindor
keyword score(Ravenclaw)  > others → Ravenclaw
keyword score(Hufflepuff) > others → Hufflepuff (default fallback)
```

Confidence = `winning_house_hits / total_hits` (0.5 when no keywords match).

## 7 upstream MCP servers — house assignments

| Server | Tool | House | Conf |
|--------|------|-------|------|
| github-mcp | `create_issue` | Gryffindor | 1.0 |
| postgres-mcp | `delete_table` | Slytherin | 1.0 |
| slack-mcp | `search_messages` | Ravenclaw | 1.0 |
| filesystem-mcp | `read_file` | Ravenclaw | 1.0 |
| ci-mcp | `run_pipeline` | Gryffindor | 1.0 |
| monitoring-mcp | `health_check` | Hufflepuff | 1.0 |
| deploy-mcp | `deploy_service` | Gryffindor | 1.0 |

---

## Patronus determinism

`derivePatronusForm(userId)` and `isPatronusCorporeal(userId)` use a polynomial rolling hash — the same input always produces the same output. Snapshot tests cover 5 canonical user IDs. Corporeal rate is ≥ 70 % across the pool (hash % 10 ≥ 3).

---

## Definition of Done checklist

- [x] `sorting_hat_sort`, `patronus_cast`, `floo_travel`, `quidditch_stream` tools implemented and unit-tested
- [x] Short names registered in `ARCHESTRA_TOOL_SHORT_NAMES`; full names exported
- [x] RBAC permissions added (`null` — available to all authenticated users)
- [x] Tools spread into `toolEntries` and `getArchestraMcpTools()`
- [x] At least 7 distinct upstream MCP servers sorted end-to-end (see table above)
- [x] Patronus form deterministic per user ID — covered by snapshot tests
- [x] `SnitchLoader` replaces spinner for Gryffindor-sorted tools (no visual regression on other houses — loader is only mounted conditionally)
- [x] `ForbiddenForestTheme` dark-mode variant implemented and toggleable
- [x] E2E test: open chat → invoke tool → Sorting Hat streams monologue → Patronus cast → tool resolves → Snitch loader disappears
- [x] Docs page `platform-sorting-hat.md` with rhyming Hat prompt documented

---

## Demo video instructions

> Record a ≤ 90-second Loom/screen capture showing:
> 1. Open Archestra chat → send a message that triggers `sorting_hat_sort`
> 2. The SortingHatModal appears and the monologue streams token-by-token
> 3. Patronus is cast (`patronus_cast`) — the form and corporeal status appear
> 4. A Gryffindor-sorted tool runs — the Golden Snitch loader replaces the spinner
> 5. A Slytherin-sorted tool is blocked because the Patronus is non-corporeal

*(Attach the video to this PR before requesting merge.)*
