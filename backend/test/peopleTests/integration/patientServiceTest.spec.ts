import { Test } from "@nestjs/testing";
import { PatientService } from "../../../src/people/services/patient.service.js";
import { Repository } from "typeorm";
import { Patient } from "../../../src/people/entities/patient.entity.js";
import { StatusUserEnum, User } from "../../../src/auth/entities/user.entity.js";
import { getRepositoryToken, TypeOrmModule } from "@nestjs/typeorm";
import { RoleUserEnum } from "../../../src/auth/enums/roleUser.enum.js";
import { CreatePatientDto } from "../../../src/people/dto/create-patient.dto.js";
import { UpdatePatientDto } from "../../../src/people/dto/update-patient.dto.js";

// seccion de pruebas
describe('Pruebas de Integracion - Servicio Pacientes', () =>{
    let service: PatientService;
    let patientRepo: Repository<Patient>;
    let userRepo: Repository<User>;

    //antes de todas las pruebas, establecemos la conexion a la bd

    beforeAll(async ()=>{
        const moduleRef = await Test.createTestingModule({
            imports:[
                TypeOrmModule.forRoot({
                    type: 'postgres',
                    host: 'localhost',
                    port: 5433,
                    username: 'piedrazul',
                    password: 'piedrazul_dev',
                    database: 'bd_test',
                    entities: [User, Patient],
                    synchronize: true,
                }),
                TypeOrmModule.forFeature([User, Patient]),
            ],
            providers: [PatientService],
        }).compile();

        service = moduleRef.get<PatientService>(PatientService);
        patientRepo = moduleRef.get<Repository<Patient>>(getRepositoryToken(Patient));
        userRepo = moduleRef.get<Repository<User>>(getRepositoryToken(User));
    });

    // antes de cada prueba limpiamos los datos
    beforeEach(async ()=>{
        await patientRepo.query('TRUNCATE TABLE "patients", "users" RESTART IDENTITY CASCADE;');
    })

    // despues de todas las pruebas, cerramos la conexion
    afterAll(async () => {
        await patientRepo.manager.dataSource.destroy();
    });

    // ahora si, las pruebas de integracion
    it('Registrar un paciente en la BD - Camino Feliz', async () =>{
        
        //preparamos los datos para la prueba

        const dataUsuario =  {
            "keycloakId":null,
            "cedUser": 1001,
            "nameUser": "Laura",
            "lastNameUser": "Gonzales",
            "statusUser":StatusUserEnum.ACTIVE,
            "roleUser":RoleUserEnum.PATIENT,
            "phoneUser":"3108469971",
            "genderUser":"Otro",
        };
        
        const usuarioGuardado = await userRepo.save(dataUsuario);

        const dto: CreatePatientDto = {
            "cedUser":1001,
            "dateBirthPatient":null,
        };

        //llamamos al servicio

        const pacienteGuardado = await service.register(dto);

        //verificamos la prueba

        expect(pacienteGuardado).toBeDefined();
        expect(pacienteGuardado.user.cedUser).toBe(1001);

        const enBaseDeDatos = await patientRepo.findOne({
            where: { codPatient: pacienteGuardado.codPatient },
            relations: { user: true },
        });
        expect(enBaseDeDatos).not.toBeNull();
        expect(enBaseDeDatos?.user.cedUser).toBe(1001);

    });

    it('No registra un paciente si no existe el usuario', async () => {
        await expect(service.register({ cedUser: 2001, dateBirthPatient: null }))
            .rejects.toThrow();
        expect(await patientRepo.count()).toBe(0);
    });

    it('Devuelve el paciente existente al registrarlo nuevamente', async () => {
        await userRepo.save({
            keycloakId: null, cedUser: 2002, nameUser: 'Ana', lastNameUser: 'Lopez',
            statusUser: StatusUserEnum.ACTIVE, roleUser: RoleUserEnum.PATIENT,
            phoneUser: '3001234567', genderUser: 'Femenino',
        });
        const first = await service.register({ cedUser: 2002, dateBirthPatient: null });
        const second = await service.register({ cedUser: 2002, dateBirthPatient: null });
        expect(second.codPatient).toBe(first.codPatient);
        expect(await patientRepo.count()).toBe(1);
    });

    it('Consulta pacientes por listado, cédula y código', async () => {
        await userRepo.save({
            keycloakId: null, cedUser: 2003, nameUser: 'Luis', lastNameUser: 'Diaz',
            statusUser: StatusUserEnum.ACTIVE, roleUser: RoleUserEnum.PATIENT,
            phoneUser: '3001234568', genderUser: 'Masculino',
        });
        const patient = await service.register({ cedUser: 2003, dateBirthPatient: null });

        expect((await service.findAll()).map(item => item.codPatient)).toContain(patient.codPatient);
        expect((await service.findByIdPatient(2003))?.codPatient).toBe(patient.codPatient);
        expect((await service.findByCodPatient(patient.codPatient))?.codPatient).toBe(patient.codPatient);
        expect(await service.findByIdPatient(9999)).toBeNull();
        expect(await service.findByCodPatient(9999)).toBeNull();
    });

    it('Actualiza los datos del paciente y conserva campos nulos', async () => {
        await userRepo.save({
            keycloakId: null, cedUser: 2004, nameUser: 'Mia', lastNameUser: 'Perez',
            statusUser: StatusUserEnum.ACTIVE, roleUser: RoleUserEnum.PATIENT,
            phoneUser: '3001234569', genderUser: 'Femenino',
        });
        await service.register({ cedUser: 2004, dateBirthPatient: null });

        const actualizarPatDto: UpdatePatientDto = {
            nameUser: 'Maria', phoneUser: 3112223344, dateBirthPatient: undefined,
        }

        const updated = await service.update(2004, actualizarPatDto);
        const user = await userRepo.findOneByOrFail({ cedUser: 2004 });
        expect(updated.dateBirthPatient).toBeNull();
        expect(user.nameUser).toBe('Maria');
        expect(user.phoneUser).toBe('3112223344');
        await expect(service.update(9999, { nameUser: 'Nadie' })).rejects.toThrow();
    });

    it('Desactiva al usuario del paciente y falla si no existe', async () => {
        await userRepo.save({
            keycloakId: null, cedUser: 2005, nameUser: 'Eva', lastNameUser: 'Ruiz',
            statusUser: StatusUserEnum.ACTIVE, roleUser: RoleUserEnum.PATIENT,
            phoneUser: '3001234570', genderUser: 'Femenino',
        });
        await service.register({ cedUser: 2005, dateBirthPatient: null });

        await service.deactivate(2005);
        expect((await userRepo.findOneByOrFail({ cedUser: 2005 })).statusUser)
            .toBe(StatusUserEnum.INACTIVE);
        await expect(service.deactivate(9999)).rejects.toThrow();
    });
});
