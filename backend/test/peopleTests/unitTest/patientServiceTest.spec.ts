import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { PatientService } from '../../../src/people/services/patient.service.js';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../../../src/auth/entities/user.entity.js';
import { Patient } from '../../../src/people/entities/patient.entity.js';
import { CreatePatientDto } from '../../../src/people/dto/create-patient.dto.js';
import { RoleUserEnum } from '../../../src/auth/enums/roleUser.enum.js';
import { UpdatePatientDto } from '../../../src/people/dto/update-patient.dto.js';
import { ConflictException, NotFoundException } from '@nestjs/common';

// declarar mocks para las dependencias

const patientsRepositoryMock = {
    findOne: vi.fn(),
    save: vi.fn(),
    find: vi.fn(),
    findOneBy: vi.fn(),
    create: vi.fn(),

}

const usersRepositoryMock = {
    findOneBy: vi.fn(),
    save: vi.fn(),
};


// test como tal

describe('Servicios de Paciente - Pruebas', ()=> {
    // instanciamos el servicio a probar
    let service : PatientService;

    // before each, sirve para limpiar los datos antes de cada test
    beforeEach(async () => {
        vi.clearAllMocks();

        const moduleRef = await Test.createTestingModule({
            providers: [
                PatientService,
                {
                provide: getRepositoryToken(Patient),
                useValue: patientsRepositoryMock,
                },
                {
                provide: getRepositoryToken(User),
                useValue: usersRepositoryMock,
                },
            ]
        })
        .overrideProvider(getRepositoryToken(Patient))
        .useValue(patientsRepositoryMock)
        .overrideProvider(getRepositoryToken(User))
        .useValue(usersRepositoryMock)
        .compile();

        // obtenemos la instancia del service que moduleRef creo arriba con las dependencias mockeadas
        service = moduleRef.get<PatientService>(PatientService);
    });

    // *** Aqui vienen las pruebas como tal ***
    // Caminos felices :D
    it('registar un paciente en el sistema', async ()=>{
        // definimos los objetos que vamos a usar (solo los campos necesarios)
        const dtoCrearPaciente = {"cedUser":2000, "dateBirthPatient":null} as CreatePatientDto
        const ususarioEncontrado = {"codUser":1000} as User
        const pacienteGuardado = { "codPatient": 1, "user":ususarioEncontrado, "dateBirthPatient":dtoCrearPaciente.dateBirthPatient} as Patient

        // definimos que van a devolver los mocks
        usersRepositoryMock.findOneBy.mockResolvedValue(ususarioEncontrado);
        patientsRepositoryMock.findOne.mockResolvedValue(null);
        patientsRepositoryMock.create.mockReturnValue(pacienteGuardado); // usamos returnValue porque create no es async
        patientsRepositoryMock.save.mockResolvedValue(pacienteGuardado);

        // llamamos al servicio 
        const paciente = await service.register(dtoCrearPaciente);

        // hacemos la verificacion (aqui esta el test)
        expect(paciente).toEqual(pacienteGuardado)
        //verificamos que internamente si se hayan modificado los datos que debian modificarse
        expect(ususarioEncontrado.roleUser).toBe(RoleUserEnum.PATIENT)
    });

    it('Encontrar paciente por id', async ()=>{
        // definir los valores que vamos a usar
        const pacienteEncontrado = {"codPatient":1} as Patient;

        //definir lo que van a devolver los mocks
        patientsRepositoryMock.findOne.mockResolvedValue(pacienteEncontrado);

        //llamamos al servicio
        const paciente = await service.findByIdPatient(1);

        //verificamos la prueba
        expect(paciente).toEqual(pacienteEncontrado);
        // verificamos ademas los argumentos de la llamada
        expect(patientsRepositoryMock.findOne).toHaveBeenCalledTimes(1);
        expect(patientsRepositoryMock.findOne).toHaveBeenCalledWith({
            where: {
                user: {
                    cedUser: 1,
                },
            },
            relations: { user: true },
        });
    });

    it('Actualizar la info de un paciente', async ()=>{
        // defininir los valores que vamos a usar
        const usuario = {"phoneUser":"31500000"} as User;
        const pacienteEncontrado = {"user":usuario } as Patient;
        const actualizarPatDTO = {"phoneUser":3100001112} as UpdatePatientDto
        //definir lo que van a devolver los mocks
        patientsRepositoryMock.findOne.mockResolvedValue(pacienteEncontrado);
        patientsRepositoryMock.save.mockImplementation(async (patient) => patient);
        usersRepositoryMock.save.mockReturnValue(usuario);
        //llamamos al servicio

        const resultado = await service.update(12345, actualizarPatDTO);

        // 4. Verificamos la prueba y los argumentos de la llamada
        expect(patientsRepositoryMock.findOne).toHaveBeenCalledWith({
            where: { user: { cedUser:12345 } },
            relations: { user: true },
        });
        expect(patientsRepositoryMock.save).toHaveBeenCalledTimes(1);
        expect(patientsRepositoryMock.save).toHaveBeenCalledWith({
            user: {
                phoneUser:'3100001112', // Verificamos que se convirtió a string y entró a user
            },
            
        });

        // También podemos verificar el retorno
        expect(resultado.user.phoneUser).toBe('3100001112');
    });

    it('no registra un paciente si el usuario no existe', async () => {
        usersRepositoryMock.findOneBy.mockResolvedValue(null);
        const dto = { cedUser: 2000, dateBirthPatient: null } as CreatePatientDto;

        await expect(service.register(dto)).rejects.toBeInstanceOf(ConflictException);
        expect(patientsRepositoryMock.findOne).not.toHaveBeenCalled();
        expect(patientsRepositoryMock.save).not.toHaveBeenCalled();
    });

    it('no actualiza un paciente que no existe', async () => {
        patientsRepositoryMock.findOne.mockResolvedValue(null);

        await expect(service.update(12345, {} as UpdatePatientDto)).rejects.toBeInstanceOf(NotFoundException);
        expect(patientsRepositoryMock.save).not.toHaveBeenCalled();
    });

    it('no desactiva un paciente que no existe', async () => {
        patientsRepositoryMock.findOne.mockResolvedValue(null);

        await expect(service.deactivate(12345)).rejects.toBeInstanceOf(NotFoundException);
        expect(patientsRepositoryMock.save).not.toHaveBeenCalled();
    });

})
