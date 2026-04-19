import { AsyncPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AlertsApiService } from '../data-access/alerts-api.service';

@Component({
  selector: 'app-alerts-page',
  imports: [AsyncPipe],
  templateUrl: './alerts-page.component.html',
  styleUrl: './alerts-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertsPageComponent {
  private alertsApi = inject(AlertsApiService);
  alerts$ = this.alertsApi.getAlerts();
}
