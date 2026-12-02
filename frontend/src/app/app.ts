import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  host: {
    '(document:keydown.escape)': 'closeDrawer()',
    '(document:keydown)': 'onDrawerKeydown($event)',
  },
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  @ViewChild('sidebar') private sidebarRef!: ElementRef<HTMLElement>;
  @ViewChild('sidebarToggle') private sidebarToggleRef!: ElementRef<HTMLButtonElement>;
  private readonly documentRef = inject(DOCUMENT);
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
      if (this.drawerOpen()) {
        this.closeDrawer();
      } else {
        this.drawerOpen.set(true);
        this.focusDrawerCloseButton();
      }
      return;
    }
    this.collapsed.update((value) => !value);
  }

  protected isNavigationExpanded(): boolean {
    return this.isMobileViewport() ? this.drawerOpen() : !this.collapsed();
  }

  protected isMobileViewport(): boolean {
    return typeof window !== 'undefined' && window.innerWidth <= 767;
  }

  protected closeDrawer(): void {
    if (!this.isMobileViewport() || !this.drawerOpen()) return;
    this.drawerOpen.set(false);
    this.focusSidebarToggle();
  }

  protected onDrawerKeydown(event: Event): void {
    if (!(event instanceof KeyboardEvent)) return;
    const keyboardEvent = event;
    const drawer = this.sidebarRef.nativeElement;
    if (!this.isMobileViewport() || drawer.hasAttribute('inert') || keyboardEvent.key !== 'Tab') return;
    const focusable = Array.from(
      drawer.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])'),
    );
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const activeElement = drawer.ownerDocument.activeElement;
    const activeIndex = activeElement instanceof HTMLElement ? focusable.indexOf(activeElement) : -1;
    if (keyboardEvent.shiftKey && activeIndex <= 0) {
      keyboardEvent.preventDefault();
      last.focus();
    } else if (!keyboardEvent.shiftKey && (activeIndex === focusable.length - 1 || activeIndex < 0)) {
      keyboardEvent.preventDefault();
      first.focus();
    }
  }

  private focusDrawerCloseButton(): void {
    this.documentRef.defaultView?.requestAnimationFrame(() => {
      this.documentRef.querySelector<HTMLButtonElement>('.mobile-close')?.focus();
    });
  }

  private focusSidebarToggle(): void {
    this.documentRef.defaultView?.requestAnimationFrame(() => this.sidebarToggleRef?.nativeElement.focus());
  }
}
