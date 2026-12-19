import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { BiApiService } from '../core/services/bi-api.service';
import { BrandingService } from '../core/services/branding.service';
import { FilterStoreService } from '../core/services/filter-store.service';
import { ThemeService } from '../core/services/theme.service';
import { BiBadgeComponent } from '../shared/ui/bi-badge.component';

@Component({
  selector: 'bi-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BiBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex h-screen overflow-hidden bg-[#090d16] text-slate-100">
      <!-- Fixed Sidebar (never scrolls with page content) -->
      @if (!theme.tvMode()) {
        <aside class="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col h-full border-r border-white/[0.07] bg-[#0c111d]">
          <!-- Dynamic Company Branding from Odoo -->
          <div class="flex shrink-0 items-center gap-3.5 border-b border-white/[0.06] px-5 py-4">
            @if (branding.branding().logo_data_uri; as logo) {
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
                <img [src]="logo" [alt]="branding.branding().company_name" class="h-full w-full object-contain" />
              </div>
            } @else {
              <div class="bi-btn-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold">
                {{ branding.branding().company_name.slice(0, 2).toUpperCase() }}
              </div>
            }
            <div class="min-w-0">
              <div class="truncate text-sm font-bold tracking-tight text-white">
                {{ branding.branding().app_title }}
              </div>
              <div class="truncate text-[11px] font-medium bi-brand-text">
                {{ branding.branding().app_subtitle }}
              </div>
            </div>
          </div>

          <nav class="flex-1 overflow-y-auto space-y-1 p-3">
            <a
              routerLink="/dashboard"
              routerLinkActive="bi-nav-active"
              class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 transition"
            >
              <svg class="bi-nav-icon h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 3v11.25A2.25 2.25 0 0 0 6 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0 1 18 16.5h-2.25m-7.5 0h7.5m-7.5 0-1 3m8.5-3 1 3m0 0 .5 1.5m-.5-1.5h-9.5m0 0-.5 1.5" />
              </svg>
              <span>Tablero Ejecutivo</span>
            </a>

            <a
              routerLink="/studio"
              routerLinkActive="bi-nav-active"
              class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 transition"
            >
              <svg class="bi-nav-icon h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z" />
              </svg>
              <span>Mis Dashboards</span>
            </a>

            <a
              routerLink="/pivot"
              routerLinkActive="bi-nav-active"
              class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 transition"
            >
              <svg class="bi-nav-icon h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 0 1-1.125-1.125M3.375 19.5h7.5c.621 0 1.125-.504 1.125-1.125m-9.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-7.5A1.125 1.125 0 0 1 12 18.375m9.75-12.75c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125m19.5 0v1.5c0 .621-.504 1.125-1.125 1.125M2.25 5.625v1.5c0 .621.504 1.125 1.125 1.125m0 0h17.25m-17.25 0h7.5c.621 0 1.125.504 1.125 1.125M3.375 8.25c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m17.25-3.75h-7.5c-.621 0-1.125.504-1.125 1.125m8.625-1.125c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125" />
              </svg>
              <span>Tabla Dinámica (Pivot)</span>
            </a>

            <a
              routerLink="/analytics"
              routerLinkActive="bi-nav-active"
              class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 transition"
            >
              <svg class="bi-nav-icon h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M7.5 14.25v2.25m3-4.5v4.5m3-6.75v6.75m3-9v9M6 20.25h12A2.25 2.25 0 0 0 20.25 18V6A2.25 2.25 0 0 0 18 3.75H6A2.25 2.25 0 0 0 3.75 6v12A2.25 2.25 0 0 0 6 20.25Z" />
              </svg>
              <span>Análisis por Dimensión</span>
            </a>

            <a
              routerLink="/inventory"
              routerLinkActive="bi-nav-active"
              class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 transition"
            >
              <svg class="bi-nav-icon h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="m20.25 7.5-.625 10.632a2.25 2.25 0 0 1-2.247 2.118H6.622a2.25 2.25 0 0 1-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125Z" />
              </svg>
              <span>Inventario y Compras</span>
            </a>

            <a
              routerLink="/aging"
              routerLinkActive="bi-nav-active"
              class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 transition"
            >
              <svg class="bi-nav-icon h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
              <span>Antigüedad de Cartera</span>
            </a>

            <a
              routerLink="/explorer"
              routerLinkActive="bi-nav-active"
              class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 transition"
            >
              <svg class="bi-nav-icon h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 0v3.75m-16.5-3.75v3.75m16.5 0v3.75C20.25 16.153 16.556 18 12 18s-8.25-1.847-8.25-4.125v-3.75m16.5 0c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125" />
              </svg>
              <span>Gestión Operativa</span>
            </a>

            <a
              routerLink="/map"
              routerLinkActive="bi-nav-active"
              class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 transition"
            >
              <svg class="bi-nav-icon h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
              </svg>
              <span>Mapa Comercial GPS</span>
            </a>

            <a
              routerLink="/pulse"
              routerLinkActive="bi-nav-active"
              class="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 transition"
            >
              <svg class="bi-nav-icon h-[18px] w-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="m3.75 13.5 10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75Z" />
              </svg>
              <span>Pulso en Tiempo Real</span>
            </a>
          </nav>

          <div class="shrink-0 border-t border-white/[0.06] p-3.5">
            @if (auth.user(); as u) {
              <div class="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-white/[0.06]">
                <div class="min-w-0">
                  <p class="truncate text-xs font-semibold text-white">{{ u.name }}</p>
                  <p class="truncate text-[11px] text-slate-400">{{ u.company.name }}</p>
                </div>
                <button
                  type="button"
                  (click)="auth.logout()"
                  title="Cerrar sesión"
                  class="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-rose-500/50 hover:text-rose-300 transition"
                >
                  Salir
                </button>
              </div>
            }
          </div>
        </aside>
      }

      <!-- Right Column: Fixed Topbar + Independently Scrollable Main Content -->
      <div class="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
        <header
          class="shrink-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-[#0c111d]/95"
          [class]="theme.tvMode() ? 'px-4 py-2' : 'px-5 sm:px-8 py-3.5'"
        >
          <div class="flex items-center gap-3">
            @if (branding.branding().logo_data_uri; as logo) {
              <img [src]="logo" [alt]="branding.branding().company_name" class="h-8 w-8 rounded-lg bg-white p-1 object-contain lg:hidden" />
            }
            <div class="flex items-center gap-2.5">
              <span class="relative flex h-2 w-2">
                <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                <span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
              </span>
              <span class="text-xs font-semibold text-slate-200">{{ branding.branding().company_name }}</span>
              @if (autoRefresh()) {
                <bi-badge tone="success">En vivo · Reactivo</bi-badge>
              } @else {
                <bi-badge tone="neutral">Pausado</bi-badge>
              }
              @if (filters.lastSyncedAt()) {
                <span class="hidden md:inline text-[11px] text-slate-500 tabular-nums">
                  Sinc. {{ filters.lastSyncedAt() }}
                </span>
              }
            </div>
          </div>

          <!-- Mobile Nav -->
          <div class="flex items-center gap-1.5 lg:hidden overflow-x-auto">
            <a routerLink="/dashboard" routerLinkActive="bi-btn-primary" class="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap">Tablero</a>
            <a routerLink="/studio" routerLinkActive="bi-btn-primary" class="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap">Studio</a>
            <a routerLink="/pivot" routerLinkActive="bi-btn-primary" class="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap">Pivot</a>
            <a routerLink="/analytics" routerLinkActive="bi-btn-primary" class="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap">Análisis</a>
            <a routerLink="/inventory" routerLinkActive="bi-btn-primary" class="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap">Inventario</a>
            <a routerLink="/aging" routerLinkActive="bi-btn-primary" class="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap">Cartera</a>
            <a routerLink="/explorer" routerLinkActive="bi-btn-primary" class="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap">Datos</a>
            <a routerLink="/map" routerLinkActive="bi-btn-primary" class="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap">Mapa</a>
            <a routerLink="/pulse" routerLinkActive="bi-btn-primary" class="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap">Pulso</a>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="toggleAutoRefresh()"
              class="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.07] transition"
            >
              {{ autoRefresh() ? 'Pausar Vivo' : 'Activar Vivo' }}
            </button>

            <button
              type="button"
              (click)="filters.triggerRefresh()"
              class="bi-btn-primary rounded-xl px-3.5 py-1.5 text-xs font-semibold"
            >
              Actualizar
            </button>

            <button
              type="button"
              (click)="theme.toggle()"
              [title]="theme.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
              class="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.07] transition"
            >
              @if (theme.isDark()) {
                <svg class="h-3.5 w-3.5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
                </svg>
                <span class="hidden md:inline">Claro</span>
              } @else {
                <svg class="h-3.5 w-3.5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
                </svg>
                <span class="hidden md:inline">Oscuro</span>
              }
            </button>

            <button
              type="button"
              (click)="theme.toggleTvMode()"
              class="hidden sm:inline-flex rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.07] transition"
            >
              {{ theme.tvMode() ? 'Salir Modo TV' : 'Modo TV' }}
            </button>
          </div>
        </header>

        <main
          class="flex-1 overflow-y-auto"
          [class]="theme.tvMode() ? 'px-3 py-3' : 'px-6 py-7 sm:px-9 sm:py-8'"
        >
          <div [class]="theme.tvMode() ? 'w-full' : 'mx-auto w-full max-w-[1640px]'">
            <router-outlet />
          </div>
        </main>
      </div>
    </div>
  `,
})
export class BiShellComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly filters = inject(FilterStoreService);
  readonly branding = inject(BrandingService);
  readonly theme = inject(ThemeService);
  private readonly api = inject(BiApiService);

  readonly autoRefresh = signal(true);
  private timerId: ReturnType<typeof setInterval> | null = null;
  private lastVersion = '';

  ngOnInit(): void {
    this.auth.refreshProfile().subscribe({ error: () => {} });
    this.api.getFilterCatalogs().subscribe({
      next: (cat) => this.filters.catalogs.set(cat),
      error: () => {},
    });
    this.checkHeartbeat(true);
    this.startTimer();
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  toggleAutoRefresh(): void {
    this.autoRefresh.update((v) => !v);
    if (this.autoRefresh()) {
      this.checkHeartbeat(false);
      this.startTimer();
    } else {
      this.stopTimer();
    }
  }

  private startTimer(): void {
    this.stopTimer();
    // Lightweight change-detection heartbeat every 15s (only refreshes UI silently when Odoo data changes)
    this.timerId = setInterval(() => {
      if (this.autoRefresh() && document.visibilityState === 'visible') {
        this.checkHeartbeat(false);
      }
    }, 15_000);
  }

  private checkHeartbeat(initial: boolean): void {
    this.api.getHeartbeat().subscribe({
      next: ({ version }) => {
        const now = new Date().toLocaleTimeString('es-NI', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        this.filters.lastSyncedAt.set(now);
        if (!initial && this.lastVersion && version !== this.lastVersion) {
          this.filters.triggerSilentRefresh();
        }
        this.lastVersion = version;
      },
      error: () => {},
    });
  }

  private stopTimer(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}
