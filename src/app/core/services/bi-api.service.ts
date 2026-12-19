import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AgingResponse,
  BiFilterCatalogs,
  BiSavedView,
  BreakdownDimension,
  BreakdownResponse,
  CommercialMapResponse,
  DashboardSummaryResponse,
  DrilldownResponse,
  ExplorerEntity,
  ExplorerResponse,
  InventoryOverviewResponse,
  LivePulseResponse,
  PivotDimension,
  PivotMetric,
  PivotResponse,
} from '../models/bi.models';
import { FilterStoreService } from './filter-store.service';

@Injectable({ providedIn: 'root' })
export class BiApiService {
  private readonly http = inject(HttpClient);
  private readonly filters = inject(FilterStoreService);
  private readonly base = `${environment.apiBaseUrl}/api/bi/v1`;

  getFilterCatalogs(): Observable<BiFilterCatalogs> {
    return this.http.get<BiFilterCatalogs>(`${this.base}/filters`);
  }

  getDashboardSummary(nocache = false): Observable<DashboardSummaryResponse> {
    const params = this.filters.toQueryParams(nocache ? { nocache: 1 } : undefined);
    return this.http.get<DashboardSummaryResponse>(`${this.base}/dashboard/summary`, { params });
  }

  getBreakdown(dimension: BreakdownDimension, limit = 15, nocache = false): Observable<BreakdownResponse> {
    const params = this.filters.toQueryParams({
      dimension,
      limit,
      ...(nocache ? { nocache: 1 } : {}),
    });
    return this.http.get<BreakdownResponse>(`${this.base}/analytics/breakdown`, { params });
  }

  getPivot(
    rowDim: PivotDimension,
    colDim: PivotDimension | 'none',
    metric: PivotMetric
  ): Observable<PivotResponse> {
    const params = this.filters.toQueryParams({
      row_dim: rowDim,
      col_dim: colDim,
      metric,
    });
    return this.http.get<PivotResponse>(`${this.base}/analytics/pivot`, { params });
  }

  getExplorer(entity: ExplorerEntity, q = '', limit = 60): Observable<ExplorerResponse> {
    const params = this.filters.toQueryParams({ q, limit });
    return this.http.get<ExplorerResponse>(`${this.base}/explorer/${entity}`, { params });
  }

  updateExplorerRecord(
    entity: ExplorerEntity,
    id: number,
    payload: Record<string, unknown>
  ): Observable<{ updated: boolean; id: number; values: Record<string, unknown> }> {
    return this.http.post<{ updated: boolean; id: number; values: Record<string, unknown> }>(
      `${this.base}/explorer/${entity}/${id}`,
      payload
    );
  }

  getViews(): Observable<{ views: BiSavedView[] }> {
    return this.http.get<{ views: BiSavedView[] }>(`${this.base}/views`);
  }

  saveView(payload: {
    id?: number;
    name: string;
    is_shared?: boolean;
    config: BiSavedView['config'];
  }): Observable<{ view: BiSavedView }> {
    return this.http.post<{ view: BiSavedView }>(`${this.base}/views`, payload);
  }

  deleteView(id: number): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.base}/views/${id}`);
  }

  getCommercialMap(nocache = false): Observable<CommercialMapResponse> {
    const params = this.filters.toQueryParams(nocache ? { nocache: 1 } : undefined);
    return this.http.get<CommercialMapResponse>(`${this.base}/map/commercial`, { params });
  }

  getLivePulse(limit = 20): Observable<LivePulseResponse> {
    return this.http.get<LivePulseResponse>(`${this.base}/pulse/live`, {
      params: { limit: String(limit) },
    });
  }

  getHeartbeat(): Observable<{ version: string; server_time: string }> {
    return this.http.get<{ version: string; server_time: string }>(`${this.base}/heartbeat`);
  }

  getDrilldown(
    dim1: string,
    val1: string,
    dim2 = '',
    val2 = ''
  ): Observable<DrilldownResponse> {
    const params = this.filters.toQueryParams({
      dim1,
      val1,
      ...(dim2 && dim2 !== 'none' && val2 ? { dim2, val2 } : {}),
    });
    return this.http.get<DrilldownResponse>(`${this.base}/analytics/drilldown`, { params });
  }

  getInventoryOverview(nocache = false): Observable<InventoryOverviewResponse> {
    const params = this.filters.toQueryParams(nocache ? { nocache: 1 } : undefined);
    return this.http.get<InventoryOverviewResponse>(`${this.base}/inventory/overview`, { params });
  }

  getReceivablesAging(): Observable<AgingResponse> {
    const params = this.filters.toQueryParams();
    return this.http.get<AgingResponse>(`${this.base}/receivables/aging`, { params });
  }
}
