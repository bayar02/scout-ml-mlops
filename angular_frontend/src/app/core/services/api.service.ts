import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}

  // ── Dashboards ──────────────────────────────────────────────────────────
  getChiefDashboard():     Observable<any> { return this.http.get('/api/dashboard/chief'); }
  getTreasurerDashboard(): Observable<any> { return this.http.get('/api/dashboard/treasurer'); }
  getUnitDashboard(uid?: number): Observable<any> {
    const params = uid ? `?unit_id=${uid}` : '';
    return this.http.get(`/api/dashboard/unit${params}`);
  }

  // ── Admin ────────────────────────────────────────────────────────────────
  getUsers():             Observable<any[]> { return this.http.get<any[]>('/api/admin/users'); }
  createUser(data: any):  Observable<any>   { return this.http.post('/api/admin/users', data); }
  updateUser(id: number, data: any): Observable<any> { return this.http.put(`/api/admin/users/${id}`, data); }
  deleteUser(id: number): Observable<any>   { return this.http.delete(`/api/admin/users/${id}`); }

  // ── Reference ────────────────────────────────────────────────────────────
  getDelegations(): Observable<any[]> { return this.http.get<any[]>('/api/delegations'); }
  getUnits():       Observable<any[]> { return this.http.get<any[]>('/api/units'); }

  // ── Data ─────────────────────────────────────────────────────────────────
  getActivities():     Observable<any[]> { return this.http.get<any[]>('/api/activities'); }
  getAccommodations(): Observable<any[]> { return this.http.get<any[]>('/api/accommodations'); }

  // ── Predictions ──────────────────────────────────────────────────────────
  predictCampCost(data: any):   Observable<any> { return this.http.post('/api/predict/camp-cost', data); }
  predictAdherents(data: any):  Observable<any> { return this.http.post('/api/predict/adherents', data); }
  predictCO2(data: any):        Observable<any> { return this.http.post('/api/predict/co2', data); }
  predictPerformance(data: any):Observable<any> { return this.http.post('/api/predict/performance', data); }
  predictForecast(data: any):   Observable<any> { return this.http.post('/api/predict/forecast', data); }

  // ── Alerts ───────────────────────────────────────────────────────────────
  getAlerts(resolved = false): Observable<any[]> {
    return this.http.get<any[]>(`/api/alerts?resolved=${resolved}`);
  }
  resolveAlert(id: number): Observable<any> { return this.http.put(`/api/alerts/${id}/resolve`, {}); }

  // ── Monitoring ───────────────────────────────────────────────────────────
  getMonitoringStats(): Observable<any> { return this.http.get('/api/monitoring/stats'); }
}
