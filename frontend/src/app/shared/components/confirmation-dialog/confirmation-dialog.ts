import { DOCUMENT } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, inject, input, output } from '@angular/core';

@Component({
  selector: 'app-confirmation-dialog',
  templateUrl: './confirmation-dialog.html',
  styleUrl: './confirmation-dialog.scss',
})
export class ConfirmationDialog implements AfterViewInit, OnDestroy {
  private readonly document = inject(DOCUMENT);
  private previouslyFocused: HTMLElement | null = null;

  @ViewChild('dialog', { static: true }) private dialogRef!: ElementRef<HTMLDialogElement>;
  @ViewChild('cancelButton', { static: true }) private cancelButtonRef!: ElementRef<HTMLButtonElement>;

  readonly title = input('Confirm action');
  readonly message = input('Are you sure you want to continue?');
  readonly confirmLabel = input('Confirm');
  readonly cancelLabel = input('Cancel');
  readonly loadingLabel = input('Working…');
  readonly itemDescription = input<string | null>(null);
  readonly loading = input(false);
  readonly errorMessage = input('');

  readonly confirm = output<void>();
  readonly dismiss = output<void>();

  ngAfterViewInit(): void {
    this.previouslyFocused = this.document.activeElement instanceof HTMLElement
      ? this.document.activeElement
      : null;
    const dialog = this.dialogRef.nativeElement;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    this.cancelButtonRef.nativeElement.focus();
  }

  ngOnDestroy(): void {
    const dialog = this.dialogRef.nativeElement;
    if (dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
    const target = this.previouslyFocused;
    const windowRef = this.document.defaultView;
    if (target?.isConnected && windowRef) {
      windowRef.requestAnimationFrame(() => {
        if (target.isConnected) target.focus();
      });
    }
  }

  protected confirmAction(): void {
    if (!this.loading()) this.confirm.emit();
  }

  protected cancelAction(): void {
    if (this.loading()) return;
    this.closeDialog();
    this.dismiss.emit();
  }

  protected onDialogCancel(event: Event): void {
    if (this.loading()) {
      event.preventDefault();
      return;
    }
    this.dismiss.emit();
  }

  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialogRef.nativeElement) this.cancelAction();
  }

  private closeDialog(): void {
    const dialog = this.dialogRef.nativeElement;
    if (dialog.open && typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }
}
