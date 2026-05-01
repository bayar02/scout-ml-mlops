import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <nav class="bg-green-800 text-white px-6 py-3 flex items-center justify-between shadow-md">
      <div class="flex items-center gap-3">
        <span class="text-xl">{{ icon }}</span>
        <div>
          <h1 class="font-semibold text-sm leading-tight">{{ title }}</h1>
          <p class="text-green-300 text-xs">Scout Tunisia ML Platform</p>
        </div>
      </div>
      <div class="flex items-center gap-4">
        <!-- Nav links by role -->
        <a *ngIf="auth.role === 'admin'" routerLink="/admin"
          class="text-green-200 hover:text-white text-sm">Users</a>
        <a *ngIf="auth.role === 'admin'" routerLink="/chief"
          class="text-green-200 hover:text-white text-sm">Chief View</a>
        <a *ngIf="auth.role === 'admin'" routerLink="/treasurer"
          class="text-green-200 hover:text-white text-sm">Treasurer View</a>
        <a *ngIf="auth.role === 'admin'" routerLink="/unit"
          class="text-green-200 hover:text-white text-sm">Unit View</a>

        <div class="text-right">
          <p class="text-sm font-medium">{{ auth.currentUser?.full_name }}</p>
          <p class="text-green-300 text-xs">{{ auth.currentUser?.role_label }}</p>
        </div>
        <button (click)="auth.logout()"
          class="bg-green-700 hover:bg-red-700 px-3 py-1.5 rounded-lg text-sm transition">
          Logout
        </button>
      </div>
    </nav>
  `
})
export class NavbarComponent {
  @Input() title = 'Dashboard';
  @Input() icon  = '⚜️';
  constructor(public auth: AuthService, private router: Router) {}
}
