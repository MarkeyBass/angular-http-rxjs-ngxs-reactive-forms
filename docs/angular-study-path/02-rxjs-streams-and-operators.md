# RxJS Streams And Operators

## Goal

Learn RxJS as Angular actually uses it:

- API results are observables
- forms emit value streams
- store actions often return observables
- templates consume observables with `async`

## Why This Matters

RxJS is one of the biggest Angular interview topics because it shapes:

- async data loading
- search flows
- cancellation
- composition of multiple data sources

You do **not** need every RxJS operator.

You do need a small set that you can explain clearly.

## The Core Operator Set

Focus on these first:

- `map`
- `switchMap`
- `combineLatest`
- `debounceTime`
- `distinctUntilChanged`
- `catchError`
- `shareReplay`
- `takeUntilDestroyed()`

## Angular Default Habit

Prefer pushing observables to the template and using `async` pipe.

```ts
alerts$ = this.alertsApi.getAlerts();
```

```html
@if (alerts$ | async; as alerts) {
  <ul>
    @for (alert of alerts; track alert.id) {
      <li>{{ alert.patientName }} - {{ alert.status }}</li>
    }
  </ul>
}
```

This is cleaner than manual subscribe/unsubscribe in many UI cases.

## `map`

Use `map` when one emitted value becomes another emitted value.

```ts
alerts$ = this.alertsApi.getAlerts().pipe(
  map((alerts) => alerts.filter((alert) => alert.status !== 'resolved'))
);
```

Think: "same stream timing, different value shape."

## `switchMap`

Use `switchMap` when a new input should cancel the previous request.

That makes it perfect for search.

```ts
searchResults$ = this.searchText$.pipe(
  debounceTime(300),
  distinctUntilChanged(),
  switchMap((term) => this.alertsApi.searchAlerts(term))
);
```

Think: "latest request wins."

## `combineLatest`

Use `combineLatest` when the UI depends on multiple streams.

```ts
vm$ = combineLatest([
  this.alertsApi.getAlerts(),
  this.filters$,
]).pipe(
  map(([alerts, filters]) =>
    alerts.filter((alert) =>
      filters.status === 'all' ? true : alert.status === filters.status
    )
  )
);
```

Think: "recompute when either side changes."

## `debounceTime` And `distinctUntilChanged`

These usually appear together for inputs.

```ts
searchText$ = this.form.controls.search.valueChanges.pipe(
  debounceTime(300),
  distinctUntilChanged()
);
```

Why:

- `debounceTime` avoids firing on every keystroke
- `distinctUntilChanged` avoids repeating the same value

## `catchError`

Use `catchError` close to the place where you can recover meaningfully.

```ts
alerts$ = this.alertsApi.getAlerts().pipe(
  catchError(() => of([]))
);
```

Do not hide errors blindly everywhere. A fallback should make sense.

## `shareReplay`

Use `shareReplay(1)` when:

- you have one expensive observable
- multiple consumers need the same latest result
- you do not want repeated HTTP calls from repeated subscriptions

```ts
alerts$ = this.alertsApi.getAlerts().pipe(
  shareReplay(1)
);
```

Be careful: if you do not understand caching lifetime, do not add `shareReplay` by reflex.

## Manual Subscription And Cleanup

Prefer `async` pipe first.

When you must subscribe manually, Angular guidance is to use `takeUntilDestroyed()`.

```ts
import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-alert-list',
  template: '',
})
export class AlertListComponent {
  private alertsApi = inject(AlertsApiService);

  constructor() {
    this.alertsApi.getAlerts()
      .pipe(takeUntilDestroyed())
      .subscribe((alerts) => {
        console.log(alerts);
      });
  }
}
```

Use this when you must trigger imperative work, not just to render data.

## A Clean Angular Search Flow

```ts
readonly searchControl = new FormControl('', { nonNullable: true });

readonly alerts$ = this.searchControl.valueChanges.pipe(
  startWith(this.searchControl.value),
  debounceTime(300),
  distinctUntilChanged(),
  switchMap((term) => this.alertsApi.searchAlerts(term)),
  catchError(() => of([])),
  shareReplay(1)
);
```

This example is memorable because it shows the common Angular pattern:

`form control -> valueChanges -> operators -> API call -> template async pipe`

## React Comparison

A React version often spreads across:

- `useState`
- `useEffect`
- debounce helpers
- abort logic

Angular often feels more linear:

- create one observable pipeline
- bind it to the template
- let the stream describe the flow

## Common Mistakes

- nesting subscribes instead of composing with operators
- using manual subscribe for everything
- forgetting cancellation in search scenarios
- putting error handling in the wrong layer
- adding `shareReplay` without understanding why

## Small Optional Note On Signals

Modern Angular can bridge observables into signals with `toSignal()`.

That is useful to know exists, but it is **not** the main pattern for this study path. For your interview prep, prioritize observable-based Angular first.

## Memory Hooks

- `map` = reshape value
- `switchMap` = latest request wins
- `combineLatest` = react to many sources
- `debounceTime` = wait a bit
- `distinctUntilChanged` = ignore duplicates
- `catchError` = recover or fallback
- `shareReplay(1)` = reuse latest result

## Interview Notes

Be ready to say:

- "I prefer the `async` pipe for rendering observables."
- "I use `switchMap` for search and other cancelable request flows."
- "I use `takeUntilDestroyed()` when manual subscription is necessary."
- "I try to model async behavior as one readable pipeline."

## Small Exercise

Explain out loud:

1. Why is `switchMap` usually better than `map` for search requests?
2. When should you use `async` pipe instead of `subscribe()`?
3. Why can `shareReplay(1)` be helpful with HTTP streams?
