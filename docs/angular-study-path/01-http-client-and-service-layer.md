# HttpClient And Service Layer

## Goal

Learn the clean Angular shape for API access:

`component -> service/facade -> HttpClient -> REST API`

## Why This Matters

If you put raw HTTP calls in components, the UI becomes hard to test, hard to reuse, and hard to move into state management later.

The service layer gives you:

- one place for API URLs
- one place for mapping DTOs
- easier testing
- easier integration with `NGXS`

## Best Practice Shape

Angular's current guidance is to provide HTTP through DI with `provideHttpClient()`.

```ts
import { ApplicationConfig } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withInterceptors([authInterceptor, traceInterceptor])
    ),
  ],
};
```

Important idea:

- app config sets up the HTTP system
- services use `HttpClient`
- components do not know transport details

## Example Domain Model

```ts
export interface AlertDto {
  id: string;
  patientName: string;
  severity: 'low' | 'medium' | 'high';
  status: 'new' | 'acknowledged' | 'resolved';
  createdAtUtc: string;
  summary: string;
}

export interface AlertListItem {
  id: string;
  patientName: string;
  severity: 'low' | 'medium' | 'high';
  status: 'new' | 'acknowledged' | 'resolved';
  createdAtLabel: string;
  summary: string;
}
```

## Minimal Service Example

```ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AlertsApiService {
  private http = inject(HttpClient);
  private baseUrl = '/api/alerts';

  getAlerts(): Observable<AlertListItem[]> {
    return this.http.get<AlertDto[]>(this.baseUrl).pipe(
      map((alerts) =>
        alerts.map((alert) => ({
          id: alert.id,
          patientName: alert.patientName,
          severity: alert.severity,
          status: alert.status,
          createdAtLabel: new Date(alert.createdAtUtc).toLocaleString(),
          summary: alert.summary,
        }))
      )
    );
  }

  acknowledgeAlert(id: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${id}/acknowledge`, {});
  }
}
```

## Why This Example Is Good

- `HttpClient` stays inside the service
- DTOs are separate from UI models
- mapping happens once, in one place
- the return type is strongly typed

This is much easier to plug into `NGXS` later.

## React Comparison

In React, people often write fetch logic inside:

- `useEffect`
- custom hooks
- query libraries

In Angular, a common first step is simpler:

- put transport code in a service
- inject the service where needed
- let components focus on display and events

Think of an Angular service as a reusable data access object with DI built in.

## Interceptors

Interceptors are for cross-cutting concerns, not feature logic.

Good uses:

- auth header
- correlation or trace ID
- global logging
- common error transformation

Bad uses:

- feature-specific data mapping
- local component decisions
- form validation logic

Minimal interceptor example:

```ts
import { HttpInterceptorFn } from '@angular/common/http';

export const traceInterceptor: HttpInterceptorFn = (req, next) => {
  const tracedReq = req.clone({
    setHeaders: {
      'X-Trace-Id': crypto.randomUUID(),
    },
  });

  return next(tracedReq);
};
```

## Keep Components Lean

Good:

```ts
alerts$ = this.alertsApi.getAlerts();
```

Avoid:

```ts
this.http.get('/api/alerts').pipe(
  map(...),
  catchError(...),
  switchMap(...)
);
```

If a component starts knowing URLs, headers, DTO shapes, or backend quirks, it is already doing too much.

## Common Mistakes

- calling `HttpClient` directly from a component
- using `any` for API responses
- mixing DTO mapping with template logic
- putting every possible concern in an interceptor
- returning untyped `Observable<object>`

## Memory Hook

Remember this phrase:

> Services know the API. Components know the screen.

## Interview Notes

Be ready to say:

- "I configure `HttpClient` once at the app level with `provideHttpClient()`."
- "I keep API access in services and return typed observables."
- "I map transport DTOs into view models before the UI consumes them."
- "I use interceptors only for cross-cutting concerns."

## Small Exercise

Write down, without looking:

1. What belongs in an interceptor?
2. What belongs in a service?
3. Why is DTO-to-view-model mapping useful?
