import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { AuthService } from '../../services/login.service';
import { ClientMaster, ClientMasterResponse } from '../models/client-master.model';

@Injectable({
  providedIn: 'root'
})
export class ClientMasterService {
  private readonly controllerName = 'TrackingsheetMaster';

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  getClientsByProject(projectId: number): Observable<ClientMaster[]> {
    const url = `${this.authService.baseUrl}/${this.controllerName}/GetClients`;
    const params = new HttpParams().set('projectId', projectId.toString());

    return this.http.get<ClientMaster[] | ClientMasterResponse>(url, { params }).pipe(
      map((res) => {
        if (Array.isArray(res)) {
          return res;
        }
        return (
          res?.data ??
          res?.Data ??
          res?.items ??
          res?.Items ??
          res?.clients ??
          res?.result ??
          []
        );
      })
    );
  }


  
}