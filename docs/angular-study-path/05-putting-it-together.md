# Putting It Together

## Goal

See the whole Angular feature flow in one place:

`Reactive Form -> RxJS stream -> NGXS action -> service -> HttpClient -> state update -> selector -> template`

## The Scenario

In the `Clinical Alerts` app:

- the page loads alerts
- the user changes filters
- the filtered list updates
- the user selects an alert
- the user acknowledges an alert with a note

This is enough to connect all four study topics without adding noise.

## End-To-End Feature Shape

```text
AlertsPageComponent
  -> filterForm.valueChanges
  -> dispatch filter actions
  -> select filteredAlerts$
  -> render with async pipe

AlertsState
  -> handles LoadAlerts / ChangeStatusFilter / AcknowledgeAlert
  -> calls AlertsApiService
  -> patches loading, alerts, error, selectedAlertId

AlertsApiService
  -> injects HttpClient
  -> makes typed REST calls
  -> maps DTOs into UI-friendly models
```

## The Data Flow

```mermaid
flowchart TD
  form[ReactiveForm] --> rx[RxJSValueChanges]
  rx --> dispatch[DispatchNGXSAction]
  dispatch --> state[AlertsState]
  state --> service[AlertsApiService]
  service --> http[HttpClient]
  http --> api[RESTAPI]
  api --> http
  http --> service
  service --> state
  state --> selector[NGXSSelector]
  selector --> template[TemplateAsyncPipe]
```

## Implementation phases (agent-friendly)

Implement **one phase at a time**. After each phase, run the app and confirm behavior before starting the next. When you use an agent, scope work to a **single phase** (for example: “Implement Phase 2 of `docs/angular-study-path/05-putting-it-together.md` only”).

The **Step 1–4** sections below are the core tutorial. **Phase 5** adds a session cache so you do not refetch the alerts list on every navigation; you can implement it in `AlertsApiService` before NGXS lands, then mirror the same rule inside `LoadAlerts` once the store owns `alerts`.

| Phase | Maps to | What to ship | Stop when |
|-------|---------|--------------|-----------|
| **1** | Step 1 | Add `@ngxs/store`, register `AlertsState` (for example `provideStore`), define `AlertsStateModel` defaults, `LoadAlerts` action and handler calling `AlertsApiService.getAlerts()`. `AlertsPageComponent` dispatches `LoadAlerts` on init and uses `@Select` (or `store.select`) for **alerts**, **loading**, and **error**. | List loads from the store only; no filter form yet. |
| **2** | Step 3 (selectors first) | Add `@Selector` methods on state (for example `filteredAlerts`). For an early checkpoint, `statusFilter === 'all'` can return the full list. Point the template at **selector-driven** observables instead of raw state slices. | UI reads derived data through selectors; still no reactive filter form. |
| **3** | Step 2 (+ filter wiring) | Add `ChangeStatusFilter` (and `SelectAlert` if your model needs it). Introduce `filterForm` with `valueChanges`, `startWith`, `debounceTime`, `takeUntilDestroyed`, and `dispatch` filter actions from the stream. Update selector logic so **status** (and optional **search**) actually filter the list. | Filters work end-to-end: form → RxJS → NGXS → selectors → template. |
| **4** | Step 4 | Acknowledge `FormGroup` (for example a note control), `AcknowledgeAlert` action, state handler calling `AlertsApiService.acknowledgeAlert(...)`, then `patchState` (or refetch). Extend the REST layer and **json-server** (or your backend) as needed. | User can acknowledge with a note; list or row reflects the new status. |
| **5** | Step 5 | **Session cache:** Hold `AlertListItem[]` in a session-scoped store (today: private fields on `AlertsApiService`; after NGXS: `AlertsStateModel.alerts`). **If `alerts.length > 0`,** return that data and **skip** the GET. **If the array is empty,** call the API and save the mapped result. See **Step 5** below for the empty-API edge case and the NGXS `LoadAlerts` mirror. | Navigating away and back does not issue another GET while the in-memory list still has items (unless you invalidate). |

## Step 1: Page Loads

The page initializes and dispatches a load action.

```ts
export class AlertsPageComponent {
  private store = inject(Store);

  ngOnInit() {
    this.store.dispatch(new LoadAlerts());
  }
}
```

The state class responds:

```ts
@Action(LoadAlerts)
loadAlerts(ctx: StateContext<AlertsStateModel>) {
  ctx.patchState({ loading: true, error: null });

  return this.alertsApi.getAlerts().pipe(
    tap((alerts) => {
      ctx.patchState({ alerts, loading: false });
    }),
    catchError((error) => {
      ctx.patchState({
        loading: false,
        error: 'Failed to load alerts',
      });

      return throwError(() => error);
    })
  );
}
```

## Step 2: Filter Form Emits Changes

The filter form stays local to the page, but it drives store state.

```ts
readonly filterForm = new FormGroup({
  search: new FormControl('', { nonNullable: true }),
  status: new FormControl<'all' | 'new' | 'acknowledged' | 'resolved'>(
    'all',
    { nonNullable: true }
  ),
});

ngOnInit() {
  this.store.dispatch(new LoadAlerts());

  this.filterForm.valueChanges.pipe(
    startWith(this.filterForm.getRawValue()),
    debounceTime(300),
    takeUntilDestroyed()
  ).subscribe((value) => {
    this.store.dispatch(
      new ChangeStatusFilter(value.status ?? 'all')
    );
  });
}
```

Why this is clean:

- the form owns temporary input state
- the store owns durable feature state
- RxJS connects them

## Step 3: Selectors Feed The View

```ts
@Select(AlertsState.filteredAlerts)
alerts$!: Observable<AlertListItem[]>;

@Select(AlertsState.loading)
loading$!: Observable<boolean>;
```

```html
@if (loading$ | async) {
  <p>Loading alerts...</p>
}

@if (alerts$ | async; as alerts) {
  <ul>
    @for (alert of alerts; track alert.id) {
      <li>{{ alert.patientName }} - {{ alert.status }}</li>
    }
  </ul>
}
```

This is the Angular pattern you want to remember:

- selectors build the read model
- the template consumes observables
- components stay thin

## Step 4: Acknowledge An Alert

The user submits a reactive form with a note.

```ts
submitAcknowledge(alertId: string) {
  if (this.acknowledgeForm.invalid) {
    this.acknowledgeForm.markAllAsTouched();
    return;
  }

  const { note } = this.acknowledgeForm.getRawValue();
  this.store.dispatch(new AcknowledgeAlert(alertId, note));
}
```

Possible action:

```ts
export class AcknowledgeAlert {
  static readonly type = '[Alerts] Acknowledge';

  constructor(
    public id: string,
    public note: string
  ) {}
}
```

Possible state handler:

```ts
@Action(AcknowledgeAlert)
acknowledgeAlert(
  ctx: StateContext<AlertsStateModel>,
  action: AcknowledgeAlert
) {
  return this.alertsApi.acknowledgeAlert(action.id, action.note).pipe(
    tap(() => {
      const state = ctx.getState();
      const alerts = state.alerts.map((alert) =>
        alert.id === action.id
          ? { ...alert, status: 'acknowledged' }
          : alert
      );

      ctx.patchState({ alerts });
    })
  );
}
```

## Step 5: Session cache (optional)

**Goal:** When the user leaves the alerts route and returns in the same tab, **reuse** the list already in memory instead of calling the API again, **unless** the cached array is empty.

**Rule:**

- If the stored alerts array **has at least one item** (`length > 0`), **do not** refetch; serve the cached data.
- If it is **empty** (never loaded, or you cleared it), **fetch** from the API and persist the mapped `AlertListItem[]`.

**Where to implement (pick the stage that matches your repo):**

- **Before NGXS:** Keep a private `AlertListItem[]` (and optional flags) on `AlertsApiService`. `getAlerts()` returns `of(cache)` when `length > 0`, otherwise `http.get` mapped through `tap` to save into that cache.
- **After NGXS:** In `LoadAlerts`, read `ctx.getState().alerts`. If `length > 0`, patch `loading`/`error` as needed and **return without** calling HTTP (or call a thin HTTP-only method). Otherwise call the API and `patchState` with the result.

**Edge case — API returns zero rows:** If a successful response can be an empty array, `length > 0` is never true and you would refetch on every visit. Fix by tracking **`hasFetchedAlerts`** (set `true` after the first completed GET) and skipping refetch when `hasFetchedAlerts && alerts.length === 0`. For seeded demo data that always returns rows, a length-only check is enough until you need this.

**Optional:** `invalidateAlertsCache()` or `getAlerts({ forceRefresh: true })` after acknowledge or for a manual Refresh button.

## Layer Responsibilities

Keep this separation clear:

- component: user events, local form wiring, render bindings
- RxJS: composition and timing of async flows
- NGXS: shared feature state and action coordination
- service: API access and transport mapping
- HttpClient: HTTP transport

## What Not To Mix

Avoid these layer leaks:

- component doing direct HTTP and store orchestration together
- service mutating store directly
- template doing complicated filtering logic
- store knowing DOM concerns
- form validation living in the API service

## The One-Screen Mental Model

If you get stuck, reduce the feature to this sentence:

> The form produces input, RxJS shapes it, NGXS coordinates shared state, the service calls the API, and selectors return clean data to the template.

## Interview Checklist

Be ready to explain:

1. why the component should stay thin
2. why the service should own API details
3. why `NGXS` is a good place for shared alert state
4. why the form remains reactive instead of hand-managed
5. why RxJS operators are the cleanest way to describe async flow

## Small Exercise

Without looking back, sketch the full flow for:

1. loading alerts
2. changing a status filter
3. acknowledging an alert with a note

## What changed by phase

Paths are relative to the repo root. **Read / diff files in the order shown** for each phase so you can explore one slice at a time.

### Phase 1 — Step 1: store + `LoadAlerts` + selectors for raw slices

| Order | File | Change |
|-------|------|--------|
| 1 | [`package.json`](../../package.json) | Add `@ngxs/store` (version aligned with your Angular major, e.g. `21.x` for Angular 21). |
| 2 | [`src/app/app.config.ts`](../../src/app/app.config.ts) | Register the feature state with `provideStore([AlertsState])` (and any NGXS dev options you use). |
| 3 | [`src/app/features/alerts/state/alerts-state.model.ts`](../../src/app/features/alerts/state/alerts-state.model.ts) | **New:** `AlertsStateModel` (`alerts`, `selectedAlertId`, `statusFilter`, `loading`, `error`). |
| 4 | [`src/app/features/alerts/state/alerts.actions.ts`](../../src/app/features/alerts/state/alerts.actions.ts) | **New:** `LoadAlerts` action class. |
| 5 | [`src/app/features/alerts/state/alerts.state.ts`](../../src/app/features/alerts/state/alerts.state.ts) | **New:** `@State` defaults, `@Action(LoadAlerts)` calling `AlertsApiService.getAlerts()`, `@Selector` for `alerts`, `loading`, `error`. |
| 6 | [`src/app/features/alerts/ui/alerts-page.component.ts`](../../src/app/features/alerts/ui/alerts-page.component.ts) | Inject `Store`, `ngOnInit` → `dispatch(new LoadAlerts())`, `store.select(AlertsState.*)` for the three streams. |
| 7 | [`src/app/features/alerts/ui/alerts-page.component.html`](../../src/app/features/alerts/ui/alerts-page.component.html) | Bind template to `loading$`, `error$`, `alerts$` (error → loading → list). |
| 8 | [`src/app/features/alerts/ui/alerts-page.component.css`](../../src/app/features/alerts/ui/alerts-page.component.css) | Optional styles for error / loading states. |

### Phase 2 — Step 3 first: derived list via selectors

| Order | File | Change |
|-------|------|--------|
| 1 | [`src/app/features/alerts/state/alerts.state.ts`](../../src/app/features/alerts/state/alerts.state.ts) | Add `@Selector()` (e.g. `filteredAlerts`): while `statusFilter === 'all'`, return full `state.alerts`; keep the same shape as `AlertListItem[]`. |
| 2 | [`src/app/features/alerts/ui/alerts-page.component.ts`](../../src/app/features/alerts/ui/alerts-page.component.ts) | Point the list observable at `AlertsState.filteredAlerts` (or your selector name) instead of `AlertsState.alerts`. |
| 3 | [`src/app/features/alerts/ui/alerts-page.component.html`](../../src/app/features/alerts/ui/alerts-page.component.html) | Ensure the `@for` uses the filtered stream; loading / error can stay on existing selectors. |

### Phase 3 — Step 2: reactive filter form → actions

| Order | File | Change |
|-------|------|--------|
| 1 | [`src/app/features/alerts/state/alerts.actions.ts`](../../src/app/features/alerts/state/alerts.actions.ts) | Add `ChangeStatusFilter` (payload: status). Optionally `SelectAlert` / search-related actions if you extend the doc scenario. |
| 2 | [`src/app/features/alerts/state/alerts.state.ts`](../../src/app/features/alerts/state/alerts.state.ts) | `@Action(ChangeStatusFilter)` updates `statusFilter` (and `search` if modeled); tighten `filteredAlerts` to apply status / text rules. |
| 3 | [`src/app/features/alerts/state/alerts-state.model.ts`](../../src/app/features/alerts/state/alerts-state.model.ts) | Only if you add new fields (e.g. `searchText`) not already on the model. |
| 4 | [`src/app/features/alerts/ui/alerts-page.component.ts`](../../src/app/features/alerts/ui/alerts-page.component.ts) | `FormGroup` + `valueChanges` + `startWith` + `debounceTime` + `takeUntilDestroyed` → `dispatch` filter actions; import `ReactiveFormsModule` / `FormBuilder` as needed. |
| 5 | [`src/app/features/alerts/ui/alerts-page.component.html`](../../src/app/features/alerts/ui/alerts-page.component.html) | Add `<form [formGroup]="filterForm">` with search / status controls. |

### Phase 4 — Step 4: acknowledge flow

| Order | File | Change |
|-------|------|--------|
| 1 | [`src/app/features/alerts/models/alert.model.ts`](../../src/app/features/alerts/models/alert.model.ts) | Only if the API or UI shape needs new fields (often unchanged if note is only in the POST body). |
| 2 | [`src/app/features/alerts/state/alerts.actions.ts`](../../src/app/features/alerts/state/alerts.actions.ts) | Add `AcknowledgeAlert` (e.g. `id` + `note`). |
| 3 | [`src/app/features/alerts/data-access/alerts-api.service.ts`](../../src/app/features/alerts/data-access/alerts-api.service.ts) | Add `acknowledgeAlert(id, note)` (or PATCH) matching **json-server** / your backend. |
| 4 | [`server/db.json`](../../server/db.json) | Only if you extend routes or payload shape json-server must support. |
| 5 | [`src/app/features/alerts/state/alerts.state.ts`](../../src/app/features/alerts/state/alerts.state.ts) | `@Action(AcknowledgeAlert)` calls the service, then `patchState` / merges updated row status. |
| 6 | [`src/app/features/alerts/ui/alerts-page.component.ts`](../../src/app/features/alerts/ui/alerts-page.component.ts) | Acknowledge `FormGroup`, submit handler → `dispatch(new AcknowledgeAlert(...))`. |
| 7 | [`src/app/features/alerts/ui/alerts-page.component.html`](../../src/app/features/alerts/ui/alerts-page.component.html) | Form UI (note, submit) tied to selected alert if required by your UX. |

### Phase 5 — Step 5: session cache (optional)

| Order | File | Change |
|-------|------|--------|
| 1 | [`src/app/features/alerts/data-access/alerts-api.service.ts`](../../src/app/features/alerts/data-access/alerts-api.service.ts) | Session cache in `getAlerts()` (non-empty array → skip HTTP; empty → fetch). Optional `invalidateSessionAlerts()` / `hasFetched` per Step 5. |
| 2 | [`src/app/features/alerts/state/alerts.state.ts`](../../src/app/features/alerts/state/alerts.state.ts) | **Optional:** In `LoadAlerts`, skip HTTP when `ctx.getState().alerts.length > 0` if you move the policy into the store instead of the service. |
| 3 | [`src/app/features/alerts/ui/alerts-page.component.ts`](../../src/app/features/alerts/ui/alerts-page.component.ts) | **Optional:** Call invalidate / `forceRefresh` after acknowledge or from a Refresh control. |
