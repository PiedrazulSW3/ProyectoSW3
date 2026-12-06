import { Matches } from 'class-validator';
import type { SpecialityProfEnum } from '../../people/enums/professional.enums.js';

export class AnnualAppointmentReportQueryDto {
  @Matches(/^[1-9]\d{3}$/, {
    message: 'year debe ser un año de cuatro dígitos entre 1000 y 9999',
  })
  year: string;
}

export interface ProfessionalAppointmentCount {
  codProf: number;
  professionalName: string;
  specialityProf: SpecialityProfEnum;
  count: number;
}

export interface AnnualAppointmentSummary {
  year: number;
  totalAppointments: number;
  monthlyAverage: number;
  changeFromPreviousYearPercent: number | null;
  byMonth: { month: number; count: number }[];
}

export interface AnnualAppointmentReport extends AnnualAppointmentSummary {
  byProfessional: ProfessionalAppointmentCount[];
}
