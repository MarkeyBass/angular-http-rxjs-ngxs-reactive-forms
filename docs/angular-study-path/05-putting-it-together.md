# Putting It Together

This chapter ties together **HttpClient**, **RxJS**, **NGXS**, and **Reactive Forms** using one feature: **Clinical Alerts** in the study app. It doubles as a **walkthrough of the reference implementation** under `src/app/features/alerts/`.

---

## How to use this document

| If you want to… | Do this |
|-----------------|--------|
| **Implement from scratch in phases** | Follow **Implementation phases** and the **What changed by phase** tables at the end—one phase per PR or agent run. |
| **Understand the ideas only** | Read **The full pipeline**, then **Step 1–5** in order (conceptual story). |
| **Map prose to real files** | Use **Where this lives in the repo** and the tables in **What changed by phase**. |

**Important:** The **numbered steps below** follow a *teaching* order (load → filters → selectors → acknowledge → cache). The **implementation phases** in this repo deliberately did **selectors before the filter form** (Phase 2 = selectors, Phase 3 = filters) so the list is always read through a derived selector before wiring `valueChanges`. Both orders are valid; the phase tables match what you will see in git history.

---

## Goal

See the whole Angular feature flow in one place:

`Reactive Form → RxJS stream → NGXS action → service → HttpClient → state update → selector → template`

You should finish able to draw that arrow chain on a whiteboard and point to **one line each** for: dispatch, state patch, HTTP call, selector, and template binding.

---

## The scenario

In the **Clinical Alerts** screen:

1. **Load** — On entering the route, the app requests alerts and shows loading / error / list.
2. **Filter** — The user types search text and/or picks a status; the list updates without re-querying the server (client-side filter in a selector).
3. **Select** — The user picks one alert to act on.
4. **Acknowledge** — The user submits a **required note**; the app calls the API (PATCH), then updates the row in the store.
5. **Session cache** — If the user navigates away and returns in the **same browser tab**, the store may still hold `alerts[]`; `LoadAlerts` can **skip** a redundant GET when the array is already populated.

That is enough surface to practice all four topics without extra features.

---

## Where this lives in the repo

```text
src/app/features/alerts/
  data-access/
    alerts-api.service.ts      # HttpClient, DTO → AlertListItem, PATCH acknowledge
  models/
    alert.model.ts             # AlertDto, AlertListItem
  state/
    alerts-state.model.ts      # NGXS slice shape
    alerts.actions.ts          # Action classes (type + payload)
    alerts.state.ts            # @State, @Action handlers, @Selector methods
  ui/
    alerts-page.component.*    # Forms, dispatch, store.select → template
```

App wiring: [`src/app/app.config.ts`](../../src/app/app.config.ts) registers NGXS with `provideStore([AlertsState])`. Local API: [`server/db.json`](../../server/db.json) + [`proxy.conf.json`](../../proxy.conf.json) + `npm run api`.

---

## End-to-end feature shape (reference app)

```text
AlertsPageComponent
  constructor: filterForm.valueChanges
    → startWith + debounceTime + takeUntilDestroyed
    → dispatch ChangeStatusFilter / ChangeSearchText
  ngOnInit: dispatch LoadAlerts
  user: select row → dispatch SelectAlert
  user: submit acknowledgeForm → dispatch AcknowledgeAlert

AlertsState (@State)
  selectors: alerts, filteredAlerts, loading, error, selectedAlertId, selectedAlert
  actions: LoadAlerts (with session-cache short-circuit), ChangeStatusFilter,
           ChangeSearchText, SelectAlert, AcknowledgeAlert
  → calls AlertsApiService, patchState for loading / alerts / error / selection

AlertsApiService
  getAlerts(): GET /api/alerts → map to AlertListItem[]
  acknowledgeAlert(): PATCH /api/alerts/:id { status: 'acknowledged' }
```

---

## The full pipeline

```mermaid
flowchart TD
  subgraph ui [AlertsPageComponent]
    filterForm[ReactiveForms_filterForm]
    ackForm[ReactiveForms_acknowledgeForm]
  end
  subgraph rx [RxJS]
    vc[valueChanges_pipe]
  end
  filterForm --> vc
  vc --> dispatchFilter[dispatch_FilterActions]
  ackForm --> dispatchAck[dispatch_AcknowledgeAlert]
  dispatchFilter --> state[AlertsState]
  dispatchAck --> state
  load[dispatch_LoadAlerts] --> state
  state --> service[AlertsApiService]
  service --> http[HttpClient]
  http --> api[REST_json_server]
  api --> http
  http --> service
  service --> state
  state --> selector[Selectors_filteredAlerts_etc]
  selector --> template[Template_async_pipe]
```

**How to read it:** inputs start in **forms** (local, easy to validate). **RxJS** shapes *when* filter updates hit the store (`debounceTime`). **NGXS** owns the **authoritative list and filters** so any future second widget could reuse them. **Selectors** keep the template dumb: “give me `filteredAlerts`,” not “filter inside `@for`.” **HttpClient** only appears inside the **service** and **action handlers**, not in the component.

---

## Implementation phases (agent-friendly)

Implement **one phase at a time**. After each phase, run the app (`npm run api` + `npm start`) and confirm behavior before starting the next. When you use an agent, scope work to a **single phase**, e.g. “Implement Phase 4 of `docs/angular-study-path/05-putting-it-together.md` only.”

| Phase | Maps to | What to ship | Stop when |
|-------|---------|--------------|-----------|
| **1** | Step 1 | `@ngxs/store`, `provideStore([AlertsState])`, `AlertsStateModel`, `LoadAlerts`, handlers + selectors for raw slices; page `dispatch` + `store.select` | List loads from store; no filter form |
| **2** | Step 3 (selectors first) | `filteredAlerts` `@Selector`; template uses it | UI reads derived list; filters still default |
| **3** | Step 2 | `ChangeStatusFilter`, `ChangeSearchText`, `filterForm` + `valueChanges` → dispatch; extend `filteredAlerts` | Form → RxJS → store → selector → list |
| **4** | Step 4 | `SelectAlert`, `AcknowledgeAlert`, `acknowledgeAlert` API, acknowledge form + PATCH | Row updates; selection clears on success |
| **5** | Step 5 | In `LoadAlerts`, if `alerts.length > 0`, skip HTTP (`EMPTY`) | Navigating away/back does not refetch while data remains |

---

## Step 1: Page loads (store + HTTP)

### Purpose

Move the “load alerts” side effect out of the component and into **NGXS**. The component only says **what should happen** (`dispatch`), and reads **observables** derived from state.

### Flow

1. `ngOnInit` runs → `store.dispatch(new LoadAlerts())`.
2. `AlertsState.loadAlerts` runs → sets `loading: true`, clears `error`.
3. Handler calls `alertsApi.getAlerts()` → `HttpClient` GET.
4. On success → `patchState({ alerts, loading: false })`.
5. On failure → `patchState({ error, loading: false })` and rethrows (see note below).

### Reference code (page)

```ts
// alerts-page.component.ts — intent only, no HttpClient here
ngOnInit(): void {
  this.store.dispatch(new LoadAlerts());
}

readonly loading$ = this.store.select(AlertsState.loading);
readonly error$ = this.store.select(AlertsState.error);
// Phase 1 used AlertsState.alerts; later phases use filteredAlerts (see Step 3).
```

**Why `store.select` instead of `@Select` decorators?** Both read the same NGXS stream. `select(AlertsState.loading)` matches the standalone / `inject(Store)` style used in this repo and is easy to grep.

### Reference code (state handler)

```ts
@Action(LoadAlerts)
loadAlerts(ctx: StateContext<AlertsStateModel>) {
  ctx.patchState({ loading: true, error: null });

  return this.alertsApi.getAlerts().pipe(
    tap((alerts) => ctx.patchState({ alerts, loading: false })),
    catchError((error: unknown) => {
      ctx.patchState({ loading: false, error: 'Failed to load alerts' });
      return throwError(() => error);
    })
  );
}
```

**Line-by-line:**

| Line / idea | Why it matters |
|-------------|----------------|
| `return this.alertsApi.getAlerts().pipe(...)` | Returning an `Observable` lets NGXS track async completion and propagate errors consistently. |
| `ctx.patchState({ loading: true, ... })` before HTTP | The UI can show a spinner immediately; avoids a flash of “empty list” as the only loading signal. |
| `tap` → `patchState` on success | The store becomes the **source of truth** for what the UI lists. |
| `catchError` + `patchState` + `throwError` | User-visible `error` string; **rethrow** preserves devtools / global error handling for unexpected failures. (`AcknowledgeAlert` uses `EMPTY` instead because a failed acknowledge is handled purely in UI state—see Step 4.) |

### Step 5 interaction (read ahead)

After you add **session cache** (Step 5), `LoadAlerts` gains an **early return** when `alerts.length > 0` so this HTTP block does not run again on every navigation. The teaching snippet above is the “always fetch” core; the repo adds the guard on top.

---

## Step 2: Filter form emits changes (Reactive Forms + RxJS)

> **Repo note:** This corresponds to **Implementation Phase 3**, after selectors exist.

### Purpose

The **filter controls** stay in the component (`FormGroup`), but the **filter criteria** live in the store so selectors stay pure and reusable. **RxJS** decides *how often* the store hears about typing (`debounceTime`).

### Flow

1. `filterForm` holds `search` and `status`.
2. `valueChanges` fires on every keystroke / select change.
3. `startWith(getRawValue())` runs the pipeline once with the initial values (so the store matches the form before the user touches anything).
4. `debounceTime(300)` waits for a typing pause (search).
5. `takeUntilDestroyed` unsubscribes when the component is destroyed (no memory leak).
6. Each emission → `dispatch(ChangeStatusFilter(...))` and `dispatch(ChangeSearchText(...))`.

### Reference code

```ts
readonly filterForm = new FormGroup({
  search: new FormControl('', { nonNullable: true }),
  status: new FormControl<'all' | 'new' | 'acknowledged' | 'resolved'>('all', {
    nonNullable: true,
  }),
});

constructor() {
  this.filterForm.valueChanges
    .pipe(
      startWith(this.filterForm.getRawValue()),
      debounceTime(300),
      takeUntilDestroyed(this.destroyRef)
    )
    .subscribe((value) => {
      this.store.dispatch(new ChangeStatusFilter(value.status ?? 'all'));
      this.store.dispatch(new ChangeSearchText(value.search ?? ''));
    });
}
```

**Line-by-line:**

| Line / idea | Why it matters |
|-------------|----------------|
| `nonNullable: true` | Value is always `string` / union, never `undefined`, which matches strict templates and NGXS payloads. |
| `startWith(getRawValue())` | Without it, the store would not see the initial `'all'` / `''` until the first user edit. |
| `debounceTime(300)` | Avoids dispatching on every key for search; status changes are also debounced (acceptable trade-off for simplicity). |
| `takeUntilDestroyed(this.destroyRef)` | Angular 16+ pattern: subscription tied to component lifetime without `ngOnDestroy` boilerplate. |
| Two `dispatch` calls | Two small actions keep each handler trivial; you could merge into one `ApplyFilters` action if you prefer atomic updates. |

### Why not keep search only in the component?

If `filteredAlerts` read a **component property**, another route could not reuse the filter, and testing the selector in isolation would be harder. Putting **`searchText` + `statusFilter` in `AlertsStateModel`** makes “current filters” part of the same story as “current alerts.”

---

## Step 3: Selectors feed the view

> **Repo note:** This corresponds to **Implementation Phase 2** (selectors before the filter form).

### Purpose

**Selectors** are pure functions of state: given `AlertsStateModel`, return what the list should show. The template should **not** re-implement filter rules inside `@for`.

### Reference code

```ts
@Selector()
static filteredAlerts(state: AlertsStateModel): AlertListItem[] {
  const byStatus =
    state.statusFilter === 'all'
      ? state.alerts
      : state.alerts.filter((alert) => alert.status === state.statusFilter);

  const q = state.searchText.trim().toLowerCase();
  if (!q) return byStatus;

  return byStatus.filter(
    (alert) =>
      alert.patientName.toLowerCase().includes(q) ||
      alert.summary.toLowerCase().includes(q)
  );
}
```

**Line-by-line:**

| Line / idea | Why it matters |
|-------------|----------------|
| `statusFilter === 'all' ? state.alerts : filter(...)` | Single responsibility: “status slice” of the list. |
| `searchText` trim + lowercase | Normalizes user input once, here, instead of in the template or in multiple components. |
| Returns **new array only when needed** | `byStatus` may alias `state.alerts` when filter is `all` and search empty—fine for read-only display; if you mutate in place, copy first. |

### Template binding

```ts
readonly filteredAlerts$ = this.store.select(AlertsState.filteredAlerts);
```

```html
@if (filteredAlerts$ | async; as alerts) {
  @for (alert of alerts; track alert.id) { … }
}
```

**Why `async` pipe:** OnPush + observables: Angular subscribes/unsubscribes for you and triggers change detection when NGXS emits.

---

## Step 4: Acknowledge an alert (mutation + second form)

### Purpose

Practice a **write** path: validate a **second** reactive form, dispatch an action with payload, call HTTP from the handler, then **merge** the result into `alerts` and clear UI selection.

### Flow

1. User clicks a row → `dispatch(SelectAlert(id))` → `selectedAlertId` set.
2. Acknowledge panel shows; user fills **required** `note`.
3. Submit → `dispatch(new AcknowledgeAlert(id, note))`.
4. Handler calls `alertsApi.acknowledgeAlert` → `PATCH` json-server.
5. On success → map row to `status: 'acknowledged'`, `selectedAlertId: null`, reset form (component subscribes to `dispatch().subscribe(...)`).
6. On failure → `patchState({ error: '...' })`, return `EMPTY` (no rethrow—acknowledge is an expected failure path for UX).

### Reference code (action + handler sketch)

```ts
export class AcknowledgeAlert {
  static readonly type = '[Alerts] Acknowledge';
  constructor(
    public readonly id: string,
    public readonly note: string
  ) {}
}

@Action(AcknowledgeAlert)
acknowledgeAlert(ctx: StateContext<AlertsStateModel>, action: AcknowledgeAlert) {
  ctx.patchState({ error: null });

  return this.alertsApi.acknowledgeAlert(action.id, action.note).pipe(
    tap(() => {
      const alerts = ctx.getState().alerts.map((alert) =>
        alert.id === action.id ? { ...alert, status: 'acknowledged' } : alert
      );
      ctx.patchState({ alerts, selectedAlertId: null });
    }),
    catchError(() => {
      ctx.patchState({ error: 'Failed to acknowledge alert' });
      return EMPTY;
    })
  );
}
```

**Line-by-line:**

| Line / idea | Why it matters |
|-------------|----------------|
| `ctx.patchState({ error: null })` before HTTP | Clears a stale load/ack error so the user sees only the new attempt’s outcome. |
| Immutable `map` + spread | NGXS state should be updated as if immutable; avoids subtle list bugs. |
| `selectedAlertId: null` on success | Closes the panel; same tick as store update. |
| `catchError` → `EMPTY` | Swallows the error **after** recording a friendly message—appropriate when you do not want a global error handler to treat this as fatal. |
| `_note` in `AlertsApiService` | json-server stores fixed fields; the **note is modeled for a real API** (audit trail) even if the mock backend ignores it. |

### Component submit

```ts
submitAcknowledge(alertId: string): void {
  if (this.acknowledgeForm.invalid) {
    this.acknowledgeForm.markAllAsTouched();
    return;
  }
  const { note } = this.acknowledgeForm.getRawValue();
  this.store.dispatch(new AcknowledgeAlert(alertId, note)).subscribe(() => {
    this.acknowledgeForm.reset();
  });
}
```

**Why subscribe on `dispatch`:** NGXS returns an observable that completes when the async action handler finishes; resetting the form there avoids a race with a stale `selected` reference in the template.

---

## Step 5: Session cache (skip redundant GET)

### Purpose

While the SPA tab is alive, `AlertsStateModel.alerts` may already contain the list. Re-dispatching `LoadAlerts` on every route entry would hammer the API for the same data.

### Rule (this repo)

In `LoadAlerts`, **before** setting `loading: true` or calling HTTP:

- If `ctx.getState().alerts.length > 0` → `patchState({ loading: false, error: null })` and `return EMPTY`.
- Otherwise → run the normal GET path.

```ts
@Action(LoadAlerts)
loadAlerts(ctx: StateContext<AlertsStateModel>) {
  if (ctx.getState().alerts.length > 0) {
    ctx.patchState({ loading: false, error: null });
    return EMPTY;
  }
  // ... existing HTTP pipeline
}
```

**Why `EMPTY`:** Tells NGXS “this action completed successfully with no further emissions,” without inventing fake HTTP responses.

### Edge case: API returns zero rows

If a successful load can yield `alerts.length === 0`, this **length-only** rule would refetch on every visit. Add a boolean like `hasFetchedAlerts` set to `true` after the first completed GET, and skip when `hasFetchedAlerts && alerts.length === 0`. The seeded `server/db.json` in this project always has rows, so the simple rule is enough until you need that refinement.

### Alternative placement

You can instead cache inside `AlertsApiService.getAlerts()` **before** NGXS exists, or **in addition** to the store guard. Doing it **only** in `LoadAlerts` (as here) keeps a single policy once the store owns the list.

---

## Layer responsibilities

| Layer | Owns |
|-------|------|
| **Component** | User events, `FormGroup` instances, `dispatch`, `store.select` bindings |
| **RxJS** | Debouncing / composition of form streams (`debounceTime`, `startWith`, `takeUntilDestroyed`) |
| **NGXS** | `alerts`, filters, selection, loading/error for the feature; `@Action` orchestration |
| **Service** | URLs, HTTP verbs, DTO → `AlertListItem` mapping |
| **Template** | Renders observables; no business rules |

---

## What not to mix

- **Component** calling `HttpClient` for alerts while also dispatching store actions for the same data (double source of truth).
- **Service** writing into the NGXS store (hide transport; let actions patch state).
- **Template** implementing non-trivial filter logic (belongs in selectors).
- **Store** reading DOM or holding control instances (keep forms local).
- **API service** defining validators for user-facing forms.

---

## The one-screen mental model

> The form produces input, RxJS shapes *when* it becomes store updates, NGXS coordinates shared feature state, the service talks HTTP, and selectors give the template a ready-to-render list.

---

## Interview checklist

1. Why keep components **thin** (dispatch + bind, not HTTP + filter math)?
2. Why **services** own URLs and DTO mapping?
3. Why **NGXS** (or any store) for alerts instead of only component fields?
4. Why **reactive forms** instead of scattered `[(ngModel)]` state for filters + acknowledge?
5. Why **RxJS operators** for debounce / lifecycle instead of manual `setTimeout` / `ngOnDestroy`?

---

## Small exercise

Without scrolling up, sketch on paper:

1. `LoadAlerts` from dispatch through HTTP to `patchState`.
2. How `ChangeStatusFilter` + `ChangeSearchText` change what `filteredAlerts` returns.
3. `AcknowledgeAlert` from submit through PATCH to updated `alerts[]`.

---

## What changed by phase

Paths are relative to the repo root. **Read files in table order** when exploring a phase.

### Phase 1 — Store + `LoadAlerts` + raw selectors

| Order | File | Change |
|-------|------|--------|
| 1 | [`package.json`](../../package.json) | Add `@ngxs/store` (e.g. `21.x` for Angular 21). |
| 2 | [`src/app/app.config.ts`](../../src/app/app.config.ts) | `provideStore([AlertsState])`. |
| 3 | [`src/app/features/alerts/state/alerts-state.model.ts`](../../src/app/features/alerts/state/alerts-state.model.ts) | New: `AlertsStateModel`. |
| 4 | [`src/app/features/alerts/state/alerts.actions.ts`](../../src/app/features/alerts/state/alerts.actions.ts) | New: `LoadAlerts`. |
| 5 | [`src/app/features/alerts/state/alerts.state.ts`](../../src/app/features/alerts/state/alerts.state.ts) | `@State`, `@Action(LoadAlerts)`, `@Selector` for `alerts`, `loading`, `error`. |
| 6 | [`src/app/features/alerts/ui/alerts-page.component.ts`](../../src/app/features/alerts/ui/alerts-page.component.ts) | `Store`, `ngOnInit` dispatch, `store.select(...)`. |
| 7 | [`src/app/features/alerts/ui/alerts-page.component.html`](../../src/app/features/alerts/ui/alerts-page.component.html) | Error / loading / list branches. |
| 8 | [`src/app/features/alerts/ui/alerts-page.component.css`](../../src/app/features/alerts/ui/alerts-page.component.css) | Error / loading styles. |

### Phase 2 — `filteredAlerts` selector

| Order | File | Change |
|-------|------|--------|
| 1 | [`src/app/features/alerts/state/alerts.state.ts`](../../src/app/features/alerts/state/alerts.state.ts) | `@Selector() filteredAlerts` (initially status-only slice). |
| 2 | [`src/app/features/alerts/ui/alerts-page.component.ts`](../../src/app/features/alerts/ui/alerts-page.component.ts) | List observable → `AlertsState.filteredAlerts`. |
| 3 | [`src/app/features/alerts/ui/alerts-page.component.html`](../../src/app/features/alerts/ui/alerts-page.component.html) | `@for` binds filtered stream. |

### Phase 3 — Filter form → actions → selector logic

| Order | File | Change |
|-------|------|--------|
| 1 | [`src/app/features/alerts/state/alerts-state.model.ts`](../../src/app/features/alerts/state/alerts-state.model.ts) | Add `searchText`. |
| 2 | [`src/app/features/alerts/state/alerts.actions.ts`](../../src/app/features/alerts/state/alerts.actions.ts) | `ChangeStatusFilter`, `ChangeSearchText`. |
| 3 | [`src/app/features/alerts/state/alerts.state.ts`](../../src/app/features/alerts/state/alerts.state.ts) | Handlers + extend `filteredAlerts` for search. |
| 4 | [`src/app/features/alerts/ui/alerts-page.component.ts`](../../src/app/features/alerts/ui/alerts-page.component.ts) | `filterForm`, `valueChanges` pipeline, `ReactiveFormsModule`. |
| 5 | [`src/app/features/alerts/ui/alerts-page.component.html`](../../src/app/features/alerts/ui/alerts-page.component.html) | Filter `<form>` UI. |
| 6 | [`src/app/features/alerts/ui/alerts-page.component.css`](../../src/app/features/alerts/ui/alerts-page.component.css) | Filter bar styles. |

### Phase 4 — Acknowledge

| Order | File | Change |
|-------|------|--------|
| 1 | [`src/app/features/alerts/state/alerts.actions.ts`](../../src/app/features/alerts/state/alerts.actions.ts) | `SelectAlert`, `AcknowledgeAlert`. |
| 2 | [`src/app/features/alerts/data-access/alerts-api.service.ts`](../../src/app/features/alerts/data-access/alerts-api.service.ts) | `acknowledgeAlert` → PATCH. |
| 3 | [`src/app/features/alerts/state/alerts.state.ts`](../../src/app/features/alerts/state/alerts.state.ts) | Selection selectors + `@Action(SelectAlert)` + `@Action(AcknowledgeAlert)`. |
| 4 | [`src/app/features/alerts/ui/alerts-page.component.ts`](../../src/app/features/alerts/ui/alerts-page.component.ts) | `acknowledgeForm`, `selectAlert`, `submitAcknowledge`, `Validators`. |
| 5 | [`src/app/features/alerts/ui/alerts-page.component.html`](../../src/app/features/alerts/ui/alerts-page.component.html) | Selectable rows + acknowledge panel. |
| 6 | [`src/app/features/alerts/ui/alerts-page.component.css`](../../src/app/features/alerts/ui/alerts-page.component.css) | Row selection + panel styles. |

### Phase 5 — Session cache

| Order | File | Change |
|-------|------|--------|
| 1 | [`src/app/features/alerts/state/alerts.state.ts`](../../src/app/features/alerts/state/alerts.state.ts) | `LoadAlerts`: if `alerts.length > 0`, `patchState` + `return EMPTY`. |

Optional later: `LoadAlerts` payload `{ force?: true }`, or `invalidate` action to clear `alerts` when you need a hard refetch.
