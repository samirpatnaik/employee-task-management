import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  host: { '(document:keydown.escape)': 'closeDrawer()' },
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly currentUrl = signal(this.router.url);
  protected readonly collapsed = signal(false);
  protected readonly drawerOpen = signal(false);
  protected readonly pageTitle = computed(() => {
    const path = this.currentUrl().split('?')[0];
    if (path.startsWith('/employees')) return 'Employee Management';
    if (path.startsWith('/tasks')) return 'Task Management';
    return 'Dashboard';
  });

  constructor() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => this.currentUrl.set(event.urlAfterRedirects));
  }

  protected toggleSidebar(): void {
    if (this.isMobileViewport()) {
      this.drawerOpen.update((open) => !open);
      return;
    }
    this.collapsed.update((value) => !value);
  }

  protected isNavigationExpanded(): boolean {
    return this.isMobileViewport() ? this.drawerOpen() : !this.collapsed();
  }

  private isMobileViewport(): boolean {
    return typeof window !== 'undefined' && window.innerWidth <= 767;
  }

  protected closeDrawer(): void {
    this.drawerOpen.set(false);
  }
}
