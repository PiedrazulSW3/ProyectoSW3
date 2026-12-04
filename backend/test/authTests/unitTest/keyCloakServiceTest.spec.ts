import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KeycloakService } from '../../../src/auth/services/keycloak.service.js';

const configuracion = {
  KEYCLOAK_URL: 'https://keycloak.test',
  KEYCLOAK_REALM: 'pruebas',
  KEYCLOAK_CLIENT_ID: 'backend',
  KEYCLOAK_CLIENT_SECRET: 'secreto',
};

const crearRespuesta = (opciones: {
  status?: number;
  ok?: boolean;
  body?: unknown;
  location?: string | null;
} = {}): Response => {
  const status = opciones.status ?? 200;
  return {
    ok: opciones.ok ?? (status >= 200 && status < 300),
    status,
    json: vi.fn().mockResolvedValue(opciones.body ?? {}),
    headers: { get: vi.fn().mockReturnValue(opciones.location ?? null) },
  } as unknown as Response;
};

describe('KeycloakService', () => {
  let servicio: KeycloakService;
  let fetchSimulado: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    const config = {
      getOrThrow: vi.fn((clave: string) => {
        const valor = configuracion[clave as keyof typeof configuracion];
        if (!valor) throw new Error(`Falta ${clave}`);
        return valor;
      }),
    } as unknown as ConfigService;
    servicio = new KeycloakService(config);
    fetchSimulado = vi.fn();
    vi.stubGlobal('fetch', fetchSimulado);
  });

  it('lanza un error al faltar una variable de configuración', () => {
    const config = { getOrThrow: vi.fn(() => { throw new Error('Falta configuración'); }) } as unknown as ConfigService;
    expect(() => new KeycloakService(config)).toThrow('Falta configuración');
  });

  it('inicia sesión y devuelve los tokens recibidos', async () => {
    const tokens = { access_token: 'token-usuario', expires_in: 300 };
    fetchSimulado.mockResolvedValue(crearRespuesta({ body: tokens }));

    await expect(servicio.login('123', 'clave')).resolves.toEqual(tokens);
    const [url, solicitud] = fetchSimulado.mock.calls[0];
    expect(url).toBe('https://keycloak.test/realms/pruebas/protocol/openid-connect/token');
    expect(solicitud.body.toString()).toContain('grant_type=password');
    expect(solicitud.body.toString()).toContain('username=123');
    expect(solicitud.body.toString()).toContain('password=clave');
  });

  it('rechaza el inicio de sesión con credenciales incorrectas', async () => {
    fetchSimulado.mockResolvedValue(crearRespuesta({ status: 401, body: { error: 'invalid_grant' } }));
    await expect(servicio.login('123', 'mala')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('informa cuando Keycloak no está disponible durante el inicio de sesión', async () => {
    fetchSimulado.mockRejectedValue(new Error('sin conexión'));
    await expect(servicio.login('123', 'clave')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('crea un usuario, le asigna el rol y devuelve su identificador', async () => {
    fetchSimulado
      .mockResolvedValueOnce(crearRespuesta({ body: { access_token: 'token-admin' } }))
      .mockResolvedValueOnce(crearRespuesta({ status: 201, location: 'https://keycloak.test/users/usuario-1' }))
      .mockResolvedValueOnce(crearRespuesta({ body: { id: 'rol-1', name: 'user' } }))
      .mockResolvedValueOnce(crearRespuesta({ status: 204 }));

    await expect(servicio.createUser({ username: '123', firstName: 'Ana', lastName: 'Pérez', password: 'clave', role: 'user' })).resolves.toBe('usuario-1');
    expect(fetchSimulado).toHaveBeenCalledTimes(4);
    expect(fetchSimulado.mock.calls[1][1].method).toBe('POST');
    expect(fetchSimulado.mock.calls[3][1].body).toContain('"name":"user"');
  });

  it('rechaza la creación de un usuario duplicado', async () => {
    fetchSimulado
      .mockResolvedValueOnce(crearRespuesta({ body: { access_token: 'token-admin' } }))
      .mockResolvedValueOnce(crearRespuesta({ status: 409 }));
    await expect(servicio.createUser({ username: '123', firstName: 'Ana', lastName: 'Pérez', password: 'clave', role: 'user' })).rejects.toBeInstanceOf(ConflictException);
  });

  it('devuelve una solicitud inválida cuando Keycloak rechaza los datos del usuario', async () => {
    fetchSimulado
      .mockResolvedValueOnce(crearRespuesta({ body: { access_token: 'token-admin' } }))
      .mockResolvedValueOnce(crearRespuesta({ status: 400, body: { errorMessage: 'Nombre inválido' } }));
    await expect(servicio.createUser({ username: '123', firstName: '', lastName: 'Pérez', password: 'clave', role: 'user' })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('elimina el usuario si no se puede asignar el rol', async () => {
    fetchSimulado
      .mockResolvedValueOnce(crearRespuesta({ body: { access_token: 'token-admin' } }))
      .mockResolvedValueOnce(crearRespuesta({ status: 201, location: 'https://keycloak.test/users/usuario-1' }))
      .mockResolvedValueOnce(crearRespuesta({ status: 404, ok: false }))
      .mockResolvedValueOnce(crearRespuesta({body: { access_token: 'token-admin' }}))
      .mockResolvedValueOnce(crearRespuesta({ status: 204 }));
    await expect(servicio.createUser({ username: '123', firstName: 'Ana', lastName: 'Pérez', password: 'clave', role: 'inexistente' })).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(fetchSimulado.mock.calls[4][0]).toContain('/users/usuario-1');
    expect(fetchSimulado.mock.calls[4][1].method).toBe('DELETE');
  });

  it('elimina un usuario usando el token de administración', async () => {
    fetchSimulado
      .mockResolvedValueOnce(crearRespuesta({ body: { access_token: 'token-admin' } }))
      .mockResolvedValueOnce(crearRespuesta({ status: 204 }));
    await expect(servicio.deleteUser('usuario-1')).resolves.toBeUndefined();
    expect(fetchSimulado.mock.calls[1][0]).toBe('https://keycloak.test/admin/realms/pruebas/users/usuario-1');
    expect(fetchSimulado.mock.calls[1][1].headers.Authorization).toBe('Bearer token-admin');
  });

  it('cambia la contraseña del usuario', async () => {
    fetchSimulado
      .mockResolvedValueOnce(crearRespuesta({ body: { access_token: 'token-admin' } }))
      .mockResolvedValueOnce(crearRespuesta({ status: 204 }));
    await expect(servicio.resetPassword('usuario-1', 'nueva')).resolves.toBeUndefined();
    expect(fetchSimulado.mock.calls[1][1].method).toBe('PUT');
    expect(JSON.parse(fetchSimulado.mock.calls[1][1].body)).toEqual({ type: 'password', value: 'nueva', temporary: false });
  });

  it('informa cuando la contraseña nueva no es válida', async () => {
    fetchSimulado
      .mockResolvedValueOnce(crearRespuesta({ body: { access_token: 'token-admin' } }))
      .mockResolvedValueOnce(crearRespuesta({ status: 400, body: { errorMessage: 'Contraseña muy corta' } }));
    await expect(servicio.resetPassword('usuario-1', 'x')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('actualiza el estado conservando los demás datos del usuario', async () => {
    const usuario = { id: 'usuario-1', username: '123', attributes: { area: 'ventas' }, enabled: true };
    fetchSimulado
      .mockResolvedValueOnce(crearRespuesta({ body: { access_token: 'token-admin' } }))
      .mockResolvedValueOnce(crearRespuesta({ body: usuario }))
      .mockResolvedValueOnce(crearRespuesta({ status: 204 }));
    await expect(servicio.setEnabled('usuario-1', false)).resolves.toBeUndefined();
    expect(fetchSimulado.mock.calls[2][1].method).toBe('PUT');
    expect(JSON.parse(fetchSimulado.mock.calls[2][1].body)).toEqual({ ...usuario, enabled: false });
  });

  it('falla si no puede consultar al usuario antes de cambiar su estado', async () => {
    fetchSimulado
      .mockResolvedValueOnce(crearRespuesta({ body: { access_token: 'token-admin' } }))
      .mockResolvedValueOnce(crearRespuesta({ status: 404, ok: false }));
    await expect(servicio.setEnabled('usuario-1', false)).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(fetchSimulado).toHaveBeenCalledTimes(2);
  });
});
