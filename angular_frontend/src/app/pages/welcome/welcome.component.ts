import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';

@Component({
  selector: 'app-welcome',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent],
  template: `
    <div class="flex min-h-screen bg-gray-50">
      <app-navbar></app-navbar>

      <div class="flex-1 ml-64 overflow-y-auto">

        <!-- ══════════════════════════════════════════════════════ -->
        <!-- HERO SECTION -->
        <!-- ══════════════════════════════════════════════════════ -->
        <div class="bg-gradient-to-br from-green-900 via-green-800 to-emerald-700 text-white px-10 py-16">
          <div class="max-w-4xl">
            <div class="text-7xl mb-6">⚜️</div>
            <h1 class="text-5xl font-bold mb-4 leading-tight">
              Bienvenue sur <span class="text-emerald-300">ScoutVision</span>
            </h1>
            <p class="text-xl text-green-200 mb-8 max-w-2xl">
              La plateforme d'intelligence artificielle de Scouts Tunisie — planifiez mieux, décidez plus vite.
            </p>
            <div *ngIf="user" class="flex items-center gap-4">
              <div class="w-14 h-14 rounded-full bg-emerald-400 flex items-center justify-center text-green-900 font-bold text-2xl">
                {{ userInitials }}
              </div>
              <div>
                <div class="text-lg font-semibold">{{ user.name || user.full_name }}</div>
                <span class="inline-block bg-emerald-500 text-white text-sm px-3 py-0.5 rounded-full font-medium mt-1">
                  {{ roleLabelFr }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div class="px-10 py-8 max-w-6xl">

          <!-- ══════════════════════════════════════════════════════ -->
          <!-- STATS ROW -->
          <!-- ══════════════════════════════════════════════════════ -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12 -mt-8">
            <div class="bg-white rounded-2xl shadow-lg p-6 text-center border-t-4 border-green-500">
              <div class="text-5xl font-bold text-green-700 mb-1">5</div>
              <div class="text-gray-600 font-semibold">Modèles IA</div>
              <div class="text-gray-400 text-sm mt-1">Actifs et opérationnels</div>
            </div>
            <div class="bg-white rounded-2xl shadow-lg p-6 text-center border-t-4 border-blue-500">
              <div class="text-5xl font-bold text-blue-700 mb-1">5</div>
              <div class="text-gray-600 font-semibold">Délégations</div>
              <div class="text-gray-400 text-sm mt-1">Couverts à travers la Tunisie</div>
            </div>
            <div class="bg-white rounded-2xl shadow-lg p-6 text-center border-t-4 border-purple-500">
              <div class="text-5xl font-bold text-purple-700 mb-1">{{ activitiesCount }}</div>
              <div class="text-gray-600 font-semibold">Activités suivies</div>
              <div class="text-gray-400 text-sm mt-1">Dans la base de données</div>
            </div>
          </div>

          <!-- ══════════════════════════════════════════════════════ -->
          <!-- WALKTHROUGH - HOW TO USE -->
          <!-- ══════════════════════════════════════════════════════ -->
          <div class="mb-12">
            <h2 class="text-2xl font-bold text-gray-800 mb-2">Comment utiliser la plateforme ?</h2>
            <p class="text-gray-500 mb-8">Suivez ces 4 étapes simples pour tirer le meilleur parti de ScoutVision</p>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div class="bg-white rounded-2xl shadow p-6 border-l-4 border-green-400 relative">
                <div class="absolute -top-3 -left-3 w-8 h-8 bg-green-500 text-white rounded-full flex items-center justify-center font-bold text-sm">1</div>
                <div class="text-3xl mb-3">🔐</div>
                <h3 class="font-bold text-gray-800 mb-2">Connectez-vous avec votre rôle</h3>
                <p class="text-gray-500 text-sm">Chaque rôle a un accès personnalisé adapté à vos responsabilités dans l'organisation.</p>
              </div>

              <div class="bg-white rounded-2xl shadow p-6 border-l-4 border-blue-400 relative">
                <div class="absolute -top-3 -left-3 w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center font-bold text-sm">2</div>
                <div class="text-3xl mb-3">🤖</div>
                <h3 class="font-bold text-gray-800 mb-2">Explorez vos prédictions IA</h3>
                <p class="text-gray-500 text-sm">Obtenez des résultats en temps réel grâce à nos 5 modèles intelligents spécialement formés.</p>
              </div>

              <div class="bg-white rounded-2xl shadow p-6 border-l-4 border-yellow-400 relative">
                <div class="absolute -top-3 -left-3 w-8 h-8 bg-yellow-500 text-white rounded-full flex items-center justify-center font-bold text-sm">3</div>
                <div class="text-3xl mb-3">📊</div>
                <h3 class="font-bold text-gray-800 mb-2">Consultez les rapports Power BI</h3>
                <p class="text-gray-500 text-sm">Des visualisations avancées directement intégrées dans l'application pour analyser vos données.</p>
              </div>

              <div class="bg-white rounded-2xl shadow p-6 border-l-4 border-purple-400 relative">
                <div class="absolute -top-3 -left-3 w-8 h-8 bg-purple-500 text-white rounded-full flex items-center justify-center font-bold text-sm">4</div>
                <div class="text-3xl mb-3">🏕️</div>
                <h3 class="font-bold text-gray-800 mb-2">Gérez votre unité</h3>
                <p class="text-gray-500 text-sm">Suivez vos activités, budgets et projets — tout en un seul endroit, adapté à votre rôle.</p>
              </div>
            </div>
          </div>

          <!-- ══════════════════════════════════════════════════════ -->
          <!-- AI TOOLS SECTION -->
          <!-- ══════════════════════════════════════════════════════ -->
          <div class="mb-12">
            <h2 class="text-2xl font-bold text-gray-800 mb-2">Vos outils IA</h2>
            <p class="text-gray-500 mb-8">5 modèles intelligents conçus pour les besoins spécifiques des Scouts Tunisie</p>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

              <!-- Budget Camp -->
              <div class="bg-white rounded-2xl shadow p-6 border-2 border-amber-200 hover:border-amber-400 hover:shadow-lg transition-all group">
                <div class="text-4xl mb-3">💰</div>
                <h3 class="text-lg font-bold text-gray-800 mb-2">Planificateur de Budget Camp</h3>
                <p class="text-gray-500 text-sm mb-4">Estimez le coût avant d'organiser un camp scout — évitez les mauvaises surprises budgétaires.</p>
                <div class="flex items-center justify-between">
                  <span class="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-full font-medium">Trésorier · Chef d'Unité</span>
                  <a routerLink="/predictions"
                     class="text-amber-600 font-bold text-sm hover:text-amber-800 group-hover:translate-x-1 transition-transform inline-block">
                    → Essayer
                  </a>
                </div>
              </div>

              <!-- Adherents -->
              <div class="bg-white rounded-2xl shadow p-6 border-2 border-blue-200 hover:border-blue-400 hover:shadow-lg transition-all group">
                <div class="text-4xl mb-3">👥</div>
                <h3 class="text-lg font-bold text-gray-800 mb-2">Prévision des Adhérents</h3>
                <p class="text-gray-500 text-sm mb-4">Anticipez la croissance de votre unité et préparez les ressources nécessaires à l'avance.</p>
                <div class="flex items-center justify-between">
                  <span class="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-medium">Chef de Groupe</span>
                  <a routerLink="/predictions"
                     class="text-blue-600 font-bold text-sm hover:text-blue-800 group-hover:translate-x-1 transition-transform inline-block">
                    → Essayer
                  </a>
                </div>
              </div>

              <!-- CO2 -->
              <div class="bg-white rounded-2xl shadow p-6 border-2 border-teal-200 hover:border-teal-400 hover:shadow-lg transition-all group">
                <div class="text-4xl mb-3">🌿</div>
                <h3 class="text-lg font-bold text-gray-800 mb-2">Calculateur Carbone</h3>
                <p class="text-gray-500 text-sm mb-4">Mesurez l'impact environnemental de vos déplacements et adoptez des choix plus écologiques.</p>
                <div class="flex items-center justify-between">
                  <span class="text-xs bg-teal-100 text-teal-700 px-2 py-1 rounded-full font-medium">Tous les acteurs</span>
                  <a routerLink="/predictions"
                     class="text-teal-600 font-bold text-sm hover:text-teal-800 group-hover:translate-x-1 transition-transform inline-block">
                    → Essayer
                  </a>
                </div>
              </div>

              <!-- Performance -->
              <div class="bg-white rounded-2xl shadow p-6 border-2 border-purple-200 hover:border-purple-400 hover:shadow-lg transition-all group">
                <div class="text-4xl mb-3">🎯</div>
                <h3 class="text-lg font-bold text-gray-800 mb-2">Évaluation de Performance</h3>
                <p class="text-gray-500 text-sm mb-4">Analysez si votre unité est sur la bonne voie et identifiez les axes d'amélioration.</p>
                <div class="flex items-center justify-between">
                  <span class="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full font-medium">Chef de Groupe · Chef d'Unité</span>
                  <a routerLink="/predictions"
                     class="text-purple-600 font-bold text-sm hover:text-purple-800 group-hover:translate-x-1 transition-transform inline-block">
                    → Essayer
                  </a>
                </div>
              </div>

              <!-- Forecast -->
              <div class="bg-white rounded-2xl shadow p-6 border-2 border-green-200 hover:border-green-400 hover:shadow-lg transition-all group">
                <div class="text-4xl mb-3">📅</div>
                <h3 class="text-lg font-bold text-gray-800 mb-2">Prévision des Participants</h3>
                <p class="text-gray-500 text-sm mb-4">Planifiez vos ressources pour les 6 prochains mois avec une analyse de séries temporelles.</p>
                <div class="flex items-center justify-between">
                  <span class="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full font-medium">Chef de Groupe · Trésorier</span>
                  <a routerLink="/predictions"
                     class="text-green-600 font-bold text-sm hover:text-green-800 group-hover:translate-x-1 transition-transform inline-block">
                    → Essayer
                  </a>
                </div>
              </div>

              <!-- Quick link card -->
              <div class="bg-gradient-to-br from-green-700 to-emerald-700 rounded-2xl shadow p-6 text-white flex flex-col justify-between">
                <div>
                  <div class="text-4xl mb-3">🚀</div>
                  <h3 class="text-lg font-bold mb-2">Prêt à commencer ?</h3>
                  <p class="text-green-200 text-sm mb-4">Accédez à tous vos outils IA depuis le Centre de Prédictions.</p>
                </div>
                <a routerLink="/predictions"
                   class="bg-white text-green-800 font-bold text-sm px-4 py-2 rounded-lg hover:bg-green-50 transition text-center inline-block">
                  Ouvrir le Centre IA
                </a>
              </div>
            </div>
          </div>

          <!-- ══════════════════════════════════════════════════════ -->
          <!-- QUICK ACCESS BUTTONS (role-based) -->
          <!-- ══════════════════════════════════════════════════════ -->
          <div class="mb-10">
            <h2 class="text-2xl font-bold text-gray-800 mb-2">Accès rapide</h2>
            <p class="text-gray-500 mb-6">Vos tableaux de bord personnalisés selon votre rôle</p>
            <div class="flex flex-wrap gap-4">

              <a routerLink="/predictions"
                 class="flex items-center gap-2 bg-green-700 hover:bg-green-800 text-white px-6 py-3 rounded-xl font-semibold transition shadow">
                🤖 Centre de Prédictions IA
              </a>

              <a routerLink="/reports"
                 class="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-600 text-white px-6 py-3 rounded-xl font-semibold transition shadow">
                📊 Rapports Power BI
              </a>

              <a *ngIf="isChief" routerLink="/chief"
                 class="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-semibold transition shadow">
                🗺️ Vue Globale
              </a>

              <a *ngIf="isTreasurer" routerLink="/treasurer"
                 class="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white px-6 py-3 rounded-xl font-semibold transition shadow">
                💰 Trésorerie
              </a>

              <a *ngIf="isUnitLeader" routerLink="/unit"
                 class="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-6 py-3 rounded-xl font-semibold transition shadow">
                🏕️ Mon Unité
              </a>

              <a *ngIf="isAdmin" routerLink="/admin"
                 class="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-xl font-semibold transition shadow">
                ⚙️ Administration
              </a>
            </div>
          </div>

        </div>
      </div>
    </div>
  `
})
export class WelcomeComponent implements OnInit {
  activitiesCount = '...';

  constructor(private auth: AuthService, private api: ApiService) {}

  ngOnInit() {
    this.api.getActivities(1, 1).subscribe({
      next: (r: any) => {
        this.activitiesCount = r.total ? String(r.total) : (r.items?.length ? String(r.items.length) : '100+');
      },
      error: () => { this.activitiesCount = '100+'; }
    });
  }

  get user() { return this.auth.currentUser; }

  get userInitials(): string {
    const name = this.user?.name || this.user?.full_name || '';
    if (!name) return '?';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name[0].toUpperCase();
  }

  get roleLabelFr(): string {
    const role = this.user?.role;
    if (role === 'admin') return 'Administrateur';
    if (role === 'chief') return 'Chef de Groupe';
    if (role === 'treasurer') return 'Trésorier';
    if (role === 'unit_leader') return "Chef d'Unité";
    return this.user?.role_label || '';
  }

  get isAdmin(): boolean { return this.user?.role === 'admin'; }
  get isChief(): boolean { return ['admin', 'chief'].includes(this.user?.role ?? ''); }
  get isTreasurer(): boolean { return ['admin', 'treasurer'].includes(this.user?.role ?? ''); }
  get isUnitLeader(): boolean { return ['admin', 'chief', 'unit_leader'].includes(this.user?.role ?? ''); }
}
