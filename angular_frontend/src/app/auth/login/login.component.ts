import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="min-h-screen bg-gradient-to-br from-green-900 via-green-800 to-green-700 flex items-center justify-center p-4">
      <div class="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <!-- Header -->
        <div class="bg-gradient-to-r from-green-700 to-green-600 rounded-t-2xl p-8 text-center text-white">
          <div class="text-5xl mb-3">⚜️</div>
          <h1 class="text-2xl font-bold">Scout ML Platform</h1>
          <p class="text-green-200 text-sm mt-1">Machine Learning Decision Support</p>
        </div>

        <!-- Form -->
        <div class="p-8">
          <div *ngIf="errorMsg" class="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 mb-5 text-sm">
            ⚠️ {{ errorMsg }}
          </div>

          <div class="mb-5">
            <label class="block text-sm font-semibold text-gray-700 mb-1">Email</label>
            <input type="email" [(ngModel)]="email" placeholder="your@email.com"
                   class="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500 text-sm"
                   (keyup.enter)="onLogin()">
          </div>

          <div class="mb-6">
            <label class="block text-sm font-semibold text-gray-700 mb-1">Password</label>
            <input type="password" [(ngModel)]="password" placeholder="••••••••"
                   class="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500 text-sm"
                   (keyup.enter)="onLogin()">
          </div>

          <button (click)="onLogin()" [disabled]="loading"
                  class="w-full bg-green-700 hover:bg-green-800 disabled:bg-green-400 text-white font-semibold py-3 rounded-lg transition text-sm">
            {{ loading ? 'Signing in...' : 'Sign In' }}
          </button>
        </div>

        <!-- Demo credentials -->
        <div class="border-t px-8 pb-8">
          <p class="text-xs text-gray-500 font-semibold mb-3 uppercase tracking-wide">Demo Accounts</p>
          <div class="grid grid-cols-2 gap-2">
            <button *ngFor="let demo of demos" (click)="fillDemo(demo)"
                    class="text-left p-2 rounded-lg bg-gray-50 hover:bg-green-50 border border-gray-200 hover:border-green-300 transition">
              <div class="text-xs font-bold" [ngClass]="demo.color">{{ demo.label }}</div>
              <div class="text-xs text-gray-500 truncate">{{ demo.email }}</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class LoginComponent {
  email = '';
  password = '';
  errorMsg = '';
  loading = false;

  demos = [
    { label: 'Admin', email: 'admin@scout.tn', password: 'Admin@123', color: 'text-purple-700' },
    { label: 'Chief Scout', email: 'chief@scout.tn', password: 'Chief@123', color: 'text-blue-700' },
    { label: 'Treasurer', email: 'treasurer@scout.tn', password: 'Treas@123', color: 'text-amber-700' },
    { label: 'Unit Leader', email: 'leader1@scout.tn', password: 'Leader@123', color: 'text-green-700' }
  ];

  constructor(private auth: AuthService) {}

  fillDemo(demo: { email: string; password: string }) {
    this.email = demo.email;
    this.password = demo.password;
    this.errorMsg = '';
  }

  onLogin() {
    if (!this.email || !this.password) {
      this.errorMsg = 'Please enter email and password.';
      return;
    }
    this.loading = true;
    this.errorMsg = '';
    this.auth.login(this.email, this.password).subscribe({
      next: () => {
        this.loading = false;
        this.auth.redirectByRole();
      },
      error: err => {
        this.loading = false;
        this.errorMsg = err.error?.error || 'Login failed. Check your credentials.';
      }
    });
  }
}
