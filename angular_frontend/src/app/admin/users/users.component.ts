import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { ApiService } from '../../core/services/api.service';
import { Subscription, interval } from 'rxjs';
import { startWith, switchMap } from 'rxjs/operators';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  template: `
    <div class="flex min-h-screen bg-gray-50">
      <app-navbar></app-navbar>

      <div class="flex-1 ml-64 p-8">

        <!-- Page Header -->
        <div class="mb-6">
          <h1 class="text-3xl font-bold text-gray-800">⚙️ Panel d'Administration</h1>
          <p class="text-gray-500 mt-1">Gestion des utilisateurs, suivi des modèles ML et alertes système</p>
        </div>

        <!-- Tabs -->
        <div class="flex gap-1 mb-8 bg-white rounded-xl shadow p-1 w-fit">
          <button *ngFor="let tab of tabs" (click)="activeTab = tab.key"
                  class="px-5 py-2.5 rounded-lg text-sm font-semibold transition flex items-center gap-2"
                  [ngClass]="activeTab === tab.key ? 'bg-green-700 text-white' : 'text-gray-500 hover:bg-gray-100'">
            {{ tab.icon }} {{ tab.label }}
            <span *ngIf="tab.key === 'alerts' && unresolvedCount > 0"
                  class="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
              {{ unresolvedCount }}
            </span>
          </button>
        </div>

        <!-- ══════════════════ USERS TAB ══════════════════ -->
        <div *ngIf="activeTab === 'users'">
          <div class="flex items-center justify-between mb-6">
            <h2 class="text-xl font-bold text-gray-700">👥 Utilisateurs</h2>
            <button (click)="openCreate()"
                    class="bg-green-700 hover:bg-green-800 text-white px-5 py-2.5 rounded-lg font-semibold text-sm transition flex items-center gap-2">
              ➕ Ajouter un utilisateur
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
            <input [(ngModel)]="userSearch" placeholder="🔍 Rechercher nom, email, unité…"
                   class="flex-1 min-w-48 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
            <select [(ngModel)]="roleFilter"
                    class="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
              <option value="">Tous les rôles</option>
              <option value="admin">Admin</option>
              <option value="chief">Chef de Groupe</option>
              <option value="treasurer">Trésorier</option>
              <option value="unit_leader">Chef d'Unité</option>
            </select>
            <select [(ngModel)]="delegationFilter"
                    class="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
              <option value="">Toutes les délégations</option>
              <option *ngFor="let d of delegations" [value]="d.id">{{ d.name }}</option>
            </select>
            <span class="text-sm text-gray-500">{{ filteredUsers.length }} / {{ users.length }} utilisateurs</span>
          </div>

          <!-- Table -->
          <div class="bg-white rounded-xl shadow overflow-hidden">
            <div class="overflow-auto" style="max-height: 520px;">
              <table class="w-full text-sm">
                <thead class="bg-gray-50 border-b sticky top-0 z-10">
                  <tr>
                    <th class="px-4 py-3 text-left font-semibold text-gray-600">#</th>
                    <th class="px-4 py-3 text-left font-semibold text-gray-600">Nom</th>
                    <th class="px-4 py-3 text-left font-semibold text-gray-600">Email</th>
                    <th class="px-4 py-3 text-left font-semibold text-gray-600">Rôle</th>
                    <th class="px-4 py-3 text-left font-semibold text-gray-600">Délégation</th>
                    <th class="px-4 py-3 text-left font-semibold text-gray-600">Unité</th>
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
                      <button (click)="openEdit(u)" class="text-blue-600 hover:text-blue-800 mr-2 text-xs font-medium">✏️ Modifier</button>
                      <button (click)="deleteUser(u)" class="text-red-500 hover:text-red-700 text-xs font-medium">🗑</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div *ngIf="filteredUsers.length === 0" class="text-center py-10 text-gray-400">
              Aucun utilisateur ne correspond aux filtres.
            </div>
          </div>
        </div>

        <!-- ══════════════════ ML MODELS TAB ══════════════════ -->
        <div *ngIf="activeTab === 'models'">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-xl font-bold text-gray-700">🤖 Statut des modèles ML</h2>
            <div class="flex gap-2 flex-wrap justify-end">
              <button (click)="openPowerBI()" [disabled]="powerBiOpening"
                      class="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition disabled:opacity-50"
                      [ngClass]="powerBiExists ? 'bg-yellow-400 hover:bg-yellow-500 text-gray-900' : 'bg-gray-200 text-gray-500 cursor-not-allowed'"
                      [title]="powerBiExists ? 'Ouvrir Power BI' : 'Fichier Power BI non trouvé'">
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M21 3H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H3V5h18v14z"/>
                  <path d="M7 12h2v5H7zm4-3h2v8h-2zm4-3h2v11h-2z"/>
                </svg>
                {{ powerBiOpening ? '⏳ Ouverture…' : '📊 Power BI' }}
              </button>
              <button (click)="triggerRetrain()" [disabled]="retraining"
                      class="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg text-sm font-semibold transition disabled:opacity-50">
                {{ retraining ? '⏳ Réentraînement…' : '🔁 Réentraîner manuellement' }}
              </button>
              <button (click)="loadMLStatus(); loadTrainingSummary()" [disabled]="mlLoading"
                      class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition disabled:bg-blue-400">
                {{ mlLoading ? '⏳ Chargement...' : '🔄 Actualiser' }}
              </button>
            </div>
          </div>

          <div *ngIf="powerBiMsg" class="mb-3 px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2"
               [ngClass]="powerBiMsg.includes('opening') || powerBiMsg.includes('ouverture') ? 'bg-yellow-50 border border-yellow-300 text-yellow-800' : 'bg-red-50 border border-red-300 text-red-700'">
            📊 {{ powerBiMsg }}
          </div>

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
                  {{ m.active ? '✅ Actif' : '❌ Hors ligne' }}
                </span>
              </div>
            </div>

            <!-- Live Prediction Tests -->
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-lg font-bold text-gray-700">🧪 Tests en direct des modèles</h3>
              <div class="flex items-center gap-3">
                <span *ngIf="dbStats" class="text-xs text-blue-600 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1.5">
                  🗄️ Données DB — moy. {{ dbStats.perf_activities }} activités · {{ dbStats.perf_adherents }} membres · {{ dbStats.perf_budget | number }} TND
                </span>
                <button (click)="testAllModels()"
                        class="bg-green-700 hover:bg-green-800 text-white px-4 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-2">
                  ▶▶ Tout tester
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <!-- SVR Camp Cost -->
              <div class="bg-white rounded-xl shadow p-5 border-l-4 border-amber-400">
                <div class="flex items-center justify-between mb-2">
                  <div>
                    <div class="font-bold text-gray-700">💰 SVR — Coût Camp</div>
                    <div class="text-xs text-gray-400">Support Vector Regression</div>
                  </div>
                  <button (click)="testModel('camp-cost')" [disabled]="testLoading['camp-cost']"
                          class="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-50">
                    {{ testLoading['camp-cost'] ? '⏳' : '▶ Tester' }}
                  </button>
                </div>
                <div class="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1 mb-3" *ngIf="dbStats">
                  🗄️ {{ dbStats.camp_participants }} participants · {{ dbStats.camp_duration }} jours · région forêt
                </div>
                <div *ngIf="testResults['camp-cost']" class="space-y-1.5">
                  <div class="flex justify-between bg-amber-50 rounded-lg px-3 py-2">
                    <span class="text-xs text-gray-600">Coût prédit</span>
                    <span class="font-bold text-amber-700">{{ (testResults['camp-cost'].predicted_cost || testResults['camp-cost'].prediction) | number:'1.0-0' }} TND</span>
                  </div>
                  <div class="flex justify-between bg-gray-50 rounded-lg px-3 py-2">
                    <span class="text-xs text-gray-500">Modèle</span>
                    <span class="text-xs font-medium">{{ testResults['camp-cost'].model }}</span>
                  </div>
                  <div *ngIf="testResults['camp-cost'].error" class="text-red-500 text-xs">⚠️ {{ testResults['camp-cost'].error }}</div>
                </div>
              </div>

              <!-- Adherents -->
              <div class="bg-white rounded-xl shadow p-5 border-l-4 border-blue-400">
                <div class="flex items-center justify-between mb-2">
                  <div>
                    <div class="font-bold text-gray-700">📈 Rég. Linéaire — Adhérents</div>
                    <div class="text-xs text-gray-400">Linear Regression</div>
                  </div>
                  <button (click)="testModel('adherents')" [disabled]="testLoading['adherents']"
                          class="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-50">
                    {{ testLoading['adherents'] ? '⏳' : '▶ Tester' }}
                  </button>
                </div>
                <div class="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1 mb-3" *ngIf="dbStats">
                  🗄️ {{ dbStats.perf_activities }} activités · {{ dbStats.perf_budget | number }} TND · {{ dbStats.perf_exp }} ans exp.
                </div>
                <div *ngIf="testResults['adherents']" class="space-y-1.5">
                  <div class="flex justify-between bg-blue-50 rounded-lg px-3 py-2">
                    <span class="text-xs text-gray-600">Adhérents prédits</span>
                    <span class="font-bold text-blue-700">{{ (testResults['adherents'].predicted_adherents || testResults['adherents'].prediction) | number:'1.0-0' }}</span>
                  </div>
                  <div class="flex justify-between bg-gray-50 rounded-lg px-3 py-2">
                    <span class="text-xs text-gray-500">Modèle</span>
                    <span class="text-xs font-medium">{{ testResults['adherents'].model }}</span>
                  </div>
                  <div *ngIf="testResults['adherents'].error" class="text-red-500 text-xs">⚠️ {{ testResults['adherents'].error }}</div>
                </div>
              </div>

              <!-- CO2 -->
              <div class="bg-white rounded-xl shadow p-5 border-l-4 border-teal-400">
                <div class="flex items-center justify-between mb-2">
                  <div>
                    <div class="font-bold text-gray-700">🌿 Random Forest — CO₂</div>
                    <div class="text-xs text-gray-400">Random Forest Regressor</div>
                  </div>
                  <button (click)="testModel('co2')" [disabled]="testLoading['co2']"
                          class="bg-teal-500 hover:bg-teal-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-50">
                    {{ testLoading['co2'] ? '⏳' : '▶ Tester' }}
                  </button>
                </div>
                <div class="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1 mb-3" *ngIf="dbStats">
                  🗄️ {{ dbStats.co2_transport }} · {{ dbStats.co2_distance }} km · {{ dbStats.co2_passengers }} passagers
                </div>
                <div *ngIf="testResults['co2']" class="space-y-1.5">
                  <div class="flex justify-between bg-teal-50 rounded-lg px-3 py-2">
                    <span class="text-xs text-gray-600">CO₂ prédit</span>
                    <span class="font-bold text-teal-700">{{ (testResults['co2'].predicted_co2 || testResults['co2'].prediction) | number:'1.0-1' }} kg</span>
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
                    {{ testLoading['performance'] ? '⏳' : '▶ Tester' }}
                  </button>
                </div>
                <div class="text-xs text-blue-600 bg-blue-50 rounded px-2 py-1 mb-3" *ngIf="dbStats">
                  🗄️ {{ dbStats.perf_activities }} actes · {{ dbStats.perf_adherents }} membres · {{ dbStats.perf_budget | number }} TND
                </div>
                <div *ngIf="testResults['performance']" class="space-y-1.5">
                  <div class="flex justify-between bg-purple-50 rounded-lg px-3 py-2">
                    <span class="text-xs text-gray-600">Classe prédite</span>
                    <span class="font-bold text-purple-700">
                      {{ testResults['performance'].predicted_performance === 'Élevé' ? '🟢 Élevé'
                       : testResults['performance'].predicted_performance === 'Moyen' ? '🟡 Moyen' : '🔴 Faible' }}
                    </span>
                  </div>
                  <div class="flex justify-between bg-gray-50 rounded-lg px-3 py-2">
                    <span class="text-xs text-gray-500">Confiance</span>
                    <span class="text-xs font-bold"
                          [ngClass]="testResults['performance'].confidence >= 0.8 ? 'text-green-600' : 'text-amber-600'">
                      {{ testResults['performance'].confidence * 100 | number:'1.0-0' }}%
                    </span>
                  </div>
                  <div *ngIf="testResults['performance'].error" class="text-red-500 text-xs">⚠️ {{ testResults['performance'].error }}</div>
                </div>
              </div>
            </div>

            <!-- SARIMA Forecast -->
            <div class="bg-white rounded-xl shadow p-6 border-l-4 border-green-400 mb-8">
              <div class="flex items-center justify-between mb-2">
                <div>
                  <div class="font-bold text-gray-700">📊 SARIMA — Prévision Temporelle</div>
                  <div class="text-xs text-gray-400">Seasonal ARIMA · entraîné sur toutes les données d'activités</div>
                </div>
                <button (click)="testModel('forecast')" [disabled]="testLoading['forecast']"
                        class="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-50">
                  {{ testLoading['forecast'] ? '⏳' : '▶ Prévision 6 mois' }}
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

            <!-- Training Summary -->
            <div class="bg-white rounded-xl shadow p-6 mb-8">
              <div class="flex items-center justify-between mb-4">
                <h3 class="text-lg font-bold text-gray-700">📈 Historique d'entraînement (DB)</h3>
                <span class="text-xs text-gray-400">Mise à jour automatique tous les 50 nouveaux enregistrements</span>
              </div>
              <div *ngIf="trainingSummary.length === 0" class="text-center py-6 text-gray-400 text-sm">
                Chargement de l'historique…
              </div>
              <div class="overflow-auto" style="max-height:320px">
                <table class="w-full text-sm">
                  <thead class="bg-gray-50 sticky top-0">
                    <tr>
                      <th class="px-3 py-2 text-left text-xs text-gray-500">Modèle</th>
                      <th class="px-3 py-2 text-right text-xs text-gray-500">R² initial</th>
                      <th class="px-3 py-2 text-right text-xs text-gray-500">R² actuel</th>
                      <th class="px-3 py-2 text-right text-xs text-gray-500">Δ R²</th>
                      <th class="px-3 py-2 text-right text-xs text-gray-500">RMSE</th>
                      <th class="px-3 py-2 text-right text-xs text-gray-500">Réentraîn.</th>
                      <th class="px-3 py-2 text-right text-xs text-gray-500">Échantillons</th>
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
              <h3 class="text-lg font-bold text-gray-700 mb-4">⚠️ Unités à risque</h3>
              <div *ngIf="unitsRisk" class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div class="text-sm font-semibold text-red-600 mb-3">
                    🔴 Unités à risque ({{ unitsRisk.total_at_risk }})
                  </div>
                  <div *ngFor="let u of unitsRisk.at_risk_units"
                       class="bg-red-50 border border-red-200 rounded-lg p-3 mb-2 flex justify-between items-center">
                    <div>
                      <div class="font-bold text-sm">{{ u.unite }}</div>
                      <div class="text-xs text-gray-500">{{ u.nb_adherents }} adhérents · {{ u.budget }} TND</div>
                    </div>
                    <span class="bg-red-100 text-red-700 text-xs px-2 py-1 rounded-full font-bold">
                      {{ (u.engagement_rate * 100) | number:'1.0-0' }}% engagement
                    </span>
                  </div>
                </div>
                <div>
                  <div class="text-sm font-semibold text-gray-600 mb-3">📋 Vue d'ensemble</div>
                  <div *ngFor="let u of unitsRisk.all_units"
                       class="bg-gray-50 border rounded-lg p-3 mb-2 flex justify-between items-center">
                    <div>
                      <div class="font-bold text-sm">{{ u.unite }}</div>
                      <div class="text-xs text-gray-500">{{ u.nb_adherents }} adhérents · {{ u.budget }} TND</div>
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
                Charger l'analyse des risques
              </button>
            </div>
          </div>
        </div>

        <!-- ══════════════════ ALERTS TAB ══════════════════ -->
        <div *ngIf="activeTab === 'alerts'">
          <div class="flex items-center justify-between mb-6">
            <div class="flex items-center gap-3">
              <h2 class="text-xl font-bold text-gray-700">🔴 Alertes Système</h2>
              <span *ngIf="unresolvedCount > 0"
                    class="bg-red-100 text-red-700 text-sm font-bold px-3 py-1 rounded-full">
                {{ unresolvedCount }} non résolue{{ unresolvedCount > 1 ? 's' : '' }}
              </span>
            </div>
            <div class="flex items-center gap-2 text-xs text-gray-400">
              <div class="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              Actualisation automatique toutes les 15s
            </div>
          </div>

          <!-- Severity filter -->
          <div class="flex gap-2 mb-6">
            <button *ngFor="let f of alertFilters" (click)="alertSeverityFilter = f.value"
                    class="px-4 py-2 rounded-lg text-sm font-semibold transition"
                    [ngClass]="alertSeverityFilter === f.value ? 'bg-green-700 text-white' : 'bg-white text-gray-600 border hover:bg-gray-50'">
              {{ f.label }}
            </button>
          </div>

          <div *ngIf="alertsLoading" class="flex justify-center py-12">
            <div class="animate-spin rounded-full h-8 w-8 border-4 border-red-500 border-t-transparent"></div>
          </div>

          <div *ngIf="!alertsLoading">
            <div *ngIf="filteredAlerts.length === 0" class="bg-white rounded-xl shadow p-12 text-center">
              <div class="text-4xl mb-3">✅</div>
              <div class="text-lg font-semibold text-gray-700">Aucune alerte active</div>
              <div class="text-gray-400 text-sm mt-1">Le système fonctionne normalement</div>
            </div>

            <div class="space-y-3">
              <div *ngFor="let alert of filteredAlerts"
                   class="bg-white rounded-xl shadow p-5 border-l-4 flex items-start justify-between gap-4"
                   [ngClass]="alert.severity === 'critical' ? 'border-red-500' : alert.severity === 'high' ? 'border-orange-400' : 'border-yellow-400'">
                <div class="flex items-start gap-4 flex-1">
                  <div class="text-2xl mt-0.5">
                    {{ alert.severity === 'critical' ? '🔴' : alert.severity === 'high' ? '🟠' : '🟡' }}
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 mb-1">
                      <span class="font-bold text-gray-800">{{ translateAlertType(alert.alert_type) }}</span>
                      <span class="text-xs px-2 py-0.5 rounded-full font-bold"
                            [ngClass]="alert.severity === 'critical' ? 'bg-red-100 text-red-700' : alert.severity === 'high' ? 'bg-orange-100 text-orange-700' : 'bg-yellow-100 text-yellow-700'">
                        {{ translateSeverity(alert.severity) }}
                      </span>
                      <span *ngIf="alert.resolved"
                            class="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-bold">
                        ✅ Résolue
                      </span>
                    </div>
                    <p class="text-gray-600 text-sm mb-2">{{ alert.message }}</p>
                    <div class="text-xs text-gray-400">
                      {{ formatAlertDate(alert.created_at) }}
                    </div>
                  </div>
                </div>
                <button *ngIf="!alert.resolved" (click)="resolveAlert(alert)"
                        [disabled]="resolvingAlerts[alert.id]"
                        class="bg-green-700 hover:bg-green-800 text-white px-4 py-2 rounded-lg text-sm font-semibold transition disabled:opacity-50 whitespace-nowrap flex-shrink-0">
                  {{ resolvingAlerts[alert.id] ? '⏳...' : '✔ Résoudre' }}
                </button>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>

    <!-- ── User Modal ── -->
    <div *ngIf="showModal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div class="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div class="flex items-center justify-between p-6 border-b">
          <h2 class="text-xl font-bold">{{ isEdit ? 'Modifier l\'utilisateur' : 'Créer un utilisateur' }}</h2>
          <button (click)="closeModal()" class="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
        </div>
        <div class="p-6 space-y-4">
          <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1">Nom complet *</label>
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
              {{ isEdit ? 'Mot de passe (laisser vide pour conserver)' : 'Mot de passe *' }}
            </label>
            <input [(ngModel)]="form.password" type="password" placeholder="Min 6 caractères"
                   class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
          </div>
          <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1">Rôle *</label>
            <select [(ngModel)]="form.role"
                    class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
              <option value="admin">Administrateur</option>
              <option value="chief">Chef de Groupe</option>
              <option value="treasurer">Trésorier</option>
              <option value="unit_leader">Chef d'Unité</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-semibold text-gray-700 mb-1">Délégation</label>
            <select [(ngModel)]="form.delegation_id" (change)="onDelegationChange()"
                    class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
              <option [ngValue]="null">— Aucune —</option>
              <option *ngFor="let d of delegations" [value]="d.id">{{ d.name }}</option>
            </select>
          </div>
          <div *ngIf="form.role === 'unit_leader'">
            <label class="block text-sm font-semibold text-gray-700 mb-1">Unité</label>
            <select [(ngModel)]="form.unit_id"
                    class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500">
              <option [ngValue]="null">— Aucune —</option>
              <option *ngFor="let u of filteredUnits" [value]="u.id">{{ u.name }}</option>
            </select>
          </div>
          <div *ngIf="formError" class="text-red-600 text-sm">⚠️ {{ formError }}</div>
        </div>
        <div class="p-6 border-t flex gap-3 justify-end">
          <button (click)="closeModal()" class="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50">Annuler</button>
          <button (click)="submitForm()" [disabled]="saving"
                  class="px-5 py-2 bg-green-700 hover:bg-green-800 text-white rounded-lg text-sm font-semibold transition disabled:bg-green-400">
            {{ saving ? 'Enregistrement...' : (isEdit ? 'Mettre à jour' : 'Créer') }}
          </button>
        </div>
      </div>
    </div>
  `
})
export class UsersComponent implements OnInit, OnDestroy {
  activeTab = 'users';
  tabs = [
    { key: 'users',  label: 'Utilisateurs', icon: '👥' },
    { key: 'models', label: 'Modèles ML',   icon: '🤖' },
    { key: 'alerts', label: 'Alertes',      icon: '🔴' }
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
  dbStats: any = null;
  powerBiOpening = false;
  powerBiMsg = '';
  powerBiExists = false;
  modelCards: any[] = [];
  trainingSummary: any[] = [];
  retraining = false;
  retrainMsg = '';

  // ── Alerts ──
  alerts: any[] = [];
  alertsLoading = false;
  alertSeverityFilter = 'all';
  resolvingAlerts: Record<number, boolean> = {};
  unresolvedCount = 0;
  alertFilters = [
    { label: 'Tout', value: 'all' },
    { label: '🔴 Critique', value: 'critical' },
    { label: '🟠 Élevé', value: 'high' },
    { label: '🟡 Moyen', value: 'medium' }
  ];
  private alertSub: Subscription | null = null;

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
    // Poll alerts every 15 seconds
    this.alertSub = interval(15000).pipe(
      startWith(0),
      switchMap(() => this.api.getAlerts())
    ).subscribe({
      next: alerts => {
        this.alerts = alerts;
        this.unresolvedCount = alerts.filter(a => !a.resolved).length;
        this.alertsLoading = false;
      },
      error: () => { this.alertsLoading = false; }
    });
    this.alertsLoading = true;
  }

  ngOnDestroy() {
    if (this.alertSub) this.alertSub.unsubscribe();
  }

  // ── Alerts ──
  get filteredAlerts() {
    if (this.alertSeverityFilter === 'all') return this.alerts;
    return this.alerts.filter(a => a.severity === this.alertSeverityFilter);
  }

  resolveAlert(alert: any) {
    this.resolvingAlerts[alert.id] = true;
    this.api.resolveAlert(alert.id).subscribe({
      next: () => {
        alert.resolved = true;
        this.unresolvedCount = this.alerts.filter(a => !a.resolved).length;
        this.resolvingAlerts[alert.id] = false;
      },
      error: () => { this.resolvingAlerts[alert.id] = false; }
    });
  }

  translateAlertType(type: string): string {
    const map: Record<string, string> = {
      'data_drift': 'Dérive des données détectée',
      'model_performance': 'Baisse de performance du modèle',
      'low_r2': 'Score R² faible',
      'retrain_needed': 'Réentraînement nécessaire',
      'prediction_error': 'Erreur de prédiction',
      'system_error': 'Erreur système',
      'high_co2': 'Émissions CO₂ élevées',
      'budget_exceeded': 'Budget dépassé'
    };
    return map[type] || type;
  }

  translateSeverity(sev: string): string {
    const map: Record<string, string> = {
      'critical': 'Critique',
      'high': 'Élevé',
      'medium': 'Moyen',
      'low': 'Faible'
    };
    return map[sev] || sev;
  }

  formatAlertDate(dateStr: string): string {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toLocaleString('fr-FR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    } catch { return dateStr; }
  }

  // ── ML Methods ──
  loadDbStats() {
    this.api.getChiefDashboard().subscribe({
      next: d => {
        const kpis = d?.kpis || {};
        const topUnit = (d?.top_units || [])[0] || {};
        this.dbStats = {
          camp_participants: Math.round(kpis.avg_adherents || kpis.total_adherents / Math.max(kpis.total_units, 1) || 25),
          camp_duration: 5,
          camp_distance: 80,
          co2_distance: 80,
          co2_passengers: 25,
          co2_transport: 'Bus',
          perf_activities: Math.round(kpis.avg_activities_per_unit || topUnit.total_activities || 18),
          perf_adherents: Math.round(kpis.avg_adherents || topUnit.nb_adherents || 28),
          perf_budget: Math.round(kpis.avg_budget_per_unit || 4500),
          perf_exp: topUnit.experience || 5,
        };
      },
      error: () => {
        this.dbStats = {
          camp_participants: 25, camp_duration: 5, camp_distance: 80,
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
        this.retrainMsg = 'Réentraînement lancé ! Le journal sera mis à jour dans quelques secondes.';
        setTimeout(() => { this.loadTrainingSummary(); this.retrainMsg = ''; }, 4000);
      },
      error: () => { this.retraining = false; }
    });
  }

  loadMLStatus() {
    this.mlLoading = true;
    this.http.get<any>('http://localhost:8000/health').subscribe({
      next: h => {
        this.mlHealth = h;
        this.modelCards = [
          { name: 'SVR Camp Cost',      type: 'SVR Regression',         icon: '💰', active: h.models?.svr_camp_cost },
          { name: 'Adherents Forecast', type: 'Linear Regression',      icon: '📈', active: h.models?.adherents },
          { name: 'CO₂ Emission',       type: 'Random Forest Regressor',icon: '🌿', active: h.models?.co2_emission },
          { name: 'Performance',        type: 'RF Classifier',          icon: '🎯', active: h.models?.time_series },
          { name: 'SARIMA Forecast',    type: 'Seasonal ARIMA',         icon: '📊', active: h.models?.sarima },
        ];
        this.mlLoading = false;
        this.loadUnitsRisk();
      },
      error: () => { this.mlLoading = false; }
    });
  }

  get modelPayloads(): Record<string, any> {
    const s = this.dbStats || {};
    return {
      'camp-cost': {
        nb_adherents: s.camp_participants || 25, nb_leaders: Math.ceil((s.camp_participants || 25) / 8),
        duration_days: s.camp_duration || 5, region_type: 'foret',
        has_kitchen: true, has_infirmary: false, has_sports_field: false, season: 'ete'
      },
      'adherents':   { activities_count: s.perf_activities || 18, budget: s.perf_budget || 4500,
                       experience_years: s.perf_exp || 5, unit_type: 'Scouts' },
      'co2':         { transport_type: s.co2_transport || 'Bus', distance_km: s.co2_distance || 80,
                       passengers: s.co2_passengers || 25 },
      'performance': { activities_count: s.perf_activities || 18, adherents: s.perf_adherents || 28,
                       budget: s.perf_budget || 4500, experience_years: s.perf_exp || 5 },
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
    ['camp-cost', 'adherents', 'co2', 'performance', 'forecast'].forEach(t => this.testModel(t));
  }

  openPowerBI() {
    this.powerBiOpening = true;
    this.powerBiMsg = '';
    this.api.openPowerBI().subscribe({
      next: () => { this.powerBiOpening = false; this.powerBiMsg = 'Power BI Desktop est en cours d\'ouverture…'; setTimeout(() => this.powerBiMsg = '', 4000); },
      error: (e: any) => { this.powerBiOpening = false; this.powerBiMsg = e.error?.error || 'Impossible d\'ouvrir le fichier.'; }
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
      const matchDel  = !this.delegationFilter || u.delegation_id == this.delegationFilter;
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
      { label: 'Admins',         count: c['admin'],       color: 'text-purple-600' },
      { label: 'Chefs de Groupe',count: c['chief'],       color: 'text-blue-600' },
      { label: 'Trésoriers',     count: c['treasurer'],   color: 'text-amber-600' },
      { label: 'Chefs d\'Unité', count: c['unit_leader'], color: 'text-green-600' }
    ];
  }

  getRoleBadge(role: string) {
    return ({ admin: 'bg-purple-100 text-purple-700', chief: 'bg-blue-100 text-blue-700',
              treasurer: 'bg-amber-100 text-amber-700', unit_leader: 'bg-green-100 text-green-700' } as Record<string,string>)[role]
           || 'bg-gray-100 text-gray-700';
  }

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
      this.formError = 'Nom, email et mot de passe sont requis.'; return;
    }
    this.saving = true; this.formError = '';
    const payload = { ...this.form };
    if (this.isEdit && !payload.password) delete payload.password;
    const obs = this.isEdit ? this.api.updateUser(this.editId!, payload) : this.api.createUser(payload);
    obs.subscribe({
      next: () => { this.saving = false; this.closeModal(); this.loadUsers(); },
      error: err => { this.saving = false; this.formError = err.error?.error || 'Échec de l\'enregistrement.'; }
    });
  }

  deleteUser(user: any) {
    if (!confirm(`Supprimer l'utilisateur "${user.full_name || user.name}" ?`)) return;
    this.api.deleteUser(user.id).subscribe(() => this.loadUsers());
  }
}
