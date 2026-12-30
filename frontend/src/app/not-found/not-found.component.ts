import { Component } from '@angular/core';
import { SeoService } from '../seo.service';
import { SiteHeaderComponent } from '../site-header/site-header.component';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [SiteHeaderComponent],
  templateUrl: './not-found.component.html'
})
export class NotFoundComponent {
  constructor(private readonly seo: SeoService) {
    this.seo.updatePage({
      title: 'Page introuvable | SAFESEC Formation',
      description: 'La page demandée est introuvable. Retrouvez les formations et les coordonnées de SAFESEC Formation.',
      path: '/404',
      robots: 'noindex, nofollow'
    });
  }
}
