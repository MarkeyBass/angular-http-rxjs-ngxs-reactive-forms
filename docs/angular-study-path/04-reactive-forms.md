# Reactive Forms

## Goal

Use `Reactive Forms` to model user input in a predictable, testable way.

For this tutorial, use forms for:

- alert filtering
- alert acknowledgement or edit flows

## Why This Matters

Reactive Forms are a core Angular skill because they give you:

- explicit form structure
- strong typing
- validation in the component class
- observable streams like `valueChanges`

This fits very well with `RxJS` and `NGXS`.

## Core Idea

In a reactive form, the source of truth lives in the component class, not only in the template.

That means you define a `FormGroup` and `FormControl`s in code, then bind them into the template.

## Filter Form Example

```ts
import { FormControl, FormGroup } from '@angular/forms';

type AlertStatusFilter = 'all' | 'new' | 'acknowledged' | 'resolved';

export class AlertsFiltersComponent {
  readonly filterForm = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    status: new FormControl<AlertStatusFilter>('all', { nonNullable: true }),
  });
}
```

## Template Example

```html
<form [formGroup]="filterForm">
  <label for="search">Search</label>
  <input id="search" type="text" formControlName="search" />

  <label for="status">Status</label>
  <select id="status" formControlName="status">
    <option value="all">All</option>
    <option value="new">New</option>
    <option value="acknowledged">Acknowledged</option>
    <option value="resolved">Resolved</option>
  </select>
</form>
```

## Why This Is Better Than Hand-Written Input State

- the form shape is explicit
- validation is centralized
- you get control state like `dirty`, `touched`, and `invalid`
- you get observable streams for free

## Value Streams

Reactive Forms become especially powerful when combined with RxJS.

```ts
readonly filters$ = this.filterForm.valueChanges.pipe(
  startWith(this.filterForm.getRawValue()),
  debounceTime(300),
  map((value) => ({
    search: value.search ?? '',
    status: value.status ?? 'all',
  }))
);
```

This is a very Angular-style pattern:

`form -> valueChanges -> operators -> store dispatch or API query`

## Validation Example

```ts
import { FormControl, FormGroup, Validators } from '@angular/forms';

export class AcknowledgeAlertComponent {
  readonly acknowledgeForm = new FormGroup({
    note: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(10)],
    }),
  });

  submit() {
    if (this.acknowledgeForm.invalid) {
      this.acknowledgeForm.markAllAsTouched();
      return;
    }

    const value = this.acknowledgeForm.getRawValue();
    console.log(value.note);
  }
}
```

## Validation Messages In The Template

Angular guidance is to show errors after user interaction, usually when a control is `dirty` or `touched`.

```html
<textarea formControlName="note"></textarea>

@if (
  acknowledgeForm.controls.note.invalid &&
  (acknowledgeForm.controls.note.dirty || acknowledgeForm.controls.note.touched)
) {
  <div>
    @if (acknowledgeForm.controls.note.hasError('required')) {
      <p>Note is required.</p>
    }

    @if (acknowledgeForm.controls.note.hasError('minlength')) {
      <p>Note must be at least 10 characters.</p>
    }
  </div>
}
```

This keeps the UX cleaner than showing red errors immediately.

## Cross-Field Validation

When validation depends on more than one control, attach a validator to the `FormGroup`.

Example idea:

- if status is `resolved`, resolution note must not be empty

```ts
export const resolutionValidator: ValidatorFn = (
  control: AbstractControl
): ValidationErrors | null => {
  const status = control.get('status');
  const note = control.get('resolutionNote');

  return status?.value === 'resolved' && !note?.value
    ? { resolutionNoteRequired: true }
    : null;
};
```

## Async Validation

Async validators are useful when validation requires an API call.

Example idea:

- checking whether an alert code already exists

Important points:

- Angular runs async validators only after sync validators pass
- async validators should complete
- `updateOn: 'blur'` is often a good idea to avoid firing on every keystroke

## Dynamic Validators

Reactive Forms can change validation rules at runtime.

```ts
onStatusChange(status: AlertStatusFilter) {
  const noteControl = this.form.controls.resolutionNote;

  if (status === 'resolved') {
    noteControl.addValidators([Validators.required]);
  } else {
    noteControl.clearValidators();
  }

  noteControl.updateValueAndValidity();
}
```

This is useful in real forms where one field depends on another.

## How Forms Connect To NGXS

A simple pattern is:

1. form emits values
2. component dispatches filter action
3. `NGXS` updates state
4. selectors expose the filtered result

Example:

```ts
this.filterForm.valueChanges.pipe(
  startWith(this.filterForm.getRawValue()),
  debounceTime(300),
  takeUntilDestroyed()
).subscribe((value) => {
  this.store.dispatch(new ChangeStatusFilter(value.status ?? 'all'));
});
```

If the form is only local UI state, you can also keep it local and avoid dispatching every field into global state.

## React Comparison

In React, you might write:

- one `useState` per field
- one reducer for bigger forms
- a form library for validation

In Angular, Reactive Forms already provide:

- field state
- form grouping
- validation hooks
- change streams

## Common Mistakes

- storing every form field in global state too early
- skipping types and using loosely shaped form values
- showing validation messages before user interaction
- forgetting `updateValueAndValidity()` after changing validators
- mixing complex validation logic directly into the template

## Small Note On Signals

Angular `21` also has signal-based forms, but they are still not the right focus for this study path. For interview prep here, master classic `Reactive Forms` first.

## Memory Hook

Remember:

> Reactive Forms make user input part of your application model, not just part of your HTML.

## Interview Notes

Be ready to say:

- "Reactive Forms keep the form model in the component class."
- "I use validators in code and display errors after `dirty` or `touched`."
- "I use `valueChanges` with RxJS to connect forms to search, filtering, and store updates."
- "I use group-level validators when fields depend on each other."

## Small Exercise

Sketch a form with:

1. a `status` select
2. a `note` textarea
3. validation that requires `note` only when `status` is `resolved`
