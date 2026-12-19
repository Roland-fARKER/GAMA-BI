import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { BiShellComponent } from './layout/bi-shell.component';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    component: BiShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'studio',
        loadComponent: () =>
          import('./features/studio/studio-page.component').then((m) => m.StudioPageComponent),
      },
      {
        path: 'pivot',
        loadComponent: () =>
          import('./features/pivot/pivot-page.component').then((m) => m.PivotPageComponent),
      },
      {
        path: 'analytics',
        loadComponent: () =>
          import('./features/analytics/analytics.component').then((m) => m.AnalyticsComponent),
      },
      {
        path: 'inventory',
        loadComponent: () =>
          import('./features/inventory/inventory-page.component').then((m) => m.InventoryPageComponent),
      },
      {
        path: 'aging',
        loadComponent: () =>
          import('./features/aging/aging-page.component').then((m) => m.AgingPageComponent),
      },
      {
        path: 'explorer',
        loadComponent: () =>
          import('./features/explorer/explorer-page.component').then((m) => m.ExplorerPageComponent),
      },
      {
        path: 'map',
        loadComponent: () =>
          import('./features/map/map-page.component').then((m) => m.MapPageComponent),
      },
      {
        path: 'pulse',
        loadComponent: () =>
          import('./features/pulse/pulse-page.component').then((m) => m.PulsePageComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
