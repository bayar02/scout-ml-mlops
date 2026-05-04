import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, User } from '../../../core/services/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <nav class="bg-green-800 text-white shadow-lg">
      <div class="max-w-7xl mx-auto px-4 flex items-center justify-between h-16">
        <div class="flex items-center gap-2">
          <span class="text-2xl">⚜️</span>
          <span class="font-bold text-xl tracking-wide">ScoutVision</span>
        </div>
        <div class="flex items-center gap-6">
          <a *ngIf="user?.role === 'admin'"
             routerLink="/admin" routerLinkActive="bg-green-600"
             class="px-3 py-1 rounded hover:bg-green-700 transition">
            👥 Users
          </a>
          <a *ngIf="isChief"
             routerLink="/chief" routerLinkActive="bg-green-600"
             class="px-3 py-1 rounded hover:bg-green-700 transition">
            📊 Chief Dashboard
          </a>
          <a *ngIf="isTreasurer"
             routerLink="/treasurer" routerLinkActive="bg-green-600"
             class="px-3 py-1 rounded hover:bg-green-700 transition">
            💰 Treasurer
          </a>
          <a *ngIf="isUnitLeader"
             routerLink="/unit" routerLinkActive="bg-green-600"
             class="px-3 py-1 rounded hover:bg-green-700 transition">
            🏕️ My Unit
          </a>
          <div class="flex items-center gap-3 border-l border-green-600 pl-4">
            <div>
              <div class="text-sm font-medium">{{ user?.name }}</div>
              <div class="text-xs text-green-300">{{ user?.role_label }}</div>
            </div>
            <button (click)="logout()"
                    class="bg-red-600 hover:bg-red-700 text-white text-sm px-3 py-1 rounded transition">
              Logout
            </button>
          </div>
        </div>
      </div>
    </nav>
  `
})
export class NavbarComponent implements OnInit {
  user: User | null = null;

  constructor(private auth: AuthService) {}

  ngOnInit() {
    this.auth.currentUser$.subscribe(u => this.user = u);
  }

  get isChief() {
    return ['admin', 'chief'].includes(this.user?.role ?? '');
  }
  get isTreasurer() {
    return ['admin', 'treasurer'].includes(this.user?.role ?? '');
  }
  get isUnitLeader() {
    return ['admin', 'chief', 'unit_leader'].includes(this.user?.role ?? '');
  }

  logout() {
    this.auth.logout();
  }
}
