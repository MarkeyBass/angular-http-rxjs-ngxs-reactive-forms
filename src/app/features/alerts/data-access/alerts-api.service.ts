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

  /** Persists acknowledgement on json-server (`PATCH /alerts/:id`). `note` is reserved for a real API audit trail. */
  acknowledgeAlert(id: string, _note: string): Observable<void> {
    return this.http
      .patch<AlertDto>(`${this.baseUrl}/${id}`, { status: 'acknowledged' })
      .pipe(map(() => undefined));
  }
}
