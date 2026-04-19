import { AsyncPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Store } from '@ngxs/store';
import { debounceTime, Observable, startWith } from 'rxjs';
import { AlertListItem } from '../models/alert.model';
import {
  AcknowledgeAlert,
  ChangeSearchText,
  ChangeStatusFilter,
  LoadAlerts,
  SelectAlert,
} from '../state/alerts.actions';
import { AlertsState } from '../state/alerts.state';

@Component({
  selector: 'app-alerts-page',
  imports: [AsyncPipe, ReactiveFormsModule],
  templateUrl: './alerts-page.component.html',
  styleUrl: './alerts-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertsPageComponent implements OnInit {
  private store = inject(Store);
  private destroyRef = inject(DestroyRef);

  readonly filterForm = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    status: new FormControl<'all' | 'new' | 'acknowledged' | 'resolved'>(
      'all',
      { nonNullable: true }
    ),
  });

  readonly acknowledgeForm = new FormGroup({
    note: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  readonly filteredAlerts$: Observable<AlertListItem[]> = this.store.select(
    AlertsState.filteredAlerts
  );
  readonly loading$: Observable<boolean> = this.store.select(
    AlertsState.loading
  );
  readonly error$: Observable<string | null> = this.store.select(
    AlertsState.error
  );
  readonly selectedAlertId$: Observable<string | null> = this.store.select(
    AlertsState.selectedAlertId
  );
  readonly selectedAlert$: Observable<AlertListItem | null> = this.store.select(
    AlertsState.selectedAlert
  );

  constructor() {
    this.filterForm.valueChanges
      .pipe(
        startWith(this.filterForm.getRawValue()),
        debounceTime(300),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((value) => {
        this.store.dispatch(
          new ChangeStatusFilter(value.status ?? 'all')
        );
        this.store.dispatch(new ChangeSearchText(value.search ?? ''));
      });
  }

  ngOnInit(): void {
    this.store.dispatch(new LoadAlerts());
  }

  selectAlert(alertId: string): void {
    this.store.dispatch(new SelectAlert(alertId));
  }

  clearSelection(): void {
    this.store.dispatch(new SelectAlert(null));
    this.acknowledgeForm.reset();
  }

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
}
