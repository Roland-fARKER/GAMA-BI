import { Injectable, inject } from '@angular/core';
import { BrandingService } from './branding.service';
import { FilterStoreService } from './filter-store.service';
import { FormatService } from './format.service';

export interface ExcelColumnDef {
  key: string;
  label: string;
  format?: 'text' | 'currency' | 'number' | 'integer' | 'percent';
  width?: number;
}

export interface ExcelKpiItem {
  label: string;
  value: string;
}

export interface ExcelExportOptions {
  filename: string;
  sheetName?: string;
  title: string;
  subtitle?: string;
  columns: ExcelColumnDef[];
  rows: Record<string, unknown>[];
  totalsRow?: Record<string, unknown>;
  kpis?: ExcelKpiItem[];
  chartImageDataUrl?: string | null;
  chartTitle?: string;
}

@Injectable({ providedIn: 'root' })
export class ExcelExportService {
  private readonly branding = inject(BrandingService);
  private readonly filters = inject(FilterStoreService);
  private readonly fmt = inject(FormatService);

  async exportReport(opts: ExcelExportOptions): Promise<void> {
    // Lazy-loaded so exceljs adds ZERO bytes to the initial bundle
    const mod = await import('exceljs');
    const ExcelNS = (mod as unknown as { default?: typeof mod }).default?.Workbook ? (mod as unknown as { default: typeof mod }).default : mod;
    const wb = new ExcelNS.Workbook();
    const b = this.branding.branding();
    const sym = this.fmt.symbol() || b.currency_symbol || 'C$';
    const primaryArgb = this.hexToArgb(b.primary_color || '#DC2626');
    const darkArgb = 'FF0F172A';
    const zebraArgb = 'FFF8FAFC';
    const borderArgb = 'FFE2E8F0';
    const totalBgArgb = 'FFF1F5F9';

    wb.creator = `${b.company_name} · SGINIC BI`;
    wb.created = new Date();

    const ws = wb.addWorksheet((opts.sheetName || 'Datos').slice(0, 31), {
      views: [{ showGridLines: true }],
    });

    const colCount = Math.max(opts.columns.length, 4);
    const hasLogo = Boolean(b.logo_data_uri && b.logo_data_uri.includes('base64,'));

    // ------------------------------------------------------------------
    // 1. Executive Branded Header Banner (Rows 1-3)
    // ------------------------------------------------------------------
    ws.mergeCells(1, hasLogo ? 2 : 1, 1, colCount);
    ws.mergeCells(2, hasLogo ? 2 : 1, 2, colCount);
    ws.mergeCells(3, hasLogo ? 2 : 1, 3, colCount);

    const titleCell = ws.getCell(1, hasLogo ? 2 : 1);
    titleCell.value = `${b.company_name.toUpperCase()} — ${opts.title}`;
    titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const subCell = ws.getCell(2, hasLogo ? 2 : 1);
    subCell.value = opts.subtitle || this.describeActiveFilters();
    subCell.font = { name: 'Calibri', size: 10, color: { argb: 'FFE2E8F0' } };
    subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const metaCell = ws.getCell(3, hasLogo ? 2 : 1);
    metaCell.value = `Generado: ${new Date().toLocaleString('es-NI')} · Fuente: Odoo 19 en Vivo`;
    metaCell.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FFCBD5E1' } };
    metaCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    for (let r = 1; r <= 3; r++) {
      ws.getRow(r).height = r === 1 ? 26 : 18;
      for (let c = 1; c <= colCount; c++) {
        ws.getCell(r, c).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: r === 1 ? darkArgb : 'FF1E293B' },
        };
      }
    }

    // Accent brand bar under header (Row 4)
    ws.getRow(4).height = 4;
    for (let c = 1; c <= colCount; c++) {
      ws.getCell(4, c).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: primaryArgb },
      };
    }

    // Embed company logo from Odoo if present
    if (hasLogo) {
      try {
        const ext = b.logo_data_uri.includes('image/jpeg') || b.logo_data_uri.includes('image/jpg') ? 'jpeg' : 'png';
        const imgId = wb.addImage({ base64: b.logo_data_uri, extension: ext });
        ws.addImage(imgId, {
          tl: { col: 0.15, row: 0.15 },
          ext: { width: 52, height: 52 },
        });
      } catch {
        // Ignore invalid image formats gracefully
      }
    }

    let cursorRow = 6;

    // ------------------------------------------------------------------
    // 2. Optional Executive KPI Strip
    // ------------------------------------------------------------------
    if (opts.kpis?.length) {
      ws.getRow(cursorRow).height = 18;
      ws.getRow(cursorRow + 1).height = 24;
      opts.kpis.slice(0, colCount).forEach((kpi, idx) => {
        const col = idx + 1;
        const lbl = ws.getCell(cursorRow, col);
        lbl.value = kpi.label.toUpperCase();
        lbl.font = { name: 'Calibri', size: 8, bold: true, color: { argb: 'FF64748B' } };
        lbl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebraArgb } };
        lbl.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        lbl.border = {
          top: { style: 'thin', color: { argb: primaryArgb } },
          left: { style: 'thin', color: { argb: borderArgb } },
          right: { style: 'thin', color: { argb: borderArgb } },
        };

        const val = ws.getCell(cursorRow + 1, col);
        val.value = kpi.value;
        val.font = { name: 'Calibri', size: 12, bold: true, color: { argb: darkArgb } };
        val.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebraArgb } };
        val.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        val.border = {
          bottom: { style: 'thin', color: { argb: borderArgb } },
          left: { style: 'thin', color: { argb: borderArgb } },
          right: { style: 'thin', color: { argb: borderArgb } },
        };
      });
      cursorRow += 3;
    }

    // ------------------------------------------------------------------
    // 3. Styled Data Table Header
    // ------------------------------------------------------------------
    const headerRowIdx = cursorRow;
    const headerRow = ws.getRow(headerRowIdx);
    headerRow.height = 24;
    opts.columns.forEach((col, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = col.label;
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: primaryArgb } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: col.format && col.format !== 'text' ? 'right' : 'left',
      };
      cell.border = {
        top: { style: 'thin', color: { argb: primaryArgb } },
        bottom: { style: 'medium', color: { argb: darkArgb } },
      };
    });

    // Freeze header and enable native Excel AutoFilter
    ws.views = [{ state: 'frozen', ySplit: headerRowIdx, showGridLines: true }];
    ws.autoFilter = {
      from: { row: headerRowIdx, column: 1 },
      to: { row: headerRowIdx + opts.rows.length, column: opts.columns.length },
    };

    // ------------------------------------------------------------------
    // 4. Data Rows with Native Numeric Formats & Zebra Striping
    // ------------------------------------------------------------------
    const currencyFmt = `"${sym} "#,##0.00;-"${sym} "#,##0.00;"-"`;
    const intFmt = '#,##0;-#,##0;"-"';
    const numFmt = '#,##0.00;-#,##0.00;"-"';
    const pctFmt = '0.0%';

    const maxLens = opts.columns.map((c) => Math.max(c.label.length + 4, c.width || 12));

    opts.rows.forEach((rowObj, rIdx) => {
      const excelRow = ws.getRow(headerRowIdx + 1 + rIdx);
      excelRow.height = 20;
      const isZebra = rIdx % 2 === 1;

      opts.columns.forEach((col, cIdx) => {
        const cell = excelRow.getCell(cIdx + 1);
        const raw = rowObj[col.key];

        if (col.format === 'currency' || col.format === 'number' || col.format === 'integer') {
          const num = Number(raw ?? 0);
          cell.value = Number.isFinite(num) ? num : 0;
          cell.numFmt =
            col.format === 'currency' ? currencyFmt : col.format === 'integer' ? intFmt : numFmt;
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
        } else if (col.format === 'percent') {
          const num = Number(raw ?? 0);
          // Store as fraction so Excel percentage format works natively
          cell.value = Number.isFinite(num) ? num / 100 : 0;
          cell.numFmt = pctFmt;
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
        } else {
          const txt = raw === null || raw === undefined || raw === '' ? '—' : String(raw);
          cell.value = txt;
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
          maxLens[cIdx] = Math.min(44, Math.max(maxLens[cIdx], txt.length + 3));
        }

        cell.font = { name: 'Calibri', size: 10, color: { argb: darkArgb } };
        if (isZebra) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebraArgb } };
        }
        cell.border = {
          bottom: { style: 'hair', color: { argb: borderArgb } },
        };
      });
    });

    // ------------------------------------------------------------------
    // 5. Optional Bold Totals Footer Row
    // ------------------------------------------------------------------
    if (opts.totalsRow) {
      const totalRow = ws.getRow(headerRowIdx + 1 + opts.rows.length);
      totalRow.height = 23;
      opts.columns.forEach((col, cIdx) => {
        const cell = totalRow.getCell(cIdx + 1);
        const raw = opts.totalsRow![col.key];
        if (col.format === 'currency' || col.format === 'number' || col.format === 'integer') {
          cell.value = Number(raw ?? 0);
          cell.numFmt =
            col.format === 'currency' ? currencyFmt : col.format === 'integer' ? intFmt : numFmt;
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
        } else if (col.format === 'percent') {
          cell.value = Number(raw ?? 0) / 100;
          cell.numFmt = pctFmt;
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
        } else {
          cell.value = raw !== undefined ? String(raw) : '';
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
        }
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: darkArgb } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: totalBgArgb } };
        cell.border = {
          top: { style: 'thin', color: { argb: primaryArgb } },
          bottom: { style: 'double', color: { argb: darkArgb } },
        };
      });
    }

    // Apply auto-fitted column widths
    opts.columns.forEach((col, i) => {
      const minW = col.format === 'currency' ? 17 : col.format === 'percent' ? 11 : 13;
      ws.getColumn(i + 1).width = Math.max(minW, maxLens[i]);
    });

    // ------------------------------------------------------------------
    // 6. Embedded High-DPI Chart Sheet (if provided)
    // ------------------------------------------------------------------
    if (opts.chartImageDataUrl && opts.chartImageDataUrl.includes('base64,')) {
      const chartWs = wb.addWorksheet('Gráfico Ejecutivo', {
        views: [{ showGridLines: false }],
      });
      chartWs.mergeCells('A1:L1');
      const ct = chartWs.getCell('A1');
      ct.value = `${b.company_name.toUpperCase()} — ${opts.chartTitle || opts.title}`;
      ct.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
      ct.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: darkArgb } };
      ct.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      chartWs.getRow(1).height = 28;

      try {
        const chartImgId = wb.addImage({
          base64: opts.chartImageDataUrl,
          extension: 'png',
        });
        chartWs.addImage(chartImgId, {
          tl: { col: 0.3, row: 2 },
          ext: { width: 860, height: 420 },
        });
      } catch {
        // Skip if chart snapshot failed
      }
    }

    // Trigger browser download
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${opts.filename}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private describeActiveFilters(): string {
    const f = this.filters.state();
    const presetLabels: Record<string, string> = {
      today: 'Hoy',
      week: 'Semana actual',
      month: 'Mes actual',
      last_30: 'Últimos 30 días',
      year: 'Año actual',
      custom: `${f.date_from} al ${f.date_to}`,
    };
    const parts = [`Período: ${presetLabels[f.preset] || f.preset}`];
    if (f.brand_ids.length) parts.push(`Marcas (${f.brand_ids.length})`);
    if (f.route_ids.length) parts.push(`Rutas (${f.route_ids.length})`);
    if (f.vendor_ids.length) parts.push(`Vendedores (${f.vendor_ids.length})`);
    if (f.vendor_type) parts.push(`Modalidad: ${f.vendor_type === 'van_sale' ? 'Autoventa' : 'Preventa'}`);
    if (f.payment_condition) parts.push(`Condición: ${f.payment_condition === 'credit' ? 'Crédito' : 'Contado'}`);
    return parts.join(' · ');
  }

  private hexToArgb(hex: string): string {
    const clean = hex.replace('#', '').trim();
    return /^[0-9a-fA-F]{6}$/.test(clean) ? `FF${clean.toUpperCase()}` : 'FFDC2626';
  }
}
