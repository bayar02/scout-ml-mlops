import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-treasurer',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  template: `
    <div class="flex min-h-screen bg-gray-50">
    <app-navbar></app-navbar>
    <div class="flex-1 ml-64 px-8 py-8 max-w-full">

      <div class="mb-6 flex items-center justify-between">
        <div>
          <h1 class="text-3xl font-bold text-gray-800">💰 Tableau de bord — Trésorier</h1>
          <p class="text-gray-500 mt-1">Finances, hébergements & émissions CO₂ — toutes unités</p>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button (click)="activeTab='finance'"   [class]="tabClass('finance')">Finances</button>
          <button (click)="activeTab='hebergements'" [class]="tabClass('hebergements')">Hébergements</button>
          <button (click)="activeTab='co2'"       [class]="tabClass('co2')">CO₂ & Transport</button>
          <button (click)="activeTab='budget'"    [class]="tabClass('budget')">Budget annuel</button>
        </div>
      </div>

      <div *ngIf="loading" class="flex justify-center py-20">
        <div class="animate-spin rounded-full h-12 w-12 border-4 border-yellow-500 border-t-transparent"></div>
      </div>

      <div *ngIf="!loading && data">

        <!-- ═══ FINANCE TAB ═══════════════════════════════════════════════════ -->
        <div *ngIf="activeTab==='finance'">
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-yellow-500">
              <div class="text-xs text-gray-500 uppercase">Coût hébergements</div>
              <div class="text-2xl font-bold text-yellow-600">{{ fmt(data.kpis?.total_cost) }}</div>
              <div class="text-xs text-gray-400 mt-1">{{ data.kpis?.total_accommodations }} séjours</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-blue-500">
              <div class="text-xs text-gray-500 uppercase">Coût / participant</div>
              <div class="text-2xl font-bold text-blue-600">{{ fmt(data.kpis?.avg_cost_per_participant) }}</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-green-500">
              <div class="text-xs text-gray-500 uppercase">Budget total alloué</div>
              <div class="text-2xl font-bold text-green-600">{{ fmtK(data.kpis?.total_budget) }}</div>
              <div class="text-xs text-gray-400 mt-1">{{ ((data.kpis?.budget_utilization||0)*100).toFixed(1) }}% utilisé</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-purple-500">
              <div class="text-xs text-gray-500 uppercase">Dépenses budget</div>
              <div class="text-2xl font-bold text-purple-600">{{ fmtK(data.kpis?.total_spent) }}</div>
            </div>
          </div>

          <!-- Utilization bar -->
          <div class="bg-white rounded-xl shadow p-6 mb-6">
            <div class="flex justify-between mb-2">
              <h3 class="font-semibold text-gray-700">Utilisation du budget global</h3>
              <span class="font-bold" [class]="(data.kpis?.budget_utilization||0)>0.95?'text-red-600':'text-green-600'">
                {{ ((data.kpis?.budget_utilization||0)*100).toFixed(1) }}%
              </span>
            </div>
            <div class="w-full bg-gray-100 rounded-full h-4">
              <div class="h-4 rounded-full transition-all"
                   [class]="(data.kpis?.budget_utilization||0)>0.95?'bg-red-500':(data.kpis?.budget_utilization||0)>0.80?'bg-yellow-500':'bg-green-500'"
                   [style.width]="((data.kpis?.budget_utilization||0)*100)+'%'"></div>
            </div>
            <div class="flex justify-between text-xs text-gray-400 mt-1">
              <span>Alloué: {{ fmtK(data.kpis?.total_budget) }}</span>
              <span>Dépensé: {{ fmtK(data.kpis?.total_spent) }}</span>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Cost by type -->
            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">🏠 Coût par type d'hébergement</h3>
              <div class="space-y-4">
                <div *ngFor="let t of data.cost_by_type">
                  <div class="flex justify-between text-sm mb-1">
                    <span class="font-medium text-gray-700">{{ t.type }}</span>
                    <span class="text-gray-500">{{ t.count }} séjours · {{ t.participants|number }} part.</span>
                  </div>
                  <div class="flex items-center gap-3">
                    <div class="flex-1 bg-gray-100 rounded-full h-2.5">
                      <div class="bg-yellow-500 h-2.5 rounded-full"
                           [style.width]="pct(t.total_cost,maxCostType)+'%'"></div>
                    </div>
                    <span class="text-sm font-bold w-24 text-right">{{ fmt(t.total_cost) }}</span>
                  </div>
                  <div class="text-xs text-gray-400">
                    Moy/part: {{ fmt(t.avg_cost_per_participant) }} · Durée moy: {{ t.avg_duration?.toFixed(1) }}j
                  </div>
                </div>
              </div>
            </div>

            <!-- Monthly trend -->
            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">📈 Évolution mensuelle des coûts</h3>
              <div class="overflow-x-auto">
                <div class="flex items-end gap-0.5 h-36 min-w-max">
                  <div *ngFor="let t of data.cost_trend" class="flex flex-col items-center" style="min-width:20px">
                    <div class="bg-yellow-400 rounded-t w-4 hover:bg-yellow-600 transition cursor-pointer"
                         [title]="t.month+': '+fmt(t.total_cost)"
                         [style.height]="bar(t.total_cost,maxCostTrend,120)+'px'"></div>
                    <div class="text-gray-400 mt-1 transform -rotate-45 origin-left" style="font-size:8px">
                      {{ t.month | slice:2 }}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ═══ HEBERGEMENTS TAB ══════════════════════════════════════════════ -->
        <div *ngIf="activeTab==='hebergements'">
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">📍 Top sites par coût total</h3>
              <div class="space-y-3 max-h-80 overflow-y-auto">
                <div *ngFor="let l of data.cost_by_location" class="flex items-center gap-3">
                  <div class="w-24 text-sm text-gray-600 truncate">{{ l.location }}</div>
                  <div class="flex-1 bg-gray-100 rounded-full h-2">
                    <div class="bg-blue-500 h-2 rounded-full" [style.width]="pct(l.total_cost,maxLocation)+'%'"></div>
                  </div>
                  <div class="text-sm font-medium w-20 text-right">{{ fmt(l.total_cost) }}</div>
                </div>
              </div>
            </div>

            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">📋 Derniers hébergements</h3>
              <div class="space-y-2 max-h-80 overflow-y-auto">
                <div *ngFor="let a of data.recent_accommodations"
                     class="p-3 rounded-lg border border-gray-100 hover:bg-gray-50">
                  <div class="flex justify-between items-start">
                    <div>
                      <div class="font-medium text-sm text-gray-800">{{ a.site_name || a.location }}</div>
                      <div class="text-xs text-gray-400">{{ a.unit_name }} · {{ a.accommodation_type }}</div>
                      <div class="text-xs text-gray-400">
                        {{ a.participants }} part. · {{ a.duration_days }}j · {{ a.transport_type }}
                      </div>
                    </div>
                    <div class="text-right">
                      <div class="font-bold text-yellow-600">{{ fmt(a.total_cost) }}</div>
                      <div class="text-xs text-gray-400">{{ a.cost_per_participant?.toFixed(0) }} DT/pers.</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ═══ CO2 TAB ═══════════════════════════════════════════════════════ -->
        <div *ngIf="activeTab==='co2'">
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-orange-500">
              <div class="text-xs text-gray-500 uppercase">CO₂ total</div>
              <div class="text-2xl font-bold text-orange-600">{{ ((data.kpis?.total_co2_kg||0)/1000).toFixed(1) }}t</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-cyan-500">
              <div class="text-xs text-gray-500 uppercase">Enregistrements</div>
              <div class="text-2xl font-bold text-cyan-600">{{ data.kpis?.total_co2_records|number }}</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-green-500">
              <div class="text-xs text-gray-500 uppercase">Facteur Bus</div>
              <div class="text-2xl font-bold text-green-600">89g/km</div>
            </div>
            <div class="bg-white rounded-xl shadow p-5 border-l-4 border-blue-500">
              <div class="text-xs text-gray-500 uppercase">Facteur Train</div>
              <div class="text-2xl font-bold text-blue-600">41g/km</div>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">🚌 Émissions par transport</h3>
              <div class="space-y-4">
                <div *ngFor="let t of data.co2_by_transport" class="flex items-center gap-3">
                  <div class="w-20 text-sm text-gray-700">{{ t.transport }}</div>
                  <div class="flex-1 bg-gray-100 rounded-full h-3">
                    <div [class]="'h-3 rounded-full '+transportColor(t.transport)"
                         [style.width]="pct(t.co2_kg,maxCO2Transport)+'%'"></div>
                  </div>
                  <div class="text-sm font-bold w-20 text-right">{{ (t.co2_kg/1000).toFixed(2) }}t</div>
                </div>
              </div>
            </div>

            <div class="bg-white rounded-xl shadow p-6">
              <h3 class="font-semibold text-gray-700 mb-4">🌍 CO₂ par délégation</h3>
              <div class="space-y-3 max-h-64 overflow-y-auto">
                <div *ngFor="let d of data.co2_by_delegation" class="flex items-center gap-3">
                  <div class="w-20 text-sm text-gray-600 truncate">{{ d.delegation }}</div>
                  <div class="flex-1 bg-gray-100 rounded-full h-2">
                    <div class="bg-orange-500 h-2 rounded-full" [style.width]="pct(d.co2_kg,maxCO2Del)+'%'"></div>
                  </div>
                  <div class="text-sm font-medium w-20 text-right text-orange-600">
                    {{ (d.co2_kg/1000).toFixed(1) }}t
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ═══ BUDGET TAB ════════════════════════════════════════════════════ -->
        <div *ngIf="activeTab==='budget'">
          <div class="bg-white rounded-xl shadow overflow-hidden mb-6">
            <div class="p-4 border-b"><h3 class="font-semibold text-gray-700">📊 Budget par année (toutes unités)</h3></div>
            <table class="w-full text-sm">
              <thead class="bg-gray-50">
                <tr>
                  <th class="px-4 py-3 text-left">Année</th>
                  <th class="px-4 py-3 text-right">Alloué</th>
                  <th class="px-4 py-3 text-right">Dépensé</th>
                  <th class="px-4 py-3 text-right">Utilisation</th>
                  <th class="px-4 py-3 text-left w-40">Barre</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let b of data.budget_trend" class="border-t hover:bg-gray-50">
                  <td class="px-4 py-3 font-bold">{{ b.year }}</td>
                  <td class="px-4 py-3 text-right text-green-600 font-medium">{{ fmtK(b.alloue) }}</td>
                  <td class="px-4 py-3 text-right text-blue-600 font-medium">{{ fmtK(b.depense) }}</td>
                  <td class="px-4 py-3 text-right font-bold"
                      [class]="b.depense/b.alloue>0.95?'text-red-600':'text-green-600'">
                    {{ (b.depense/b.alloue*100).toFixed(1) }}%
                  </td>
                  <td class="px-4 py-3">
                    <div class="w-32 bg-gray-100 rounded-full h-2">
                      <div class="h-2 rounded-full"
                           [class]="b.depense/b.alloue>0.95?'bg-red-500':'bg-green-500'"
                           [style.width]="min100(b.depense/b.alloue*100)+'%'"></div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Visual bars -->
          <div class="bg-white rounded-xl shadow p-6">
            <h3 class="font-semibold text-gray-700 mb-6">📈 Alloué vs Dépensé</h3>
            <div class="flex items-end gap-8 h-48 justify-center">
              <div *ngFor="let b of data.budget_trend" class="flex gap-2 items-end h-full">
                <div class="w-10 bg-green-400 rounded-t opacity-80 hover:opacity-100 transition flex items-end justify-center text-xs text-white pb-1"
                     [title]="'Alloué: '+fmtK(b.alloue)"
                     [style.height]="pct(b.alloue,maxBudget)+'%'">
                  {{ b.year }}
                </div>
                <div class="w-10 bg-blue-500 rounded-t opacity-80 hover:opacity-100 transition"
                     [title]="'Dépensé: '+fmtK(b.depense)"
                     [style.height]="pct(b.depense,maxBudget)+'%'"></div>
              </div>
            </div>
            <div class="flex gap-6 mt-4 justify-center text-xs text-gray-500">
              <div class="flex items-center gap-1"><div class="w-3 h-3 bg-green-400 rounded"></div> Alloué</div>
              <div class="flex items-center gap-1"><div class="w-3 h-3 bg-blue-500 rounded"></div> Dépensé</div>
            </div>
          </div>
        </div>

      </div>
    </div>
    </div>
  `
})
export class TreasurerComponent implements OnInit {
  data: any = null;
  loading = true;
  activeTab = 'finance';

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.getTreasurerDashboard().subscribe({
      next: d => { this.data = d; this.loading = false; },
      error: () => { this.loading = false; }
    });
  }

  tabClass(tab: string) {
    return 'px-4 py-2 rounded-lg text-sm font-medium transition ' +
      (this.activeTab === tab ? 'bg-yellow-500 text-white' : 'bg-white text-gray-600 border hover:bg-gray-50');
  }

  fmt(v: number | null | undefined) {
    if (v == null) return '—';
    return v >= 1000 ? (v / 1000).toFixed(1) + 'k DT' : v.toFixed(0) + ' DT';
  }
  fmtK(v: number | null | undefined) {
    if (v == null) return '—';
    return (v / 1000).toFixed(0) + 'k DT';
  }
  pct(v: number, max: number) { return Math.max(Math.round((v / max) * 100), 1); }
  bar(v: number, max: number, h = 100) { return Math.max(Math.round((v / max) * h), 2); }
  min100(v: number) { return Math.min(v, 100); }

  get maxCostType()     { return Math.max(...(this.data?.cost_by_type?.map((t: any) => t.total_cost) || [1]), 1); }
  get maxCostTrend()    { return Math.max(...(this.data?.cost_trend?.map((t: any) => t.total_cost) || [1]), 1); }
  get maxLocation()     { return Math.max(...(this.data?.cost_by_location?.map((l: any) => l.total_cost) || [1]), 1); }
  get maxCO2Transport() { return Math.max(...(this.data?.co2_by_transport?.map((t: any) => t.co2_kg) || [1]), 1); }
  get maxCO2Del()       { return Math.max(...(this.data?.co2_by_delegation?.map((d: any) => d.co2_kg) || [1]), 1); }
  get maxBudget()       { return Math.max(...(this.data?.budget_trend?.map((b: any) => b.alloue) || [1]), 1); }

  transportColor(t: string) {
    const map: Record<string, string> = {
      'Bus': 'bg-blue-500', 'Louage': 'bg-orange-500', 'Minibus': 'bg-red-500',
      'Train': 'bg-green-500', 'Marche': 'bg-gray-300', 'Vélo': 'bg-cyan-400'
    };
    return map[t] || 'bg-gray-400';
  }
}
