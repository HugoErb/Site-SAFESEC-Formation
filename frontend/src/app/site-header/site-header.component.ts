import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

/** En-tête des pages secondaires. L'accueil a le sien, transparent en haut de page. */
@Component({
  selector: 'app-site-header',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './site-header.component.html'
})
export class SiteHeaderComponent {
  burgerMenuOpened = false;

  readonly links = [
    { section: 'services', label: 'Services', mobileLabel: 'Services', icon: 'fa-briefcase' },
    { section: 'formateur', label: 'Formateur', mobileLabel: 'Formateur', icon: 'fa-user-tie' },
    { section: 'catalogue', label: 'Catalogue', mobileLabel: 'Catalogue de formations', icon: 'fa-book-open' },
    { section: 'contact', label: 'Contact', mobileLabel: 'Contact', icon: 'fa-envelope' }
  ];

  @ViewChild('menuBurger') menuBurger?: ElementRef<HTMLElement>;

  /** Ferme le menu lors d'un clic à l'extérieur. */
  @HostListener('document:click', ['$event'])
  onClickOutside(event: MouseEvent): void {
    if (!this.menuBurger?.nativeElement.contains(event.target as Node)) {
      this.burgerMenuOpened = false;
    }
  }

  toggleBurgerMenu(event: MouseEvent): void {
    // Sans cela, le clic atteindrait le document et refermerait aussitôt le menu.
    event.stopPropagation();
    this.burgerMenuOpened = !this.burgerMenuOpened;
  }
}
