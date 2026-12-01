import { IsString, Matches } from 'class-validator';

export class CancelAppointmentDto {
  @IsString()
  @Matches(/\S/, { message: 'Escribe la justificación de la cancelación.' })
  reason: string;
}
