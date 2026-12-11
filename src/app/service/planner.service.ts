import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { url } from '../config';

export interface Place { name: string; lat: number; lon: number; }
export interface PlannedRoute {
  id: string; distanceKm: number; durationMin: number; freeFlowMin: number; delayMin: number;
  congestion: 'low' | 'moderate' | 'heavy' | 'unknown'; liveTraffic: boolean; geometry: [number, number][];
}
export interface PlanResult {
  provider: string; liveTraffic: boolean; note?: string; fetchedAt: string;
  routes: PlannedRoute[]; suggestion: { routeId: string; savesMin: number } | null;
}

@Injectable({ providedIn: 'root' })
export class PlannerService {
  private api = url + 'planner';
  constructor(private http: HttpClient) {}
  geocode(q: string) { return this.http.get<Place[]>(`${this.api}/geocode`, { params: { q } }); }
  routes(origin: Place, destination: Place, waypoints: Place[]) {
    return this.http.post<PlanResult>(`${this.api}/routes`, { origin, destination, waypoints });
  }
  saved() { return this.http.get<any[]>(`${this.api}/saved`); }
  save(name: string, origin: Place, destination: Place, waypoints: Place[]) {
    return this.http.post<any>(`${this.api}/saved`, { name, origin, destination, waypoints });
  }
  deleteSaved(id: string) { return this.http.delete(`${this.api}/saved/${id}`); }
}
