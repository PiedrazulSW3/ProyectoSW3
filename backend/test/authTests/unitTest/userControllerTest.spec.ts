import { describe, expect, it, vi } from 'vitest';
import { UserController } from '../../../src/auth/controllers/user.controller.js';
import { RoleUserEnum } from '../../../src/auth/enums/roleUser.enum.js';


const responseMock = () => ({ status: vi.fn(), location: vi.fn() });

// CONTROLLER DE AUTH
describe('UserController (auth)', () => {
  const service = {
    login: vi.fn(), register: vi.fn(), findByRole: vi.fn(), findByCedula: vi.fn(),
    findByCodigoUser: vi.fn(), update: vi.fn(), deactivate: vi.fn(),
  };
  const controller = new UserController(service as never);

  it('inicio de sesión', () => {
    const dto = { username: 'ana' };
    controller.login(dto as never);
    expect(service.login).toHaveBeenCalledWith(dto);
  });
  it('registro de un usuario', () => {
    const dto = { username: 'ana' };
    const actor = null;
    controller.register(dto as never, actor);
    expect(service.register).toHaveBeenCalledWith(dto, actor);
  });
  it('Encuentra usuarios por rol', () => {
    controller.findByRole(RoleUserEnum.PATIENT);
    expect(service.findByRole).toHaveBeenCalledWith(RoleUserEnum.PATIENT);
  });
  it('Encuentra usuarios por Id', () => {
    controller.findByCedula(101);
    expect(service.findByCedula).toHaveBeenCalledWith(101);
  });
  it('Encuentra usuarios por código', () => {
    controller.findByCodigo(21);
    expect(service.findByCodigoUser).toHaveBeenCalledWith(21);
  });
  it('Actualiza un usuario', () => {
    const dto = { phone: '123' };
    const actor = { cedUser: 21, roles: [RoleUserEnum.PATIENT] };
    controller.update(21, dto as never, actor as never);
    expect(service.update).toHaveBeenCalledWith(21, dto, actor);
  });
  it('Desactiva un usuario', () => {
    controller.deactivate(21);
    expect(service.deactivate).toHaveBeenCalledWith(21);
  });
});
