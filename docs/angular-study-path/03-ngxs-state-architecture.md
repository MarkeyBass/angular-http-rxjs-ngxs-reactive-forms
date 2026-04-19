# NGXS State Architecture

## Goal

Learn the smallest useful `NGXS` mental model:

`component -> dispatch action -> state handler -> service/API -> state update -> selector -> component`

## Why This Matters

If the interview team uses `NGXS` heavily, you should be comfortable explaining:

- when state belongs in the store
- how actions trigger changes
- how selectors feed the UI
- how async work happens inside action handlers

## Why NGXS Often Feels Friendly

`NGXS` often feels friendly for beginners because:

- state lives in a class
- selectors are methods
- async work often stays close to the state it updates
- there is less visible boilerplate

That does **not** mean it is trivial. It still needs clean boundaries.

## What Should Go Into NGXS

Good store candidates:

- currently loaded alerts
- selected alert ID
- loading flag
- current filters
- error state

Bad store candidates:

- temporary input focus state
- one-off modal open flag local to one component
- raw DOM concerns

Rule of thumb:

If multiple parts of the app care about it, or if it represents feature state over time, it is a good store candidate.

## Suggested Feature Shape

Keep feature state near the feature.

```text
src/app/alerts/
  data-access/
    alerts-api.service.ts
  state/
    alerts.actions.ts
    alerts.state.ts
    alerts.selectors.ts (optional)
  ui/
    alerts-page.component.ts
    alert-list.component.ts
    alert-filters.component.ts
```

NGXS style guidance commonly puts feature state inside the feature folder, not in one giant global store folder.

## Example State Model

```ts
export interface AlertsStateModel {
  alerts: AlertListItem[];
  selectedAlertId: string | null;
  statusFilter: 'all' | 'new' | 'acknowledged' | 'resolved';
  loading: boolean;
  error: string | null;
}
```

## Example Actions

```ts
export class LoadAlerts {
  static readonly type = '[Alerts] Load';
}

export class SelectAlert {
  static readonly type = '[Alerts] Select';

  constructor(public id: string) {}
}

export class ChangeStatusFilter {
  static readonly type = '[Alerts] Change Status Filter';

  constructor(
    public status: 'all' | 'new' | 'acknowledged' | 'resolved'
  ) {}
}

export class AcknowledgeAlert {
  static readonly type = '[Alerts] Acknowledge';

  constructor(public id: string) {}
}
```

## Example State Class

```ts
import { Injectable, inject } from '@angular/core';
import { Action, Selector, State, StateContext } from '@ngxs/store';
import { catchError, tap, throwError } from 'rxjs';

@State<AlertsStateModel>({
  name: 'alerts',
  defaults: {
    alerts: [],
    selectedAlertId: null,
    statusFilter: 'all',
    loading: false,
    error: null,
  },
})
@Injectable()
export class AlertsState {
  private alertsApi = inject(AlertsApiService);

  @Selector()
  static alerts(state: AlertsStateModel) {
    return state.alerts;
  }

  @Selector()
  static loading(state: AlertsStateModel) {
    return state.loading;
  }

  @Selector()
  static selectedAlertId(state: AlertsStateModel) {
    return state.selectedAlertId;
  }

  @Selector()
  static filteredAlerts(state: AlertsStateModel) {
    if (state.statusFilter === 'all') {
      return state.alerts;
    }

    return state.alerts.filter(
      (alert) => alert.status === state.statusFilter
    );
  }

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

  @Action(SelectAlert)
  selectAlert(
    ctx: StateContext<AlertsStateModel>,
    action: SelectAlert
  ) {
    ctx.patchState({ selectedAlertId: action.id });
  }

  @Action(ChangeStatusFilter)
  changeStatusFilter(
    ctx: StateContext<AlertsStateModel>,
    action: ChangeStatusFilter
  ) {
    ctx.patchState({ statusFilter: action.status });
  }
}
```

## What To Notice

- the state class owns feature state changes
- actions describe events
- selectors expose read models
- HTTP work still lives in a service
- the state class coordinates async work and state updates

This keeps the responsibilities clean.

## `patchState()` vs `setState()`

Use `patchState()` when you want to update only part of the state:

```ts
ctx.patchState({ loading: true });
```

Use `setState()` when you want to replace the whole state or compute it from scratch:

```ts
ctx.setState({
  alerts: [],
  selectedAlertId: null,
  statusFilter: 'all',
  loading: false,
  error: null,
});
```

Simple memory aid:

- `patchState` = partial update
- `setState` = full replacement

## How Components Use NGXS

Keep components simple:

```ts
import { Store } from '@ngxs/store';
import { Select } from '@ngxs/store';
import { Observable } from 'rxjs';

export class AlertsPageComponent {
  private store = inject(Store);

  @Select(AlertsState.filteredAlerts)
  alerts$!: Observable<AlertListItem[]>;

  @Select(AlertsState.loading)
  loading$!: Observable<boolean>;

  ngOnInit() {
    this.store.dispatch(new LoadAlerts());
  }

  onFilterChange(status: 'all' | 'new' | 'acknowledged' | 'resolved') {
    this.store.dispatch(new ChangeStatusFilter(status));
  }
}
```

The component should mostly:

- select state
- dispatch actions
- bind observables to the template

## React Comparison

This will probably feel like:

- Redux action dispatch
- reducers/selectors
- thunks or async middleware

But in Angular style:

- DI is built in
- state is a decorated class
- store usage fits naturally with observables

## Common Mistakes

- calling HTTP directly from components and bypassing state
- storing purely local UI noise in global state
- putting business mapping logic in the template
- letting state classes become giant god objects
- creating too many actions for tiny private component details

## Memory Hook

Remember this sentence:

> Actions describe what happened. State decides how data changes. Selectors describe what the UI needs.

## Interview Notes

Be ready to say:

- "I use NGXS when feature state must be shared or persisted across interactions."
- "I keep HTTP in services and let action handlers coordinate loading and state updates."
- "Selectors help keep components small and focused on the view."
- "I try to store durable feature state, not every temporary UI detail."

## Small Exercise

From memory, sketch:

1. one `LoadAlerts` action
2. one state model
3. one selector for filtered alerts
4. one async action handler that calls a service
