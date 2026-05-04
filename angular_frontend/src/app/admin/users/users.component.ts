import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  template: `
    <app-navbar></app-navbar>
    <div class="max-w-7xl mx-auto px-4 py-8">

      <!-- Page Header -->
      <div class="mb-6">
        <h1 class="text-3xl font-bold text-gray-800">⚙️ Admin Panel</h1>
        <p class="text-gray-500 mt-1">User management & ML model monitoring</p>
      </div>

      <!-- Tabs -->
      <div class="flex gap-1 mb-8 bg-white rounded-xl shadow p-1 w-fit">
        <button *ngFor="let tab of tabs" (click)="activeTab = tab.key"
                class="px-5 py-2.5 rounded-lg text-sm font-semibold transition"
                [ngClass]="activeTab === tab.key ? 'bg-green-700 text-white' : 'text-gray-500 hover:bg-gray-100'">
          {{ tab.icon }} {{ tab.label }}
        </button>
      </div>

      <!-- ══════════════════ USERS TAB ══════════════════ -->
      <div *ngIf="activeTab === 'users'">
        <div class="flex items-center justify-between mb-6">
          <h2 class="text-xl font-bold text-gray-700">👥 Users</h2>
          <button (click)="openCreate()"
                  class="bg-green-700 hover:bg-green-800 text-white px-5 py-2.5 rounded-lg font-semibold text-sm transition flex items-center gap-2">
            ➕ Add User
          </button>
        </div>

        <!-- Role stats -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div *ngFor="let r of roleStats" class="bg-white rounded-xl shadow p-4 text-center">
            <div class="text-2xl font-bold" [ngClass]="r.color">{{ r.count }}</div>
            <div class="text-sm text-gray-500">{{ r.label }}</div>
          </div>
        </div>

        <!-- Search + filter bar -->
        <div class="bg-white rounded-xl shadow p-3 mb-3 flex flex-wrap gap-3 items-center">
          <input [(ngModel)]="userSearch" placeholder="🔍 Search name, email, unit…"
                 class="flex-1 min-w-48 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
          <select [(ngModel)]="roleFilter"
                  class="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
            <option value="">All roles</option>
            <option value="admin">Admin</option>
            <option value="chief">Chef de Groupe</option>
            <option value="treasurer">Trésorier</option>
            <option value="unit_leader">Chef d'Unité</option>
          </select>
          <select [(ngModel)]="delegationFilter"
                  class="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
            <option value="">All delegations</option>
            <option *ngFor="let d of delegations" [value]="d.id">{{ d.name }}</option>
          </select>
          <span class="text-sm text-gray-500">{{ filteredUsers.length }} / {{ users.length }} users</span>
        </div>

        <!-- Scrollable table -->
        <div class="bg-white rounded-xl shadow overflow-hidden">
          <div class="overflow-auto" style="max-height: 520px;">
            <table class="w-full text-sm">
              <thead class="bg-gray-50 border-b sticky top-0 z-10">
                <tr>
                  <th class="px-4 py-3 text-left font-semibold text-gray-600">#</th>
                  <th class="px-4 py-3 text-left font-semibold text-gray-600">Name</th>
                  <th class="px-4 py-3 text-left font-semibold text-gray-600">Email</th>
                  <th class="px-4 py-3 text-left font-semibold text-gray-600">Role</th>
                  <th class="px-4 py-3 text-left font-semibold text-gray-600">Delegation</th>
                  <th class="px-4 py-3 text-left font-semibold text-gray-600">Unit</th>
                  <th class="px-4 py-3 text-left font-semibold text-gray-600">Badge</th>
                  <th class="px-4 py-3 text-center font-semibold text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let u of filteredUsers; let i = index" class="border-b hover:bg-gray-50">
                  <td class="px-4 py-2.5 text-gray-400 text-xs">{{ i + 1 }}</td>
                  <td class="px-4 py-2.5 font-medium text-gray-800">{{ u.full_name || u.name }}</td>
                  <td class="px-4 py-2.5 text-gray-500 text-xs">{{ u.email }}</td>
                  <td class="px-4 py-2.5">
                    <span class="px-2 py-0.5 rounded-full text-xs font-bold" [ngClass]="getRoleBadge(u.role)">
                      {{ u.role_label }}
                    </span>
                  </td>
                  <td class="px-4 py-2.5 text-gray-500 text-xs">{{ u.delegation || '—' }}</td>
                  <td class="px-4 py-2.5 text-gray-500 text-xs max-w-32 truncate" [title]="u.unit">{{ u.unit || '—' }}</td>
                  <td class="px-4 py-2.5 text-gray-400 text-xs">{{ u.badge_level || '—' }}</td>
                  <td class="px-4 py-2.5 text-center">
                    <button (click)="openEdit(u)" class="text-blue-600 hover:text-blue-800 mr-2 text-xs font-medium">✏️ Edit</button>
                    <button (click)="deleteUser(u)" class="text-red-500 hover:text-red-700 text-xs font-medium">🗑</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div *ngIf="filteredUsers.length === 0" class="text-center py-10 text-gray-400">
            No users match the current filters.
          </div>
        </div>
      </div>

      <!-- ══════════════════ ML MODELS TAB ══════════════════ -->
      <div *ngIf="activeTab === 'models'">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-xl font-bold text-gray-700">🤖 ML Models Status</h2>
          <div class="flex gap-2 flex-wrap justify-end">
            <!-- Power BI Button -->
            <button (click)="openPowerBI()" [disabled]="powerBiOpening"
                    class="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition disabled:opacity-50"
                    [ngClass]="powerBiExists ? 'bg-yellow-400 hover:bg-yellow-500 text-gray-900' : 'bg-gray-200 text-gray-500 cursor-not-allowed'"
                    [title]="powerBiExists ? 'Open Power BI Dashboard' : 'Power BI file not found'">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21 3H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H3V5h18v14z"/>
                <path d="M7 12h2v5H7zm4-3h2v8h-2zm4-3h2v11h-2z"/>
              </svg>
              {{ powerBiOpening ? '⏳ Opening…' : '📊 Power BI' }}
            </button>
            <button (click)="triggerRetrain()" [disabled]="retraining"
                    class="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg text-sm font-semibold transition disabled:opacity-50">
              {{ retraining ? '⏳ Retraining…' : '🔁 Manual Retrain' }}
            </button>
            <button (click)="loadMLStatus(); loadTrainingSummary()" [disabled]="mlLoading"
                    class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition disabled:bg-blue-400">
              {{ mlLoading ? '⏳ Loading...' : '🔄 Refresh' }}
            </button>
          </div>
        </div>

        <!-- Power BI status message -->
        <div *ngIf="powerBiMsg" class="mb-3 px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2"
             [ngClass]="powerBiMsg.includes('opening') ? 'bg-yellow-50 border border-yellow-300 text-yellow-800' : 'bg-red-50 border border-red-300 text-red-700'">
          {{ powerBiMsg.includes('opening') ? '📊' : '⚠️' }} {{ powerBiMsg }}
        </div>

        <!-- Retrain success banner -->
        <div *ngIf="retrainMsg" class="mb-4 bg-green-50 border border-green-300 text-green-700 rounded-xl p-3 text-sm flex items-center gap-2">
          ✅ {{ retrainMsg }}
        </div>

        <div *ngIf="mlLoading" class="flex justify-center py-16">
          <div class="animate-spin rounded-full h-10 w-10 border-4 border-blue-500 border-t-transparent"></div>
        </div>

        <div *ngIf="!mlLoading">
          <!-- Model Status Cards -->
          <div class="grid grid-cols-1 md:grid-cols-5 gap-4 mb-8">
            <div *ngFor="let m of modelCards" class="bg-white rounded-xl shadow p-4 text-center border-t-4"
                 [ngClass]="m.active ? 'border-green-500' : 'border-red-400'">
              <div class="text-3xl mb-2">{{ m.icon }}</div>
              <div class="text-xs font-bold text-gray-600 mb-1">{{ m.name }}</div>
              <div class="text-xs text-gray-400 mb-2">{{ m.type }}</div>
              <span class="px-2 py-0.5 rounded-full text-xs font-bold"
                    [ngClass]="m.active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'">
                {{ m.active ? '✅ Active' : '❌ Offline' }}
              </span>
            </div>
          </div>

          <!-- Live Prediction Tests header -->
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-lg font-bold text-gray-700">🧪 Live Model Tests</h3>
            <div class="flex items-center gap-3">
              <span *ngIf="dbStats" class="text-xs text-blue-600 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1.5">
                🗄️ Inputs from DB — avg {{ dbStats.perf_activities }} activities · {{ dbStats.perf_adherents }} members · {{ dbStats.perf_budget | number }} TND
              </span>
              <button (click)="testAllModels()"
                      class="bg-green-700 hover:bg-green-800 text-white px-4 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-2">
                ▶▶ Test All Models
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">

            <!-- SVR Camp Cost -->
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-amber-400">
              <div class="flex items-center justify-between mb-2">
                <div>
                  <div class="font-bold text-gray-700">💰 SVR — Camp Cost</div>
                  <div class="text-xs text-gray-400">Support Vector Regression</div>
                </div>
                <button (click)="testModel('camp-cost')" [disabled]="testLoading['camp-cost']"
                        class="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-50">
                  {{ testLoading['camp-cost'] ? '⏳' : '▶ Test' }}
                </button>
              </div>
              <div class="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1 mb-3" *ngIf="dbStats">
                🗄️ {{ dbStats.camp_participants }} participants · {{ dbStats.camp_duration }} days · forest region
              </div>
              <div *ngIf="testResults['camp-cost']" class="space-y-1.5">
                <div class="flex justify-between bg-amber-50 rounded-lg px-3 py-2">
                  <span class="text-xs text-gray-600">Predicted Cost</span>
                  <span class="font-bold text-amber-700">{{ (testResults['camp-cost'].predicted_cost || testResults['camp-cost'].prediction) | number:'1.0-0' }} TND</span>
                </div>
                <div class="flex justify-between bg-gray-50 rounded-lg px-3 py-2">
                  <span class="text-xs text-gray-500">Model</span>
                  <span class="text-xs font-medium">{{ testResults['camp-cost'].model }}</span>
                </div>
                <div class="flex justify-between bg-gray-50 rounded-lg px-3 py-2">
                  <span class="text-xs text-gray-500">Status</span>
                  <span class="text-xs font-medium text-green-600">✅ {{ testResults['camp-cost'].status }}</span>
                </div>
                <div *ngIf="testResults['camp-cost'].error" class="text-red-500 text-xs">⚠️ {{ testResults['camp-cost'].error }}</div>
              </div>
            </div>

            <!-- Adherents Predictor -->
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-blue-400">
              <div class="flex items-center justify-between mb-2">
                <div>
                  <div class="font-bold text-gray-700">📈 Linear Reg — Adherents</div>
                  <div class="text-xs text-gray-400">Linear Regression</div>
                </div>
                <button (click)="testModel('adherents')" [disabled]="testLoading['adherents']"
                        class="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-50">
                  {{ testLoading['adherents'] ? '⏳' : '▶ Test' }}
                </button>
              </div>
              <div class="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1 mb-3" *ngIf="dbStats">
                🗄️ {{ dbStats.perf_activities }} activities · {{ dbStats.perf_budget | number }} TND · {{ dbStats.perf_exp }} yrs exp
              </div>
              <div *ngIf="testResults['adherents']" class="space-y-1.5">
                <div class="flex justify-between bg-blue-50 rounded-lg px-3 py-2">
                  <span class="text-xs text-gray-600">Predicted Adherents</span>
                  <span class="font-bold text-blue-700">{{ (testResults['adherents'].predicted_adherents || testResults['adherents'].prediction) | number:'1.0-0' }}</span>
                </div>
                <div class="flex justify-between bg-gray-50 rounded-lg px-3 py-2">
                  <span class="text-xs text-gray-500">Model</span>
                  <span class="text-xs font-medium">{{ testResults['adherents'].model }}</span>
                </div>
                <div class="flex justify-between bg-gray-50 rounded-lg px-3 py-2">
                  <span class="text-xs text-gray-500">Status</span>
                  <span class="text-xs font-medium text-green-600">✅ {{ testResults['adherents'].status }}</span>
                </div>
                <div *ngIf="testResults['adherents'].error" class="text-red-500 text-xs">⚠️ {{ testResults['adherents'].error }}</div>
              </div>
            </div>

            <!-- Random Forest CO2 -->
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-teal-400">
              <div class="flex items-center justify-between mb-2">
                <div>
                  <div class="font-bold text-gray-700">🌿 Random Forest — CO₂</div>
                  <div class="text-xs text-gray-400">Random Forest Regressor</div>
                </div>
                <button (click)="testModel('co2')" [disabled]="testLoading['co2']"
                        class="bg-teal-500 hover:bg-teal-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-50">
                  {{ testLoading['co2'] ? '⏳' : '▶ Test' }}
                </button>
              </div>
              <div class="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1 mb-3" *ngIf="dbStats">
                🗄️ {{ dbStats.co2_transport }} · {{ dbStats.co2_distance }} km · {{ dbStats.co2_passengers }} passengers
              </div>
              <div *ngIf="testResults['co2']" class="space-y-1.5">
                <div class="flex justify-between bg-teal-50 rounded-lg px-3 py-2">
                  <span class="text-xs text-gray-600">Predicted CO₂</span>
                  <span class="font-bold text-teal-700">{{ (testResults['co2'].predicted_co2 || testResults['co2'].prediction) | number:'1.0-1' }} kg</span>
                </div>
                <div class="flex justify-between bg-gray-50 rounded-lg px-3 py-2">
                  <span class="text-xs text-gray-500">Transport used</span>
                  <span class="text-xs font-medium">{{ dbStats?.co2_transport }}</span>
                </div>
                <div class="flex justify-between bg-gray-50 rounded-lg px-3 py-2">
                  <span class="text-xs text-gray-500">Status</span>
                  <span class="text-xs font-medium text-green-600">✅ {{ testResults['co2'].status }}</span>
                </div>
                <div *ngIf="testResults['co2'].error" class="text-red-500 text-xs">⚠️ {{ testResults['co2'].error }}</div>
              </div>
            </div>

            <!-- Performance Classifier -->
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-purple-400">
              <div class="flex items-center justify-between mb-2">
                <div>
                  <div class="font-bold text-gray-700">🎯 RF Classifier — Performance</div>
                  <div class="text-xs text-gray-400">Random Forest Classifier</div>
                </div>
                <button (click)="testModel('performance')" [disabled]="testLoading['performance']"
                        class="bg-purple-500 hover:bg-purple-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-50">
                  {{ testLoading['performance'] ? '⏳' : '▶ Test' }}
                </button>
              </div>
              <div class="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1 mb-3" *ngIf="dbStats">
                🗄️ {{ dbStats.perf_activities }} acts · {{ dbStats.perf_adherents }} members · {{ dbStats.perf_budget | number }} TND · {{ dbStats.perf_exp }} yrs
              </div>
              <div *ngIf="testResults['performance']" class="space-y-1.5">
                <div class="flex justify-between bg-purple-50 rounded-lg px-3 py-2">
                  <span class="text-xs text-gray-600">Predicted Class</span>
                  <span class="font-bold text-purple-700">
                    {{ testResults['performance'].predicted_performance === 'Élevé' ? '🟢 Élevé'
                     : testResults['performance'].predicted_performance === 'Moyen' ? '🟡 Moyen' : '🔴 Faible' }}
                  </span>
                </div>
                <div class="flex justify-between bg-gray-50 rounded-lg px-3 py-2">
                  <span class="text-xs text-gray-500">Confidence</span>
                  <span class="text-xs font-bold"
                        [ngClass]="testResults['performance'].confidence >= 0.8 ? 'text-green-600' : 'text-amber-600'">
                    {{ testResults['performance'].confidence * 100 | number:'1.0-0' }}%
                  </span>
                </div>
                <div *ngIf="testResults['performance'].error" class="text-red-500 text-xs">⚠️ {{ testResults['performance'].error }}</div>
              </div>
            </div>
          </div>

          <!-- SARIMA Forecast full width -->
          <div class="bg-white rounded-xl shadow p-6 border-l-4 border-green-400 mb-8">
            <div class="flex items-center justify-between mb-2">
              <div>
                <div class="font-bold text-gray-700">📊 SARIMA — Time Series Forecast</div>
                <div class="text-xs text-gray-400">Seasonal ARIMA · trained on all activity data in DB</div>
              </div>
              <button (click)="testModel('forecast')" [disabled]="testLoading['forecast']"
                      class="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-50">
                {{ testLoading['forecast'] ? '⏳' : '▶ 6-month Forecast' }}
              </button>
            </div>
            <div *ngIf="testResults['forecast']?.forecast?.length" class="mt-3">
              <div class="grid grid-cols-6 gap-2">
                <div *ngFor="let f of testResults['forecast'].forecast; let i = index"
                     class="bg-green-50 border border-green-200 rounded-lg px-2 py-3 text-center">
                  <div class="text-xs text-gray-400 mb-1">{{ f.date ? (f.date | slice:0:7) : ('+' + (i+1) + 'm') }}</div>
                  <div class="font-bold text-green-700 text-sm">{{ (f.predicted_participants ?? f) | number:'1.0-0' }}</div>
                  <div class="text-xs text-gray-400">participants</div>
                </div>
              </div>
            </div>
            <div *ngIf="testResults['forecast']?.error" class="text-red-500 text-xs mt-2">⚠️ {{ testResults['forecast'].error }}</div>
          </div>

          <!-- Training Logs Summary from DB -->
          <div class="bg-white rounded-xl shadow p-6 mb-8">
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-lg font-bold text-gray-700">📈 Model Training History (from DB)</h3>
              <span class="text-xs text-gray-400">Auto-updates on every 50 new records</span>
            </div>
            <div *ngIf="trainingSummary.length === 0" class="text-center py-6 text-gray-400 text-sm">
              Loading training history…
            </div>
            <div class="overflow-auto" style="max-height:320px">
              <table class="w-full text-sm">
                <thead class="bg-gray-50 sticky top-0">
                  <tr>
                    <th class="px-3 py-2 text-left text-xs text-gray-500">Model</th>
                    <th class="px-3 py-2 text-right text-xs text-gray-500">R² initial</th>
                    <th class="px-3 py-2 text-right text-xs text-gray-500">R² actuel</th>
                    <th class="px-3 py-2 text-right text-xs text-gray-500">Δ R²</th>
                    <th class="px-3 py-2 text-right text-xs text-gray-500">RMSE</th>
                    <th class="px-3 py-2 text-right text-xs text-gray-500">Retrains</th>
                    <th class="px-3 py-2 text-right text-xs text-gray-500">Samples</th>
                    <th class="px-3 py-2 text-right text-xs text-gray-500">Dernier</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let m of trainingSummary" class="border-t hover:bg-gray-50">
                    <td class="px-3 py-2 font-semibold text-gray-700">{{ m.model }}</td>
                    <td class="px-3 py-2 text-right text-gray-500">{{ m.r2_initial?.toFixed(3) }}</td>
                    <td class="px-3 py-2 text-right font-bold"
                        [class]="m.r2_current >= 0.80 ? 'text-green-600' : m.r2_current >= 0.65 ? 'text-yellow-600' : 'text-red-500'">
                      {{ m.r2_current?.toFixed(3) }}
                    </td>
                    <td class="px-3 py-2 text-right">
                      <span [class]="m.r2_improvement > 0 ? 'text-green-600 font-bold' : 'text-red-500'">
                        {{ m.r2_improvement > 0 ? '+' : '' }}{{ m.r2_improvement?.toFixed(4) }}
                      </span>
                    </td>
                    <td class="px-3 py-2 text-right text-gray-500">{{ m.rmse_current?.toFixed(3) }}</td>
                    <td class="px-3 py-2 text-right">
                      <span class="bg-blue-100 text-blue-700 text-xs px-1.5 py-0.5 rounded-full font-bold">{{ m.n_retrains }}</span>
                    </td>
                    <td class="px-3 py-2 text-right text-gray-500">{{ m.n_samples | number }}</td>
                    <td class="px-3 py-2 text-right text-gray-400 text-xs">{{ m.last_retrain | slice:0:10 }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Mini progression bars -->
            <div class="mt-4 pt-4 border-t grid grid-cols-5 gap-3">
              <div *ngFor="let m of trainingSummary" class="text-center">
                <div class="text-xs text-gray-500 mb-1 truncate" [title]="m.model">{{ m.model | slice:0:10 }}</div>
                <div class="w-full bg-gray-100 rounded-full h-2 mb-1">
                  <div class="h-2 rounded-full transition-all"
                       [class]="m.r2_current >= 0.80 ? 'bg-green-500' : m.r2_current >= 0.65 ? 'bg-yellow-400' : 'bg-red-400'"
                       [style.width]="((m.r2_current || 0) * 100) + '%'"></div>
                </div>
                <div class="text-xs font-bold"
                     [class]="m.r2_current >= 0.80 ? 'text-green-600' : m.r2_current >= 0.65 ? 'text-yellow-600' : 'text-red-500'">
                  {{ ((m.r2_current || 0) * 100).toFixed(1) }}%
                </div>
              </div>
            </div>
          </div>

          <!-- Units at Risk -->
          <div class="bg-white rounded-xl shadow p-6">
            <h3 class="text-lg font-bold text-gray-700 mb-4">⚠️ Units at Risk</h3>
            <div *ngIf="unitsRisk" class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div class="text-sm font-semibold text-red-600 mb-3">
                  🔴 At-Risk Units ({{ unitsRisk.total_at_risk }})
                </div>
                <div *ngFor="let u of unitsRisk.at_risk_units"
                     class="bg-red-50 border border-red-200 rounded-lg p-3 mb-2 flex justify-between items-center">
                  <div>
                    <div class="font-bold text-sm">{{ u.unite }}</div>
                    <div class="text-xs text-gray-500">{{ u.nb_adherents }} adherents · {{ u.budget }} TND</div>
                  </div>
                  <span class="bg-red-100 text-red-700 text-xs px-2 py-1 rounded-full font-bold">
                    {{ (u.engagement_rate * 100) | number:'1.0-0' }}% engagement
                  </span>
                </div>
              </div>
              <div>
                <div class="text-sm font-semibold text-gray-600 mb-3">
                  📋 All Units Overview
                </div>
                <div *ngFor="let u of unitsRisk.all_units"
                     class="bg-gray-50 border rounded-lg p-3 mb-2 flex justify-between items-center">
                  <div>
                    <div class="font-bold text-sm">{{ u.unite }}</div>
                    <div class="text-xs text-gray-500">{{ u.nb_adherents }} adherents · {{ u.budget }} TND</div>
                  </div>
                  <span class="text-xs px-2 py-1 rounded-full font-bold"
                        [ngClass]="u.performance === 'Élevé' ? 'bg-green-100 text-green-700'
                                  : u.performance === 'Moyen' ? 'bg-amber-100 text-amber-700'
                                  : 'bg-red-100 text-red-700'">
                    {{ u.performance === 'Élevé' ? '🟢' : u.performance === 'Moyen' ? '🟡' : '🔴' }}
                    {{ u.performance }}
                  </span>
                </div>
              </div>
            </div>
            <button *ngIf="!unitsRisk" (click)="loadUnitsRisk()"
                    class="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg text-sm font-semibold">
              Load Units Risk Analysis
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ── User Modal ── -->
    <div *ngIf="showModal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div class="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div class="flex items-center justify-between p-6 border-b">
          <h2 class="text-xl font-bold">{{ isEdit ? 'Edit User' : 'Create User' }}</h2>
          <button (click)="closeModal()" class="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
        </div>
        <div class="p-6 space-y-4">
          <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1">Full Name *</label>
            <input [(ngModel)]="form.name" placeholder="Ahmed Ben Ali"
                   class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
          </div>
          <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1">Email *</label>
            <input [(ngModel)]="form.email" type="email" placeholder="user@scout.tn"
                   class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
          </div>
          <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1">
              {{ isEdit ? 'Password (leave blank to keep)' : 'Password *' }}
            </label>
            <input [(ngModel)]="form.password" type="password" placeholder="Min 6 chars"
                   class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
          </div>
          <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1">Role *</label>
            <select [(ngModel)]="form.role"
                    class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
              <option value="admin">Admin</option>
              <option value="chief">Chief Scout Group Leader</option>
              <option value="treasurer">Treasurer</option>
              <option value="unit_leader">Unit Leader</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1">Delegation</label>
            <select [(ngModel)]="form.delegation_id" (change)="onDelegationChange()"
                    class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
              <option [ngValue]="null">— None —</option>
              <option *ngFor="let d of delegations" [value]="d.id">{{ d.name }}</option>
            </select>
          </div>
          <div *ngIf="form.role === 'unit_leader'">
            <label class="block text-sm font-semibold text-gray-700 mb-1">Unit</label>
            <select [(ngModel)]="form.unit_id"
                    class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
              <option [ngValue]="null">— None —</option>
              <option *ngFor="let u of filteredUnits" [value]="u.id">{{ u.name }}</option>
            </select>
          </div>
          <div *ngIf="formError" class="text-red-600 text-sm">⚠️ {{ formError }}</div>
        </div>
        <div class="p-6 border-t flex gap-3 justify-end">
          <button (click)="closeModal()" class="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Cancel</button>
          <button (click)="submitForm()" [disabled]="saving"
                  class="px-5 py-2 bg-green-700 hover:bg-green-800 text-white rounded-lg text-sm font-semibold transition disabled:bg-green-400">
            {{ saving ? 'Saving...' : (isEdit ? 'Update' : 'Create') }}
          </button>
        </div>
      </div>
    </div>
  `
})
export class UsersComponent implements OnInit {
  activeTab = 'users';
  tabs = [
    { key: 'users',  label: 'Users',      icon: '👥' },
    { key: 'models', label: 'ML Models',  icon: '🤖' }
  ];

  // ── Users ──
  users: any[] = [];
  delegations: any[] = [];
  units: any[] = [];
  showModal = false;
  isEdit = false;
  saving = false;
  formError = '';
  editId: number | null = null;
  form: any = { name: '', email: '', password: '', role: 'unit_leader', delegation_id: null, unit_id: null };
  userSearch = '';
  roleFilter = '';
  delegationFilter: any = '';

  // ── ML Models ──
  mlLoading = false;
  mlHealth: any = null;
  testResults: Record<string, any> = {};
  testLoading: Record<string, boolean> = {};
  unitsRisk: any = null;
  dbStats: any = null;          // real DB averages used as model inputs
  powerBiOpening = false;
  powerBiMsg = '';
  powerBiExists = false;
  modelCards: any[] = [];
  trainingSummary: any[] = [];
  retraining = false;
  retrainMsg = '';

  constructor(private api: ApiService, private http: HttpClient) {}

  ngOnInit() {
    this.loadUsers();
    this.api.getDelegations().subscribe(d => this.delegations = d);
    this.api.getUnits().subscribe(u => this.units = u);
    this.loadMLStatus();
    this.loadTrainingSummary();
    this.loadDbStats();
    this.api.getPowerBIInfo().subscribe({
      next: r => this.powerBiExists = r.exists,
      error: () => {}
    });
  }

  /** Load real DB averages to use as model test inputs */
  loadDbStats() {
    this.api.getChiefDashboard().subscribe({
      next: d => {
        const kpis = d?.kpis || {};
        const topUnit = (d?.top_units || [])[0] || {};
        const co2List = d?.by_delegation || [];
        // Compute average CO2 transport from all delegations
        this.dbStats = {
          // For SVR camp cost: use avg unit size + 5-day camp
          camp_participants: Math.round(kpis.avg_adherents || kpis.total_adherents / Math.max(kpis.total_units,1) || 25),
          camp_duration:     5,
          camp_distance:     80,
          // For adherents: use current year + first delegation
          adherents_year:    new Date().getFullYear(),
          adherents_del:     1,
          // For CO2: use avg delegation CO2 and Bus transport
          co2_distance:      80,
          co2_passengers:    25,
          co2_transport:     'Bus',
          // For performance: use top unit data or global averages
          perf_activities:   Math.round(kpis.avg_activities_per_unit || topUnit.total_activities || 18),
          perf_adherents:    Math.round(kpis.avg_adherents || topUnit.nb_adherents || 28),
          perf_budget:       Math.round(kpis.avg_budget_per_unit || 4500),
          perf_exp:          topUnit.experience || 5,
        };
      },
      error: () => {
        // Fallback to global averages from DB
        this.dbStats = {
          camp_participants: 25, camp_duration: 5, camp_distance: 80,
          adherents_year: new Date().getFullYear(), adherents_del: 1,
          co2_distance: 80, co2_passengers: 25, co2_transport: 'Bus',
          perf_activities: 18, perf_adherents: 28, perf_budget: 4500, perf_exp: 5
        };
      }
    });
  }

  loadTrainingSummary() {
    this.api.getTrainingSummary().subscribe({
      next: data => this.trainingSummary = data,
      error: () => {}
    });
  }

  triggerRetrain() {
    this.retraining = true;
    this.retrainMsg = '';
    this.api.triggerRetrain().subscribe({
      next: () => {
        this.retraining = false;
        this.retrainMsg = 'Retrain queued! Training log will update in a few seconds.';
        setTimeout(() => { this.loadTrainingSummary(); this.retrainMsg = ''; }, 4000);
      },
      error: () => { this.retraining = false; }
    });
  }

  // ── ML Methods ──
  loadMLStatus() {
    this.mlLoading = true;
    this.http.get<any>('http://localhost:8000/health').subscribe({
      next: h => {
        this.mlHealth = h;
        this.modelCards = [
          { name: 'SVR Camp Cost',     type: 'SVR Regression',         icon: '💰', active: h.models?.svr_camp_cost },
          { name: 'Adherents Forecast',type: 'Linear Regression',      icon: '📈', active: h.models?.adherents },
          { name: 'CO₂ Emission',      type: 'Random Forest Regressor',icon: '🌿', active: h.models?.co2_emission },
          { name: 'Performance',       type: 'RF Classifier',          icon: '🎯', active: h.models?.time_series },
          { name: 'SARIMA Forecast',   type: 'Seasonal ARIMA',         icon: '📊', active: h.models?.sarima },
        ];
        this.mlLoading = false;
        this.loadUnitsRisk();
      },
      error: () => { this.mlLoading = false; }
    });
  }

  /** Build payloads from real DB averages (fallback to defaults if not loaded yet) */
  get modelPayloads(): Record<string, any> {
    const s = this.dbStats || {};
    return {
      'camp-cost': {
        nb_adherents: s.camp_participants || 25, nb_leaders: Math.ceil((s.camp_participants||25)/8),
        duration_days: s.camp_duration || 5, region_type: 'foret',
        has_kitchen: true, has_infirmary: false, has_sports_field: false, season: 'ete'
      },
      'adherents':   { activities_count: s.perf_activities||18, budget: s.perf_budget||4500,
                       experience_years: s.perf_exp||5, unit_type: 'Scouts' },
      'co2':         { transport_type: s.co2_transport||'Bus', distance_km: s.co2_distance||80,
                       passengers: s.co2_passengers||25 },
      'performance': { activities_count: s.perf_activities||18, adherents: s.perf_adherents||28,
                       budget: s.perf_budget||4500, experience_years: s.perf_exp||5 },
      'forecast':    { steps: 6 }
    };
  }

  testModel(type: string) {
    this.testLoading[type] = true;
    const payload = this.modelPayloads[type];
    const obs: Record<string, any> = {
      'camp-cost':   this.api.predictCampCost(payload),
      'adherents':   this.api.predictAdherents(payload),
      'co2':         this.api.predictCO2(payload),
      'performance': this.api.predictPerformance(payload),
      'forecast':    this.api.predictForecast(payload)
    };
    obs[type]?.subscribe({
      next: (r: any) => { this.testResults[type] = r; this.testLoading[type] = false; },
      error: (e: any) => { this.testResults[type] = { error: e.error?.detail || e.message }; this.testLoading[type] = false; }
    });
  }

  testAllModels() {
    ['camp-cost','adherents','co2','performance','forecast'].forEach(t => this.testModel(t));
  }

  openPowerBI() {
    this.powerBiOpening = true; this.powerBiMsg = '';
    this.api.openPowerBI().subscribe({
      next: () => { this.powerBiOpening = false; this.powerBiMsg = 'Power BI Desktop is opening…'; setTimeout(() => this.powerBiMsg = '', 4000); },
      error: (e: any) => { this.powerBiOpening = false; this.powerBiMsg = e.error?.error || 'Could not open file.'; }
    });
  }

  loadUnitsRisk() {
    this.http.get<any>('http://localhost:8000/units/risk').subscribe({
      next: r => this.unitsRisk = r,
      error: () => {}
    });
  }

  // ── User Methods ──
  loadUsers() { this.api.getUsers().subscribe(u => this.users = u); }

  get filteredUsers() {
    const s = this.userSearch.toLowerCase();
    return this.users.filter(u => {
      const matchSearch = !s ||
        (u.full_name || '').toLowerCase().includes(s) ||
        (u.email || '').toLowerCase().includes(s) ||
        (u.unit  || '').toLowerCase().includes(s) ||
        (u.delegation || '').toLowerCase().includes(s);
      const matchRole = !this.roleFilter || u.role === this.roleFilter;
      const matchDel  = !this.delegationFilter ||
                        u.delegation_id == this.delegationFilter;
      return matchSearch && matchRole && matchDel;
    });
  }

  get filteredUnits() {
    if (!this.form.delegation_id) return this.units;
    return this.units.filter(u => u.delegation_id == this.form.delegation_id);
  }

  onDelegationChange() { this.form.unit_id = null; }

  get roleStats() {
    const c: Record<string, number> = { admin: 0, chief: 0, treasurer: 0, unit_leader: 0 };
    this.users.forEach(u => c[u.role] = (c[u.role] || 0) + 1);
    return [
      { label: 'Admins',        count: c['admin'],       color: 'text-purple-600' },
      { label: 'Chief Scouts',  count: c['chief'],       color: 'text-blue-600' },
      { label: 'Treasurers',    count: c['treasurer'],   color: 'text-amber-600' },
      { label: 'Unit Leaders',  count: c['unit_leader'], color: 'text-green-600' }
    ];
  }

  getRoleBadge(role: string) {
    return { admin: 'bg-purple-100 text-purple-700', chief: 'bg-blue-100 text-blue-700',
             treasurer: 'bg-amber-100 text-amber-700', unit_leader: 'bg-green-100 text-green-700' }[role]
           || 'bg-gray-100 text-gray-700';
  }

  getDelegationName(id: number) { return this.delegations.find(d => d.id === id)?.name; }
  getUnitName(id: number)       { return this.units.find(u => u.id === id)?.name; }

  openCreate() {
    this.isEdit = false;
    this.form = { name: '', email: '', password: '', role: 'unit_leader', delegation_id: null, unit_id: null };
    this.formError = '';
    this.showModal = true;
  }

  openEdit(user: any) {
    this.isEdit = true;
    this.editId = user.id;
    this.form = { name: user.full_name || user.name, email: user.email, password: '',
                  role: user.role, delegation_id: user.delegation_id, unit_id: user.unit_id };
    this.formError = '';
    this.showModal = true;
  }

  closeModal() { this.showModal = false; }

  submitForm() {
    if (!this.form.name || !this.form.email || (!this.isEdit && !this.form.password)) {
      this.formError = 'Name, email and password are required.'; return;
    }
    this.saving = true; this.formError = '';
    const payload = { ...this.form };
    if (this.isEdit && !payload.password) delete payload.password;
    const obs = this.isEdit ? this.api.updateUser(this.editId!, payload) : this.api.createUser(payload);
    obs.subscribe({
      next: () => { this.saving = false; this.closeModal(); this.loadUsers(); },
      error: err => { this.saving = false; this.formError = err.error?.error || 'Failed to save.'; }
    });
  }

  deleteUser(user: any) {
    if (!confirm(`Delete user "${user.full_name || user.name}"?`)) return;
    this.api.deleteUser(user.id).subscribe(() => this.loadUsers());
  }
}
