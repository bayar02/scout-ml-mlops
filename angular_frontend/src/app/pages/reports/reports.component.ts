import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  template: `
    <div class="flex min-h-screen bg-gray-50">
      <app-navbar></app-navbar>

      <div class="flex-1 ml-64 p-8">

        <!-- Header -->
        <div class="flex items-center justify-between mb-8">
          <div>
            <h1 class="text-3xl font-bold text-gray-800">📊 Rapports Power BI</h1>
            <p class="text-gray-500 mt-1">Visualisations avancées intégrées dans ScoutVision</p>
          </div>
          <button (click)="openPowerBI()" [disabled]="powerBiOpening"
                  class="flex items-center gap-2 bg-yellow-400 hover:bg-yellow-500 text-gray-900 px-5 py-2.5 rounded-xl font-bold text-sm transition disabled:opacity-60 shadow">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M21 3H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H3V5h18v14z"/>
              <path d="M7 12h2v5H7zm4-3h2v8h-2zm4-3h2v11h-2z"/>
            </svg>
            {{ powerBiOpening ? '⏳ Ouverture...' : 'Ouvrir Power BI Desktop' }}
          </button>
        </div>

        <!-- Info Banner -->
        <div class="bg-blue-50 border border-blue-200 rounded-2xl p-6 mb-8">
          <div class="flex items-start gap-4">
            <div class="text-3xl">ℹ️</div>
            <div class="flex-1">
              <h3 class="font-bold text-blue-800 text-lg mb-1">Comment intégrer votre rapport Power BI</h3>
              <p class="text-blue-700 text-sm mb-3">
                Publiez votre rapport Power BI sur le web et collez le lien ci-dessous pour l'afficher directement dans ScoutVision.
              </p>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-blue-700">
                <div class="flex gap-2 items-start">
                  <span class="font-bold text-blue-500 text-base">1.</span>
                  <span>Ouvrez Power BI Desktop et chargez votre rapport</span>
                </div>
                <div class="flex gap-2 items-start">
                  <span class="font-bold text-blue-500 text-base">2.</span>
                  <span>Cliquez "Publier" → Power BI Service (connexion requise)</span>
                </div>
                <div class="flex gap-2 items-start">
                  <span class="font-bold text-blue-500 text-base">3.</span>
                  <span>Dans Power BI Service → Fichier → Publier sur le web</span>
                </div>
                <div class="flex gap-2 items-start">
                  <span class="font-bold text-blue-500 text-base">4.</span>
                  <span>Copiez le lien iframe et collez-le dans le champ ci-dessous</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- URL Input Section -->
        <div class="bg-white rounded-2xl shadow p-6 mb-8">
          <h3 class="font-bold text-gray-700 text-lg mb-4">🔗 Intégrer votre rapport</h3>
          <div class="flex gap-3">
            <input [(ngModel)]="embedInput"
                   placeholder="Collez ici l'URL Power BI (ex: https://app.powerbi.com/reportEmbed?...)"
                   class="flex-1 border rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400">
            <button (click)="applyEmbedUrl()"
                    class="bg-yellow-400 hover:bg-yellow-500 text-gray-900 px-6 py-3 rounded-xl font-bold text-sm transition whitespace-nowrap">
              ✔ Afficher le rapport
            </button>
            <button *ngIf="embedUrl" (click)="clearEmbed()"
                    class="bg-red-100 hover:bg-red-200 text-red-700 px-4 py-3 rounded-xl font-bold text-sm transition">
              ✕ Effacer
            </button>
          </div>
          <div *ngIf="embedMsg" class="mt-2 text-sm" [ngClass]="embedMsgIsError ? 'text-red-600' : 'text-green-600'">
            {{ embedMsg }}
          </div>
        </div>

        <!-- Iframe Embed -->
        <div *ngIf="safeUrl" class="bg-white rounded-2xl shadow overflow-hidden mb-8">
          <div class="flex items-center justify-between px-6 py-4 border-b bg-gray-50">
            <div class="flex items-center gap-2">
              <span class="w-3 h-3 bg-red-400 rounded-full"></span>
              <span class="w-3 h-3 bg-yellow-400 rounded-full"></span>
              <span class="w-3 h-3 bg-green-400 rounded-full"></span>
              <span class="ml-3 text-sm text-gray-500 font-medium">Power BI — Rapport intégré</span>
            </div>
            <a [href]="embedInput" target="_blank"
               class="text-xs text-blue-600 hover:text-blue-800 font-medium">
              ↗ Ouvrir dans un nouvel onglet
            </a>
          </div>
          <iframe [src]="safeUrl"
                  width="100%"
                  height="700"
                  frameborder="0"
                  allowfullscreen="true">
          </iframe>
        </div>

        <!-- Fallback / Placeholder section (shown when no URL is set) -->
        <div *ngIf="!safeUrl">

          <!-- Power BI Mockup -->
          <div class="bg-white rounded-2xl shadow mb-8 overflow-hidden">
            <div class="bg-gray-900 px-6 py-3 flex items-center gap-3">
              <span class="w-3 h-3 bg-red-500 rounded-full"></span>
              <span class="w-3 h-3 bg-yellow-500 rounded-full"></span>
              <span class="w-3 h-3 bg-green-500 rounded-full"></span>
              <div class="flex-1 bg-gray-700 rounded-lg h-5 mx-4 flex items-center px-3">
                <span class="text-gray-400 text-xs">https://app.powerbi.com/reportEmbed?reportId=...</span>
              </div>
            </div>
            <!-- Fake dashboard UI -->
            <div class="p-8 bg-gray-50">
              <div class="flex items-center gap-3 mb-6">
                <svg class="w-8 h-8" viewBox="0 0 24 24" fill="#f2c811">
                  <path d="M21 3H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z"/>
                </svg>
                <span class="text-xl font-bold text-gray-700">Power BI — Aperçu du tableau de bord</span>
              </div>
              <div class="grid grid-cols-4 gap-4 mb-6">
                <div class="bg-white rounded-xl p-4 shadow-sm text-center border-t-4 border-yellow-400">
                  <div class="text-2xl font-bold text-yellow-600">142</div>
                  <div class="text-xs text-gray-400">Activités</div>
                  <div class="mt-2 w-full bg-yellow-100 rounded-full h-2"><div class="bg-yellow-400 h-2 rounded-full w-3/4"></div></div>
                </div>
                <div class="bg-white rounded-xl p-4 shadow-sm text-center border-t-4 border-blue-400">
                  <div class="text-2xl font-bold text-blue-600">3,240</div>
                  <div class="text-xs text-gray-400">Participants</div>
                  <div class="mt-2 w-full bg-blue-100 rounded-full h-2"><div class="bg-blue-400 h-2 rounded-full w-4/5"></div></div>
                </div>
                <div class="bg-white rounded-xl p-4 shadow-sm text-center border-t-4 border-green-400">
                  <div class="text-2xl font-bold text-green-600">87%</div>
                  <div class="text-xs text-gray-400">Présence moy.</div>
                  <div class="mt-2 w-full bg-green-100 rounded-full h-2"><div class="bg-green-400 h-2 rounded-full w-7/8"></div></div>
                </div>
                <div class="bg-white rounded-xl p-4 shadow-sm text-center border-t-4 border-purple-400">
                  <div class="text-2xl font-bold text-purple-600">42k</div>
                  <div class="text-xs text-gray-400">Budget DT</div>
                  <div class="mt-2 w-full bg-purple-100 rounded-full h-2"><div class="bg-purple-400 h-2 rounded-full w-2/3"></div></div>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-4">
                <div class="bg-white rounded-xl p-4 shadow-sm">
                  <div class="text-sm font-semibold text-gray-600 mb-3">Activités par mois</div>
                  <div class="flex items-end gap-1 h-20">
                    <div *ngFor="let h of mockBarHeights"
                         class="flex-1 bg-blue-400 rounded-t opacity-80"
                         [style.height]="h + 'px'"></div>
                  </div>
                </div>
                <div class="bg-white rounded-xl p-4 shadow-sm">
                  <div class="text-sm font-semibold text-gray-600 mb-3">Performance par délégation</div>
                  <div class="space-y-2">
                    <div *ngFor="let d of mockDelegations">
                      <div class="flex justify-between text-xs text-gray-500 mb-0.5">
                        <span>{{ d.name }}</span><span>{{ d.pct }}%</span>
                      </div>
                      <div class="w-full bg-gray-100 rounded-full h-2">
                        <div class="bg-green-500 h-2 rounded-full" [style.width]="d.pct + '%'"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div class="mt-6 text-center">
                <div class="inline-flex items-center gap-2 bg-yellow-100 text-yellow-800 px-4 py-2 rounded-full text-sm font-medium">
                  ⚠️ Ceci est un aperçu — intégrez votre vrai rapport Power BI ci-dessus
                </div>
              </div>
            </div>
          </div>

          <!-- Step-by-step instructions -->
          <div class="bg-white rounded-2xl shadow p-8">
            <h3 class="text-xl font-bold text-gray-700 mb-6">📖 Guide étape par étape</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div class="flex gap-4">
                <div class="w-10 h-10 bg-yellow-400 text-gray-900 rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">1</div>
                <div>
                  <h4 class="font-bold text-gray-800 mb-1">Ouvrez Power BI Desktop</h4>
                  <p class="text-gray-500 text-sm">Lancez l'application Power BI Desktop et chargez votre fichier .pbix contenant les données de Scouts Tunisie.</p>
                </div>
              </div>
              <div class="flex gap-4">
                <div class="w-10 h-10 bg-yellow-400 text-gray-900 rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">2</div>
                <div>
                  <h4 class="font-bold text-gray-800 mb-1">Publiez sur Power BI Service</h4>
                  <p class="text-gray-500 text-sm">Cliquez sur "Publier" dans la barre d'outils. Connectez-vous avec votre compte Microsoft et choisissez un espace de travail.</p>
                </div>
              </div>
              <div class="flex gap-4">
                <div class="w-10 h-10 bg-yellow-400 text-gray-900 rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">3</div>
                <div>
                  <h4 class="font-bold text-gray-800 mb-1">Publiez sur le web</h4>
                  <p class="text-gray-500 text-sm">Dans Power BI Service, ouvrez votre rapport → Fichier → Publier sur le web → Créer un code intégré.</p>
                </div>
              </div>
              <div class="flex gap-4">
                <div class="w-10 h-10 bg-yellow-400 text-gray-900 rounded-full flex items-center justify-center font-bold text-lg flex-shrink-0">4</div>
                <div>
                  <h4 class="font-bold text-gray-800 mb-1">Collez le lien ici</h4>
                  <p class="text-gray-500 text-sm">Copiez l'URL du rapport (pas le code iframe complet, juste l'URL src) et collez-la dans le champ ci-dessus.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  `
})
export class ReportsComponent implements OnInit {
  embedInput = '';
  embedUrl = '';
  safeUrl: SafeResourceUrl | null = null;
  embedMsg = '';
  embedMsgIsError = false;
  powerBiOpening = false;

  mockBarHeights = [30, 50, 40, 70, 55, 65, 45, 80, 60, 75, 50, 40];
  mockDelegations = [
    { name: 'Tunis', pct: 82 },
    { name: 'Sfax', pct: 67 },
    { name: 'Sousse', pct: 74 },
    { name: 'Bizerte', pct: 58 }
  ];

  constructor(private sanitizer: DomSanitizer, private api: ApiService) {}

  ngOnInit() {
    const saved = localStorage.getItem('scoutvision_powerbi_url');
    if (saved) {
      this.embedInput = saved;
      this.embedUrl = saved;
      this.safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(saved);
    }
  }

  applyEmbedUrl() {
    this.embedMsg = '';
    const url = this.embedInput.trim();
    if (!url) {
      this.embedMsg = 'Veuillez entrer une URL valide.';
      this.embedMsgIsError = true;
      return;
    }
    if (!url.startsWith('http')) {
      this.embedMsg = "L'URL doit commencer par https://";
      this.embedMsgIsError = true;
      return;
    }
    this.embedUrl = url;
    this.safeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
    localStorage.setItem('scoutvision_powerbi_url', url);
    this.embedMsg = '✅ Rapport intégré avec succès !';
    this.embedMsgIsError = false;
    setTimeout(() => { this.embedMsg = ''; }, 3000);
  }

  clearEmbed() {
    this.embedUrl = '';
    this.embedInput = '';
    this.safeUrl = null;
    localStorage.removeItem('scoutvision_powerbi_url');
  }

  openPowerBI() {
    this.powerBiOpening = true;
    this.api.openPowerBI().subscribe({
      next: () => { this.powerBiOpening = false; },
      error: () => { this.powerBiOpening = false; }
    });
  }
}
