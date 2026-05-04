import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { Router } from '@angular/router';

export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  role_label: string;
  delegation_id: number | null;
  unit_id: number | null;
  full_name?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private apiUrl = 'http://localhost:5001/api';
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient, private router: Router) {
    const token = localStorage.getItem('token');
    if (token) {
      this.fetchMe().subscribe({ error: () => this.clearSession() });
    }
  }

  get currentUser(): User | null {
    return this.currentUserSubject.value;
  }

  get token(): string | null {
    return localStorage.getItem('token');
  }

  login(email: string, password: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/auth/login`, { email, password }).pipe(
      tap(res => {
        // Flask returns access_token
        const token = res.access_token || res.token;
        localStorage.setItem('token', token);
        // Normalise: Flask may use full_name instead of name
        const user = res.user;
        if (user && !user.name) user.name = user.full_name || user.email;
        this.currentUserSubject.next(user);
      })
    );
  }

  fetchMe(): Observable<User> {
    return this.http.get<any>(`${this.apiUrl}/auth/me`).pipe(
      tap(user => {
        if (user && !user.name) user.name = user.full_name || user.email;
        this.currentUserSubject.next(user);
      })
    );
  }

  logout() {
    this.http.post(`${this.apiUrl}/auth/logout`, {}).subscribe();
    this.clearSession();
  }

  private clearSession() {
    localStorage.removeItem('token');
    this.currentUserSubject.next(null);
    this.router.navigate(['/login']);
  }

  redirectByRole() {
    const role = this.currentUser?.role;
    if (role === 'admin') this.router.navigate(['/admin']);
    else if (role === 'chief') this.router.navigate(['/chief']);
    else if (role === 'treasurer') this.router.navigate(['/treasurer']);
    else if (role === 'unit_leader') this.router.navigate(['/unit']);
    else this.router.navigate(['/login']);
  }

  isAuthenticated(): boolean {
    return !!this.token && !!this.currentUser;
  }
}
