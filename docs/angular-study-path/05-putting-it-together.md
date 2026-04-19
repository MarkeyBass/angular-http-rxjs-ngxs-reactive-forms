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
