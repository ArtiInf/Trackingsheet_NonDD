export interface ClientMaster {
  clientID?: number;
  projectID?: number;
  projectName?: string;
  clientCode?: string;
  clientName?: string;
  delivery?: string;
  floodMap?: string | null;
  product_Type?: string | null;
  software?: string | null;
  aerialMapfromACI?: string | null;
  effectiveFromDate?: string | null;
  process?: string | null;
  credits?: string | number | null;
  [key: string]: any;
}

export interface ClientCodeOption {
  label: string;
  value: string;
}

export interface ClientMasterResponse {
  data?: ClientMaster[];
  Data?: ClientMaster[];
  items?: ClientMaster[];
  Items?: ClientMaster[];
  clients?: ClientMaster[];
  result?: ClientMaster[];
}