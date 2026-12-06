import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
//import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module.js';
import { RoleUserEnum } from '../src/auth/enums/roleUser.enum.js';
import { SpecialityProfEnum, TypeProfEnum } from '../src/people/enums/professional.enums.js';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { User, StatusUserEnum } from '../src/auth/entities/user.entity.js';

describe('API E2E (auth, people y appointments)', () => {

    // Admin sembrado en el realm de Keycloak (docker/keycloak/import) y en el script SQL
  const ADMIN_CEDULA = 101010;
  const ADMIN_KEYCLOAK_ID = '5480d75f-820f-4cd4-971f-af549e6b71a6';
  let app: INestApplication;

  beforeAll(async () => {
    // Usa la misma base de datos de pruebas configurada en las pruebas de integración.
    process.env.DB_HOST ??= 'localhost';
    process.env.DB_PORT ??= '5433';
    process.env.DB_USERNAME ??= 'piedrazul';
    process.env.DB_PASSWORD ??= 'piedrazul_dev';
    process.env.DB_NAME = 'bd_test';

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.enableCors();
    await app.init();
      // bd_test arranca vacía: se replica el admin del script SQL para que el login funcione
      const userRepo = app.get<Repository<User>>(getRepositoryToken(User));
      if (!(await userRepo.existsBy({ cedUser: ADMIN_CEDULA }))) {
          await userRepo.save(
              userRepo.create({
                  keycloakId: ADMIN_KEYCLOAK_ID,
                  cedUser: ADMIN_CEDULA,
                  nameUser: 'Libardo',
                  lastNameUser: 'Pantoja',
                  statusUser: StatusUserEnum.ACTIVE,
                  roleUser: RoleUserEnum.ADMIN,
                  phoneUser: '3001234567',
                  genderUser: 'M',
              }),
          );
      }
  });

  afterAll(async () => {
    await app?.close();
  });

  it('registra y autentica usuarios, crea perfiles y agenda una cita', async () => {
    const suffix = `${Date.now() % 100000}${Math.floor(Math.random() * 90) + 10}`;
    //const adminCedula = Number(`7${suffix}`);
    const patientCedula = Number(`8${suffix}`);
    const professionalCedula = Number(`9${suffix}`);
    const password = 'E2eTest!2026';

      const register = async (
          cedUser: number,
          roleUser: RoleUserEnum,
          token?: string,
          expectedStatus = 201,
      ) => {
          let req = request(app.getHttpServer()).post('/auth/register');
          if (token) req = req.set('Authorization', `Bearer ${token}`);
          const response = await req
              .send({
                  cedUser,
                  passwordUser: password,
                  nameUser: `E2E${roleUser}`,
                  lastNameUser: 'Test',
                  roleUser,
                  phoneUser: '3001234567',
                  genderUser: 'Otro',
              })
              .expect(expectedStatus);
          if (expectedStatus === 201) {
              expect(response.body.data.cedUser).toBe(cedUser);
          }
      };

      const login = async (cedUser: number, pwd = password): Promise<string> => {
          const response = await request(app.getHttpServer())
              .post('/auth/login')
              .send({ cedUser, password: pwd })
            .expect(201);
          expect(response.body.accessToken ?? response.body.token).toBeTruthy();
          return response.body.accessToken ?? response.body.token;
      };

      const adminPassword = process.env.E2E_ADMIN_PASSWORD;
      if (!adminPassword) throw new Error('Falta la variable de entorno E2E_ADMIN_PASSWORD');

      // 1. Registro público: un paciente puede registrarse sin token
      await register(patientCedula, RoleUserEnum.PATIENT);

      // 2. Regla de seguridad: sin token no se puede registrar un profesional
      await register(professionalCedula, RoleUserEnum.PROFESSIONAL, undefined, 401);

      // 3. El admin inicia sesión y registra al profesional con su token
      const adminToken = await login(ADMIN_CEDULA, adminPassword);
      await register(professionalCedula, RoleUserEnum.PROFESSIONAL, adminToken);

      const patientToken = await login(patientCedula);

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.cedUser).toBe(ADMIN_CEDULA);
        expect(body.role).toBe(RoleUserEnum.ADMIN);
      });

    const patientResponse = await request(app.getHttpServer())
      .post('/patients')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ cedUser: patientCedula, dateBirthPatient: '1995-04-12' })
      .expect(201);
    const codPatient = patientResponse.body.codPatient as number;
    expect(codPatient).toBeTruthy();

    const professionalResponse = await request(app.getHttpServer())
      .post('/professionals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        cedUser: professionalCedula,
        typeProf: TypeProfEnum.Doctor,
        specialityProf: SpecialityProfEnum.General,
        arrivalTime: '08:00',
        departureTime: '16:00',
        attentionInterval: 30,
      })
      .expect(201);
    const codProf = professionalResponse.body.codProf as number;
    expect(codProf).toBeTruthy();

    await request(app.getHttpServer())
      .get(`/patients/${patientCedula}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(200)
      .expect(({ body }) => expect(body.codPatient).toBe(codPatient));
    await request(app.getHttpServer())
      .get(`/professionals/${codProf}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)
      .expect(({ body }) => expect(body.codProf).toBe(codProf));

    const appointmentResponse = await request(app.getHttpServer())
      .post('/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        codProf,
        codPatient,
        dateApp: '2099-06-15',
        timeApp: '10:00',
        descApp: 'E2E appointment flow',
      })
      .expect(201);
    const codApp = appointmentResponse.body.data?.codApp;
    expect(codApp).toBeTruthy();

    await request(app.getHttpServer())
      .get(`/appointments/${codApp}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.codApp).toBe(codApp);
        expect(body.patient.codPatient).toBe(codPatient);
        expect(body.professional.codProf).toBe(codProf);
      });
  }, 120_000);
});
