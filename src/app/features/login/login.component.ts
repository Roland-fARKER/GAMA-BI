import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { BrandingService } from '../../core/services/branding.service';

@Component({
  selector: 'bi-login',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090d16] px-4 py-12">
      <!-- Subtle dynamic brand glow -->
      <div
        class="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full blur-[140px] opacity-20"
        [style.background]="branding.branding().primary_color"
      ></div>

      <div class="relative w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#101624]/95 p-8 sm:p-10 shadow-2xl shadow-black/60 backdrop-blur">
        <div class="flex flex-col items-center text-center">
          @if (branding.branding().logo_data_uri; as logo) {
            <div class="flex h-20 w-20 items-center justify-center rounded-2xl bg-white p-2.5 shadow-xl shadow-black/40">
              <img [src]="logo" [alt]="branding.branding().company_name" class="h-full w-full object-contain" />
            </div>
          } @else {
            <div class="bi-btn-primary flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-extrabold">
              {{ branding.branding().company_name.slice(0, 2).toUpperCase() }}
            </div>
          }

          <h1 class="mt-5 text-xl font-bold tracking-tight text-white">
            {{ branding.branding().app_title }}
          </h1>
          <p class="mt-1 text-xs font-medium bi-brand-text">
            {{ branding.branding().app_subtitle }}
          </p>
          <p class="mt-2 text-xs text-slate-400">
            Inicia sesión con tu usuario y contraseña de Odoo
          </p>
        </div>

        <form (ngSubmit)="onSubmit()" class="mt-8 space-y-5">
          <div>
            <label class="mb-1.5 block text-xs font-medium text-slate-300">Usuario / Correo de Odoo</label>
            <input
              type="text"
              name="login"
              [(ngModel)]="login"
              required
              autocomplete="username"
              placeholder="usuario@empresa.com"
              class="bi-focus w-full rounded-xl border border-white/10 bg-[#090d16] px-4 py-3 text-sm text-white placeholder-slate-500"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-xs font-medium text-slate-300">Contraseña</label>
            <input
              type="password"
              name="password"
              [(ngModel)]="password"
              required
              autocomplete="current-password"
              placeholder="••••••••"
              class="bi-focus w-full rounded-xl border border-white/10 bg-[#090d16] px-4 py-3 text-sm text-white placeholder-slate-500"
            />
          </div>

          @if (error()) {
            <div class="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
              {{ error() }}
            </div>
          }

          <button
            type="submit"
            [disabled]="loading()"
            class="bi-btn-primary w-full rounded-xl py-3 text-sm font-semibold disabled:opacity-50"
          >
            {{ loading() ? 'Validando en Odoo...' : 'Iniciar Sesión' }}
          </button>
        </form>

        <p class="mt-7 text-center text-[11px] text-slate-500">
          Powered by SGINIC · Conectado en vivo a {{ branding.branding().company_name }}
        </p>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly branding = inject(BrandingService);

  login = '';
  password = '';
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  onSubmit(): void {
    if (!this.login.trim() || !this.password) return;
    this.loading.set(true);
    this.error.set(null);

    this.auth.login(this.login.trim(), this.password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.error || 'No se pudo conectar con Odoo. Verifica tus credenciales.');
      },
    });
  }
}
