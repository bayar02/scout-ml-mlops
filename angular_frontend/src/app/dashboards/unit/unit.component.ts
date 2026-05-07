import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-unit',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  template: `
    <div class="flex min-h-screen bg-gray-50">
    <app-navbar></app-navbar>
    <div class="flex-1 ml-64 px-8 py-8 max-w-full">

      <!-- Unit selector for admin/chief -->
      <div *ngIf="canSwitchUnit && allUnits.length" class="mb-4">
        <div class="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex items-center gap-3">
          <span class="text-sm font-semibold text-blue-700">📂 Viewing unit:</span>
          <select [(ngModel)]="selectedUnitId" (change)="switchUnit()"
                  class="border border-blue-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
            <option *ngFor="let u of allUnits" [value]="u.id">{{ u.name }}</option>
          </select>
        </div>
      </div>

      <!-- Header -->
      <div class="mb-6 flex items-center gap-4">
        <div class="bg-green-100 text-green-800 rounded-full p-3 text-3xl">🏕️</div>
        <div>
          <h1 class="text-3xl font-bold text-gray-800">
            {{ data?.unit?.name || 'Unit Dashboard' }}
          </h1>
          <p class="text-gray-500">
            {{ data?.unit?.unit_type }} · {{ data?.unit?.delegation }}
            <span *ngIf="data?.unit?.founding_year" class="ml-2 text-gray-400">· Founded {{ data.unit.founding_year }}</span>
          </p>
        </div>
      </div>

      <!-- Tabs -->
      <div class="flex gap-1 mb-6 bg-white rounded-xl shadow p-1 flex-wrap">
        <button *ngFor="let tab of tabs" (click)="activeTab = tab.key"
                class="px-4 py-2 rounded-lg text-sm font-semibold transition"
                [ngClass]="activeTab === tab.key ? 'bg-green-700 text-white' : 'text-gray-500 hover:bg-gray-100'">
          {{ tab.icon }} {{ tab.label }}
        </button>
      </div>

      <div *ngIf="loading" class="flex justify-center py-20">
        <div class="animate-spin rounded-full h-12 w-12 border-4 border-green-600 border-t-transparent"></div>
      </div>

      <!-- ═══════════════════════════════════════════════════════ -->
      <!-- OVERVIEW TAB -->
      <!-- ═══════════════════════════════════════════════════════ -->
      <div *ngIf="!loading && activeTab === 'overview' && data">

        <!-- Leader card + Unit info -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">

          <!-- Leader card -->
          <div class="bg-white rounded-xl shadow p-5 border-l-4 border-green-500 flex items-start gap-4">
            <div class="bg-green-100 rounded-full p-3 text-2xl">👤</div>
            <div>
              <div class="text-xs text-gray-400 uppercase tracking-wide">Unit Leader</div>
              <div class="text-lg font-bold text-gray-800">{{ data.leader?.name || 'N/A' }}</div>
              <div class="text-sm text-gray-500">{{ data.leader?.badge_level }}</div>
              <div class="text-sm text-gray-500">{{ data.leader?.years_exp }} yrs experience</div>
              <div class="text-xs text-gray-400 mt-1">{{ data.leader?.email }}</div>
            </div>
          </div>

          <!-- Latest Budget -->
          <div class="bg-white rounded-xl shadow p-5 border-l-4 border-amber-500">
            <div class="text-xs text-gray-400 uppercase tracking-wide mb-2">Budget {{ data.latest_budget?.year || '' }}</div>
            <div *ngIf="data.latest_budget; else noBudget">
              <div class="flex justify-between text-sm mb-1">
                <span class="text-gray-500">Allocated</span>
                <span class="font-semibold text-gray-700">{{ data.latest_budget.budget_alloue | number:'1.0-0' }} TND</span>
              </div>
              <div class="flex justify-between text-sm mb-1">
                <span class="text-gray-500">Spent</span>
                <span class="font-semibold text-red-600">{{ data.latest_budget.budget_depense | number:'1.0-0' }} TND</span>
              </div>
              <div class="flex justify-between text-sm mb-2">
                <span class="text-gray-500">Remaining</span>
                <span class="font-semibold text-green-600">{{ (data.latest_budget.budget_alloue - data.latest_budget.budget_depense) | number:'1.0-0' }} TND</span>
              </div>
              <div class="w-full bg-gray-200 rounded-full h-2.5 mb-1">
                <div class="h-2.5 rounded-full transition-all"
                     [ngClass]="budgetPct(data.latest_budget) > 90 ? 'bg-red-500'
                                : budgetPct(data.latest_budget) > 70 ? 'bg-amber-500' : 'bg-green-500'"
                     [style.width.%]="budgetPct(data.latest_budget)"></div>
              </div>
              <div class="text-xs text-gray-400 mt-1">{{ budgetPct(data.latest_budget) | number:'1.0-0' }}% used</div>
              <!-- Budget breakdown sub-items -->
              <div class="mt-3 pt-3 border-t border-gray-100 grid grid-cols-2 gap-1 text-xs">
                <div class="flex justify-between text-gray-400">
                  <span>🏕️ Camps</span>
                  <span>{{ data.latest_budget.budget_camps | number:'1.0-0' }}</span>
                </div>
                <div class="flex justify-between text-gray-400">
                  <span>📚 Formation</span>
                  <span>{{ data.latest_budget.budget_formation | number:'1.0-0' }}</span>
                </div>
                <div class="flex justify-between text-gray-400">
                  <span>🔧 Matériel</span>
                  <span>{{ data.latest_budget.budget_materiel | number:'1.0-0' }}</span>
                </div>
                <div class="flex justify-between text-gray-400">
                  <span>🏢 Admin</span>
                  <span>{{ data.latest_budget.budget_admin | number:'1.0-0' }}</span>
                </div>
              </div>
            </div>
            <ng-template #noBudget><div class="text-gray-400 text-sm">No budget data</div></ng-template>
          </div>

          <!-- Unit stats -->
          <div class="bg-white rounded-xl shadow p-5 border-l-4 border-blue-500">
            <div class="text-xs text-gray-400 uppercase tracking-wide mb-3">Unit Stats</div>
            <div class="space-y-2 text-sm">
              <div class="flex justify-between">
                <span class="text-gray-500">Total Members</span>
                <span class="font-bold text-blue-700">{{ data.unit?.total_members }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-500">Total Activities</span>
                <span class="font-bold text-green-700">{{ data.kpis?.total_activities }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-500">Total Participants</span>
                <span class="font-bold text-gray-700">{{ data.kpis?.total_participants | number }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-500">Avg Attendance</span>
                <span class="font-bold text-amber-600">{{ data.kpis?.avg_attendance * 100 | number:'1.0-0' }}%</span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-500">Total CO₂</span>
                <span class="font-bold text-teal-600">{{ data.kpis?.total_co2 | number:'1.0-0' }} kg</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Performance distribution -->
        <div class="grid grid-cols-3 gap-4 mb-6">
          <div class="bg-red-50 border border-red-200 rounded-xl p-4 text-center">
            <div class="text-3xl font-bold text-red-600">{{ data.kpis?.performance_dist?.Faible }}</div>
            <div class="text-xs text-red-500 font-medium mt-1">🔴 Low Performance</div>
          </div>
          <div class="bg-amber-50 border border-amber-200 rounded-xl p-4 text-center">
            <div class="text-3xl font-bold text-amber-600">{{ data.kpis?.performance_dist?.Moyen }}</div>
            <div class="text-xs text-amber-500 font-medium mt-1">🟡 Medium Performance</div>
          </div>
          <div class="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
            <div class="text-3xl font-bold text-green-600">{{ data.kpis?.performance_dist?.['Élevé'] }}</div>
            <div class="text-xs text-green-500 font-medium mt-1">🟢 High Performance</div>
          </div>
        </div>

        <!-- Monthly Trend + Activity by Type -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">

          <!-- Monthly Trend -->
          <div class="bg-white rounded-xl shadow p-6">
            <h2 class="text-base font-bold text-gray-700 mb-4">📈 Monthly Activity Trend</h2>
            <div *ngIf="data.trend?.length" class="flex items-end gap-1 h-28">
              <div *ngFor="let t of data.trend" class="flex flex-col items-center flex-1">
                <div class="w-full bg-green-500 rounded-t hover:bg-green-600 transition"
                     [style.height.px]="(t.count / maxTrendCount) * 96"
                     [title]="t.month + ': ' + t.count + ' activities'"></div>
                <div class="text-gray-400 mt-1" style="font-size:8px">{{ t.month?.slice(5) }}</div>
              </div>
            </div>
            <div *ngIf="!data.trend?.length" class="text-center text-gray-400 py-6">No data</div>
          </div>

          <!-- Activity by Type -->
          <div class="bg-white rounded-xl shadow p-6">
            <h2 class="text-base font-bold text-gray-700 mb-4">🎭 Activity Types</h2>
            <div *ngIf="data.activity_by_type?.length; else noByType" class="space-y-2">
              <div *ngFor="let t of data.activity_by_type" class="flex items-center gap-2">
                <div class="text-xs text-gray-500 w-24 truncate">{{ t.type }}</div>
                <div class="flex-1 bg-gray-100 rounded-full h-4 relative">
                  <div class="bg-blue-500 h-4 rounded-full transition-all"
                       [style.width.%]="(t.count / maxActivityType) * 100"></div>
                </div>
                <div class="text-xs font-bold text-gray-700 w-6 text-right">{{ t.count }}</div>
              </div>
            </div>
            <ng-template #noByType><div class="text-gray-400 text-sm py-4 text-center">No data</div></ng-template>
          </div>
        </div>

        <!-- Performance by Year -->
        <div class="bg-white rounded-xl shadow p-6 mb-6" *ngIf="data.perf_by_year?.length">
          <h2 class="text-base font-bold text-gray-700 mb-4">📅 Performance by Year</h2>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="bg-gray-50">
                <tr>
                  <th class="px-3 py-2 text-left text-gray-500 font-medium">Year</th>
                  <th class="px-3 py-2 text-right text-gray-500 font-medium">Activities</th>
                  <th class="px-3 py-2 text-right text-gray-500 font-medium">Participants</th>
                  <th class="px-3 py-2 text-right text-gray-500 font-medium">Avg Attendance</th>
                  <th class="px-3 py-2 text-right text-gray-500 font-medium">CO₂ (kg)</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let y of data.perf_by_year" class="border-t hover:bg-gray-50">
                  <td class="px-3 py-2 font-semibold text-gray-700">{{ y.year }}</td>
                  <td class="px-3 py-2 text-right">{{ y.activities }}</td>
                  <td class="px-3 py-2 text-right">{{ y.participants | number }}</td>
                  <td class="px-3 py-2 text-right">
                    <span [ngClass]="y.avg_attendance > 0.8 ? 'text-green-600' : y.avg_attendance > 0.6 ? 'text-amber-600' : 'text-red-500'">
                      {{ y.avg_attendance * 100 | number:'1.0-0' }}%
                    </span>
                  </td>
                  <td class="px-3 py-2 text-right text-teal-600">{{ y.co2 | number:'1.0-0' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- ═══════════════════════════════════════════════════════ -->
      <!-- ACTIVITIES TAB -->
      <!-- ═══════════════════════════════════════════════════════ -->
      <div *ngIf="!loading && activeTab === 'activities' && data">
        <div class="bg-white rounded-xl shadow overflow-hidden">
          <div class="overflow-auto" style="max-height: 600px;">
            <table class="w-full text-sm">
              <thead class="bg-green-700 text-white sticky top-0 z-10">
                <tr>
                  <th class="px-4 py-3 text-left">#</th>
                  <th class="px-4 py-3 text-left">Date</th>
                  <th class="px-4 py-3 text-left">Type</th>
                  <th class="px-4 py-3 text-left">Location</th>
                  <th class="px-4 py-3 text-right">Registered</th>
                  <th class="px-4 py-3 text-right">Present</th>
                  <th class="px-4 py-3 text-right">Attendance</th>
                  <th class="px-4 py-3 text-right">CO₂ (kg)</th>
                  <th class="px-4 py-3 text-center">Performance</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let a of data.recent_activities; let i = index" class="border-b hover:bg-gray-50">
                  <td class="px-4 py-2 text-gray-400 text-xs">{{ i + 1 }}</td>
                  <td class="px-4 py-2 text-gray-600">{{ a.date }}</td>
                  <td class="px-4 py-2">
                    <span class="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs font-medium">
                      {{ a.activity_type }}
                    </span>
                  </td>
                  <td class="px-4 py-2 text-gray-500 text-xs">{{ a.location || '—' }}</td>
                  <td class="px-4 py-2 text-right">{{ a.nb_inscrits }}</td>
                  <td class="px-4 py-2 text-right">{{ a.nb_presents }}</td>
                  <td class="px-4 py-2 text-right text-gray-500">{{ a.taux_presence * 100 | number:'1.0-0' }}%</td>
                  <td class="px-4 py-2 text-right text-teal-600">{{ a.co2_kg | number:'1.0-1' }}</td>
                  <td class="px-4 py-2 text-center">
                    <span class="px-2 py-0.5 rounded-full text-xs font-bold"
                          [ngClass]="a.performance_class === 'Élevé' ? 'bg-green-100 text-green-700'
                                    : a.performance_class === 'Moyen' ? 'bg-amber-100 text-amber-700'
                                    : 'bg-red-100 text-red-700'">
                      {{ a.performance_class === 'Élevé' ? '🟢 High'
                       : a.performance_class === 'Moyen' ? '🟡 Med' : '🔴 Low' }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div *ngIf="!data.recent_activities?.length" class="text-center text-gray-400 py-12">No activities.</div>
        </div>
      </div>

      <!-- ═══════════════════════════════════════════════════════ -->
      <!-- CO2 & TRANSPORT TAB -->
      <!-- ═══════════════════════════════════════════════════════ -->
      <div *ngIf="!loading && activeTab === 'co2' && data">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">

          <!-- CO2 by transport -->
          <div class="bg-white rounded-xl shadow p-6">
            <h2 class="text-base font-bold text-gray-700 mb-4">🚌 CO₂ by Transport Type</h2>
            <div *ngIf="data.co2_by_transport?.length; else noCo2">
              <div *ngFor="let t of data.co2_by_transport" class="mb-3">
                <div class="flex justify-between text-sm mb-1">
                  <span class="font-medium text-gray-700">{{ t.transport }}</span>
                  <span class="text-gray-500">{{ t.co2_kg | number:'1.0-0' }} kg</span>
                </div>
                <div class="w-full bg-gray-100 rounded-full h-3">
                  <div class="h-3 rounded-full transition-all"
                       [ngClass]="transportColor(t.transport)"
                       [style.width.%]="(t.co2_kg / maxCo2) * 100"></div>
                </div>
                <div class="text-xs text-gray-400 mt-0.5">{{ t.trips }} trips · {{ t.km | number:'1.0-0' }} km</div>
              </div>
            </div>
            <ng-template #noCo2><div class="text-gray-400 text-sm py-4 text-center">No CO₂ data</div></ng-template>
          </div>

          <!-- CO2 summary cards -->
          <div class="space-y-4">
            <div class="bg-teal-50 border border-teal-200 rounded-xl p-5">
              <div class="text-xs text-teal-600 uppercase tracking-wide">Total CO₂ Emitted</div>
              <div class="text-3xl font-bold text-teal-700 mt-1">{{ data.kpis?.total_co2 | number:'1.0-0' }} kg</div>
              <div class="text-xs text-teal-500 mt-1">equivalent to {{ (data.kpis?.total_co2 / 21 | number:'1.0-0') }} trees/year offset needed</div>
            </div>
            <div class="bg-blue-50 border border-blue-200 rounded-xl p-5">
              <div class="text-xs text-blue-600 uppercase tracking-wide">Most Used Transport</div>
              <div class="text-2xl font-bold text-blue-700 mt-1">{{ topTransport }}</div>
            </div>
            <div class="bg-green-50 border border-green-200 rounded-xl p-5">
              <div class="text-xs text-green-600 uppercase tracking-wide">Zero-Emission Trips</div>
              <div class="text-2xl font-bold text-green-700 mt-1">{{ zeroEmissionTrips }}</div>
              <div class="text-xs text-green-500 mt-1">Marche / Vélo activities</div>
            </div>
          </div>
        </div>
      </div>

      <!-- ═══════════════════════════════════════════════════════ -->
      <!-- PROJECTS TAB -->
      <!-- ═══════════════════════════════════════════════════════ -->
      <div *ngIf="!loading && activeTab === 'projects' && data">
        <div *ngIf="data.recent_projects?.length; else noProj">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div *ngFor="let p of data.recent_projects"
                 class="bg-white rounded-xl shadow p-5 border-l-4"
                 [ngClass]="p.status === 'terminé' ? 'border-green-400' : p.status === 'en_cours' ? 'border-blue-400' : 'border-gray-300'">
              <div class="flex justify-between items-start mb-2">
                <h3 class="font-bold text-gray-800">{{ p.title }}</h3>
                <span class="text-xs px-2 py-0.5 rounded-full font-medium"
                      [ngClass]="p.status === 'terminé' ? 'bg-green-100 text-green-700'
                                : p.status === 'en_cours' ? 'bg-blue-100 text-blue-700'
                                : 'bg-gray-100 text-gray-600'">
                  {{ p.status }}
                </span>
              </div>
              <div class="text-sm text-gray-500 space-y-1">
                <div>📍 {{ p.location }} · 📅 {{ p.season }} {{ p.year }}</div>
                <div>👥 {{ p.participants }} participants · 👤 {{ p.leaders_count }} leaders</div>
                <div>💰 Budget: {{ p.budget_depense | number:'1.0-0' }} / {{ p.budget_alloue | number:'1.0-0' }} TND</div>
                <div *ngIf="p.co2_kg">🌿 CO₂: {{ p.co2_kg | number:'1.0-0' }} kg</div>
              </div>
              <!-- Budget bar -->
              <div class="mt-3 w-full bg-gray-100 rounded-full h-1.5">
                <div class="h-1.5 rounded-full bg-blue-500"
                     [style.width.%]="p.budget_alloue ? (p.budget_depense / p.budget_alloue) * 100 : 0"></div>
              </div>
            </div>
          </div>
        </div>
        <ng-template #noProj>
          <div class="text-center text-gray-400 py-20">No projects found for this unit.</div>
        </ng-template>
      </div>

      <!-- ═══════════════════════════════════════════════════════ -->
      <!-- PREDICT TAB -->
      <!-- ═══════════════════════════════════════════════════════ -->
      <div *ngIf="!loading && activeTab === 'predict'">
        <!-- Auto-fill notice -->
        <div *ngIf="data" class="mb-4 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex items-center gap-3">
          <span class="text-blue-500 text-xl">🗄️</span>
          <div>
            <div class="text-sm font-semibold text-blue-700">Forms pre-filled from database</div>
            <div class="text-xs text-blue-500">
              Using {{ data.kpis?.total_activities }} activities · {{ data.unit?.total_members }} members ·
              {{ data.leader?.years_exp }} yrs experience · {{ data.latest_budget?.alloue | number:'1.0-0' }} TND budget
            </div>
          </div>
          <button (click)="autoFillForms(data)" class="ml-auto text-xs bg-blue-100 hover:bg-blue-200 text-blue-700 px-3 py-1.5 rounded-lg font-medium transition">
            ↺ Reload from DB
          </button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">

          <!-- Performance Predictor -->
          <div class="bg-white rounded-xl shadow p-6">
            <h2 class="text-lg font-bold text-gray-700 mb-4">🎯 Performance Score Predictor</h2>
            <div class="space-y-3">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Activities Count</label>
                  <input type="number" [(ngModel)]="perfForm.activities_count" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
                </div>
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Adherents</label>
                  <input type="number" [(ngModel)]="perfForm.adherents" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
                </div>
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Budget (TND)</label>
                  <input type="number" [(ngModel)]="perfForm.budget" min="0"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
                </div>
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Experience (years)</label>
                  <input type="number" [(ngModel)]="perfForm.experience_years" min="0"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
                </div>
              </div>
              <button (click)="predictPerformance()" [disabled]="perfLoading"
                      class="w-full bg-green-700 hover:bg-green-800 text-white py-2 rounded-lg text-sm font-semibold transition disabled:bg-green-400">
                {{ perfLoading ? '⏳ Predicting...' : '🎯 Predict Score' }}
              </button>
              <div *ngIf="perfResult" class="text-center p-4 rounded-xl border"
                   [ngClass]="perfResult.predicted_performance === 'Élevé' ? 'bg-green-50 border-green-200'
                             : perfResult.predicted_performance === 'Moyen' ? 'bg-amber-50 border-amber-200'
                             : 'bg-red-50 border-red-200'">
                <div class="text-xs font-semibold text-gray-500">Predicted Performance</div>
                <div class="text-3xl font-bold mt-1"
                     [ngClass]="perfResult.predicted_performance === 'Élevé' ? 'text-green-700'
                               : perfResult.predicted_performance === 'Moyen' ? 'text-amber-700' : 'text-red-700'">
                  {{ perfResult.predicted_performance === 'Élevé' ? '🟢 Excellent'
                   : perfResult.predicted_performance === 'Moyen' ? '🟡 Average' : '🔴 Critical' }}
                </div>
                <div class="text-sm text-gray-500 mt-1">
                  Confidence: <strong>{{ perfResult.confidence * 100 | number:'1.0-0' }}%</strong>
                </div>
              </div>
              <div *ngIf="perfError" class="text-red-500 text-sm">⚠️ {{ perfError }}</div>
            </div>
          </div>

          <!-- Camp Cost Predictor -->
          <div class="bg-white rounded-xl shadow p-6">
            <h2 class="text-lg font-bold text-gray-700 mb-4">⛺ Camp Cost Estimator</h2>
            <div class="space-y-3">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Adherents</label>
                  <input type="number" [(ngModel)]="campForm.nb_adherents" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                </div>
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Leaders</label>
                  <input type="number" [(ngModel)]="campForm.nb_leaders" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                </div>
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Duration (days)</label>
                  <input type="number" [(ngModel)]="campForm.duration_days" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                </div>
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Region</label>
                  <select [(ngModel)]="campForm.region_type"
                          class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="foret">Forêt</option>
                    <option value="montagne">Montagne</option>
                    <option value="plage">Plage</option>
                    <option value="ville">Ville</option>
                  </select>
                </div>
              </div>
              <div class="flex gap-3 text-sm">
                <label class="flex items-center gap-1"><input type="checkbox" [(ngModel)]="campForm.has_kitchen"> Kitchen</label>
                <label class="flex items-center gap-1"><input type="checkbox" [(ngModel)]="campForm.has_infirmary"> Infirmary</label>
                <label class="flex items-center gap-1"><input type="checkbox" [(ngModel)]="campForm.has_sports_field"> Sports</label>
              </div>
              <button (click)="predictCampCost()" [disabled]="campLoading"
                      class="w-full bg-blue-700 hover:bg-blue-800 text-white py-2 rounded-lg text-sm font-semibold transition disabled:bg-blue-400">
                {{ campLoading ? '⏳ Estimating...' : '💰 Estimate Cost' }}
              </button>
              <div *ngIf="campResult" class="text-center p-4 bg-blue-50 border border-blue-200 rounded-xl">
                <div class="text-xs font-semibold text-blue-500">Estimated Camp Cost</div>
                <div class="text-3xl font-bold text-blue-700 mt-1">{{ campResult.predicted_cost | number:'1.0-0' }} TND</div>
                <div class="text-xs text-gray-400 mt-1">per person: {{ (campResult.predicted_cost / campForm.nb_adherents) | number:'1.0-0' }} TND</div>
              </div>
              <div *ngIf="campError" class="text-red-500 text-sm">⚠️ {{ campError }}</div>
            </div>
          </div>

          <!-- SARIMA Forecast -->
          <div class="bg-white rounded-xl shadow p-6">
            <h2 class="text-lg font-bold text-gray-700 mb-1">📈 SARIMA Attendance Forecast</h2>
            <p class="text-xs text-gray-400 mb-4">Trained on all unit activity data from the database</p>
            <div class="space-y-3">
              <div>
                <label class="block text-xs text-gray-500 mb-1">Months ahead</label>
                <input type="number" [(ngModel)]="forecastSteps" min="1" max="24"
                       class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500">
              </div>
              <button (click)="runForecast()" [disabled]="forecastLoading"
                      class="w-full bg-purple-700 hover:bg-purple-800 text-white py-2 rounded-lg text-sm font-semibold transition disabled:bg-purple-400">
                {{ forecastLoading ? '⏳ Forecasting...' : '🔮 Run SARIMA Forecast' }}
              </button>
              <div *ngIf="forecastValues?.length" class="bg-purple-50 border border-purple-200 rounded-lg p-4">
                <div class="text-xs font-semibold text-purple-600 mb-3">
                  Predicted participants — next {{ forecastValues!.length }} months
                </div>
                <!-- Bar chart -->
                <div class="flex items-end gap-1 h-24">
                  <div *ngFor="let v of forecastValues; let i = index" class="flex flex-col items-center flex-1">
                    <div class="text-xs text-purple-700 font-bold mb-0.5" style="font-size:9px">{{ v }}</div>
                    <div class="w-full rounded-t transition-all"
                         [ngClass]="v === 0 ? 'bg-gray-200' : 'bg-purple-400 hover:bg-purple-600'"
                         [style.height.px]="maxForecast > 0 ? (v / maxForecast) * 72 : 4"
                         [title]="(forecastDates[i] || '+' + (i+1) + 'm') + ': ' + v + ' participants'"></div>
                    <div class="text-gray-400 mt-0.5 text-center" style="font-size:7px">
                      {{ forecastDates[i] ? forecastDates[i].slice(5) : ('+' + (i+1) + 'm') }}
                    </div>
                  </div>
                </div>
                <!-- Table -->
                <div class="mt-3 border-t pt-3 grid grid-cols-3 gap-1">
                  <div *ngFor="let v of forecastValues; let i = index"
                       class="flex justify-between bg-white border border-purple-100 rounded px-2 py-1 text-xs">
                    <span class="text-gray-400">{{ forecastDates[i] || ('+' + (i+1) + 'm') }}</span>
                    <strong class="text-purple-700">{{ v | number }}</strong>
                  </div>
                </div>
                <div *ngIf="forecastHasZero"
                     class="mt-2 text-xs text-amber-600 bg-amber-50 rounded p-2">
                  ⚠️ Some months show 0 (model predicted negative — clamped). Consider retraining with more data.
                </div>
              </div>
              <div *ngIf="forecastError" class="text-red-500 text-sm">⚠️ {{ forecastError }}</div>
            </div>
          </div>

          <!-- CO2 Predictor -->
          <div class="bg-white rounded-xl shadow p-6">
            <h2 class="text-lg font-bold text-gray-700 mb-4">🌿 CO₂ Emission Estimator</h2>
            <div class="space-y-3">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Transport</label>
                  <select [(ngModel)]="co2Form.transport_type"
                          class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
                    <option value="Bus">Bus</option>
                    <option value="Louage">Louage</option>
                    <option value="Train">Train</option>
                    <option value="Minibus">Minibus</option>
                    <option value="Marche">Marche / Vélo</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Distance (km)</label>
                  <input type="number" [(ngModel)]="co2Form.distance_km" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
                </div>
                <div>
                  <label class="block text-xs text-gray-500 mb-1">Passengers</label>
                  <input type="number" [(ngModel)]="co2Form.passengers" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
                </div>
              </div>
              <button (click)="predictCO2()" [disabled]="co2Loading"
                      class="w-full bg-teal-700 hover:bg-teal-800 text-white py-2 rounded-lg text-sm font-semibold transition disabled:bg-teal-400">
                {{ co2Loading ? '⏳ Calculating...' : '🌿 Calculate CO₂' }}
              </button>
              <div *ngIf="co2Result" class="text-center p-4 bg-teal-50 border border-teal-200 rounded-xl">
                <div class="text-xs font-semibold text-teal-500">Estimated CO₂ Emission</div>
                <div class="text-3xl font-bold text-teal-700 mt-1">{{ co2Result.predicted_co2 | number:'1.1-1' }} kg</div>
                <div class="text-xs text-gray-400 mt-1">{{ (co2Result.predicted_co2 / co2Form.passengers) | number:'1.2-2' }} kg per person</div>
              </div>
              <div *ngIf="co2Error" class="text-red-500 text-sm">⚠️ {{ co2Error }}</div>
            </div>
          </div>
        </div>
      </div>

      <div *ngIf="!loading && !data" class="text-center py-20 text-gray-400">
        Failed to load dashboard data.
      </div>
    </div>
    </div>
  `
})
export class UnitComponent implements OnInit {
  data: any = null;
  loading = true;
  activeTab = 'overview';
  tabs = [
    { key: 'overview',   label: 'Overview',    icon: '📊' },
    { key: 'activities', label: 'Activities',  icon: '📋' },
    { key: 'co2',        label: 'CO₂',         icon: '🌿' },
    { key: 'projects',   label: 'Projects',    icon: '📁' },
    { key: 'predict',    label: 'Predict',     icon: '🤖' }
  ];

  allUnits: any[] = [];
  selectedUnitId: number | null = null;

  // Predict forms
  perfForm = { activities_count: 10, adherents: 25, budget: 3000, experience_years: 3 };
  perfResult: any = null;
  perfLoading = false;
  perfError = '';

  campForm = { nb_adherents: 20, nb_leaders: 3, duration_days: 5, region_type: 'foret',
               has_kitchen: true, has_infirmary: false, has_sports_field: false, season: 'ete' };
  campResult: any = null;
  campLoading = false;
  campError = '';

  co2Form = { transport_type: 'Bus', distance_km: 80, passengers: 25 };
  co2Result: any = null;
  co2Loading = false;
  co2Error = '';

  forecastSteps = 6;
  forecastValues: number[] | null = null;
  forecastDates: string[] = [];
  forecastLoading = false;
  forecastError = '';

  get user() { return this.auth.currentUser; }
  get canSwitchUnit() { return ['admin', 'chief'].includes(this.user?.role ?? ''); }

  get maxTrendCount(): number {
    if (!this.data?.trend?.length) return 1;
    return Math.max(...this.data.trend.map((t: any) => t.count), 1);
  }

  get maxActivityType(): number {
    if (!this.data?.activity_by_type?.length) return 1;
    return Math.max(...this.data.activity_by_type.map((t: any) => t.count), 1);
  }

  get maxCo2(): number {
    if (!this.data?.co2_by_transport?.length) return 1;
    return Math.max(...this.data.co2_by_transport.map((t: any) => t.co2_kg), 1);
  }

  get maxForecast(): number {
    if (!this.forecastValues?.length) return 1;
    return Math.max(...this.forecastValues, 1);
  }

  get forecastHasZero(): boolean {
    return (this.forecastValues || []).includes(0);
  }

  get topTransport(): string {
    if (!this.data?.co2_by_transport?.length) return 'N/A';
    return this.data.co2_by_transport.reduce((a: any, b: any) => a.trips > b.trips ? a : b)?.transport || 'N/A';
  }

  get zeroEmissionTrips(): number {
    if (!this.data?.co2_by_transport?.length) return 0;
    const z = this.data.co2_by_transport.find((t: any) => ['Marche', 'Vélo'].includes(t.transport));
    return z?.trips || 0;
  }

  budgetPct(b: any): number {
    if (!b?.budget_alloue) return 0;
    return Math.min((b.budget_depense / b.budget_alloue) * 100, 100);
  }

  transportColor(t: string): string {
    const map: Record<string, string> = {
      'Bus': 'bg-blue-500', 'Louage': 'bg-orange-500', 'Train': 'bg-green-500',
      'Minibus': 'bg-purple-500', 'Marche': 'bg-teal-400', 'Vélo': 'bg-teal-400'
    };
    return map[t] || 'bg-gray-400';
  }

  constructor(private api: ApiService, private auth: AuthService, private http: HttpClient) {}

  ngOnInit() {
    if (this.canSwitchUnit) {
      this.http.get<any[]>('http://localhost:5001/api/units').subscribe({
        next: units => {
          this.allUnits = units;
          this.selectedUnitId = units[0]?.id ?? 1;
          this.loadDashboard(this.selectedUnitId!);
        },
        error: () => this.loadDashboard(1)
      });
    } else {
      this.loadDashboard();
    }
  }

  loadDashboard(unitId?: number) {
    this.loading = true;
    this.api.getUnitDashboard(unitId).subscribe({
      next: d => {
        this.data = d;
        this.loading = false;
        this.autoFillForms(d);
      },
      error: () => { this.loading = false; }
    });
  }

  /** Pre-fill all prediction forms from the unit's actual DB data */
  autoFillForms(d: any) {
    const kpis   = d?.kpis   || {};
    const unit   = d?.unit   || {};
    const leader = d?.leader || {};
    const budget = d?.latest_budget || {};

    // Resolve budget — field name from API is budget_alloue
    const budgetValue = budget.budget_alloue ?? budget.alloue
                        ?? kpis.total_budget ?? 3000;

    // Average participants per activity (use as camp size proxy)
    const avgParticipants = (kpis.total_activities && kpis.total_participants)
      ? Math.max(Math.round(kpis.total_participants / kpis.total_activities), 5)
      : 20;

    // ── Performance predictor ──────────────────────────────
    this.perfForm = {
      activities_count:  kpis.total_activities  ?? 10,
      adherents:         unit.total_members      ?? avgParticipants,
      budget:            Math.round(budgetValue) ?? 3000,
      experience_years:  leader.years_exp        ?? 3
    };

    // ── Camp cost estimator ────────────────────────────────
    this.campForm = {
      ...this.campForm,
      nb_adherents:  avgParticipants,
      nb_leaders:    Math.max(Math.ceil(avgParticipants / 8), 2),
      duration_days: 5
    };

    // ── CO₂ estimator — use highest-CO₂ transport mode ────
    const co2List: any[] = d?.co2_by_transport || [];
    if (co2List.length) {
      // Sort by co2_kg desc to get the most impactful transport
      const top = [...co2List].sort((a, b) => b.co2_kg - a.co2_kg)[0];
      this.co2Form = {
        transport_type: top.transport || 'Bus',
        distance_km:    top.km        ? Math.max(Math.round(top.km / Math.max(top.trips || 1, 1)), 10) : 80,
        passengers:     avgParticipants
      };
    }
  }

  switchUnit() {
    if (this.selectedUnitId) this.loadDashboard(this.selectedUnitId);
  }

  predictPerformance() {
    this.perfLoading = true; this.perfError = '';
    this.api.predictPerformance(this.perfForm).subscribe({
      next: r => { this.perfResult = r; this.perfLoading = false; },
      error: err => { this.perfError = err.error?.error || 'Prediction failed'; this.perfLoading = false; }
    });
  }

  predictCampCost() {
    this.campLoading = true; this.campError = '';
    this.api.predictCampCost(this.campForm).subscribe({
      next: r => { this.campResult = r; this.campLoading = false; },
      error: err => { this.campError = err.error?.error || 'Cost estimation failed'; this.campLoading = false; }
    });
  }

  predictCO2() {
    this.co2Loading = true; this.co2Error = '';
    this.api.predictCO2(this.co2Form).subscribe({
      next: r => { this.co2Result = r; this.co2Loading = false; },
      error: err => { this.co2Error = err.error?.error || 'CO₂ prediction failed'; this.co2Loading = false; }
    });
  }

  runForecast() {
    this.forecastLoading = true; this.forecastError = '';
    this.api.predictForecast({ steps: this.forecastSteps }).subscribe({
      next: r => {
        // API returns forecast as [{date, predicted_participants}, ...]
        // or results.sarima.predictions as flat number[]
        let raw: any[] = [];
        if (Array.isArray(r.forecast) && r.forecast.length) {
          // object array form
          if (typeof r.forecast[0] === 'object') {
            raw = r.forecast.map((f: any) => f.predicted_participants ?? f.value ?? 0);
          } else {
            raw = r.forecast;  // already numbers
          }
        } else if (r.results?.sarima?.predictions) {
          raw = r.results.sarima.predictions;
        } else if (r.predictions) {
          raw = r.predictions;
        }
        // Clamp negatives to 0 and round
        this.forecastValues = raw.map((v: number) => Math.max(0, Math.round(v)));
        // Store dates for display
        if (Array.isArray(r.forecast) && typeof r.forecast[0] === 'object') {
          this.forecastDates = r.forecast.map((f: any) => (f.date || '').slice(0, 7));
        } else {
          this.forecastDates = [];
        }
        this.forecastLoading = false;
      },
      error: err => { this.forecastError = err.error?.error || 'Forecast failed'; this.forecastLoading = false; }
    });
  }
}
