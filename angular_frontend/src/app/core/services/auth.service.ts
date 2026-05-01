import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, tap } from 'rxjs';

export interface User {
  id: number; email: string; first_name: string; last_name: string;
  full_name: string; role: string; role_label: string;
  delegation_id: number | null; delegation: string | null;
  unit_id: number | null; unit: string | null; is_active: boolean;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = '/api/auth';
  private userSubject = new BehaviorSubject<User | null>(null);
  user$ = this.userSubject.asObservable();

  constructor(private http: HttpClient, private router: Router) {
    const stored = localStorage.getItem('scout_user');
    if (stored) this.userSubject.next(JSON.parse(stored));
  }

  login(email: string, password: string): Observable<any> {
    return this.http.post<any>(`${this.api}/login`, { email, password }).pipe(
      tap(res => {
        localStorage.setItem('scout_token', res.access_token);
        localStorage.setItem('scout_user', JSON.stringify(res.user));
        this.userSubject.next(res.user);
      })
    );
  }

  logout() {
    this.http.post(`${this.api}/logout`, {}).subscribe();
    localStorage.removeItem('scout_token');
    localStorage.removeItem('scout_user');
    this.userSubject.next(null);
    this.router.navigate(['/login']);
  }

  get token(): string | null { return localStorage.getItem('scout_token'); }
  get currentUser(): User | null { return this.userSubject.value; }
  get isLoggedIn(): boolean { return !!this.token; }

  get role(): string { return this.currentUser?.role ?? ''; }

  redirectByRole() {
    const r = this.role;
    if (r === 'admin')       this.router.navigate(['/admin']);
    else if (r === 'chief')       this.router.navigate(['/chief']);
    else if (r === 'treasurer')   this.router.navigate(['/treasurer']);
    else if (r === 'unit_leader') this.router.navigate(['/unit']);
    else this.router.navigate(['/login']);
  }
}
