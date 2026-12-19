import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

export interface BiSelectOption {
  value: string | number;
  label: string;
  sublabel?: string;
}

@Component({
  selector: 'bi-select',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative" [style.min-width]="minWidth()">
      @if (label()) {
        <label class="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {{ label() }}
        </label>
      }

      <button
        type="button"
        (click)="toggleOpen()"
        [class]="
          open()
            ? 'flex w-full items-center justify-between gap-2 rounded-xl border border-white/25 bg-[#090d16] px-3 py-2 text-left text-xs text-white transition'
            : hasValue()
              ? 'flex w-full items-center justify-between gap-2 rounded-xl border border-white/20 bg-[#0d1322] px-3 py-2 text-left text-xs font-medium text-white hover:border-white/30 transition'
              : 'flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#090d16] px-3 py-2 text-left text-xs text-slate-300 hover:border-white/20 transition'
        "
      >
        <span class="truncate">{{ selectedLabel() }}</span>
        <span class="flex items-center gap-1 shrink-0">
          @if (clearable() && hasValue()) {
            <span
              role="button"
              tabindex="0"
              (click)="clear($event)"
              title="Limpiar selección"
              class="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              ×
            </span>
          }
          <svg
            class="h-3.5 w-3.5 text-slate-400 transition-transform duration-150"
            [class.rotate-180]="open()"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
          </svg>
        </span>
      </button>

      @if (open()) {
        <div
          class="absolute left-0 z-50 mt-1.5 w-full min-w-[230px] overflow-hidden rounded-xl border border-white/15 bg-[#0d1322] shadow-2xl shadow-black/70"
        >
          @if (searchable()) {
            <div class="border-b border-white/[0.07] p-2">
              <input
                #searchInput
                type="text"
                [value]="query()"
                (input)="query.set($any($event.target).value)"
                (keydown.escape)="close()"
                placeholder="Buscar..."
                class="bi-focus w-full rounded-lg border border-white/10 bg-[#090d16] px-2.5 py-1.5 text-xs text-white placeholder-slate-500"
              />
            </div>
          }

          <div class="max-h-60 overflow-y-auto py-1">
            @if (clearable() && !multiple()) {
              <button
                type="button"
                (click)="selectValue('')"
                class="flex w-full items-center justify-between px-3 py-2 text-left text-xs transition hover:bg-white/[0.06]"
                [class.text-white]="!hasValue()"
                [class.font-semibold]="!hasValue()"
                [class.text-slate-400]="hasValue()"
              >
                <span>{{ placeholder() }}</span>
                @if (!hasValue()) {
                  <span class="bi-brand-text">✓</span>
                }
              </button>
            }

            @for (opt of filteredOptions(); track opt.value) {
              <button
                type="button"
                (click)="onOptionClick(opt.value)"
                class="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:bg-white/[0.06]"
                [class.bg-white/[0.05]]="isSelected(opt.value)"
                [class.text-white]="isSelected(opt.value)"
                [class.font-semibold]="isSelected(opt.value)"
                [class.text-slate-300]="!isSelected(opt.value)"
              >
                <span class="flex min-w-0 items-center gap-2">
                  @if (multiple()) {
                    <span
                      class="flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] transition"
                      [class.bi-btn-primary]="isSelected(opt.value)"
                      [class.border-transparent]="isSelected(opt.value)"
                      [class.border-white/20]="!isSelected(opt.value)"
                      [class.bg-[#090d16]]="!isSelected(opt.value)"
                    >
                      @if (isSelected(opt.value)) {
                        ✓
                      }
                    </span>
                  }
                  <span class="truncate">
                    {{ opt.label }}
                    @if (opt.sublabel) {
                      <span class="ml-1 text-[11px] text-slate-500">{{ opt.sublabel }}</span>
                    }
                  </span>
                </span>
                @if (!multiple() && isSelected(opt.value)) {
                  <span class="bi-brand-text shrink-0">✓</span>
                }
              </button>
            } @empty {
              <p class="px-3 py-4 text-center text-xs text-slate-500">Sin coincidencias</p>
            }
          </div>

          @if (multiple()) {
            <div class="flex items-center justify-between gap-2 border-t border-white/[0.07] bg-[#090d16] px-2.5 py-2 text-[11px]">
              <button
                type="button"
                (click)="clearAll()"
                [disabled]="!hasValue()"
                class="text-slate-400 hover:text-white disabled:opacity-40 transition"
              >
                Limpiar{{ values().length ? ' (' + values().length + ')' : '' }}
              </button>
              <button
                type="button"
                (click)="close()"
                class="bi-brand-text font-semibold hover:underline"
              >
                Listo
              </button>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class BiSelectComponent {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly label = input<string>('');
  readonly placeholder = input<string>('Seleccionar...');
  readonly options = input<BiSelectOption[]>([]);
  readonly multiple = input<boolean>(false);
  readonly value = input<string | number | null | undefined>('');
  readonly values = input<(string | number)[]>([]);
  readonly searchable = input<boolean>(true);
  readonly clearable = input<boolean>(true);
  readonly minWidth = input<string>('155px');

  readonly valueChange = output<string | number>();
  readonly valuesChange = output<(string | number)[]>();

  readonly open = signal(false);
  readonly query = signal('');

  readonly hasValue = computed(() => {
    if (this.multiple()) return this.values().length > 0;
    const v = this.value();
    return v !== '' && v !== null && v !== undefined;
  });

  readonly selectedLabel = computed(() => {
    if (this.multiple()) {
      const vals = this.values();
      if (!vals.length) return this.placeholder();
      const first = this.options().find((o) => String(o.value) === String(vals[0]));
      const firstLabel = first ? first.label : String(vals[0]);
      return vals.length === 1 ? firstLabel : `${firstLabel} +${vals.length - 1}`;
    }
    const v = this.value();
    if (v === '' || v === null || v === undefined) return this.placeholder();
    const match = this.options().find((o) => String(o.value) === String(v));
    return match ? match.label : this.placeholder();
  });

  readonly filteredOptions = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.options();
    if (!q) return list;
    return list.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  });

  isSelected(val: string | number): boolean {
    if (this.multiple()) {
      return this.values().some((v) => String(v) === String(val));
    }
    return String(this.value() ?? '') === String(val);
  }

  toggleOpen(): void {
    const next = !this.open();
    this.open.set(next);
    this.query.set('');
    if (next && this.searchable()) {
      setTimeout(() => this.searchInput()?.nativeElement.focus(), 20);
    }
  }

  close(): void {
    this.open.set(false);
    this.query.set('');
  }

  onOptionClick(val: string | number): void {
    if (!this.multiple()) {
      this.selectValue(val);
      return;
    }
    const current = this.values();
    const exists = current.some((v) => String(v) === String(val));
    const next = exists
      ? current.filter((v) => String(v) !== String(val))
      : [...current, val];
    this.valuesChange.emit(next);
  }

  selectValue(val: string | number): void {
    this.valueChange.emit(val);
    this.close();
  }

  clearAll(): void {
    this.valuesChange.emit([]);
  }

  clear(ev: Event): void {
    ev.stopPropagation();
    if (this.multiple()) {
      this.valuesChange.emit([]);
    } else {
      this.valueChange.emit('');
    }
    this.close();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }
}
