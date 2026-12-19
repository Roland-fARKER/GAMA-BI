import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BiBranding } from '../models/bi.models';
import { FormatService } from './format.service';

const DEFAULT_BRANDING: BiBranding = {
  company_name: 'BI Ejecutivo',
  app_title: 'BI Ejecutivo',
  app_subtitle: 'Inteligencia Comercial',
  logo_data_uri: '',
  primary_color: '#DC2626',
  secondary_color: '#F59E0B',
  currency_symbol: 'C$',
  currency_name: 'NIO',
  number_format: { thousands_sep: ',', decimal_point: '.' },
};

const STORAGE_KEY = 'sginic_bi_branding';

@Injectable({ providedIn: 'root' })
export class BrandingService {
  private readonly http = inject(HttpClient);
  private readonly fmt = inject(FormatService);

  private readonly _branding = signal<BiBranding>(this.normalize(this.loadCached()));
  readonly branding = this._branding.asReadonly();

  constructor() {
    this.applyTheme(this._branding());
  }

  async load(): Promise<void> {
    try {
      const data = await firstValueFrom(
        this.http.get<BiBranding>(`${environment.apiBaseUrl}/api/bi/v1/branding`)
      );
      if (data) {
        const clean = this.normalize(data);
        this._branding.set(clean);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
        this.applyTheme(clean);
        this.fmt.configure(clean.number_format, clean.currency_symbol);
      }
    } catch {
      this.applyTheme(this._branding());
    }
  }

  private normalize(b: BiBranding): BiBranding {
    return {
      ...b,
      primary_color: this.ensureChartVisibleHex(b.primary_color, '#DC2626'),
      secondary_color: this.ensureChartVisibleHex(b.secondary_color, '#F59E0B'),
    };
  }

  private applyTheme(b: BiBranding): void {
    const root = document.documentElement;
    root.style.setProperty('--bi-primary', b.primary_color);
    root.style.setProperty('--bi-primary-rgb', this.hexToRgbTriplet(b.primary_color));
    root.style.setProperty('--bi-secondary', b.secondary_color);
    root.style.setProperty('--bi-secondary-rgb', this.hexToRgbTriplet(b.secondary_color));

    document.title = `${b.app_title} — ${b.app_subtitle}`;

    if (b.logo_data_uri) {
      let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.type = 'image/png';
      link.href = b.logo_data_uri;
    }
  }

  /** Rejects invalid, near-black, or near-white Odoo defaults so charts stay high-contrast in both themes. */
  private ensureChartVisibleHex(val: string | undefined, fallback: string): string {
    const clean = (val || '').trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(clean)) return fallback;
    const num = parseInt(clean.slice(1), 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum < 65 || lum > 225) return fallback;
    return clean;
  }

  private hexToRgbTriplet(hex: string): string {
    const num = parseInt(hex.slice(1), 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `${r} ${g} ${b}`;
  }

  private loadCached(): BiBranding {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...DEFAULT_BRANDING, ...(JSON.parse(raw) as Partial<BiBranding>) } : DEFAULT_BRANDING;
    } catch {
      return DEFAULT_BRANDING;
    }
  }
}
