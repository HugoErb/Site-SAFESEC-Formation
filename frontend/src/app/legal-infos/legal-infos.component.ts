import { Component } from '@angular/core';
import { SeoService } from '../seo.service';
import { SiteHeaderComponent } from '../site-header/site-header.component';

@Component({
  selector: 'app-legal-infos',
  standalone: true,
  imports: [SiteHeaderComponent],
  templateUrl: './legal-infos.component.html'
})
export class LegalInfosComponent {
  constructor(private readonly seo: SeoService) {
    this.seo.updatePage({
      title: 'Mentions légales et confidentialité | SAFESEC Formation',
      description: 'Mentions légales, informations sur l’éditeur et politique de protection des données personnelles du site SAFESEC Formation.',
      path: '/legal-information',
      robots: 'noindex, follow'
    });
  }
}
