import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { DashboardSummaryResponse } from '../models/dashboard.model';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = 'http://localhost:3000/api/dashboard/summary';

  getSummary() {
    return this.http.get<DashboardSummaryResponse>(this.endpoint);
  }
}
