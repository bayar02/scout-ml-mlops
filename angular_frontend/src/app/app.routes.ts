import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '',      redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', loadComponent: () =>
      import('./auth/login/login.component').then(m => m.LoginComponent) },

  { path: 'admin', canActivate: [authGuard, roleGuard(['admin'])],
    loadComponent: () =>
      import('./admin/users/users.component').then(m => m.UsersComponent) },

  { path: 'chief', canActivate: [authGuard, roleGuard(['admin','chief'])],
    loadComponent: () =>
      import('./dashboards/chief/chief.component').then(m => m.ChiefComponent) },

  { path: 'treasurer', canActivate: [authGuard, roleGuard(['admin','treasurer'])],
    loadComponent: () =>
      import('./dashboards/treasurer/treasurer.component').then(m => m.TreasurerComponent) },

  { path: 'unit', canActivate: [authGuard, roleGuard(['admin','chief','unit_leader'])],
    loadComponent: () =>
      import('./dashboards/unit/unit.component').then(m => m.UnitComponent) },

  { path: '**', redirectTo: 'login' }
];
