import { AsyncPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Store } from '@ngxs/store';
import { debounceTime, Observable, startWith } from 'rxjs';
import { AlertListItem } from '../models/alert.model';
import {
  ChangeSearchText,
  ChangeStatusFilter,
  LoadAlerts,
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

  readonly filteredAlerts$: Observable<AlertListItem[]> = this.store.select(
    AlertsState.filteredAlerts
  );
  readonly loading$: Observable<boolean> = this.store.select(
    AlertsState.loading
  );
  readonly error$: Observable<string | null> = this.store.select(
    AlertsState.error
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
}
