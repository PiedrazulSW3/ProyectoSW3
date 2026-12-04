import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { RoleUserEnum } from "../../../src/auth/enums/roleUser.enum.js";
import { PatientController } from "../../../src/people/controllers/patient.controller.js";

const responseMock = () => ({ status: vi.fn(), location: vi.fn() });


describe('PatientController', () => {
  const service = {
    findAll: vi.fn(), findByIdPatient: vi.fn(), register: vi.fn(),
    update: vi.fn(), deactivate: vi.fn(), findByCodPatient: vi.fn(),
  };
  const controller = new PatientController(service as never);

  it('devuelve pacientes cuando el servicio tiene registros', async () => {
    const patients = [{ codPatient: 1 }];
    const response = responseMock();
    service.findAll.mockResolvedValue(patients);
    await expect(controller.findAll(response as never)).resolves.toBe(patients);
    expect(response.status).not.toHaveBeenCalled();
  });
  it('devuelve una lista vacía y establece 204 cuando no hay pacientes', async () => {
    const response = responseMock();
    service.findAll.mockResolvedValue([]);
    await expect(controller.findAll(response as never)).resolves.toEqual([]);
    expect(response.status).toHaveBeenCalledWith(204);
  });
  it('encuentra un paciente por id', async () => {
    const patient = { codPatient: 1 };
    service.findByIdPatient.mockResolvedValue(patient);
    await expect(controller.findById(1, { cedUser: 1, roles: [RoleUserEnum.PATIENT] } as never)).resolves.toBe(patient);
    expect(service.findByIdPatient).toHaveBeenCalledWith(1);
  });
  it('lanza NotFoundException cuando no existe el id del paciente', async () => {
    service.findByIdPatient.mockResolvedValue(undefined);
    await expect(controller.findById(404, { cedUser: 404, roles: [RoleUserEnum.PATIENT] } as never)).rejects.toBeInstanceOf(NotFoundException);
  });
  it('registra un paciente y establece la cabecera de ubicación', async () => {
    const dto = { firstName: 'Ana', cedUser: 101 };
    const patient = { codPatient: 23 };
    const response = responseMock();
    service.register.mockResolvedValue(patient);
    await expect(controller.register(dto as never, { cedUser: 101, roles: [RoleUserEnum.PATIENT] } as never, response as never)).resolves.toBe(patient);
    expect(service.register).toHaveBeenCalledWith(dto);
    expect(response.location).toHaveBeenCalledWith('/patients/23');
  });
  it('actualiza un paciente', async () => {
    const dto = { phone: '123' };
    const patient = { codPatient: 1 };
    service.update.mockResolvedValue(patient);
    await expect(controller.update(1, dto as never, { cedUser: 1, roles: [RoleUserEnum.PATIENT] } as never)).resolves.toBe(patient);
    expect(service.update).toHaveBeenCalledWith(1, dto);
  });
  it('desactiva un paciente', async () => {
    service.deactivate.mockResolvedValue(undefined);
    await expect(controller.delete(1, { cedUser: 1, roles: [RoleUserEnum.PATIENT] } as never)).resolves.toBeUndefined();
    expect(service.deactivate).toHaveBeenCalledWith(1);
  });
  it('encuentra un paciente por código', async () => {
    const patient = { codPatient: 1, user: { cedUser: 1 } };
    service.findByCodPatient.mockResolvedValue(patient);
    await expect(controller.findByCod(1, { cedUser: 1, roles: [RoleUserEnum.PATIENT] } as never)).resolves.toBe(patient);
    expect(service.findByCodPatient).toHaveBeenCalledWith(1);
  });
  it('lanza NotFoundException cuando no existe el código del paciente', async () => {
    service.findByCodPatient.mockResolvedValue(null);
    await expect(controller.findByCod(404, { cedUser: 404, roles: [RoleUserEnum.PATIENT] } as never)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rechaza que un paciente consulte el registro de otra persona', async () => {
    await expect(controller.findById(2, { cedUser: 1, roles: [RoleUserEnum.PATIENT] } as never)).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.findByIdPatient).not.toHaveBeenCalledWith(2);
  });
  it('permite al personal consultar cualquier paciente', async () => {
    const patient = { codPatient: 2 };
    service.findByIdPatient.mockResolvedValue(patient);
    await expect(controller.findById(2, { cedUser: 1, roles: [RoleUserEnum.SCHEDULER] } as never)).resolves.toBe(patient);
  });
  it('rechaza que un paciente cree un registro para otra cédula', async () => {
    const dto = { cedUser: 2 };
    await expect(controller.register(dto as never, { cedUser: 1, roles: [RoleUserEnum.PATIENT] } as never, responseMock() as never)).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.register).not.toHaveBeenCalledWith(dto);
  });
  it('rechaza que un paciente actualice el registro de otra persona', async () => {
    await expect(controller.update(2, {} as never, { cedUser: 1, roles: [RoleUserEnum.PATIENT] } as never)).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.update).not.toHaveBeenCalledWith(2, {});
  });
  it('impide que un paciente consulte por código el registro de otra persona', async () => {
    service.findByCodPatient.mockResolvedValue({ codPatient: 8, user: { cedUser: 2 } });
    await expect(controller.findByCod(8, { cedUser: 1, roles: [RoleUserEnum.PATIENT] } as never)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
