import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuthGuard } from '@nestjs/passport';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppointmentController } from '../../../src/appointment/controllers/appointment.controller.js';
import { Appointment } from '../../../src/appointment/entities/appointment.entity.js';
import { StatusAppointment } from '../../../src/appointment/enums/statusAppointment.enum.js';
import { AppointmentService } from '../../../src/appointment/services/appointment.service.js';
import { FestivosService } from '../../../src/appointment/services/festivos.service.js';
import { PatientService } from '../../../src/people/services/patient.service.js';
import { ProfessionalService } from '../../../src/people/services/professional.service.js';
import { RoleUserEnum } from '../../../src/auth/enums/roleUser.enum.js';

describe('Componente - módulo de citas (HTTP + Controller + Service)', () => {
  let app: Awaited<ReturnType<typeof createApp>>;

  const repository = {
    find: vi.fn(), findOne: vi.fn(), findOneBy: vi.fn(), findBy: vi.fn(),
    create: vi.fn(), save: vi.fn(), createQueryBuilder: vi.fn(),
  };
  const patientService = { findByCodPatient: vi.fn(), findByIdPatient: vi.fn() };
  const professionalService = {
    findByCodProf: vi.fn(), findBySpeciality: vi.fn(), findAll: vi.fn(),
  };
  const festivosService = { esFestivo: vi.fn() };

  async function createApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [AppointmentController],
      providers: [
        AppointmentService,
        { provide: getRepositoryToken(Appointment), useValue: repository },
        { provide: PatientService, useValue: patientService },
        { provide: ProfessionalService, useValue: professionalService },
        { provide: FestivosService, useValue: festivosService },
      ],
    })
      .overrideGuard(AuthGuard('jwt'))
      .useValue({
        canActivate: (context: { switchToHttp: () => { getRequest: () => { user?: unknown } } }) => {
          context.switchToHttp().getRequest().user = {
            cedUser: 21,
            roles: Object.values(RoleUserEnum),
          };
          return true;
        },
      })
      .compile();

    const nestApp = moduleRef.createNestApplication();
    nestApp.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await nestApp.init();
    return nestApp;
  }

  beforeAll(async () => { app = await createApp(); });
  beforeEach(() => vi.clearAllMocks());
  afterAll(async () => { await app.close(); });

  it('GET /appointments devuelve todas las citas', async () => {
    repository.find.mockResolvedValue([{ codApp: 1 }]);
    await request(app.getHttpServer()).get('/appointments').expect(200).expect([{ codApp: 1 }]);
    expect(repository.find).toHaveBeenCalledOnce();
  });

  it('GET /appointments/reports/annual entrega el reporte y valida el año', async () => {
    const report = {
            year: 2026,
            totalAppointments: 0,
            monthlyAverage: 0,
            changeFromPreviousYearPercent: null,
            byMonth: Array.from({ length: 12 }, (_, index) => ({
                month: index + 1,
                count: 0,
            })),
            byProfessional: [],
            };
        repository.createQueryBuilder.mockReturnValue({
            innerJoin: vi.fn().mockReturnThis(), leftJoin: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
            addSelect: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), groupBy: vi.fn().mockReturnThis(),
            addGroupBy: vi.fn().mockReturnThis(), getRawMany: vi.fn().mockResolvedValue([]), getCount: vi.fn().mockResolvedValue(0),
        });
        await request(app.getHttpServer()).get('/appointments/reports/annual?year=2026').expect(200).expect(report);
        await request(app.getHttpServer()).get('/appointments/reports/annual?year=abc').expect(400);
    });

  it('GET /appointments/generated y /generated/speciality/:speciality generan horarios', async () => {
    professionalService.findAll.mockResolvedValue([]);
    professionalService.findBySpeciality.mockResolvedValue([]);
    repository.find.mockResolvedValue([]);
    await request(app.getHttpServer()).get('/appointments/generated').expect(200).expect([]);
    await request(app.getHttpServer()).get('/appointments/generated/speciality/General').expect(200).expect([]);
  });

  it('GET /appointments/first-available/:speciality encuentra el primer espacio', async () => {
    festivosService.esFestivo.mockReturnValue(true);
    await request(app.getHttpServer()).get('/appointments/first-available/General').expect(200).expect('');
  });

  it.each([
    ['/appointments/professional/12', 'find', { where: { professional: { codProf: 12 } }, relations: { patient: true, professional: true } }],
    ['/appointments/patient/13', 'find', { where: { patient: { codPatient: 13 } }, relations: { patient: { user: true }, professional: { user: true } } }],
    ['/appointments/status/SCHEDULED', 'findBy', { statusApp: StatusAppointment.SCHEDULED }],
    ['/appointments/professional/12/date/2026-10-02', 'find', { where: { professional: { codProf: 12 }, dateApp: '2026-10-02' }, relations: { patient: true, professional: true } }],
    ['/appointments/date/2026-10-02', 'findBy', { dateApp: '2026-10-02' }],
  ])('GET %s filtra en el repositorio', async (url, method, criteria) => {
    (repository[method as 'find' | 'findBy'] as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    await request(app.getHttpServer()).get(url).expect(200).expect([]);
    expect(repository[method as 'find' | 'findBy']).toHaveBeenCalledWith(criteria);
  });

  it('GET /appointments/:id consulta por identificador y rechaza ids no numéricos', async () => {
    repository.findOne.mockResolvedValue({ codApp: 7 });
    await request(app.getHttpServer()).get('/appointments/7').expect(200).expect({ codApp: 7 });
    await request(app.getHttpServer()).get('/appointments/no-numero').expect(400);
  });

  it('POST /appointments valida datos y crea la cita mediante el servicio real', async () => {
    const patient = { codPatient: 13 };
    const professional = { codProf: 12 };
    patientService.findByCodPatient.mockResolvedValue(patient);
    professionalService.findByCodProf.mockResolvedValue(professional);
    repository.findOneBy.mockResolvedValue(null);
    repository.create.mockImplementation((value) => value);
    repository.save.mockImplementation(async (value) => ({ codApp: 7, ...value }));
    const dto = { codProf: 12, codPatient: 13, dateApp: '2026-10-02', timeApp: '09:00', descApp: 'Control' };
    await request(app.getHttpServer()).post('/appointments').send(dto).expect(201);
    expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ patient, professional, statusApp: StatusAppointment.SCHEDULED }));
    await request(app.getHttpServer()).post('/appointments').send({}).expect(400);
  });

  it('PUT /appointments/:id y PUT /appointments/:id/status actualizan la cita', async () => {
    repository.findOneBy.mockResolvedValue({ codApp: 8, statusApp: StatusAppointment.SCHEDULED });
    repository.save.mockImplementation(async (value) => value);
    await request(app.getHttpServer()).put('/appointments/8').send({ descApp: 'Control' }).expect(200);
    await request(app.getHttpServer()).put('/appointments/8/status').send({ statusApp: StatusAppointment.COMPLETED }).expect(200);
    expect(repository.save).toHaveBeenLastCalledWith(expect.objectContaining({ statusApp: StatusAppointment.COMPLETED }));
  });

  it('POST /appointments/:id/cancellation cancela usando el usuario autenticado y DELETE cancela desde administración', async () => {
    const query = { update: vi.fn().mockReturnThis(), set: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), andWhere: vi.fn().mockReturnThis(), execute: vi.fn().mockResolvedValue({ affected: 1 }) };
    repository.createQueryBuilder.mockReturnValue(query);
    patientService.findByIdPatient.mockResolvedValue({ codPatient: 13 });
    await request(app.getHttpServer()).post('/appointments/8/cancellation').send({ reason: 'Viaje' }).expect(201);
    expect(query.set).toHaveBeenCalledWith({ statusApp: StatusAppointment.CANCELLED, cancellationReason: 'Viaje' });

    repository.findOneBy.mockResolvedValue({ codApp: 8, statusApp: StatusAppointment.SCHEDULED });
    repository.save.mockResolvedValue(undefined);
    await request(app.getHttpServer()).delete('/appointments/8').expect(200);
    expect(repository.save).toHaveBeenLastCalledWith(expect.objectContaining({ statusApp: StatusAppointment.CANCELLED }));
  });
});
