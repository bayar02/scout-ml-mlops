import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-treasurer',
  standalone: true,
  imports: [CommonModule, NavbarComponent, FormsModule],
  templateUrl: './treasurer.component.html'
})
export class TreasurerComponent implements OnInit {
  data: any = null;
  loading = true;
  predResult: any = null;
  predLoading = false;

  campForm = {
    libelle_saison: '2024-2025', nb_participants: 30, duree_jours: 5,
    type_camp_MOBILE: 0, type_camp_PREPARATOIRE: 0, type_camp_PRINTEMPS: 1,
    niveau_camp_Standard: 1, cout_nourriture: 200, cout_organisation: 150,
    cout_sante_securite: 50, cout_transport: 100
  };

  constructor(private api: ApiService, public auth: AuthService) {}

  ngOnInit() {
    this.api.getTreasurerDashboard().subscribe({
      next: d  => { this.data = d; this.loading = false; },
      error: () => this.loading = false
    });
  }

  predictCost() {
    this.predLoading = true;
    this.api.predictCampCost(this.campForm).subscribe({
      next: r  => { this.predResult = r; this.predLoading = false; },
      error: () => this.predLoading = false
    });
  }
}
