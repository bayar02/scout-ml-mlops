import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';

@Component({
  selector: 'app-chief',
  standalone: true,
  imports: [CommonModule, NavbarComponent],
  templateUrl: './chief.component.html'
})
export class ChiefComponent implements OnInit {
  data: any = null;
  loading = true;

  constructor(private api: ApiService, public auth: AuthService) {}

  ngOnInit() {
    this.api.getChiefDashboard().subscribe({
      next: d  => { this.data = d; this.loading = false; },
      error: () => { this.loading = false; }
    });
  }

  get perfData() {
    return this.data?.kpis?.performance_dist ?? {};
  }

  perfColor(cls: string): string {
    return cls === 'Élevé' ? 'bg-green-100 text-green-800 border-green-200'
         : cls === 'Moyen' ? 'bg-yellow-100 text-yellow-800 border-yellow-200'
         :                   'bg-red-100 text-red-800 border-red-200';
  }
}
