// Project dropdown
export interface MasterProject {
  projectID: number;
  projectName: string;
}


// Dynamic project-wise fields
export interface ClientMasterField {
  fieldName: string;
  fieldLabel: string;
  dataType: string;
  isRequired: boolean;
  displayOrder: number;
}


// Client Master grid and edit binding
export interface ClientMaster {
  clientID: number;
  projectID: number | null;
  projectName: string | null;

  clientName: string | null;
  clientCode: string | null;
  delivery: string | null;
  floodMap: string | null;
  product_Type: string | null;
  software: string | null;
  aerialMapfromACI: string | null;
  effectiveFromDate: string | null;
  process: string | null;
  credits: string | null;

  addedBy: number | null;
  addedDate: string | null;
  updatedBy: number | null;
  updatedDate: string | null;
}


// Insert and Update request
export interface SaveClientMasterRequest {
  projectID: number;

  clientName: string | null;
  clientCode: string | null;
  delivery: string | null;
  floodMap: string | null;
  product_Type: string | null;
  software: string | null;
  aerialMapfromACI: string | null;
  effectiveFromDate: string | null;
  process: string | null;
  credits: string | null;
}


// Search and pagination request
export interface ClientMasterSearchRequest {
  projectID: number | null;
  searchText: string;
  pageNumber: number;
  pageSize: number;
}


// Paginated grid response
export interface ClientMasterPagedResponse {
  data: ClientMaster[];
  totalRecords: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
}


// Save, Update and Delete response
export interface ClientMasterResponse {
  clientID: number;
  isSuccess: boolean;
  message: string;
}


// Dynamic form field keys
export type ClientFieldKey =
  Exclude<keyof SaveClientMasterRequest, 'projectID'>;


  //--------------------CheckList Master------------------

  //--------------------CheckList Master------------------

// Checklist Master grid and edit binding
export interface ChecklistMaster {
  checklistMID: number;
  projectID: number | null;
  projectName: string | null;

  checklist: string | null;
  clientName: string | null; // Category
  status: string | null;

  isDelete: boolean | null;
  addedBy: number | null;
  addedDate: string | null;
  updatedBy: number | null;
  updatedDate: string | null;
  deletedBy: number | null;
  deletedDate: string | null;
}

// Insert and Update request
export interface SaveChecklistMasterRequest {
  checklistMID?: number | null;
  projectID: number;

  checklist: string;
  clientName: string | null; // Category
  status: string | null;
}

// Search and pagination request
export interface ChecklistMasterSearchRequest {
  projectID: number | null;
  searchText: string;
  pageNumber: number;
  pageSize: number;
}

// Paginated grid response
export interface ChecklistMasterPagedResponse {
  data: ChecklistMaster[];
  totalRecords: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
}

// Save, Update and Delete response
export interface ChecklistMasterResponse {
  checklistMID: number;
  isSuccess: boolean;
  message: string;
}