import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';

@Component({
  selector: 'app-unit',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './unit.component.html'
})
export class UnitComponent implements OnInit {
  data: any    = null;
  loading      = true;
  activeTab    = 'overview';
  predResult: any = null;
  predLoading  = false;

  perfForm = {
    unite: 'الكشافة', saison: '2024-2025', mois: 4, annee: 2024,
    nb_adherents: 40, nb_activities: 10, nb_camps: 1, nb_leaders: 3,
    nb_exchanges: 0, budget: 1500, budget_cible: 1500,
    engagement_rate: 0.75, participation_rate: 0.85, model: 'random_forest'
  };

  constructor(private api: ApiService, public auth: AuthService) {}

  ngOnInit() {
    this.api.getUnitDashboard().subscribe({
      next: d  => { this.data = d; this.loading = false; },
      error: () => this.loading = false
    });
  }

  predictPerf() {
    this.predLoading = true;
    this.api.predictPerformance(this.perfForm).subscribe({
      next: r  => { this.predResult = r; this.predLoading = false; },
      error: () => this.predLoading = false
    });
  }

  perfBadge(cls: string) {
    return cls === 'Élevé' ? 'bg-green-100 text-green-800'
         : cls === 'Moyen' ? 'bg-yellow-100 text-yellow-800'
         :                   'bg-red-100 text-red-800';
  }
}
