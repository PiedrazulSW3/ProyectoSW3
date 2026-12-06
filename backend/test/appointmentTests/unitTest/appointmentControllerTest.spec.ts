import { describe, expect, it, vi } from 'vitest';
import { ValidationPipe } from "@nestjs/common";
import { ROLES_KEY } from "../../../src/auth/decorators/roles.decorator.js";
import { RoleUserEnum } from "../../../src/auth/enums/roleUser.enum.js";
import { CancelAppointmentDto } from "../../../src/appointment/dto/cancelAppointment.dto.js";
import { StatusAppointment } from "../../../src/appointment/enums/statusAppointment.enum.js";
import { SpecialityProfEnum } from "../../../src/people/enums/professional.enums.js";
import { AnnualAppointmentReportQueryDto } from "../../../src/appointment/dto/annualAppointmentReport.dto.js";
import { AppointmentController } from "../../../src/appointment/controllers/appointment.controller.js";

const responseMock = () => ({ status: vi.fn(), location: vi.fn() });

// CONTROLLER DE APPOINTMENT
describe('AppointmentController', () => {
  const service = {
    findAll: vi.fn(), getAnnualReport: vi.fn(), getMyAnnualReport: vi.fn(), generateAvailableSlots: vi.fn(),
    findFirstAvailableBySpeciality: vi.fn(), findByCodProf: vi.fn(),
    findByCodPatient: vi.fn(), findByStatus: vi.fn(),
    findByCodProfAndDate: vi.fn(), findByDateApp: vi.fn(), findById: vi.fn(),
    create: vi.fn(), update: vi.fn(), cancel: vi.fn(), cancelByPatient: vi.fn(),
  };
  const controller = new AppointmentController(service as never);

  it('restringe el reporte anual al rol administrador', () => {
    expect(Reflect.getMetadata(ROLES_KEY, controller.getAnnualReport)).toEqual([RoleUserEnum.ADMIN]);
  });

  it('consulta el reporte para el año solicitado', () => {
    controller.getAnnualReport({ year: '2024' });
    expect(service.getAnnualReport).toHaveBeenCalledWith(2024);
  });

  it('consulta el reporte personal con la identidad del médico autenticado', () => {
    const actor = { keycloakId: 'medico', cedUser: 1234, roles: [RoleUserEnum.PROFESSIONAL] };
    expect(Reflect.getMetadata(ROLES_KEY, controller.getMyAnnualReport)).toEqual([RoleUserEnum.PROFESSIONAL]);
    controller.getMyAnnualReport({ year: '2025' }, actor);
    expect(service.getMyAnnualReport).toHaveBeenCalledWith(2025, actor.cedUser);
  });

  it.each([undefined, '', '0000', '26', '2026.5', '2026abc', ['2025', '2026']].map(year => ({ year })))(
    'rechaza el año inválido $year',
    async ({ year }) => {
      const pipe = new ValidationPipe({ transform: true });
      await expect(pipe.transform({ year }, {
        type: 'query', metatype: AnnualAppointmentReportQueryDto,
      })).rejects.toMatchObject({ status: 400 });
    },
  );

  it('delega findAll al servicio', () => {
    service.findAll.mockReturnValue('all');
    expect(controller.findAll()).toBe('all');
    expect(service.findAll).toHaveBeenCalledOnce();
  });
  it('obtiene citas generadas con el identificador de profesional', () => {
    controller.getGeneratedAppointments('27', '2026-10-02', SpecialityProfEnum.General);
    expect(service.generateAvailableSlots).toHaveBeenCalledWith(27, '2026-10-02', SpecialityProfEnum.General);
  });
  it('obtiene citas generadas sin filtros opcionales', () => {
    controller.getGeneratedAppointments();
    expect(service.generateAvailableSlots).toHaveBeenCalledWith(undefined, undefined, undefined);
  });
  it('genera citas por especialidad', () => {
    controller.generateBySpeciality(SpecialityProfEnum.Physiotherapy);
    expect(service.generateAvailableSlots).toHaveBeenCalledWith(undefined, undefined, SpecialityProfEnum.Physiotherapy);
  });
  it('encuentra la primera cita disponible por especialidad', () => {
    controller.findFirstAvailable(SpecialityProfEnum.General);
    expect(service.findFirstAvailableBySpeciality).toHaveBeenCalledWith(SpecialityProfEnum.General);
  });
  it('encuentra citas por profesional', () => {
    controller.findByCodProf(12);
    expect(service.findByCodProf).toHaveBeenCalledWith(12);
  });
  it('encuentra citas por paciente', () => {
    controller.findByCodPatient(13);
    expect(service.findByCodPatient).toHaveBeenCalledWith(13);
  });
  it('encuentra citas por estado', () => {
    controller.findByStatus(StatusAppointment.SCHEDULED);
    expect(service.findByStatus).toHaveBeenCalledWith(StatusAppointment.SCHEDULED);
  });
  it('encuentra citas para un profesional en una fecha', () => {
    controller.findByCodProfAndDate(12, '2026-10-02');
    expect(service.findByCodProfAndDate).toHaveBeenCalledWith(12, '2026-10-02');
  });
  it('encuentra citas por fecha', () => {
    controller.findByDate('2026-10-02');
    expect(service.findByDateApp).toHaveBeenCalledWith('2026-10-02');
  });
  it('encuentra una cita por id', () => {
    controller.findById(9);
    expect(service.findById).toHaveBeenCalledWith(9);
  });
  it('crea una cita', () => {
    const dto = { codPatient: 13 };
    controller.create(dto as never);
    expect(service.create).toHaveBeenCalledWith(dto);
  });
  it('actualiza una cita', () => {
    const dto = { reason: 'control' };
    controller.update(9, dto as never);
    expect(service.update).toHaveBeenCalledWith(9, dto);
  });
  it('actualiza el estado de una cita', () => {
    controller.updateStatus(9, StatusAppointment.COMPLETED);
    expect(service.update).toHaveBeenCalledWith(9, { statusApp: StatusAppointment.COMPLETED });
  });
  it('cancela una cita', () => {
    controller.cancel(9);
    expect(service.cancel).toHaveBeenCalledWith(9);
  });

  it('usa la identidad autenticada para cancelar la cita del paciente', () => {
    const patient = { cedUser: 21, keycloakId: 'patient-id', roles: [RoleUserEnum.PATIENT] };
    controller.cancelByPatient(9, { reason: 'Viaje' }, patient);
    expect(service.cancelByPatient).toHaveBeenCalledWith(9, 21, 'Viaje');
    expect(Reflect.getMetadata(ROLES_KEY, controller.cancelByPatient)).toEqual([RoleUserEnum.PATIENT]);
    expect(Reflect.getMetadata(ROLES_KEY, controller.cancel)).not.toContain(RoleUserEnum.PATIENT);
  });

  it.each([undefined, null, '', ' \n ', 123])('rechaza la justificación inválida %j', async reason => {
    const pipe = new ValidationPipe({ transform: true });
    await expect(pipe.transform({ reason }, { type: 'body', metatype: CancelAppointmentDto }))
      .rejects.toMatchObject({ status: 400 });
  });
});
