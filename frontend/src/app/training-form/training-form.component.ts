import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonService } from '../common.service';
import { SeoService } from '../seo.service';
import { SiteHeaderComponent } from '../site-header/site-header.component';
import { TRAININGS } from '../trainings';

interface CalendarCell {
    day: number;
    month: string;
    year: number;
}

@Component({
    selector: 'app-training-form',
    standalone: true,
    imports: [CommonModule, FormsModule, SiteHeaderComponent],
    templateUrl: './training-form.component.html'
})
export class TrainingFormComponent implements OnInit {
    constructor(
        private router: Router,
        private activatedRoute: ActivatedRoute,
        protected commonService: CommonService,
        private readonly seo: SeoService
    ) {
    }
    readonly trainings = TRAININGS;

    // Variables pour le mail
    postalCodeMail: string = "";
    cityMail: string = "";
    countryMail: string = "";
    addressMail: string = "";
    nameMail: string = "";
    emailMail: string = "";
    phoneNumberMail: string = "";
    companyMail: string = "";
    companySiretMail: string = "";
    chosenTrainingName = "";
    personNumberMail: string = "";
    jobTrainedMail: string = "";
    trainingDateMail: string = "";
    moreInformationMail: string = "";

    ngOnInit() {
        this.seo.updatePage({
            title: 'Demande de formation professionnelle | SAFESEC Formation',
            description: 'Demandez une formation SAFESEC adaptée à votre entreprise, votre métier, vos effectifs et votre localisation. Étude personnalisée de votre besoin.',
            path: '/training-form',
            structuredData: {
                '@context': 'https://schema.org',
                '@type': 'BreadcrumbList',
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        name: 'Accueil',
                        item: 'https://safesec-formation.fr/home'
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        name: 'Demande de formation',
                        item: 'https://safesec-formation.fr/training-form'
                    }
                ]
            }
        });

        // On récupère le nom de la formation de la page home
        const requestedTraining = this.activatedRoute.snapshot.queryParamMap.get('formation');
        if (requestedTraining && TRAININGS.includes(requestedTraining)) {
            this.chosenTrainingName = requestedTraining;
        }

        // Gestion du calendrier
        this.today = this.getCurrentYear() + this.getCurrentMonth() + ("0" + this.getCurrentDay()).slice(-2);
        this.activeDate = this.getCurrentYear() + this.getCurrentMonth();
        this.populateCalendar(parseInt(this.activeDate.slice(0, 4)), this.activeDate.slice(4, 6));
    }

    /**
    * Filtre et formate la saisie d'un code postal dans un champ de saisie HTML.
    * Seules les valeurs numériques sont conservées.
    * Limite la saisie à un maximum de 5 chiffres et s'assure que la valeur ne dépasse pas 98890.
    * 
    * @param event L'événement d'entrée déclenché lors de la saisie dans le champ de saisie.
    *              L'événement doit être de type `Event`.
    */
    formatAndRestrictPostalCodeInput(event: Event): void {
        let input = event.target as HTMLInputElement;
        let value = input.value;

        // Supprimer tout caractère non numérique
        let numbers = value.replace(/\D/g, '');

        // Limiter à 5 chiffres
        numbers = numbers.slice(0, 5);

        // S'assurer que la valeur ne dépasse pas 98890
        if (parseInt(numbers) > 98890) {
            numbers = '98890';
        }

        // Mettre à jour la valeur du modèle et de l'input
        this.postalCodeMail = numbers;
        input.value = numbers;
    }

    /**
    * Filtre et formate la saisie d'un nombre de personnes dans un champ de saisie HTML.
    * Seules les valeurs numériques sont conservées.
    * Limite la saisie à un maximum de 2 chiffres et s'assure que la valeur ne dépasse pas 12.
    * 
    * @param event L'événement d'entrée déclenché lors de la saisie dans le champ de saisie.
    *              L'événement doit être de type `Event`.
    */
    formatAndRestrictPersonNumberInput(event: Event): void {
        let input = event.target as HTMLInputElement;
        let value = input.value;

        // Supprimer tout caractère non numérique
        let numbers = value.replace(/\D/g, '');

        // Limiter à 2 chiffres
        numbers = numbers.slice(0, 2);

        // S'assurer que la valeur ne dépasse pas 12
        if (parseInt(numbers) > 12) {
            numbers = '12';
        }

        // Mettre à jour la valeur du modèle et de l'input
        this.personNumberMail = numbers;
        input.value = numbers;
    }

    /**
    * Filtre et formate la saisie d'un numéro de SIRET dans un champ de saisie HTML.
    * Seules les valeurs numériques sont conservées.
    * Limite la saisie à un maximum de 14 chiffres.
    * 
    * @param event L'événement d'entrée déclenché lors de la saisie dans le champ de saisie.
    *              L'événement doit être de type `Event`.
    */
    formatAndRestrictCompanySiretInput(event: Event): void {
        let input = event.target as HTMLInputElement;
        let value = input.value;

        // Supprimer tout caractère non numérique
        let numbers = value.replace(/\D/g, '');

        // Limiter à 14 chiffres
        numbers = numbers.slice(0, 14);

        // Mettre à jour la valeur du modèle et de l'input
        this.companySiretMail = numbers;
        input.value = numbers;
    }

    /**
    * Prépare et envoie un email en utilisant le service commun.
    * Si l'envoi de l'email réussit, on revient au catalogue.
    *
    * @returns {Promise<void>} Une promesse qui se résout une fois la tentative d'envoi terminée.
    */
    async sendMail(): Promise<void> {
        const fields = new Map([
            ['Ville', this.cityMail],
            ['Code postal', this.postalCodeMail],
            ['Pays', this.countryMail],
            ['Adresse de la formation', this.addressMail],
            ['Nom', this.nameMail],
            ['Email', this.emailMail],
            ['Téléphone', this.phoneNumberMail],
            ['Entreprise', this.companyMail],
            ['Numéro SIRET', this.companySiretMail],
            ['Formation choisie', this.chosenTrainingName],
            ['Nombre de personnes', this.personNumberMail],
            ['Métier formé', this.jobTrainedMail],
            ['Date souhaitée de la formation', this.trainingDateMail],
            ['Informations complémentaires', this.moreInformationMail]
        ]);
        if (await this.commonService.sendMail(fields, true)) {
            this.router.navigate(['home'], { fragment: 'catalogue' });
        }
    }

    // Gestion du calendrier à partir d'ici
    activeDate: string = '';
    activeDay: string = '';
    active: boolean = false;
    days: string[] = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
    monthes: { [key: string]: string } = {
        '01': 'Janvier',
        '02': 'Février',
        '03': 'Mars',
        '04': 'Avril',
        '05': 'Mai',
        '06': 'Juin',
        '07': 'Juillet',
        '08': 'Août',
        '09': 'Septembre',
        '10': 'Octobre',
        '11': 'Novembre',
        '12': 'Décembre'
    };
    calendarDays: CalendarCell[][] = [];
    swipeLeft: boolean = false;
    swipeRight: boolean = false;
    today: string = '';

    get monthYearFormatted() {
        const month = this.activeDate.slice(4, 6);
        return this.monthes[month] + ' ' + this.activeDate.slice(0, 4);
    }

    @ViewChild('trainingDateInput') trainingDateInput!: ElementRef<HTMLInputElement>;

    /** Ouvre le calendrier. Bloque l'action par défaut, car Entrée enverrait le formulaire. */
    openCalendar(event: Event) {
        event.preventDefault();
        this.active = true;
    }

    /** Ferme le calendrier en rendant le focus au champ. */
    closeCalendar() {
        if (this.active) {
            // Le focus est déplacé avant le retrait du calendrier, qui peut contenir le bouton actif.
            this.trainingDateInput.nativeElement.focus();
            this.active = false;
        }
    }

    /** Ferme le calendrier quand le focus sort du champ et du calendrier. */
    closeCalendarOnLeave(event: FocusEvent) {
        if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) {
            this.active = false;
        }
    }

    getCurrentDay() {
        return new Date().getDate();
    }

    getCurrentMonth() {
        return ("0" + (new Date().getMonth() + 1)).slice(-2);
    }

    getPreviousMonth(month: string) {
        return month === '01' ? '12' : ("0" + (parseInt(month) - 1)).slice(-2);
    }

    getNextMonth(month: string) {
        return month === '12' ? '01' : ("0" + (parseInt(month) + 1)).slice(-2);
    }

    getCurrentYear() {
        return new Date().getFullYear().toString();
    }

    getNumberOfDaysInMonth(year: number, month: number) {
        return new Date(year, month, 0).getDate();
    }

    getNumberOfDaysInPreviousMonth(year: number, month: string) {
        if (month === '01') {
            return new Date(year - 1, parseInt(this.getPreviousMonth(month)), 0).getDate();
        } else {
            return new Date(year, parseInt(this.getPreviousMonth(month)), 0).getDate();
        }
    }

    getFirstDayOfMonth(year: number, month: number) {
        return (new Date(year, month - 1, 1).getDay() - 1 + 7) % 7;
    }

    populateCalendar(year: number, month: string) {
        this.calendarDays = [];
        const firstDayOfMonth = this.getFirstDayOfMonth(year, parseInt(month));
        const numberOfDaysInMonth = this.getNumberOfDaysInMonth(year, parseInt(month));
        let dayNumber = 1;
        const numberOfRows = Math.ceil((firstDayOfMonth + numberOfDaysInMonth) / 7);
        for (let x = 0; x < numberOfRows; x++) {
            const row: CalendarCell[] = [];
            for (let y = 0; y < 7; y++) {
                if (x === 0 && y < firstDayOfMonth) {
                    row.push({
                        day: this.getNumberOfDaysInPreviousMonth(year, month) - (firstDayOfMonth - y - 1),
                        month: this.getPreviousMonth(month),
                        year: year - (month === '01' ? 1 : 0)
                    });
                } else if (dayNumber <= numberOfDaysInMonth) {
                    row.push({ day: dayNumber++, month: month, year: year });
                } else {
                    row.push({
                        day: dayNumber++ - numberOfDaysInMonth,
                        month: this.getNextMonth(month),
                        year: year + (month === '12' ? 1 : 0)
                    });
                }
            }
            this.calendarDays.push(row);
        }
    }

    setPreviousMonth() {
        if (!this.isCurrentMonth()) {
            let activeYear = parseInt(this.activeDate.slice(0, 4));
            let activeMonth = this.activeDate.slice(4, 6);
            if (activeMonth === '01') {
                activeYear -= 1;
                activeMonth = '12';
            } else {
                activeMonth = ('0' + (parseInt(activeMonth) - 1)).slice(-2);
            }
            this.activeDate = activeYear + activeMonth;
            this.populateCalendar(activeYear, activeMonth);
            this.animeSwipeRight();
        }
    }

    setNextMonth() {
        let activeYear = parseInt(this.activeDate.slice(0, 4));
        let activeMonth = this.activeDate.slice(4, 6);
        if (activeMonth === '12') {
            activeYear += 1;
            activeMonth = '01';
        } else {
            activeMonth = ('0' + (parseInt(activeMonth) + 1)).slice(-2);
        }
        this.activeDate = activeYear + activeMonth;
        this.populateCalendar(activeYear, activeMonth);
        this.animeSwipeLeft();
    }

    selectDay(cell: CalendarCell) {
        if (!this.isDisabled(cell)) {
            this.activeDay = ("0" + cell.day).slice(-2) + cell.month + cell.year;
            this.trainingDateMail = ("0" + cell.day).slice(-2) + '/' + cell.month + '/' + cell.year;
            this.closeCalendar();
        }
    }

    isSelected(cell: CalendarCell) {
        return ("0" + cell.day).slice(-2) + cell.month + cell.year === this.activeDay;
    }

    isDisabled(cell: CalendarCell) {
        const cellDate = cell.year + cell.month + ("0" + cell.day).slice(-2);
        return cellDate < this.today || cell.month !== this.activeDate.slice(4, 6);
    }

    isCurrentMonth() {
        return this.activeDate === this.getCurrentYear() + this.getCurrentMonth();
    }

    animeSwipeLeft() {
        this.swipeLeft = true;
        setTimeout(() => {
            this.swipeLeft = false;
        }, 300);
    }

    animeSwipeRight() {
        this.swipeRight = true;
        setTimeout(() => {
            this.swipeRight = false;
        }, 300);
    }
}
