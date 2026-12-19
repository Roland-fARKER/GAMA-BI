import { Injectable, computed, signal } from '@angular/core';
import { BiNumberFormat } from '../models/bi.models';

@Injectable({ providedIn: 'root' })
export class FormatService {
  private readonly format = signal<BiNumberFormat>({ thousands_sep: ',', decimal_point: '.' });
  private readonly currencySymbol = signal<string>('C$');

  readonly symbol = computed(() => this.currencySymbol());

  configure(fmt: BiNumberFormat, symbol: string): void {
    if (fmt) {
      this.format.set({
        thousands_sep: typeof fmt.thousands_sep === 'string' ? fmt.thousands_sep : ',',
        decimal_point: typeof fmt.decimal_point === 'string' ? fmt.decimal_point : '.',
      });
    }
    if (symbol) {
      this.currencySymbol.set(symbol);
    }
  }

  number(value: number | null | undefined, decimals = 2): string {
    const num = Number(value ?? 0);
    if (!Number.isFinite(num)) return '0';
    const neg = num < 0 ? '-' : '';
    const fixed = Math.abs(num).toFixed(decimals);
    const [intRaw, decRaw] = fixed.split('.');
    const { thousands_sep, decimal_point } = this.format();
    const intFormatted = intRaw.replace(/\B(?=(\d{3})+(?!\d))/g, thousands_sep);
    return decimals > 0 ? `${neg}${intFormatted}${decimal_point}${decRaw}` : `${neg}${intFormatted}`;
  }

  currency(value: number | null | undefined, decimals = 2): string {
    return `${this.currencySymbol()} ${this.number(value, decimals)}`;
  }

  compactCurrency(value: number | null | undefined): string {
    const num = Number(value ?? 0);
    const abs = Math.abs(num);
    if (abs >= 1_000_000) return `${this.currencySymbol()} ${this.number(num / 1_000_000, 2)}M`;
    if (abs >= 1_000) return `${this.currencySymbol()} ${this.number(num / 1_000, 1)}k`;
    return this.currency(num, 0);
  }

  percent(value: number | null | undefined, decimals = 1): string {
    return `${this.number(value, decimals)}%`;
  }
}
