import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private base = 'http://localhost:5001/api';

  constructor(private http: HttpClient) {}

  // ── Dashboards ─────────────────────────────────────────────────────────────
  getChiefDashboard(): Observable<any> {
    return this.http.get(`${this.base}/dashboard/chief`);
  }
  getTreasurerDashboard(): Observable<any> {
    return this.http.get(`${this.base}/dashboard/treasurer`);
  }
  getUnitDashboard(unitId?: number): Observable<any> {
    const params = unitId ? `?unit_id=${unitId}` : '';
    return this.http.get(`${this.base}/dashboard/unit${params}`);
  }

  // ── Reference data ─────────────────────────────────────────────────────────
  getUsers(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/admin/users`);
  }
  createUser(data: any): Observable<any> {
    return this.http.post(`${this.base}/admin/users`, data);
  }
  updateUser(id: number, data: any): Observable<any> {
    return this.http.put(`${this.base}/admin/users/${id}`, data);
  }
  deleteUser(id: number): Observable<any> {
    return this.http.delete(`${this.base}/admin/users/${id}`);
  }
  getDelegations(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/delegations`);
  }
  getUnits(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/units`);
  }
  getAccommodationSites(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/accommodation-sites`);
  }

  // ── Activities ─────────────────────────────────────────────────────────────
  getActivities(page = 1, perPage = 50, unitId?: number, year?: number): Observable<any> {
    let params = new HttpParams()
      .set('page', page).set('per_page', perPage);
    if (unitId) params = params.set('unit_id', unitId);
    if (year)   params = params.set('year', year);
    return this.http.get(`${this.base}/activities`, { params });
  }
  addActivity(data: any): Observable<any> {
    return this.http.post(`${this.base}/activities`, data);
  }
  updateActivity(id: number, data: any): Observable<any> {
    return this.http.put(`${this.base}/activities/${id}`, data);
  }
  deleteActivity(id: number): Observable<any> {
    return this.http.delete(`${this.base}/activities/${id}`);
  }

  // ── Accommodations ─────────────────────────────────────────────────────────
  getAccommodations(page = 1, perPage = 50): Observable<any> {
    const params = new HttpParams().set('page', page).set('per_page', perPage);
    return this.http.get(`${this.base}/accommodations`, { params });
  }
  addAccommodation(data: any): Observable<any> {
    return this.http.post(`${this.base}/accommodations`, data);
  }

  // ── Projects ───────────────────────────────────────────────────────────────
  getProjects(page = 1, perPage = 50): Observable<any> {
    const params = new HttpParams().set('page', page).set('per_page', perPage);
    return this.http.get(`${this.base}/projects`, { params });
  }
  addProject(data: any): Observable<any> {
    return this.http.post(`${this.base}/projects`, data);
  }
  updateProject(id: number, data: any): Observable<any> {
    return this.http.put(`${this.base}/projects/${id}`, data);
  }

  // ── Budgets ────────────────────────────────────────────────────────────────
  getBudgets(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/budgets`);
  }
  addBudget(data: any): Observable<any> {
    return this.http.post(`${this.base}/budgets`, data);
  }

  // ── CO2 ────────────────────────────────────────────────────────────────────
  getCO2Records(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/co2`);
  }
  addCO2Record(data: any): Observable<any> {
    return this.http.post(`${this.base}/co2`, data);
  }

  // ── Training Logs ──────────────────────────────────────────────────────────
  getTrainingLogs(model?: string): Observable<any[]> {
    const params = model ? `?model=${model}` : '';
    return this.http.get<any[]>(`${this.base}/training-logs${params}`);
  }
  getTrainingSummary(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/training-logs/summary`);
  }
  triggerRetrain(): Observable<any> {
    return this.http.post(`${this.base}/retrain`, {});
  }

  // ── Predictions ────────────────────────────────────────────────────────────
  predictCampCost(data: any): Observable<any> {
    return this.http.post(`${this.base}/predict/camp-cost`, data);
  }
  predictAdherents(data: any): Observable<any> {
    return this.http.post(`${this.base}/predict/adherents`, data);
  }
  predictCO2(data: any): Observable<any> {
    return this.http.post(`${this.base}/predict/co2`, data);
  }
  predictPerformance(data: any): Observable<any> {
    return this.http.post(`${this.base}/predict/performance`, data);
  }
  predictForecast(data: any): Observable<any> {
    return this.http.post(`${this.base}/predict/forecast`, data);
  }

  // ── Monitoring ─────────────────────────────────────────────────────────────
  getAlerts(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/alerts`);
  }
  resolveAlert(id: number): Observable<any> {
    return this.http.put(`${this.base}/alerts/${id}/resolve`, {});
  }
  getDriftStatus(): Observable<any> {
    return this.http.post(`${this.base}/monitoring/drift-check`, {});
  }
  getMetrics(): Observable<any> {
    return this.http.get(`${this.base}/monitoring/stats`);
  }

  // ── Power BI ────────────────────────────────────────────────────────────────
  openPowerBI(): Observable<any> {
    return this.http.post(`${this.base}/powerbi/open`, {});
  }
  getPowerBIInfo(): Observable<any> {
    return this.http.get(`${this.base}/powerbi/info`);
  }
}
