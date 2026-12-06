import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { AppointmentService } from '../../../src/appointment/services/appointment.service.js';
import { StatusAppointment } from '../../../src/appointment/enums/statusAppointment.enum.js';

describe('AppointmentService', () => {
  const patient = { codPatient: 4 };
  const professional = { codProf: 7 };
  const appointment = { codApp: 11, patient, professional, dateApp: '2026-10-02', timeApp: '09:00:00', statusApp: StatusAppointment.SCHEDULED };
  const repository = {
    create: vi.fn(), save: vi.fn(), findOne: vi.fn(), find: vi.fn(), findBy: vi.fn(),
    findOneBy: vi.fn(), createQueryBuilder: vi.fn(),
  };
  const patients = { findByCodPatient: vi.fn(), findByIdPatient: vi.fn() };
  const professionals = { findByCodProf: vi.fn(), findBySpeciality: vi.fn(), findAll: vi.fn() };
  const holidays = { esFestivo: vi.fn() };
  const service = new AppointmentService(repository as never, patients as never, professionals as never, holidays as never);

  beforeEach(() => vi.resetAllMocks());

  it('creates a scheduled appointment for existing patient and professional', async () => {
    const dto = { codPatient: 4, codProf: 7, dateApp: '2026-10-02', timeApp: '09:00:00', descApp: 'Control' };
    patients.findByCodPatient.mockResolvedValue(patient);
    professionals.findByCodProf.mockResolvedValue(professional);
    repository.findOneBy.mockResolvedValue(null);
    repository.create.mockReturnValue(appointment);
    repository.save.mockResolvedValue(appointment);

    await expect(service.create(dto as never)).resolves.toMatchObject({ data: appointment });
    expect(repository.create).toHaveBeenCalledWith({  dateApp: dto.dateApp,
                                                        timeApp: dto.timeApp,
                                                        descApp: dto.descApp,
                                                        patient,
                                                        professional,
                                                        statusApp: StatusAppointment.SCHEDULED, 
                                                    });
    expect(repository.save).toHaveBeenCalledWith(appointment);
  });

  it.each([
    ['patient', () => patients.findByCodPatient.mockResolvedValue(null), 'findByCodPatient'],
    ['professional', () => { patients.findByCodPatient.mockResolvedValue(patient); professionals.findByCodProf.mockResolvedValue(null); }, 'findByCodProf'],
  ])('does not create when the %s does not exist', async (_label, setup) => {
    setup();
    await expect(service.create({ codPatient: 4, codProf: 7 } as never)).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('rejects a second scheduled appointment for the patient', async () => {
    patients.findByCodPatient.mockResolvedValue(patient);
    professionals.findByCodProf.mockResolvedValue(professional);
    repository.findOneBy.mockResolvedValue(appointment);
    await expect(service.create({ codPatient: 4, codProf: 7 } as never)).rejects.toBeInstanceOf(ConflictException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('delegates appointment lookup queries to the repository', async () => {
    repository.findOne.mockResolvedValue(appointment);
    repository.find.mockResolvedValue([appointment]);
    repository.findBy.mockResolvedValue([appointment]);
    await expect(service.findById(11)).resolves.toBe(appointment);
    expect(repository.findOne).toHaveBeenCalledWith({ where: { codApp: 11 }, relations: { patient: true, professional: true } });
    await expect(service.findByCodProf(7)).resolves.toEqual([appointment]);
    expect(repository.find).toHaveBeenCalledWith({ where: { professional: { codProf: 7 } }, relations: { patient: true, professional: true } });
    await expect(service.findByStatus(StatusAppointment.SCHEDULED)).resolves.toEqual([appointment]);
    expect(repository.findBy).toHaveBeenCalledWith({ statusApp: StatusAppointment.SCHEDULED });
  });

  it('updates supplied fields and saves the appointment', async () => {
    const existing = { ...appointment };
    repository.findOneBy.mockResolvedValue(existing);
    repository.save.mockResolvedValue(existing);
    await expect(service.update(11, { descApp: 'Seguimiento', statusApp: StatusAppointment.COMPLETED } as never)).resolves.toMatchObject({ data: existing });
    expect(existing).toMatchObject({ descApp: 'Seguimiento', statusApp: StatusAppointment.COMPLETED });
    expect(repository.save).toHaveBeenCalledWith(existing);
  });

  it('throws when updating or cancelling an unknown appointment', async () => {
    repository.findOneBy.mockResolvedValue(null);
    await expect(service.update(99, {} as never)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.cancel(99)).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('cancels an appointment and saves its cancelled status', async () => {
    const existing = { ...appointment };
    repository.findOneBy.mockResolvedValue(existing);
    repository.save.mockResolvedValue(existing);
    await service.cancel(11);
    expect(existing.statusApp).toBe(StatusAppointment.CANCELLED);
    expect(repository.save).toHaveBeenCalledWith(existing);
  });

  it('reports totals and groups annual appointments by month and professional', async () => {
    const qb = {
      innerJoin: vi.fn().mockReturnThis(), leftJoin: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
      addSelect: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), groupBy: vi.fn().mockReturnThis(),
      addGroupBy: vi.fn().mockReturnThis(), getRawMany: vi.fn().mockResolvedValue([
        { month: 1, codProf: 7, specialityProf: 'General', professionalName: 'Ana Ruiz', count: '2' },
        { month: 2, codProf: 7, specialityProf: 'General', professionalName: 'Ana Ruiz', count: '1' },
      ]), getCount: vi.fn().mockResolvedValue(2),
    };
    repository.createQueryBuilder.mockReturnValue(qb);
    const report = await service.getAnnualReport(2025);
    expect(report.totalAppointments).toBe(3);
    expect(report.monthlyAverage).toBe(0.25);
    expect(report.changeFromPreviousYearPercent).toBe(50);
    expect(report.byMonth[0]).toEqual({ month: 1, count: 2 });
    expect(report.byProfessional).toEqual([{ codProf: 7, professionalName: 'Ana Ruiz', specialityProf: 'General', count: 3 }]);
  });

  it('limits both years of the personal report to the authenticated professional', async () => {
    const query = {
      innerJoin: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), addSelect: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(), andWhere: vi.fn().mockReturnThis(), groupBy: vi.fn().mockReturnThis(),
      addGroupBy: vi.fn().mockReturnThis(), getRawMany: vi.fn().mockResolvedValue([
        { year: 2024, month: 12, count: '2' },
        { year: 2025, month: 1, count: '1' },
        { year: 2025, month: 12, count: '2' },
      ]),
    };
    repository.createQueryBuilder.mockReturnValue(query);
    const report = await service.getMyAnnualReport(2025, 1234);
    expect(query.innerJoin.mock.calls).toEqual([
      ['appointment.professional', 'professional'], ['professional.user', 'account'],
    ]);
    expect(query.where).toHaveBeenCalledWith('account.cedUser = :cedUser', { cedUser: 1234 });
    expect(query.andWhere).toHaveBeenCalledWith('appointment.dateApp BETWEEN :start AND :end', {
      start: '2024-01-01', end: '2025-12-31',
    });
    expect(report).toEqual({
      year: 2025, totalAppointments: 3, monthlyAverage: 0.25, changeFromPreviousYearPercent: 50,
      byMonth: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2].map((count, i) => ({ month: i + 1, count })),
    });

    query.getRawMany.mockResolvedValue([]);
    const empty = await service.getMyAnnualReport(2025, 5678);
    expect(empty.totalAppointments).toBe(0);
    expect(empty.changeFromPreviousYearPercent).toBeNull();
    expect(empty.byMonth).toHaveLength(12);
  });
});
