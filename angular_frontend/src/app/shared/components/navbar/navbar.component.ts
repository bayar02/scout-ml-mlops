import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService, User } from '../../../core/services/auth.service';
import { Subscription, interval } from 'rxjs';
import { switchMap, startWith } from 'rxjs/operators';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <nav class="fixed top-0 left-0 h-full w-64 flex flex-col overflow-y-auto z-50"
         style="background-color: #166534;">

      <!-- Logo Area -->
      <div class="px-5 pt-6 pb-4 border-b border-green-700">
        <div class="flex items-center gap-3">
          <span class="text-4xl">⚜️</span>
          <div>
            <div class="font-bold text-white text-xl leading-tight tracking-wide">ScoutVision</div>
            <div class="text-green-300 text-xs font-medium">v2.0</div>
          </div>
        </div>
      </div>

      <!-- User Profile Block -->
      <div class="px-5 py-4 border-b border-green-700">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-full bg-green-400 flex items-center justify-center text-green-900 font-bold text-lg flex-shrink-0">
            {{ userInitials }}
          </div>
          <div class="min-w-0">
            <div class="text-white font-semibold text-sm truncate">{{ user?.name || user?.full_name || '—' }}</div>
            <div class="text-green-300 text-xs">{{ roleLabelFr }}</div>
          </div>
        </div>
      </div>

      <!-- Navigation -->
      <div class="flex-1 px-3 py-4 space-y-1">

        <!-- Common links -->
        <a routerLink="/welcome" routerLinkActive="bg-green-600"
           class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-white text-sm font-medium hover:bg-green-700 transition cursor-pointer">
          <span class="text-lg">🏠</span>
          <span>Accueil</span>
        </a>

        <a routerLink="/predictions" routerLinkActive="bg-green-600"
           class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-white text-sm font-medium hover:bg-green-700 transition cursor-pointer">
          <span class="text-lg">🤖</span>
          <span>Prédictions IA</span>
        </a>

        <a routerLink="/reports" routerLinkActive="bg-green-600"
           class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-white text-sm font-medium hover:bg-green-700 transition cursor-pointer">
          <span class="text-lg">📊</span>
          <span>Rapports Power BI</span>
        </a>

        <!-- Role separator -->
        <div class="pt-3 pb-1">
          <div class="text-green-400 text-xs font-bold uppercase tracking-widest px-3">Vue par rôle</div>
        </div>

        <a *ngIf="isChief"
           routerLink="/chief" routerLinkActive="bg-green-600"
           class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-white text-sm font-medium hover:bg-green-700 transition cursor-pointer">
          <span class="text-lg">🗺️</span>
          <span>Vue Globale</span>
        </a>

        <a *ngIf="isTreasurer"
           routerLink="/treasurer" routerLinkActive="bg-green-600"
           class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-white text-sm font-medium hover:bg-green-700 transition cursor-pointer">
          <span class="text-lg">💰</span>
          <span>Trésorerie</span>
        </a>

        <a *ngIf="isUnitLeader"
           routerLink="/unit" routerLinkActive="bg-green-600"
           class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-white text-sm font-medium hover:bg-green-700 transition cursor-pointer">
          <span class="text-lg">🏕️</span>
          <span>Mon Unité</span>
        </a>

        <!-- Admin separator -->
        <div *ngIf="isAdmin" class="pt-3 pb-1">
          <div class="text-green-400 text-xs font-bold uppercase tracking-widest px-3">Administration</div>
        </div>

        <a *ngIf="isAdmin"
           routerLink="/admin" routerLinkActive="bg-green-600"
           class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-white text-sm font-medium hover:bg-green-700 transition cursor-pointer">
          <span class="text-lg">⚙️</span>
          <span>Gestion</span>
        </a>
      </div>

      <!-- Alert block -->
      <div class="px-3 pb-2" *ngIf="unresolvedCount > 0">
        <a routerLink="/admin"
           class="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-red-700 hover:bg-red-600 text-white text-sm font-medium transition cursor-pointer">
          <span class="text-lg">🔴</span>
          <span class="flex-1">Alertes</span>
          <span class="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">{{ unresolvedCount }}</span>
        </a>
      </div>

      <!-- Logout -->
      <div class="px-3 pb-6 pt-2 border-t border-green-700">
        <button (click)="logout()"
                class="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-white text-sm font-medium bg-red-700 hover:bg-red-600 transition">
          <span class="text-lg">🚪</span>
          <span>Déconnexion</span>
        </button>
      </div>
    </nav>
  `
})
export class NavbarComponent implements OnInit, OnDestroy {
  user: User | null = null;
  unresolvedCount = 0;
  private subs: Subscription[] = [];

  constructor(private auth: AuthService, private http: HttpClient) {}

  ngOnInit() {
    this.subs.push(
      this.auth.currentUser$.subscribe(u => this.user = u)
    );
    // Poll alerts every 15 seconds
    this.subs.push(
      interval(15000).pipe(
        startWith(0),
        switchMap(() => this.http.get<any[]>('http://localhost:5001/api/alerts'))
      ).subscribe({
        next: alerts => {
          this.unresolvedCount = alerts.filter(a => !a.resolved).length;
        },
        error: () => {}
      })
    );
  }

  ngOnDestroy() {
    this.subs.forEach(s => s.unsubscribe());
  }

  get userInitials(): string {
    const name = this.user?.name || this.user?.full_name || '';
    if (!name) return '?';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name[0].toUpperCase();
  }

  get roleLabelFr(): string {
    const role = this.user?.role;
    if (role === 'admin') return 'Administrateur';
    if (role === 'chief') return 'Chef de Groupe';
    if (role === 'treasurer') return 'Trésorier';
    if (role === 'unit_leader') return "Chef d'Unité";
    return this.user?.role_label || '';
  }

  get isAdmin(): boolean {
    return this.user?.role === 'admin';
  }

  get isChief(): boolean {
    return ['admin', 'chief'].includes(this.user?.role ?? '');
  }

  get isTreasurer(): boolean {
    return ['admin', 'treasurer'].includes(this.user?.role ?? '');
  }

  get isUnitLeader(): boolean {
    return ['admin', 'chief', 'unit_leader'].includes(this.user?.role ?? '');
  }

  logout() {
    this.auth.logout();
  }
}
