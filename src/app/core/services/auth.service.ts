import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BiUserProfile, LoginResponse } from '../models/bi.models';
import { FormatService } from './format.service';

const TOKEN_KEY = 'sginic_bi_jwt';
const USER_KEY = 'sginic_bi_user';
const TV_TOKEN_KEY = 'sginic_bi_tv_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly fmt = inject(FormatService);

  private readonly _token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  private readonly _tvToken = signal<string | null>(sessionStorage.getItem(TV_TOKEN_KEY));
  private readonly _user = signal<BiUserProfile | null>(this.loadStoredUser());

  readonly token = this._token.asReadonly();
  readonly tvToken = this._tvToken.asReadonly();
  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._token() || this._tvToken()));
  readonly isTvMode = computed(() => Boolean(this._tvToken()) || this._user()?.role === 'tv');

  constructor() {
    const stored = this._user();
    if (stored) {
      this.fmt.configure(stored.number_format, stored.company.currency_symbol);
    }
  }

  login(login: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${environment.apiBaseUrl}/api/bi/v1/auth/login`, { login, password })
      .pipe(
        tap((res) => {
          localStorage.setItem(TOKEN_KEY, res.token);
          localStorage.setItem(USER_KEY, JSON.stringify(res.user));
          sessionStorage.removeItem(TV_TOKEN_KEY);
          this._token.set(res.token);
          this._tvToken.set(null);
          this._user.set(res.user);
          this.fmt.configure(res.user.number_format, res.user.company.currency_symbol);
        })
      );
  }

  activateTvToken(tvToken: string): void {
    sessionStorage.setItem(TV_TOKEN_KEY, tvToken);
    this._tvToken.set(tvToken);
  }

  refreshProfile(): Observable<{ user: BiUserProfile }> {
    return this.http
      .get<{ user: BiUserProfile }>(`${environment.apiBaseUrl}/api/bi/v1/auth/me`)
      .pipe(
        tap(({ user }) => {
          this._user.set(user);
          localStorage.setItem(USER_KEY, JSON.stringify(user));
          this.fmt.configure(user.number_format, user.company.currency_symbol);
        })
      );
  }

  logout(redirect = true): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(TV_TOKEN_KEY);
    this._token.set(null);
    this._tvToken.set(null);
    this._user.set(null);
    if (redirect) {
      this.router.navigate(['/login']);
    }
  }

  private loadStoredUser(): BiUserProfile | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as BiUserProfile) : null;
    } catch {
      return null;
    }
  }
}
