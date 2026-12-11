import { AfterViewInit, Component, OnDestroy, OnInit } from '@angular/core';
import { PlanResult, PlannedRoute, Place, PlannerService } from '../../service/planner.service';
import { SessionService } from '../../service/session.service';
import { I18nService } from '../../service/i18n.service';

declare const L: any; // Leaflet, loaded from CDN in index.html

type Field = 'origin' | 'destination' | 'waypoint';
const COLORS: Record<string, string> = { low: '#2e9e5b', moderate: '#e0a100', heavy: '#d33', unknown: '#3b6fd4' };

@Component({
  selector: 'app-planner-page',
  templateUrl: './planner-page.component.html'
})
export class PlannerPageComponent implements OnInit, AfterViewInit, OnDestroy {
  origin: Place | null = null;
  destination: Place | null = null;
  waypoints: Place[] = [];
  query: Record<Field, string> = { origin: '', destination: '', waypoint: '' };
  suggestions: { field: Field; items: Place[] } | null = null;

  result: PlanResult | null = null;
  selectedId = '';
  sortBy: 'time' | 'distance' | 'traffic' = 'time';
  loading = false;
  error = '';
  live = true;
  changeNote = '';
  saved: any[] = [];
  saveName = '';

  private map: any;
  private layers: any[] = [];
  private markers: any[] = [];
  private timer: any;
  private refreshTimer: any;
  mapMissing = false;

  constructor(private svc: PlannerService, public session: SessionService, private i18n: I18nService) {}

  ngOnInit(): void { this.loadSaved(); }

  ngAfterViewInit(): void {
    if (typeof L === 'undefined') { this.mapMissing = true; return; }
    this.map = L.map('planner-map').setView([22.5, 79], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, attribution: '© OpenStreetMap contributors'
    }).addTo(this.map);
  }
  ngOnDestroy(): void {
    clearTimeout(this.timer);
    clearInterval(this.refreshTimer);
    this.map?.remove();
  }

  /* ---------- place search ---------- */
  onType(field: Field): void {
    clearTimeout(this.timer);
    const q = this.query[field].trim();
    if (q.length < 3) { this.suggestions = null; return; }
    this.timer = setTimeout(() => {
      this.svc.geocode(q).subscribe({
        next: (items) => (this.suggestions = { field, items }),
        error: () => (this.error = this.i18n.t('planner.geocodeError'))
      });
    }, 400);
  }
  choose(p: Place): void {
    if (!this.suggestions) return;
    const f = this.suggestions.field;
    if (f === 'origin') this.origin = p;
    else if (f === 'destination') this.destination = p;
    else if (this.waypoints.length < 8) this.waypoints.push(p);
    this.query[f] = f === 'waypoint' ? '' : p.name;
    this.suggestions = null;
    this.drawMarkers();
  }
  removeWaypoint(i: number): void { this.waypoints.splice(i, 1); this.drawMarkers(); }
  moveWaypoint(i: number, d: number): void {
    const j = i + d;
    if (j < 0 || j >= this.waypoints.length) return;
    [this.waypoints[i], this.waypoints[j]] = [this.waypoints[j], this.waypoints[i]];
  }
  swap(): void {
    [this.origin, this.destination] = [this.destination, this.origin];
    [this.query.origin, this.query.destination] = [this.query.destination, this.query.origin];
    this.drawMarkers();
  }

  /* ---------- routing ---------- */
  plan(silent = false): void {
    if (!this.origin || !this.destination) { this.error = this.i18n.t('planner.needPoints'); return; }
    this.error = '';
    if (!silent) { this.loading = true; this.changeNote = ''; }
    this.svc.routes(this.origin, this.destination, this.waypoints).subscribe({
      next: (r) => {
        if (silent && this.result) this.detectChanges(this.result, r);
        this.result = r;
        if (!r.routes.some((x) => x.id === this.selectedId)) this.selectedId = this.sorted[0]?.id || '';
        this.loading = false;
        this.draw();
        this.scheduleRefresh();
      },
      error: (e) => { this.loading = false; if (!silent) this.error = this.i18n.err(e); }
    });
  }

  /** Dynamic updates: re-query every 60 s and tell the user if traffic changed. */
  private scheduleRefresh(): void {
    clearInterval(this.refreshTimer);
    if (this.live && this.result?.liveTraffic) {
      this.refreshTimer = setInterval(() => this.plan(true), 60000);
    }
  }
  toggleLive(): void { this.live = !this.live; this.scheduleRefresh(); }

  private detectChanges(prev: PlanResult, next: PlanResult): void {
    for (const n of next.routes) {
      const p = prev.routes.find((x) => x.id === n.id);
      if (!p) continue;
      const diff = n.durationMin - p.durationMin;
      if (Math.abs(diff) >= 2 || p.congestion !== n.congestion) {
        this.changeNote = this.i18n.t(diff >= 0 ? 'planner.slower' : 'planner.faster', {
          route: this.label(n), n: Math.abs(diff), level: this.i18n.t('planner.level.' + n.congestion)
        });
        return;
      }
    }
  }

  get sorted(): PlannedRoute[] {
    const rs = [...(this.result?.routes || [])];
    const key = { time: (r: PlannedRoute) => r.durationMin, distance: (r: PlannedRoute) => r.distanceKm, traffic: (r: PlannedRoute) => r.delayMin };
    return rs.sort((a, b) => key[this.sortBy](a) - key[this.sortBy](b));
  }
  label(r: PlannedRoute): string {
    const i = (this.result?.routes || []).findIndex((x) => x.id === r.id);
    return this.i18n.t('planner.routeN', { n: i + 1 });
  }
  get suggestion(): PlannedRoute | undefined {
    const s = this.result?.suggestion;
    return s ? this.result?.routes.find((r) => r.id === s.routeId) : undefined;
  }
  select(id: string): void { this.selectedId = id; this.draw(); }
  hm(min: number): string { return min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}m` : `${min} min`; }

  /* ---------- map ---------- */
  private clear(list: any[]): void { list.forEach((l) => l.remove()); list.length = 0; }
  private drawMarkers(): void {
    if (!this.map) return;
    this.clear(this.markers);
    const pts = [this.origin, ...this.waypoints, this.destination].filter(Boolean) as Place[];
    pts.forEach((p) => this.markers.push(L.marker([p.lat, p.lon]).addTo(this.map).bindPopup(p.name)));
    if (pts.length && !this.layers.length) this.map.fitBounds(pts.map((p) => [p.lat, p.lon]), { padding: [40, 40], maxZoom: 12 });
  }
  private draw(): void {
    if (!this.map || !this.result) return;
    this.clear(this.layers);
    this.drawMarkers();
    // draw unselected first so the selected route is on top
    const order = [...this.result.routes].sort((a, b) => (a.id === this.selectedId ? 1 : 0) - (b.id === this.selectedId ? 1 : 0));
    for (const r of order) {
      const sel = r.id === this.selectedId;
      const line = L.polyline(r.geometry, {
        color: COLORS[r.congestion], weight: sel ? 7 : 4, opacity: sel ? 0.95 : 0.45, dashArray: sel ? undefined : '6 8'
      }).addTo(this.map);
      line.on('click', () => this.select(r.id));
      this.layers.push(line);
    }
    const sel = this.result.routes.find((r) => r.id === this.selectedId);
    if (sel) this.map.fitBounds(L.polyline(sel.geometry).getBounds(), { padding: [30, 30] });
  }

  /* ---------- saved routes ---------- */
  loadSaved(): void {
    if (!this.session.isLoggedIn) return;
    this.svc.saved().subscribe((s) => (this.saved = s));
  }
  save(): void {
    if (!this.origin || !this.destination || !this.saveName.trim()) return;
    this.svc.save(this.saveName.trim(), this.origin, this.destination, this.waypoints).subscribe({
      next: (s) => { this.saved.unshift(s); this.saveName = ''; },
      error: (e) => (this.error = this.i18n.err(e))
    });
  }
  useSaved(s: any): void {
    this.origin = s.origin; this.destination = s.destination; this.waypoints = [...(s.waypoints || [])];
    this.query.origin = s.origin.name; this.query.destination = s.destination.name;
    this.plan();
  }
  deleteSaved(s: any): void {
    this.svc.deleteSaved(s._id).subscribe(() => (this.saved = this.saved.filter((x) => x._id !== s._id)));
  }
}
