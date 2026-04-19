import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { AlertDto, AlertListItem } from '../models/alert.model';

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
}
