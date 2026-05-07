import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';
import { LoginComponent } from './auth/login/login.component';
import { UsersComponent } from './admin/users/users.component';
import { ChiefComponent } from './dashboards/chief/chief.component';
import { TreasurerComponent } from './dashboards/treasurer/treasurer.component';
import { UnitComponent } from './dashboards/unit/unit.component';
import { WelcomeComponent } from './pages/welcome/welcome.component';
import { PredictionsComponent } from './pages/predictions/predictions.component';
import { ReportsComponent } from './pages/reports/reports.component';

export const routes: Routes = [
  { path: '', redirectTo: 'welcome', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  {
    path: 'welcome',
    component: WelcomeComponent,
    canActivate: [authGuard]
  },
  {
    path: 'predictions',
    component: PredictionsComponent,
    canActivate: [authGuard]
  },
  {
    path: 'reports',
    component: ReportsComponent,
    canActivate: [authGuard]
  },
  {
    path: 'admin',
    component: UsersComponent,
    canActivate: [authGuard, roleGuard(['admin'])]
  },
  {
    path: 'chief',
    component: ChiefComponent,
    canActivate: [authGuard, roleGuard(['admin', 'chief'])]
  },
  {
    path: 'treasurer',
    component: TreasurerComponent,
    canActivate: [authGuard, roleGuard(['admin', 'treasurer'])]
  },
  {
    path: 'unit',
    component: UnitComponent,
    canActivate: [authGuard, roleGuard(['admin', 'chief', 'unit_leader'])]
  },
  { path: '**', redirectTo: 'welcome' }
];
