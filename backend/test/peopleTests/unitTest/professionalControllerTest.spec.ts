import { describe, expect, it, vi } from 'vitest';
import { NotFoundException } from "@nestjs/common";
import { ProfessionalController } from "../../../src/people/controllers/professional.controller.js";
import { SpecialityProfEnum } from "../../../src/people/enums/professional.enums.js";


const responseMock = () => ({ status: vi.fn(), location: vi.fn() });

//CONTROLLER DE PROFESSIONAL
describe('ProfessionalController', () => {
  const service = {
    findAll: vi.fn(), findByCedUser: vi.fn(), findBySpeciality: vi.fn(),
    register: vi.fn(), update: vi.fn(), deactivate: vi.fn(), findByCodProf: vi.fn(),
  };
  const controller = new ProfessionalController(service as never);

  it('devuelve profesionales cuando el servicio tiene registros', async () => {
    const professionals = [{ codProf: 1 }];
    const response = responseMock();
    service.findAll.mockResolvedValue(professionals);
    await expect(controller.findAll(response as never)).resolves.toBe(professionals);
    expect(response.status).not.toHaveBeenCalled();
  });
  it('devuelve una lista vacía y establece 204 cuando no hay profesionales', async () => {
    const response = responseMock();
    service.findAll.mockResolvedValue([]);
    await expect(controller.findAll(response as never)).resolves.toEqual([]);
    expect(response.status).toHaveBeenCalledWith(204);
  });
  it('encuentra un profesional por código de usuario', async () => {
    const professional = { codProf: 3 };
    service.findByCedUser.mockResolvedValue(professional);
    await expect(controller.findByCodUser(8)).resolves.toBe(professional);
    expect(service.findByCedUser).toHaveBeenCalledWith(8);
  });
  it('lanza NotFoundException cuando el usuario no tiene perfil profesional', async () => {
    service.findByCedUser.mockResolvedValue(undefined);
    await expect(controller.findByCodUser(404)).rejects.toBeInstanceOf(NotFoundException);
  });
  it('encuentra profesionales por especialidad', async () => {
    const professionals = [{ codProf: 3 }];
    const response = responseMock();
    service.findBySpeciality.mockResolvedValue(professionals);
    await expect(controller.findBySpeciality(SpecialityProfEnum.General, response as never)).resolves.toBe(professionals);
    expect(service.findBySpeciality).toHaveBeenCalledWith(SpecialityProfEnum.General);
    expect(response.status).not.toHaveBeenCalled();
  });
  it('establece 204 cuando no hay profesionales en la especialidad', async () => {
    const response = responseMock();
    service.findBySpeciality.mockResolvedValue([]);
    await expect(controller.findBySpeciality(SpecialityProfEnum.General, response as never)).resolves.toEqual([]);
    expect(response.status).toHaveBeenCalledWith(204);
  });
  it('registra un profesional y establece la cabecera de ubicación', async () => {
    const dto = { firstName: 'Luis' };
    const professional = { codProf: 5 };
    const response = responseMock();
    service.register.mockResolvedValue(professional);
    await expect(controller.register(dto as never, response as never)).resolves.toBe(professional);
    expect(service.register).toHaveBeenCalledWith(dto);
    expect(response.location).toHaveBeenCalledWith('/professionals/5');
  });
  it('actualiza un profesional', async () => {
    const dto = { phone: '123' };
    const professional = { codProf: 5 };
    service.update.mockResolvedValue(professional);
    await expect(controller.update(5, dto as never)).resolves.toBe(professional);
    expect(service.update).toHaveBeenCalledWith(5, dto);
  });
  it('desactiva un profesional', async () => {
    service.deactivate.mockResolvedValue(undefined);
    await expect(controller.deactivate(5)).resolves.toBeUndefined();
    expect(service.deactivate).toHaveBeenCalledWith(5);
  });
  it('encuentra un profesional por código', async () => {
    const professional = { codProf: 5 };
    service.findByCodProf.mockResolvedValue(professional);
    await expect(controller.findByCodigo(5)).resolves.toBe(professional);
    expect(service.findByCodProf).toHaveBeenCalledWith(5);
  });
  it('lanza NotFoundException cuando no existe el código del profesional', async () => {
    service.findByCodProf.mockResolvedValue(null);
    await expect(controller.findByCodigo(404)).rejects.toBeInstanceOf(NotFoundException);
  });
});
