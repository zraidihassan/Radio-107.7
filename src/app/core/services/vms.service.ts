import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Vms } from '../models/mapping.models';

/**
 * Accès à l'état courant des panneaux à message variable (PMV / VMS).
 * Consomme le modèle pivot `Vms` produit par la couche de mapping du backend
 * (/api/v1/vms) — l'UI ignore tout du format et des accès de la source réelle.
 */
@Injectable({ providedIn: 'root' })
export class VmsService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1/vms';

  getAll(): Observable<Vms[]> {
    return this.http.get<Vms[]>(this.base);
  }
}
