import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from '../../services/login.service';

import {
  MasterProject,
  ClientMasterField,
  ClientMaster,
  SaveClientMasterRequest,
  ClientMasterSearchRequest,
  ClientMasterPagedResponse,
  ClientMasterResponse,
  ChecklistMaster,
  SaveChecklistMasterRequest,
  ChecklistMasterSearchRequest,
  ChecklistMasterPagedResponse,
  ChecklistMasterResponse
} from '../models/trackingsheet-master.model';

@Injectable({
  providedIn: 'root'
})
export class TrackingsheetMasterService {

  private readonly baseUrl: string;
  private readonly checklistBaseUrl: string;

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {
    const apiRoot = this.authService.baseUrl.replace(/\/+$/, '');
    this.baseUrl = `${apiRoot}/TrackingsheetMaster`;
    this.checklistBaseUrl = `${apiRoot}/TrackingsheetMasterCheckList`;
  }

  private getEmployeeId(): string {
    return localStorage.getItem('EmployeeID') || '0';
  }

  // 1. GET PROJECT DROPDOWN

  getProjects(): Observable<MasterProject[]> {

    const params = new HttpParams()
      .set('employeeId', this.getEmployeeId());

    return this.http.get<MasterProject[]>(
      `${this.baseUrl}/GetProjects`,
      { params }
    );
  }


  //  GET PROJECT-WISE DYNAMIC FIELDS


  getClientFields(
    projectId: number
  ): Observable<ClientMasterField[]> {

    return this.http.get<ClientMasterField[]>(
      `${this.baseUrl}/GetClientFields/${projectId}`
    );

  }


  //  GET CLIENTS WITH SEARCH AND PAGINATION

  getClients(
    request: ClientMasterSearchRequest
  ): Observable<ClientMasterPagedResponse> {

    let params = new HttpParams()
      .set('pageNumber', request.pageNumber.toString())
      .set('pageSize', request.pageSize.toString());

    if (request.projectID && request.projectID > 0) {

      params = params.set(
        'projectId',
        request.projectID.toString()
      );

    }

    if (request.searchText.trim()) {

      params = params.set(
        'searchText',
        request.searchText.trim()
      );

    }

    return this.http.get<ClientMasterPagedResponse>(
      `${this.baseUrl}/GetClients`,
      { params }
    );

  }


  //  GET CLIENT BY ID

  getClientById(
    clientId: number
  ): Observable<ClientMaster> {

    return this.http.get<ClientMaster>(
      `${this.baseUrl}/GetClientById/${clientId}`
    );
  }

  //  SAVE CLIENT

  saveClient(
    request: SaveClientMasterRequest
  ): Observable<ClientMasterResponse> {

    const params = new HttpParams()
      .set('employeeId', this.getEmployeeId());

    return this.http.post<ClientMasterResponse>(
      `${this.baseUrl}/SaveClient`,
      request,
      { params }
    );
  }

  //  UPDATE CLIENT
  updateClient(
    clientId: number,
    request: SaveClientMasterRequest
  ): Observable<ClientMasterResponse> {

    const params = new HttpParams()
      .set('employeeId', this.getEmployeeId());

    return this.http.put<ClientMasterResponse>(
      `${this.baseUrl}/UpdateClient/${clientId}`,
      request,
      { params }
    );
  }

  //  DELETE CLIENT
  deleteClient(
    clientId: number,
    projectId: number
  ): Observable<ClientMasterResponse> {
    const params = new HttpParams()
      .set('projectId', projectId.toString())
      .set('employeeId', this.getEmployeeId());
    return this.http.delete<ClientMasterResponse>(
      `${this.baseUrl}/DeleteClient/${clientId}`,
      { params }
    );
  }

  //------------------------Check list master--------------------

  // 1. GET CHECKLISTS WITH SEARCH AND PAGINATION
  getChecklists(
    request: ChecklistMasterSearchRequest
  ): Observable<ChecklistMasterPagedResponse> {

    let params = new HttpParams()
      .set('pageNumber', request.pageNumber.toString())
      .set('pageSize', request.pageSize.toString());

    if (request.projectID && request.projectID > 0) {
      params = params.set('projectId', request.projectID.toString());
    }

    if (request.searchText?.trim()) {
      params = params.set('searchText', request.searchText.trim());
    }

    return this.http.get<ChecklistMasterPagedResponse>(
      `${this.checklistBaseUrl}/GetChecklists`,
      { params }
    );
  }

  // 2. GET CHECKLIST BY ID
  getChecklistById(
    checklistMId: number
  ): Observable<ChecklistMaster> {

    return this.http.get<ChecklistMaster>(
      `${this.checklistBaseUrl}/GetChecklistById/${checklistMId}`
    );
  }

  // 3. SAVE CHECKLIST
  saveChecklist(
    request: SaveChecklistMasterRequest
  ): Observable<ChecklistMasterResponse> {

    const params = new HttpParams()
      .set('employeeId', this.getEmployeeId());

    return this.http.post<ChecklistMasterResponse>(
      `${this.checklistBaseUrl}/SaveChecklist`,
      request,
      { params }
    );
  }

  // 4. UPDATE CHECKLIST
  updateChecklist(
    checklistMId: number,
    request: SaveChecklistMasterRequest
  ): Observable<ChecklistMasterResponse> {

    const params = new HttpParams()
      .set('employeeId', this.getEmployeeId());

    return this.http.put<ChecklistMasterResponse>(
      `${this.checklistBaseUrl}/UpdateChecklist/${checklistMId}`,
      request,
      { params }
    );
  }

  // 5. DELETE CHECKLIST
  deleteChecklist(
    checklistMId: number,
    projectId: number
  ): Observable<ChecklistMasterResponse> {

    const params = new HttpParams()
      .set('projectId', projectId.toString())
      .set('employeeId', this.getEmployeeId());

    return this.http.delete<ChecklistMasterResponse>(
      `${this.checklistBaseUrl}/DeleteChecklist/${checklistMId}`,
      { params }
    );
  }

}