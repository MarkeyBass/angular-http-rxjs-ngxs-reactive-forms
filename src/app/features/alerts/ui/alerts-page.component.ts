import { AsyncPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
} from '@angular/core';
import { Store } from '@ngxs/store';
import { Observable } from 'rxjs';
import { AlertListItem } from '../models/alert.model';
import { LoadAlerts } from '../state/alerts.actions';
import { AlertsState } from '../state/alerts.state';

@Component({
  selector: 'app-alerts-page',
  imports: [AsyncPipe],
  templateUrl: './alerts-page.component.html',
  styleUrl: './alerts-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertsPageComponent implements OnInit {
  private store = inject(Store);

  readonly alerts$: Observable<AlertListItem[]> = this.store.select(
    AlertsState.alerts
  );
  readonly loading$: Observable<boolean> = this.store.select(
    AlertsState.loading
  );
  readonly error$: Observable<string | null> = this.store.select(
    AlertsState.error
  );

  ngOnInit(): void {
    console.log('AlertsPageComponent ngOnInit');
    this.store.dispatch(new LoadAlerts());
  }
}
