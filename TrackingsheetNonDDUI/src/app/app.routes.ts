import { Routes } from '@angular/router';
import { LoginComponent } from './Login/login.component';
import { MainLayoutComponent } from './main-layout/main-layout.component';
import { UsersComponent } from './User/User.component';
import { ProjectDetails } from './ProjectDetails/ProjectDetails.component';
import { TrackingSheetComponent} from './TrackingSheet/TrackingSheet.component';
import { CreateOrder } from './CreateOrders/createorders.component';


//newly added pages
import { ClientMasterComponent } from './master/client-master/client-master';
import { ChecklistMasterComponent } from './master/checklist-master/checklist-master'
import { ValuationSheet } from './valuation-sheet/valuation-sheet'

import { authGuard } from './guards/auth-guard'

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    component: LoginComponent
  },

  {
    path: 'dashboard', 
    component: MainLayoutComponent,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      { path: '', component: UsersComponent }, 
      { path: 'project-details', component: ProjectDetails },
      { path: 'tracking-sheet',  component: TrackingSheetComponent },
      { path: 'valuation-sheet', component: ValuationSheet },
      { path: 'create-order', component: CreateOrder },
      { path: 'master',children: [
          {
            path: '',
            redirectTo: 'client-master',
            pathMatch: 'full'
          },
          {
            path: 'client-master',
            component: ClientMasterComponent
          },
          {
          path: 'checklist-master',
          component: ChecklistMasterComponent
          }
        ]
      }
    ]
  },

  {
    path: '**',
    redirectTo: 'login',
    pathMatch: 'full'
  }
];