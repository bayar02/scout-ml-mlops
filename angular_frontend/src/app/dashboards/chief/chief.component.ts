import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-chief',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  template: `
    <div class="flex min-h-screen bg-gray-50">
    <app-navbar></app-navbar>
    <div class="flex-1 ml-64 px-8 py-8 max-w-full">

      <div class="mb-6 flex items-center justify-between">
        <div>
          <h1 class="text-3xl font-bold text-gray-800">📊 Tableau de bord — Chef de Groupe</h1>
          <p class="text-gray-500 mt-1">Vue nationale — toutes les délégations & unités</p>
        </div>
        <div class="flex gap-2">
          <button (click)="activeTab='overview'"
            [class]="'px-4 py-2 rounded-lg text-sm font-medium transition ' +
              (activeTab==='overview' ? 'bg-green-600 text-white' : 'bg-white text-gray-600 border hover:bg-gray-50')">
            Vue générale
          </button>
          <button (click)="activeTab='units'"
            [class]="'px-4 py-2 rounded-lg text-sm font-medium transition ' +
              (activeTab==='units' ? 'bg-green-600 text-white' : 'bg-white text-gray-600 border hover:bg-gray-50')">
            Unités
          </button>
          <button (click)="activeTab='delegations'"
            [class]="'px-4 py-2 rounded-lg text-sm font-medium transition ' +
              (activeTab==='delegations' ? 'bg-green-600 text-white' : 'bg-white text-gray-600 border hover:bg-gray-50')">
            Délégations
          </button>
          <button (click)="activeTab='projects'"
            [class]="'px-4 py-2 rounded-lg text-sm font-medium transition ' +
              (activeTab==='projects' ? 'bg-green-600 text-white' : 'bg-white text-gray-600 border hover:bg-gray-50')">
            Projets
          </button>
          <button (click)="activeTab='co2'"
            [class]="'px-4 py-2 rounded-lg text-sm font-medium transition ' +
              (activeTab==='co2' ? 'bg-green-600 text-white' : 'bg-white text-gray-600 border hover:bg-gray-50')">
            CO₂
          </button>
        </div>
      </div>

      <div *ngIf="loading" class="flex justify-center py-20">
        <div class="animate-spin rounded-full h-12 w-12 border-4 border-green-600 border-t-transparent"></div>
      </div>

      <div *ngIf="error" class="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 mb-6">
        ❌ {{ error }}
      </div>

      <div *ngIf="!loading && data">

        <!-- ═══════════════════════════════ OVERVIEW TAB ═══════════════════════════ -->
        <div *ngIf="activeTab==='overview'">

          <!-- KPI row 1 -->
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-blue-500">
              <div class="text-xs text-gray-500 uppercase tracking-wide">Unités actives</div>
              <div class="text-3xl font-bold text-blue-600">{{ data.kpis?.total_units }}</div>
              <div class="text-xs text-gray-400 mt-1">{{ data.kpis?.total_delegations }} délégations</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-green-500">
              <div class="text-xs text-gray-500 uppercase tracking-wide">Total participants</div>
              <div class="text-3xl font-bold text-green-600">{{ (data.kpis?.total_participants || 0) | number }}</div>
              <div class="text-xs text-gray-400 mt-1">{{ data.kpis?.total_activities | number }} activités</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-purple-500">
              <div class="text-xs text-gray-500 uppercase tracking-wide">Taux présence moy.</div>
              <div class="text-3xl font-bold text-purple-600">{{ ((data.kpis?.avg_attendance || 0) * 100).toFixed(1) }}%</div>
              <div class="text-xs text-gray-400 mt-1">{{ data.kpis?.total_leaders }} chefs actifs</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-orange-500">
              <div class="text-xs text-gray-500 uppercase tracking-wide">Budget total</div>
              <div class="text-3xl font-bold text-orange-600">{{ ((data.kpis?.total_budget || 0) / 1000).toFixed(0) }}k DT</div>
              <div class="text-xs text-gray-400 mt-1">{{ ((data.kpis?.budget_utilization || 0) * 100).toFixed(1) }}% utilisé</div>
            </div>
          </div>

          <!-- KPI row 2 -->
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-red-400">
              <div class="text-xs text-gray-500 uppercase tracking-wide">CO₂ total</div>
              <div class="text-2xl font-bold text-red-500">{{ ((data.kpis?.total_co2_kg || 0) / 1000).toFixed(1) }}t</div>
              <div class="text-xs text-gray-400 mt-1">émissions transport</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-cyan-500">
              <div class="text-xs text-gray-500 uppercase tracking-wide">Projets</div>
              <div class="text-2xl font-bold text-cyan-600">{{ data.kpis?.total_projects }}</div>
              <div class="text-xs text-gray-400 mt-1">{{ data.projects_by_status?.['Terminé'] || 0 }} terminés</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-yellow-500">
              <div class="text-xs text-gray-500 uppercase tracking-wide">Performance élevée</div>
              <div class="text-2xl font-bold text-yellow-600">{{ data.kpis?.performance_dist?.['Élevé'] }}</div>
              <div class="text-xs text-gray-400 mt-1">activités haute perf.</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-pink-500">
              <div class="text-xs text-gray-500 uppercase tracking-wide">Faible performance</div>
              <div class="text-2xl font-bold text-pink-600">{{ data.kpis?.performance_dist?.['Faible'] }}</div>
              <div class="text-xs text-gray-400 mt-1">nécessitent attention</div>
            </div>
          </div>

          <!-- Performance by unit type -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">📊 Performances par type d'unité</h3>
              <div class="space-y-3">
                <div *ngFor="let t of data.by_unit_type" class="flex items-center gap-3">
                  <div class="w-24 text-sm font-medium text-gray-700 truncate">{{ t.unit_type }}</div>
                  <div class="flex-1">
                    <div class="flex justify-between text-xs text-gray-500 mb-1">
                      <span>{{ t.total_activities | number }} activités</span>
                      <span>{{ (t.avg_attendance * 100).toFixed(1) }}% présence</span>
                    </div>
                    <div class="w-full bg-gray-100 rounded-full h-2">
                      <div class="bg-green-500 h-2 rounded-full transition-all"
                           [style.width]="(t.avg_attendance * 100) + '%'"></div>
                    </div>
                  </div>
                  <div class="text-xs text-gray-400 w-16 text-right">{{ (t.total_co2_kg / 1000).toFixed(1) }}t CO₂</div>
                </div>
              </div>
            </div>

            <!-- Performance distribution donut-like -->
            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">🎯 Distribution des performances</h3>
              <div class="space-y-4">
                <div *ngFor="let item of perfItems">
                  <div class="flex justify-between text-sm mb-1">
                    <span [class]="item.textClass + ' font-medium'">{{ item.label }}</span>
                    <span class="text-gray-600 font-bold">{{ item.value }}
                      <span class="text-gray-400 font-normal">({{ item.pct }}%)</span>
                    </span>
                  </div>
                  <div class="w-full bg-gray-100 rounded-full h-3">
                    <div [class]="item.barClass + ' h-3 rounded-full transition-all'"
                         [style.width]="item.pct + '%'"></div>
                  </div>
                </div>
              </div>

              <div class="mt-6 pt-4 border-t grid grid-cols-3 gap-2 text-center">
                <div class="text-xs text-gray-500">
                  <div class="text-lg font-bold text-green-600">{{ data.kpis?.performance_dist?.['Élevé'] }}</div>
                  <div>Élevé</div>
                </div>
                <div class="text-xs text-gray-500">
                  <div class="text-lg font-bold text-yellow-500">{{ data.kpis?.performance_dist?.['Moyen'] }}</div>
                  <div>Moyen</div>
                </div>
                <div class="text-xs text-gray-500">
                  <div class="text-lg font-bold text-red-500">{{ data.kpis?.performance_dist?.['Faible'] }}</div>
                  <div>Faible</div>
                </div>
              </div>
            </div>
          </div>

          <!-- Trend chart (bar) -->
          <div class="bg-white rounded-xl shadow p-6 mb-6">
            <h3 class="font-semibold text-gray-700 mb-4">📈 Évolution mensuelle des activités (24 mois)</h3>
            <div class="overflow-x-auto">
              <div class="flex items-end gap-1 h-32 min-w-max pb-1">
                <div *ngFor="let t of data.trend" class="flex flex-col items-center" style="min-width:28px">
                  <div class="bg-green-500 rounded-t w-5 hover:bg-green-600 transition cursor-pointer"
                       [title]="t.month + ': ' + t.count + ' activités'"
                       [style.height]="getBarHeight(t.count, maxTrend) + 'px'"></div>
                  <div class="text-xs text-gray-400 mt-1 transform -rotate-45 origin-left whitespace-nowrap"
                       style="font-size:9px">{{ t.month | slice:2 }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ═══════════════════════════════ UNITS TAB ═══════════════════════════════ -->
        <div *ngIf="activeTab==='units'">
          <div class="bg-white rounded-xl shadow overflow-hidden">
            <div class="p-4 border-b flex items-center justify-between">
              <h3 class="font-semibold text-gray-700">🏕 Classement des unités ({{ data.top_units?.length }} premières)</h3>
              <input [(ngModel)]="unitSearch" placeholder="Rechercher…"
                     class="border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-400">
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-sm">
                <thead class="bg-gray-50 text-gray-600 text-xs uppercase">
                  <tr>
                    <th class="px-4 py-3 text-left">#</th>
                    <th class="px-4 py-3 text-left">Unité</th>
                    <th class="px-4 py-3 text-left">Type</th>
                    <th class="px-4 py-3 text-left">Chef d'unité</th>
                    <th class="px-4 py-3 text-left">Délégation</th>
                    <th class="px-4 py-3 text-right">Activités</th>
                    <th class="px-4 py-3 text-right">Présence moy.</th>
                    <th class="px-4 py-3 text-right">CO₂ (kg)</th>
                    <th class="px-4 py-3 text-right">Perf. élevée</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let u of filteredUnits; let i=index"
                      class="border-t hover:bg-gray-50 transition">
                    <td class="px-4 py-3 text-gray-400">{{ i+1 }}</td>
                    <td class="px-4 py-3 font-medium text-gray-800" dir="rtl">{{ u.unit }}</td>
                    <td class="px-4 py-3">
                      <span class="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
                        {{ u.unit_type }}
                      </span>
                    </td>
                    <td class="px-4 py-3 text-gray-600">{{ u.leader }}</td>
                    <td class="px-4 py-3 text-gray-500">{{ u.delegation }}</td>
                    <td class="px-4 py-3 text-right font-semibold">{{ u.total }}</td>
                    <td class="px-4 py-3 text-right">
                      <span [class]="u.avg_presence >= 0.75 ? 'text-green-600 font-bold' :
                                     u.avg_presence >= 0.55 ? 'text-yellow-600' : 'text-red-500'">
                        {{ (u.avg_presence * 100).toFixed(1) }}%
                      </span>
                    </td>
                    <td class="px-4 py-3 text-right text-gray-500">{{ u.total_co2_kg | number:'1.0-0' }}</td>
                    <td class="px-4 py-3 text-right">
                      <div class="flex items-center justify-end gap-2">
                        <div class="w-12 bg-gray-100 rounded-full h-1.5">
                          <div class="bg-green-500 h-1.5 rounded-full"
                               [style.width]="(u.rate * 100) + '%'"></div>
                        </div>
                        <span class="text-green-700 font-bold">{{ (u.rate * 100).toFixed(0) }}%</span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- ═══════════════════════════════ DELEGATIONS TAB ══════════════════════════ -->
        <div *ngIf="activeTab==='delegations'">
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div *ngFor="let d of data.by_delegation"
                 class="bg-white rounded-xl shadow p-5 hover:shadow-md transition border border-gray-100">
              <div class="flex justify-between items-start mb-3">
                <h4 class="font-bold text-gray-800 text-lg">{{ d.delegation }}</h4>
                <span [class]="'px-2 py-0.5 rounded-full text-xs font-bold ' +
                  (d.high_perf_rate >= 0.4 ? 'bg-green-100 text-green-700' :
                   d.high_perf_rate >= 0.25 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700')">
                  {{ (d.high_perf_rate * 100).toFixed(0) }}% élevé
                </span>
              </div>
              <div class="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div class="text-gray-400 text-xs">Activités</div>
                  <div class="font-bold text-blue-600">{{ d.total_activities | number }}</div>
                </div>
                <div>
                  <div class="text-gray-400 text-xs">Participants</div>
                  <div class="font-bold text-green-600">{{ d.total_participants | number }}</div>
                </div>
                <div>
                  <div class="text-gray-400 text-xs">Présence moy.</div>
                  <div class="font-bold">{{ (d.avg_attendance * 100).toFixed(1) }}%</div>
                </div>
                <div>
                  <div class="text-gray-400 text-xs">CO₂ (t)</div>
                  <div class="font-bold text-orange-500">{{ (d.total_co2_kg / 1000).toFixed(1) }}</div>
                </div>
              </div>
              <div class="mt-3 w-full bg-gray-100 rounded-full h-2">
                <div class="bg-blue-500 h-2 rounded-full"
                     [style.width]="(d.avg_attendance * 100) + '%'"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- ═══════════════════════════════ PROJECTS TAB ══════════════════════════════ -->
        <div *ngIf="activeTab==='projects'">
          <!-- Status summary -->
          <div class="grid grid-cols-4 gap-4 mb-6">
            <div *ngFor="let s of projectStatusItems"
                 class="bg-white rounded-xl shadow p-4 text-center">
              <div [class]="'text-3xl font-bold ' + s.color">{{ s.count }}</div>
              <div class="text-sm text-gray-500 mt-1">{{ s.label }}</div>
            </div>
          </div>

          <!-- Type breakdown -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">🏷 Projets par type</h3>
              <div class="space-y-3">
                <div *ngFor="let item of projectTypeItems" class="flex items-center gap-3">
                  <div class="flex-1">
                    <div class="flex justify-between text-sm mb-1">
                      <span class="text-gray-700">{{ item.type }}</span>
                      <span class="font-bold">{{ item.count }}</span>
                    </div>
                    <div class="w-full bg-gray-100 rounded-full h-2">
                      <div class="bg-cyan-500 h-2 rounded-full"
                           [style.width]="(item.count / maxProjectType * 100) + '%'"></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">📋 Projets récents</h3>
              <div class="space-y-3 max-h-64 overflow-y-auto">
                <div *ngFor="let p of data.recent_projects"
                     class="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50">
                  <span [class]="'mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ' +
                    (p.status === 'Terminé' ? 'bg-green-500' :
                     p.status === 'En cours' ? 'bg-blue-500' : 'bg-gray-400')"></span>
                  <div class="flex-1 min-w-0">
                    <div class="font-medium text-sm text-gray-800 truncate">{{ p.title }}</div>
                    <div class="text-xs text-gray-400">{{ p.project_type }} · {{ p.year }}</div>
                  </div>
                  <span [class]="'text-xs px-2 py-0.5 rounded-full ' +
                    (p.status === 'Terminé' ? 'bg-green-100 text-green-700' :
                     p.status === 'En cours' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600')">
                    {{ p.status }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ═══════════════════════════════ CO2 TAB ═══════════════════════════════════ -->
        <div *ngIf="activeTab==='co2'">
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <!-- CO2 by delegation -->
            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">🌍 CO₂ par délégation (kg)</h3>
              <div class="space-y-3 max-h-80 overflow-y-auto">
                <div *ngFor="let d of co2ByDelegation"
                     class="flex items-center gap-3">
                  <div class="w-24 text-sm text-gray-600 truncate font-medium">{{ d.delegation }}</div>
                  <div class="flex-1">
                    <div class="w-full bg-gray-100 rounded-full h-3">
                      <div class="bg-orange-500 h-3 rounded-full transition-all"
                           [style.width]="getBarPct(d.total_co2_kg, maxCO2Del) + '%'"></div>
                    </div>
                  </div>
                  <div class="text-sm font-medium w-16 text-right text-orange-700">{{ (d.total_co2_kg / 1000).toFixed(1) }}t</div>
                </div>
                <div *ngIf="!co2ByDelegation.length" class="text-center text-gray-400 py-4">Aucune donnée CO₂</div>
              </div>
            </div>

            <!-- CO2 trend -->
            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">📈 Évolution CO₂ mensuelle</h3>
              <div class="overflow-x-auto">
                <div class="flex items-end gap-0.5 h-32 min-w-max">
                  <div *ngFor="let t of data.co2_trend"
                       class="flex flex-col items-center" style="min-width:22px">
                    <div class="bg-orange-400 rounded-t w-4 hover:bg-orange-600 transition"
                         [title]="t.month + ': ' + t.co2_kg.toFixed(0) + ' kg'"
                         [style.height]="getBarHeight(t.co2_kg, maxCO2Trend) + 'px'"></div>
                    <div class="text-gray-400 mt-1 transform -rotate-45 origin-left"
                         style="font-size:8px">{{ t.month | slice:2 }}</div>
                  </div>
                </div>
              </div>
              <div class="mt-4 pt-3 border-t text-center">
                <div class="text-2xl font-bold text-orange-600">
                  {{ ((data.kpis?.total_co2_kg || 0) / 1000).toFixed(1) }} t CO₂
                </div>
                <div class="text-sm text-gray-400">émissions totales toutes saisons</div>
              </div>
            </div>
          </div>

          <!-- CO2 tips -->
          <div class="bg-green-50 border border-green-200 rounded-xl p-6">
            <h3 class="font-semibold text-green-800 mb-3">🌱 Recommandations réduction CO₂</h3>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-green-700">
              <div class="flex gap-2"><span>🚂</span> Privilégier le train (0.041 kgCO₂/km/pass.) aux louages (0.12)</div>
              <div class="flex gap-2"><span>🚌</span> Regrouper les déplacements : bus plein < minibus</div>
              <div class="flex gap-2"><span>🏕</span> Choisir des sites proches : moins de km = moins de CO₂</div>
            </div>
          </div>
        </div>

      </div><!-- end data -->
    </div>
    </div>
  `
})
export class ChiefComponent implements OnInit {
  data: any = null;
  loading = true;
  error = '';
  activeTab = 'overview';
  unitSearch = '';

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.getChiefDashboard().subscribe({
      next: d => { this.data = d; this.loading = false; },
      error: e => { this.error = 'Erreur de chargement.'; this.loading = false; }
    });
  }

  // ── Computed helpers ────────────────────────────────────────────────────────
  get perfItems() {
    if (!this.data?.kpis) return [];
    const d = this.data.kpis;
    const total = d.total_activities || 1;
    const eleve = d.performance_dist?.['Élevé'] || 0;
    const moyen = d.performance_dist?.['Moyen'] || 0;
    const faible= d.performance_dist?.['Faible'] || 0;
    return [
      { label:'Élevé',  value: eleve,  pct: ((eleve /total)*100).toFixed(1), textClass:'text-green-600',  barClass:'bg-green-500'  },
      { label:'Moyen',  value: moyen,  pct: ((moyen /total)*100).toFixed(1), textClass:'text-yellow-600', barClass:'bg-yellow-400' },
      { label:'Faible', value: faible, pct: ((faible/total)*100).toFixed(1), textClass:'text-red-500',    barClass:'bg-red-400'    },
    ];
  }

  get maxTrend() {
    return Math.max(...(this.data?.trend?.map((t: any) => t.count) || [1]), 1);
  }

  // by_delegation sorted by CO₂ descending
  get co2ByDelegation(): any[] {
    return [...(this.data?.by_delegation || [])]
      .filter((d: any) => d.total_co2_kg > 0)
      .sort((a: any, b: any) => b.total_co2_kg - a.total_co2_kg)
      .slice(0, 12);
  }

  get maxCO2Del() {
    return Math.max(...(this.co2ByDelegation.map((d: any) => d.total_co2_kg) || [1]), 1);
  }

  get maxCO2Trend() {
    return Math.max(...(this.data?.co2_trend?.map((t: any) => t.co2_kg) || [1]), 1);
  }

  get filteredUnits() {
    const s = this.unitSearch.toLowerCase();
    return (this.data?.top_units || []).filter((u: any) =>
      !s || u.unit?.toLowerCase().includes(s) || u.delegation?.toLowerCase().includes(s) ||
      u.leader?.toLowerCase().includes(s)
    );
  }

  get projectStatusItems() {
    const s = this.data?.projects_by_status || {};
    return [
      { label: 'Terminés',   count: s['Terminé']  || 0, color: 'text-green-600' },
      { label: 'En cours',   count: s['En cours'] || 0, color: 'text-blue-600'  },
      { label: 'Planifiés',  count: s['Planifié'] || 0, color: 'text-gray-600'  },
      { label: 'Annulés',    count: s['Annulé']   || 0, color: 'text-red-500'   },
    ];
  }

  get projectTypeItems() {
    const t = this.data?.projects_by_type || {};
    return Object.entries(t).map(([type, count]) => ({ type, count: count as number }))
                 .sort((a, b) => b.count - a.count);
  }

  get maxProjectType() {
    return Math.max(...this.projectTypeItems.map(i => i.count), 1);
  }

  getBarHeight(value: number, max: number) {
    return Math.max(Math.round((value / max) * 100), 2);
  }

  getBarPct(value: number, max: number) {
    return Math.max(Math.round((value / max) * 100), 1);
  }
}
