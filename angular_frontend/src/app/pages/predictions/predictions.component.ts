import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-predictions',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  template: `
    <div class="flex min-h-screen bg-gray-50">
      <app-navbar></app-navbar>

      <div class="flex-1 ml-64 p-8">

        <!-- Header -->
        <div class="mb-8">
          <h1 class="text-3xl font-bold text-gray-800">🤖 Centre de Prédictions IA</h1>
          <p class="text-gray-500 mt-2 text-lg">Des outils intelligents pour mieux planifier vos activités scouts</p>
        </div>

        <!-- Grid of model cards -->
        <div class="grid grid-cols-1 xl:grid-cols-2 gap-8">

          <!-- ══════════════════════════════════════════════════════ -->
          <!-- MODEL 1 — Budget Camp (SVR) -->
          <!-- ══════════════════════════════════════════════════════ -->
          <div class="bg-white rounded-2xl shadow-md border-l-4 border-amber-400 p-6">
            <div class="flex items-start justify-between mb-4">
              <div class="flex items-center gap-3">
                <span class="text-4xl">💰</span>
                <div>
                  <h2 class="text-xl font-bold text-gray-800">Planificateur de Budget Camp</h2>
                  <p class="text-gray-500 text-sm">Calculez le budget nécessaire pour organiser un camp scout</p>
                </div>
              </div>
            </div>

            <div class="bg-amber-50 rounded-lg px-3 py-2 mb-4 flex items-center gap-2">
              <span class="text-xs font-semibold text-amber-700">Utilisé par:</span>
              <span class="text-xs bg-amber-200 text-amber-800 px-2 py-0.5 rounded-full">Trésorier</span>
              <span class="text-xs bg-amber-200 text-amber-800 px-2 py-0.5 rounded-full">Chef d'Unité</span>
            </div>

            <!-- Form -->
            <div class="space-y-3 mb-4">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Nombre d'adhérents</label>
                  <input type="number" [(ngModel)]="campForm.nb_adherents" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400">
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Nombre de chefs</label>
                  <input type="number" [(ngModel)]="campForm.nb_leaders" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400">
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Durée (jours)</label>
                  <input type="number" [(ngModel)]="campForm.duration_days" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400">
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Type de région</label>
                  <select [(ngModel)]="campForm.region_type"
                          class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400">
                    <option value="foret">Forêt</option>
                    <option value="montagne">Montagne</option>
                    <option value="plage">Plage</option>
                    <option value="ville">Ville</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Saison</label>
                  <select [(ngModel)]="campForm.season"
                          class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400">
                    <option value="ete">Été</option>
                    <option value="printemps">Printemps</option>
                    <option value="automne">Automne</option>
                    <option value="hiver">Hiver</option>
                  </select>
                </div>
              </div>
              <div class="flex gap-4 text-sm text-gray-600">
                <label class="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="campForm.has_kitchen" class="accent-amber-500"> Cuisine
                </label>
                <label class="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="campForm.has_infirmary" class="accent-amber-500"> Infirmerie
                </label>
                <label class="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="campForm.has_sports_field" class="accent-amber-500"> Sports
                </label>
              </div>
            </div>

            <button (click)="predictCampCost()" [disabled]="testLoading['camp-cost']"
                    class="w-full bg-amber-500 hover:bg-amber-600 text-white py-2.5 rounded-xl font-bold text-sm transition disabled:opacity-60 mb-4">
              {{ testLoading['camp-cost'] ? '⏳ Calcul en cours...' : '💰 Lancer la prédiction' }}
            </button>

            <!-- Result -->
            <div *ngIf="testResults['camp-cost']" class="bg-amber-50 border border-amber-200 rounded-xl p-4 text-center">
              <div *ngIf="testResults['camp-cost'].error" class="text-red-500 text-sm">
                ⚠️ {{ testResults['camp-cost'].error }}
              </div>
              <div *ngIf="!testResults['camp-cost'].error">
                <div class="text-xs text-amber-600 font-semibold uppercase tracking-wide mb-1">Coût estimé du camp</div>
                <div class="text-4xl font-bold text-amber-700">
                  {{ (testResults['camp-cost'].predicted_cost || testResults['camp-cost'].prediction) | number:'1.0-0' }}
                  <span class="text-xl font-normal">TND</span>
                </div>
                <div class="text-xs text-gray-500 mt-1">
                  Soit {{ ((testResults['camp-cost'].predicted_cost || testResults['camp-cost'].prediction) / campForm.nb_adherents) | number:'1.0-0' }} TND / adhérent
                </div>
              </div>
            </div>

            <div class="mt-3 text-xs text-gray-400 text-right">Modèle technique: SVR Regression</div>
          </div>

          <!-- ══════════════════════════════════════════════════════ -->
          <!-- MODEL 2 — Adherents (Linear Regression) -->
          <!-- ══════════════════════════════════════════════════════ -->
          <div class="bg-white rounded-2xl shadow-md border-l-4 border-blue-400 p-6">
            <div class="flex items-start justify-between mb-4">
              <div class="flex items-center gap-3">
                <span class="text-4xl">👥</span>
                <div>
                  <h2 class="text-xl font-bold text-gray-800">Prévision des Adhérents</h2>
                  <p class="text-gray-500 text-sm">Anticipez combien de membres rejoindront votre unité</p>
                </div>
              </div>
            </div>

            <div class="bg-blue-50 rounded-lg px-3 py-2 mb-4 flex items-center gap-2">
              <span class="text-xs font-semibold text-blue-700">Utilisé par:</span>
              <span class="text-xs bg-blue-200 text-blue-800 px-2 py-0.5 rounded-full">Chef de Groupe</span>
            </div>

            <div class="space-y-3 mb-4">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Nombre d'activités</label>
                  <input type="number" [(ngModel)]="adherentsForm.activities_count" min="0"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400">
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Budget (TND)</label>
                  <input type="number" [(ngModel)]="adherentsForm.budget" min="0"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400">
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Années d'expérience</label>
                  <input type="number" [(ngModel)]="adherentsForm.experience_years" min="0"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400">
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Type d'unité</label>
                  <select [(ngModel)]="adherentsForm.unit_type"
                          class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400">
                    <option value="Scouts">Scouts</option>
                    <option value="Louveteaux">Louveteaux</option>
                    <option value="Routiers">Routiers</option>
                    <option value="Eclaireurs">Éclaireurs</option>
                  </select>
                </div>
              </div>
            </div>

            <button (click)="predictAdherents()" [disabled]="testLoading['adherents']"
                    class="w-full bg-blue-500 hover:bg-blue-600 text-white py-2.5 rounded-xl font-bold text-sm transition disabled:opacity-60 mb-4">
              {{ testLoading['adherents'] ? '⏳ Calcul en cours...' : '👥 Lancer la prédiction' }}
            </button>

            <div *ngIf="testResults['adherents']" class="bg-blue-50 border border-blue-200 rounded-xl p-4 text-center">
              <div *ngIf="testResults['adherents'].error" class="text-red-500 text-sm">
                ⚠️ {{ testResults['adherents'].error }}
              </div>
              <div *ngIf="!testResults['adherents'].error">
                <div class="text-xs text-blue-600 font-semibold uppercase tracking-wide mb-1">Adhérents prévus</div>
                <div class="text-4xl font-bold text-blue-700">
                  {{ (testResults['adherents'].predicted_adherents || testResults['adherents'].prediction) | number:'1.0-0' }}
                  <span class="text-xl font-normal">membres</span>
                </div>
                <div class="text-xs text-gray-500 mt-1">Estimation pour la prochaine période</div>
              </div>
            </div>

            <div class="mt-3 text-xs text-gray-400 text-right">Modèle technique: Régression Linéaire</div>
          </div>

          <!-- ══════════════════════════════════════════════════════ -->
          <!-- MODEL 3 — CO2 (Random Forest) -->
          <!-- ══════════════════════════════════════════════════════ -->
          <div class="bg-white rounded-2xl shadow-md border-l-4 border-teal-400 p-6">
            <div class="flex items-start justify-between mb-4">
              <div class="flex items-center gap-3">
                <span class="text-4xl">🌿</span>
                <div>
                  <h2 class="text-xl font-bold text-gray-800">Calculateur Empreinte Carbone</h2>
                  <p class="text-gray-500 text-sm">Mesurez l'impact environnemental de vos déplacements</p>
                </div>
              </div>
            </div>

            <div class="bg-teal-50 rounded-lg px-3 py-2 mb-4 flex items-center gap-2">
              <span class="text-xs font-semibold text-teal-700">Utilisé par:</span>
              <span class="text-xs bg-teal-200 text-teal-800 px-2 py-0.5 rounded-full">Tous les acteurs</span>
            </div>

            <div class="space-y-3 mb-4">
              <div class="grid grid-cols-2 gap-3">
                <div class="col-span-2">
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Moyen de transport</label>
                  <select [(ngModel)]="co2Form.transport_type"
                          class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400">
                    <option value="Bus">🚌 Bus</option>
                    <option value="Train">🚂 Train</option>
                    <option value="Louage">🚐 Louage</option>
                    <option value="Minibus">🚐 Minibus</option>
                    <option value="Marche">🚶 Marche</option>
                    <option value="Vélo">🚴 Vélo</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Distance (km)</label>
                  <input type="number" [(ngModel)]="co2Form.distance_km" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400">
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Nombre de passagers</label>
                  <input type="number" [(ngModel)]="co2Form.passengers" min="1"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400">
                </div>
              </div>
            </div>

            <button (click)="predictCO2()" [disabled]="testLoading['co2']"
                    class="w-full bg-teal-500 hover:bg-teal-600 text-white py-2.5 rounded-xl font-bold text-sm transition disabled:opacity-60 mb-4">
              {{ testLoading['co2'] ? '⏳ Calcul en cours...' : '🌿 Lancer la prédiction' }}
            </button>

            <div *ngIf="testResults['co2']" class="rounded-xl p-4 text-center border"
                 [ngClass]="co2Level === 'low' ? 'bg-green-50 border-green-300' : co2Level === 'medium' ? 'bg-amber-50 border-amber-300' : 'bg-red-50 border-red-300'">
              <div *ngIf="testResults['co2'].error" class="text-red-500 text-sm">
                ⚠️ {{ testResults['co2'].error }}
              </div>
              <div *ngIf="!testResults['co2'].error">
                <div class="text-xs font-semibold uppercase tracking-wide mb-1"
                     [ngClass]="co2Level === 'low' ? 'text-green-600' : co2Level === 'medium' ? 'text-amber-600' : 'text-red-600'">
                  {{ co2Level === 'low' ? '🟢 Faible impact' : co2Level === 'medium' ? '🟡 Impact modéré' : '🔴 Impact élevé' }}
                </div>
                <div class="text-4xl font-bold"
                     [ngClass]="co2Level === 'low' ? 'text-green-700' : co2Level === 'medium' ? 'text-amber-700' : 'text-red-700'">
                  {{ (testResults['co2'].predicted_co2 || testResults['co2'].prediction) | number:'1.1-1' }}
                  <span class="text-xl font-normal">kg CO₂</span>
                </div>
                <div class="text-xs text-gray-500 mt-1">
                  Soit {{ ((testResults['co2'].predicted_co2 || testResults['co2'].prediction) / co2Form.passengers) | number:'1.2-2' }} kg / personne
                </div>
              </div>
            </div>

            <div class="mt-3 text-xs text-gray-400 text-right">Modèle technique: Random Forest Régression</div>
          </div>

          <!-- ══════════════════════════════════════════════════════ -->
          <!-- MODEL 4 — Performance (RF Classifier) -->
          <!-- ══════════════════════════════════════════════════════ -->
          <div class="bg-white rounded-2xl shadow-md border-l-4 border-purple-400 p-6">
            <div class="flex items-start justify-between mb-4">
              <div class="flex items-center gap-3">
                <span class="text-4xl">🎯</span>
                <div>
                  <h2 class="text-xl font-bold text-gray-800">Évaluation de Performance Unité</h2>
                  <p class="text-gray-500 text-sm">Évaluez si votre unité est sur la bonne voie</p>
                </div>
              </div>
            </div>

            <div class="bg-purple-50 rounded-lg px-3 py-2 mb-4 flex items-center gap-2">
              <span class="text-xs font-semibold text-purple-700">Utilisé par:</span>
              <span class="text-xs bg-purple-200 text-purple-800 px-2 py-0.5 rounded-full">Chef de Groupe</span>
              <span class="text-xs bg-purple-200 text-purple-800 px-2 py-0.5 rounded-full">Chef d'Unité</span>
            </div>

            <div class="space-y-3 mb-4">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Nombre d'activités</label>
                  <input type="number" [(ngModel)]="perfForm.activities_count" min="0"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Nombre d'adhérents</label>
                  <input type="number" [(ngModel)]="perfForm.adherents" min="0"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Budget (TND)</label>
                  <input type="number" [(ngModel)]="perfForm.budget" min="0"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                </div>
                <div>
                  <label class="block text-xs font-semibold text-gray-600 mb-1">Années d'expérience</label>
                  <input type="number" [(ngModel)]="perfForm.experience_years" min="0"
                         class="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                </div>
              </div>
            </div>

            <button (click)="predictPerformance()" [disabled]="testLoading['performance']"
                    class="w-full bg-purple-500 hover:bg-purple-600 text-white py-2.5 rounded-xl font-bold text-sm transition disabled:opacity-60 mb-4">
              {{ testLoading['performance'] ? '⏳ Calcul en cours...' : '🎯 Lancer la prédiction' }}
            </button>

            <div *ngIf="testResults['performance']" class="rounded-xl p-4 text-center border"
                 [ngClass]="perfClass === 'Élevé' ? 'bg-green-50 border-green-300' : perfClass === 'Moyen' ? 'bg-amber-50 border-amber-300' : 'bg-red-50 border-red-300'">
              <div *ngIf="testResults['performance'].error" class="text-red-500 text-sm">
                ⚠️ {{ testResults['performance'].error }}
              </div>
              <div *ngIf="!testResults['performance'].error">
                <div class="text-xs font-semibold uppercase tracking-wide mb-2 text-gray-500">Performance prédite</div>
                <div class="text-4xl font-bold mb-2"
                     [ngClass]="perfClass === 'Élevé' ? 'text-green-700' : perfClass === 'Moyen' ? 'text-amber-700' : 'text-red-700'">
                  {{ perfClass === 'Élevé' ? '🟢 Élevée' : perfClass === 'Moyen' ? '🟡 Moyenne' : '🔴 Faible' }}
                </div>
                <div class="inline-block px-4 py-1 rounded-full text-sm font-bold"
                     [ngClass]="perfClass === 'Élevé' ? 'bg-green-100 text-green-800' : perfClass === 'Moyen' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'">
                  Confiance: {{ (testResults['performance'].confidence * 100) | number:'1.0-0' }}%
                </div>
              </div>
            </div>

            <div class="mt-3 text-xs text-gray-400 text-right">Modèle technique: Random Forest Classifieur</div>
          </div>

          <!-- ══════════════════════════════════════════════════════ -->
          <!-- MODEL 5 — SARIMA Forecast (full width) -->
          <!-- ══════════════════════════════════════════════════════ -->
          <div class="xl:col-span-2 bg-white rounded-2xl shadow-md border-l-4 border-green-500 p-6">
            <div class="flex items-start justify-between mb-4">
              <div class="flex items-center gap-3">
                <span class="text-4xl">📅</span>
                <div>
                  <h2 class="text-xl font-bold text-gray-800">Prévision des Participants</h2>
                  <p class="text-gray-500 text-sm">Planifiez vos ressources pour les 6 prochains mois — analyse automatique des tendances historiques</p>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-4 mb-4">
              <div class="bg-green-50 rounded-lg px-3 py-2 flex items-center gap-2">
                <span class="text-xs font-semibold text-green-700">Utilisé par:</span>
                <span class="text-xs bg-green-200 text-green-800 px-2 py-0.5 rounded-full">Chef de Groupe</span>
                <span class="text-xs bg-green-200 text-green-800 px-2 py-0.5 rounded-full">Trésorier</span>
              </div>
              <div class="flex-1 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 text-xs text-blue-600">
                ℹ️ Ce modèle analyse automatiquement toutes les données historiques pour prédire les 6 prochains mois
              </div>
            </div>

            <button (click)="predictForecast()" [disabled]="testLoading['forecast']"
                    class="bg-green-600 hover:bg-green-700 text-white px-8 py-2.5 rounded-xl font-bold text-sm transition disabled:opacity-60 mb-6">
              {{ testLoading['forecast'] ? '⏳ Calcul en cours...' : '📅 Lancer la prévision 6 mois' }}
            </button>

            <div *ngIf="testResults['forecast']">
              <div *ngIf="testResults['forecast'].error" class="text-red-500 text-sm">
                ⚠️ {{ testResults['forecast'].error }}
              </div>
              <div *ngIf="forecastValues.length > 0">
                <div class="text-sm font-semibold text-gray-600 mb-4">Participants prévus — 6 prochains mois</div>
                <!-- Timeline -->
                <div class="grid grid-cols-3 md:grid-cols-6 gap-3 mb-4">
                  <div *ngFor="let v of forecastValues; let i = index"
                       class="bg-green-50 border-2 border-green-200 rounded-xl p-4 text-center hover:border-green-400 transition">
                    <div class="text-xs text-gray-400 mb-1">
                      {{ forecastDates[i] || ('+' + (i + 1) + ' mois') }}
                    </div>
                    <div class="text-2xl font-bold text-green-700">{{ v | number }}</div>
                    <div class="text-xs text-gray-400 mt-1">participants</div>
                    <!-- Mini bar -->
                    <div class="mt-2 w-full bg-green-100 rounded-full h-1.5">
                      <div class="bg-green-500 h-1.5 rounded-full"
                           [style.width]="forecastMaxVal > 0 ? ((v / forecastMaxVal) * 100) + '%' : '0%'"></div>
                    </div>
                  </div>
                </div>
                <div class="text-xs text-gray-400">Total prévu: <strong class="text-green-700">{{ forecastTotal | number }}</strong> participants sur 6 mois</div>
              </div>
            </div>

            <div class="mt-4 text-xs text-gray-400 text-right">Modèle technique: SARIMA — Analyse de Séries Temporelles</div>
          </div>

        </div>
      </div>
    </div>
  `
})
export class PredictionsComponent implements OnInit {
  testResults: Record<string, any> = {};
  testLoading: Record<string, boolean> = {
    'camp-cost': false,
    'adherents': false,
    'co2': false,
    'performance': false,
    'forecast': false
  };

  // Forms with realistic defaults for Tunisia scouts
  campForm = {
    nb_adherents: 25,
    nb_leaders: 4,
    duration_days: 5,
    region_type: 'foret',
    season: 'ete',
    has_kitchen: true,
    has_infirmary: false,
    has_sports_field: false
  };

  adherentsForm = {
    activities_count: 18,
    budget: 4500,
    experience_years: 5,
    unit_type: 'Scouts'
  };

  co2Form = {
    transport_type: 'Bus',
    distance_km: 80,
    passengers: 25
  };

  perfForm = {
    activities_count: 18,
    adherents: 28,
    budget: 4500,
    experience_years: 5
  };

  forecastValues: number[] = [];
  forecastDates: string[] = [];

  constructor(private api: ApiService) {}

  ngOnInit() {}

  get co2Level(): string {
    const val = this.testResults['co2']?.predicted_co2 || this.testResults['co2']?.prediction || 0;
    if (val < 50) return 'low';
    if (val < 200) return 'medium';
    return 'high';
  }

  get perfClass(): string {
    return this.testResults['performance']?.predicted_performance || '';
  }

  get forecastMaxVal(): number {
    if (!this.forecastValues.length) return 1;
    return Math.max(...this.forecastValues, 1);
  }

  get forecastTotal(): number {
    return this.forecastValues.reduce((a, b) => a + b, 0);
  }

  predictCampCost() {
    this.testLoading['camp-cost'] = true;
    this.testResults['camp-cost'] = null;
    this.api.predictCampCost(this.campForm).subscribe({
      next: r => { this.testResults['camp-cost'] = r; this.testLoading['camp-cost'] = false; },
      error: e => {
        this.testResults['camp-cost'] = { error: e.error?.detail || e.error?.error || 'Erreur de connexion au modèle.' };
        this.testLoading['camp-cost'] = false;
      }
    });
  }

  predictAdherents() {
    this.testLoading['adherents'] = true;
    this.testResults['adherents'] = null;
    this.api.predictAdherents(this.adherentsForm).subscribe({
      next: r => { this.testResults['adherents'] = r; this.testLoading['adherents'] = false; },
      error: e => {
        this.testResults['adherents'] = { error: e.error?.detail || e.error?.error || 'Erreur de connexion au modèle.' };
        this.testLoading['adherents'] = false;
      }
    });
  }

  predictCO2() {
    this.testLoading['co2'] = true;
    this.testResults['co2'] = null;
    this.api.predictCO2(this.co2Form).subscribe({
      next: r => { this.testResults['co2'] = r; this.testLoading['co2'] = false; },
      error: e => {
        this.testResults['co2'] = { error: e.error?.detail || e.error?.error || 'Erreur de connexion au modèle.' };
        this.testLoading['co2'] = false;
      }
    });
  }

  predictPerformance() {
    this.testLoading['performance'] = true;
    this.testResults['performance'] = null;
    this.api.predictPerformance(this.perfForm).subscribe({
      next: r => { this.testResults['performance'] = r; this.testLoading['performance'] = false; },
      error: e => {
        this.testResults['performance'] = { error: e.error?.detail || e.error?.error || 'Erreur de connexion au modèle.' };
        this.testLoading['performance'] = false;
      }
    });
  }

  predictForecast() {
    this.testLoading['forecast'] = true;
    this.testResults['forecast'] = null;
    this.forecastValues = [];
    this.forecastDates = [];
    this.api.predictForecast({ steps: 6 }).subscribe({
      next: r => {
        this.testResults['forecast'] = r;
        let raw: any[] = [];
        if (Array.isArray(r.forecast) && r.forecast.length) {
          if (typeof r.forecast[0] === 'object') {
            raw = r.forecast.map((f: any) => f.predicted_participants ?? f.value ?? 0);
            this.forecastDates = r.forecast.map((f: any) => (f.date || '').slice(0, 7));
          } else {
            raw = r.forecast;
          }
        } else if (r.predictions) {
          raw = r.predictions;
        }
        this.forecastValues = raw.map((v: number) => Math.max(0, Math.round(v)));
        this.testLoading['forecast'] = false;
      },
      error: e => {
        this.testResults['forecast'] = { error: e.error?.detail || e.error?.error || 'Erreur de connexion au modèle.' };
        this.testLoading['forecast'] = false;
      }
    });
  }
}
