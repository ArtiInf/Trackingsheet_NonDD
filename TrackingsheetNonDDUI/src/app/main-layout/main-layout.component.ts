import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, Router, RouterLink, RouterLinkActive, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { Subscription } from 'rxjs';
import { AuthService } from '../services/login.service';
import { ProjectDetails } from '../ProjectDetails/ProjectDetails.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, ProjectDetails],
  templateUrl: './main-layout.component.html',
  styleUrls: ['./main-layout.component.css']
})
export class MainLayoutComponent implements OnInit {
  userName: string | null = null;
  isAssignProjectOpen: boolean = false;


// Tracks whether the active route is Valuation Sheet so "Create Order" can be hidden
  isValuationSheetRoute: boolean = false;
  hideCreateOrderButton: boolean = false;
  private routerSubscription?: Subscription;

  constructor(private authService: AuthService, private router: Router) {
    this.updateValuationSheetRouteState(this.router.url);

    this.routerSubscription = this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd)
    ).subscribe((event) => {
      this.closeAssignProjectPopup();
      this.updateValuationSheetRouteState(event.urlAfterRedirects || event.url);
    });
  }

  private updateValuationSheetRouteState(url: string): void {
    const currentUrl = (url || '').toLowerCase();
    this.isValuationSheetRoute = currentUrl.includes('/dashboard/valuation-sheet');
    this.hideCreateOrderButton =
      this.isValuationSheetRoute || currentUrl.includes('/dashboard/master');
  }

  
  ngOnInit(): void {
    this.authService.userName$.subscribe(name => {
      this.userName = name;
    });
  }



  openAssignProjectPopup() {
    this.isAssignProjectOpen = true;
  }

  closeAssignProjectPopup() {
    this.isAssignProjectOpen = false;
  }



  openNotifications() {
    console.log('Notification bell clicked');
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
  refreshPage() {
  window.location.reload();
}
}