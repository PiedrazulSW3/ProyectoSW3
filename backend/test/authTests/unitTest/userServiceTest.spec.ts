import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictException, ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { UserService } from '../../../src/auth/services/user.service.js';
import { StatusUserEnum, User } from '../../../src/auth/entities/user.entity.js';
import { RoleUserEnum } from '../../../src/auth/enums/roleUser.enum.js';


const repositorio = {
  existsBy: vi.fn(), findOneBy: vi.fn(), findBy: vi.fn(), create: vi.fn(), save: vi.fn(),
};
const keycloak = {
  createUser: vi.fn(), deleteUser: vi.fn(), login: vi.fn(), resetPassword: vi.fn(), setEnabled: vi.fn(),
};

describe('Pruebas unitarias del servicio de usuarios', () => {
  let servicio: UserService;
  beforeEach(() => {
    vi.clearAllMocks();
    servicio = new UserService(repositorio as never, keycloak as never);
  });

  it('registra el usuario en Keycloak y en la base de datos', async () => {
    const dto = { cedUser: 123, passwordUser: 'clave', nameUser: 'Ana', lastNameUser: 'Pérez', roleUser: RoleUserEnum.PATIENT, phoneUser: '300', genderUser: 'F' };
    const usuario = { ...dto, keycloakId: 'kc-1', statusUser: StatusUserEnum.ACTIVE };
    repositorio.existsBy.mockResolvedValue(false);
    keycloak.createUser.mockResolvedValue('kc-1');
    repositorio.create.mockReturnValue(usuario);
    repositorio.save.mockResolvedValue(usuario);
    const respuesta = await servicio.register(dto as never, null);
    expect(keycloak.createUser).toHaveBeenCalledWith({ username: '123', firstName: 'Ana', lastName: 'Pérez', password: 'clave', role: RoleUserEnum.PATIENT });
    expect(repositorio.create).toHaveBeenCalledWith(expect.not.objectContaining({ passwordUser: 'clave' }));
    expect(respuesta.data).toEqual(usuario);
  });

  it('rechaza registrar una cédula existente', async () => {
    repositorio.existsBy.mockResolvedValue(true);
    //await expect(servicio.register({ cedUser: 123 } as never, null)).rejects.toBeInstanceOf(ConflictException);
    await expect(servicio.register({ cedUser: 123, roleUser: RoleUserEnum.PATIENT } as never, null)).rejects.toBeInstanceOf(ConflictException);
    expect(keycloak.createUser).not.toHaveBeenCalled();
  });

  it('elimina la cuenta de Keycloak si falla el guardado local', async () => {
    repositorio.existsBy.mockResolvedValue(false);
    keycloak.createUser.mockResolvedValue('kc-1');
    keycloak.deleteUser.mockResolvedValue(undefined);
    repositorio.create.mockReturnValue({});
    repositorio.save.mockRejectedValue(new Error('fallo de base de datos'));
    //await expect(servicio.register({ cedUser: 123 } as never, null)).rejects.toThrow('fallo de base de datos');
    await expect(servicio.register({ cedUser: 123, roleUser: RoleUserEnum.PATIENT } as never, null)).rejects.toThrow('fallo de base de datos');
    expect(keycloak.deleteUser).toHaveBeenCalledWith('kc-1');
  });

  it('inicia sesión y devuelve los datos del usuario', async () => {
    const usuario = { cedUser: 123, codUser: 7, nameUser: 'Ana', roleUser: RoleUserEnum.PATIENT, statusUser: StatusUserEnum.ACTIVE } as User;
    keycloak.login.mockResolvedValue({ access_token: 'token' }); repositorio.findOneBy.mockResolvedValue(usuario);
    const respuesta = await servicio.login({ cedUser: 123, password: 'clave' } as never);
    expect(respuesta.token).toBe('token');
    expect(respuesta.codUser).toBe(7);
  });

  it('rechaza el inicio de sesión si el usuario no existe o está inactivo', async () => {
    keycloak.login.mockResolvedValue({ access_token: 'token' }); repositorio.findOneBy.mockResolvedValue(null);
    await expect(servicio.login({ cedUser: 123, password: 'x' } as never)).rejects.toBeInstanceOf(UnauthorizedException);
    repositorio.findOneBy.mockResolvedValue({ statusUser: StatusUserEnum.INACTIVE });
    await expect(servicio.login({ cedUser: 123, password: 'x' } as never)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('consulta usuarios por rol, cédula y código', async () => {
    repositorio.findBy.mockResolvedValue([]); repositorio.findOneBy.mockResolvedValue(null); repositorio.existsBy.mockResolvedValue(true);
    await servicio.findByRole(RoleUserEnum.PATIENT); await servicio.findByCedula(123); await servicio.findByCodigoUser(7);
    await expect(servicio.existsByCedula(123)).resolves.toBe(true);
    expect(repositorio.findBy).toHaveBeenCalledWith({ roleUser: RoleUserEnum.PATIENT });
    expect(repositorio.findOneBy).toHaveBeenNthCalledWith(1, { cedUser: 123 });
    expect(repositorio.findOneBy).toHaveBeenNthCalledWith(2, { codUser: 7 });
  });

  it('actualiza el perfil y sincroniza contraseña y estado', async () => {
    const usuario = { codUser: 7, keycloakId: 'kc-1', nameUser: 'Ana', statusUser: StatusUserEnum.ACTIVE } as User;
    repositorio.findOneBy.mockResolvedValue(usuario); repositorio.save.mockImplementation(async (u) => u);
    const actor = { keycloakId: 'kc-1', roles: [RoleUserEnum.ADMIN] };
    await servicio.update(7, { nameUser: 'Laura', passwordUser: 'nueva', statusUser: StatusUserEnum.INACTIVE } as never, actor as never);
    expect(keycloak.resetPassword).toHaveBeenCalledWith('kc-1', 'nueva');
    expect(keycloak.setEnabled).toHaveBeenCalledWith('kc-1', false);
    expect(usuario.nameUser).toBe('Laura');
  });

  it('impide modificar otro perfil o cambiar el estado sin ser administrador', async () => {
    repositorio.findOneBy.mockResolvedValue({ keycloakId: 'otro' });
    await expect(servicio.update(7, {} as never, { keycloakId: 'yo', roles: [] } as never)).rejects.toBeInstanceOf(ForbiddenException);
    repositorio.findOneBy.mockResolvedValue({ keycloakId: 'yo' });
    await expect(servicio.update(7, { statusUser: StatusUserEnum.INACTIVE } as never, { keycloakId: 'yo', roles: [] } as never)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('desactiva la cuenta y sincroniza el cambio con Keycloak', async () => {
    const usuario = { keycloakId: 'kc-1', statusUser: StatusUserEnum.ACTIVE } as User;
    repositorio.findOneBy.mockResolvedValue(usuario); repositorio.save.mockResolvedValue(usuario);
    await servicio.deactivate(7);
    expect(keycloak.setEnabled).toHaveBeenCalledWith('kc-1', false);
    expect(usuario.statusUser).toBe(StatusUserEnum.INACTIVE);
  });

  it('lanza un error si se intenta actualizar o desactivar un usuario inexistente', async () => {
    repositorio.findOneBy.mockResolvedValue(null);
    await expect(servicio.update(7, {} as never, { roles: [RoleUserEnum.ADMIN] } as never)).rejects.toBeInstanceOf(NotFoundException);
    await expect(servicio.deactivate(7)).rejects.toBeInstanceOf(NotFoundException);
  });
});
