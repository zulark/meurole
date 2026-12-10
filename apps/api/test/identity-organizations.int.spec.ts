import { createTestApp, type TestApp, type TestUser } from './support/test-app.js';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await createTestApp();
});

afterAll(async () => {
  await testApp?.close();
});

async function request(
  user: TestUser,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  payload?: object,
) {
  return testApp.app.inject({ method, url, headers: user.authorization, payload });
}

async function createOrganization(owner: TestUser, name = 'Produtora Teste') {
  const response = await request(owner, 'POST', '/v1/organizations', {
    name,
    document: '12.ABC.345/01DE-35',
  });
  expect(response.statusCode).toBe(201);
  return response.json() as { id: string; slug: string; role: string };
}

async function addMember(owner: TestUser, organizationId: string, member: TestUser, role: string) {
  const invite = await request(owner, 'POST', `/v1/organizations/${organizationId}/invites`, {
    email: member.email,
    role,
  });
  expect(invite.statusCode).toBe(201);
  const accepted = await request(member, 'POST', '/v1/invites/accept', {
    token: invite.json().token,
  });
  expect(accepted.statusCode).toBe(201);
}

describe('perfil', () => {
  it('GET /v1/me sem perfil preenchido', async () => {
    const user = await testApp.createUser('usuario', { acceptedLegal: false });
    const response = await request(user, 'GET', '/v1/me');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      id: user.id,
      email: user.email,
      profile: null,
      legal: {
        termsOfUseVersion: null,
        privacyPolicyVersion: null,
        marketing: false,
        acceptanceRequired: true,
      },
    });
  });

  it('PUT /v1/me/profile grava o CPF criptografado e devolve mascarado', async () => {
    const user = await testApp.createUser();
    const response = await request(user, 'PUT', '/v1/me/profile', {
      fullName: 'Maria da Silva',
      cpf: '529.982.247-25',
      phone: '+5511999998888',
      birthDate: '1995-04-20',
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().profile).toEqual({
      fullName: 'Maria da Silva',
      cpfMasked: '***.***.*47-25',
      phone: '+5511999998888',
      birthDate: '1995-04-20',
    });

    const [stored] = await testApp.adminSql`
      select cpf_encrypted, cpf_hash from app.users where id = ${user.id}`;
    expect(stored!.cpf_encrypted).not.toContain('52998224725');
    expect(stored!.cpf_hash).not.toContain('52998224725');
  });

  it('recusa CPF inválido', async () => {
    const user = await testApp.createUser();
    const response = await request(user, 'PUT', '/v1/me/profile', {
      fullName: 'Fulano',
      cpf: '111.111.111-11',
    });
    expect(response.statusCode).toBe(400);
  });

  it('CPF já usado por outra conta → 409', async () => {
    const firstUser = await testApp.createUser();
    const secondUser = await testApp.createUser();
    const profile = { fullName: 'Pessoa', cpf: '168.995.350-09' };
    expect((await request(firstUser, 'PUT', '/v1/me/profile', profile)).statusCode).toBe(200);
    const response = await request(secondUser, 'PUT', '/v1/me/profile', profile);
    expect(response.statusCode).toBe(409);
    expect(response.json().code).toBe('cpf_already_registered');
  });
});

describe('empresas', () => {
  it('quem cria vira owner e vê a empresa na lista', async () => {
    const owner = await testApp.createUser('owner');
    const organization = await createOrganization(owner, 'Rolê Produções');
    expect(organization.role).toBe('owner');
    expect(organization.slug).toMatch(/^role-producoes-/);

    const list = await request(owner, 'GET', '/v1/organizations');
    expect(list.json()).toEqual([expect.objectContaining({ id: organization.id, role: 'owner' })]);
  });

  it('quem não é membro recebe 404, sem saber se a empresa existe', async () => {
    const owner = await testApp.createUser('owner');
    const outsider = await testApp.createUser('curioso');
    const organization = await createOrganization(owner);
    const response = await request(outsider, 'GET', `/v1/organizations/${organization.id}`);
    expect(response.statusCode).toBe(404);
    expect(response.json().code).toBe('organization_not_found');
  });

  it('convite: só o e-mail convidado aceita, e vira membro com o papel do convite', async () => {
    const owner = await testApp.createUser('owner');
    const invitee = await testApp.createUser('operador');
    const intruder = await testApp.createUser('intruso');
    const organization = await createOrganization(owner);

    const invite = await request(owner, 'POST', `/v1/organizations/${organization.id}/invites`, {
      email: invitee.email.toUpperCase(),
      role: 'operator',
    });
    expect(invite.statusCode).toBe(201);
    const { token } = invite.json();

    const myInvites = await request(invitee, 'GET', '/v1/me/invites');
    expect(myInvites.json()).toEqual([
      expect.objectContaining({ organizationId: organization.id, role: 'operator' }),
    ]);
    expect((await request(intruder, 'GET', '/v1/me/invites')).json()).toEqual([]);

    const stolen = await request(intruder, 'POST', '/v1/invites/accept', { token });
    expect(stolen.statusCode).toBe(404);

    const accepted = await request(invitee, 'POST', '/v1/invites/accept', { token });
    expect(accepted.statusCode).toBe(201);
    expect(accepted.json()).toEqual({ organizationId: organization.id });

    const again = await request(invitee, 'POST', '/v1/invites/accept', { token });
    expect(again.statusCode).toBe(409);

    const members = await request(owner, 'GET', `/v1/organizations/${organization.id}/members`);
    expect(members.json()).toHaveLength(2);
    expect(members.json()).toContainEqual(
      expect.objectContaining({ userId: invitee.id, role: 'operator' }),
    );
  });

  it('operator não gerencia a empresa', async () => {
    const owner = await testApp.createUser('owner');
    const operator = await testApp.createUser('operador');
    const organization = await createOrganization(owner);
    await addMember(owner, organization.id, operator, 'operator');

    const response = await request(operator, 'PATCH', `/v1/organizations/${organization.id}`, {
      name: 'Tentativa',
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().code).toBe('insufficient_role');
  });

  it('admin não promove ninguém a owner', async () => {
    const owner = await testApp.createUser('owner');
    const admin = await testApp.createUser('admin');
    const operator = await testApp.createUser('operador');
    const organization = await createOrganization(owner);
    await addMember(owner, organization.id, admin, 'admin');
    await addMember(owner, organization.id, operator, 'operator');

    const response = await request(
      admin,
      'PATCH',
      `/v1/organizations/${organization.id}/members/${operator.id}`,
      { role: 'owner' },
    );
    expect(response.statusCode).toBe(403);
    expect(response.json().code).toBe('owner_required');
  });

  it('o último owner não sai nem é rebaixado', async () => {
    const owner = await testApp.createUser('owner');
    const organization = await createOrganization(owner);

    const leave = await request(
      owner,
      'DELETE',
      `/v1/organizations/${organization.id}/members/${owner.id}`,
    );
    expect(leave.statusCode).toBe(422);
    expect(leave.json().code).toBe('last_owner');

    const demote = await request(
      owner,
      'PATCH',
      `/v1/organizations/${organization.id}/members/${owner.id}`,
      { role: 'admin' },
    );
    expect(demote.statusCode).toBe(422);
  });

  it('com dois owners, um pode sair', async () => {
    const owner = await testApp.createUser('owner');
    const coOwner = await testApp.createUser('socio');
    const organization = await createOrganization(owner);
    await addMember(owner, organization.id, coOwner, 'owner');

    const leave = await request(
      coOwner,
      'DELETE',
      `/v1/organizations/${organization.id}/members/${coOwner.id}`,
    );
    expect(leave.statusCode).toBe(204);
    const afterLeaving = await request(coOwner, 'GET', `/v1/organizations/${organization.id}`);
    expect(afterLeaving.statusCode).toBe(404);
  });
});

describe('consentimentos (LGPD)', () => {
  const versions = { termsOfUse: '2026-12-09', privacyPolicy: '2026-12-09' };

  it('registra o aceite vigente, liga e desliga marketing e guarda o histórico', async () => {
    const user = await testApp.createUser('usuario', { acceptedLegal: false });
    const accepted = await request(user, 'POST', '/v1/me/consents', {
      source: 'dashboard',
      items: [
        { purpose: 'terms_of_use', version: versions.termsOfUse, granted: true },
        { purpose: 'privacy_policy', version: versions.privacyPolicy, granted: true },
        { purpose: 'marketing', version: versions.privacyPolicy, granted: true },
      ],
    });
    expect(accepted.statusCode).toBe(201);
    expect(accepted.json().legal).toEqual({
      termsOfUseVersion: versions.termsOfUse,
      privacyPolicyVersion: versions.privacyPolicy,
      marketing: true,
      acceptanceRequired: false,
    });

    const revoked = await request(user, 'POST', '/v1/me/consents', {
      source: 'mobile',
      items: [{ purpose: 'marketing', version: versions.privacyPolicy, granted: false }],
    });
    expect(revoked.json().legal.marketing).toBe(false);

    const history = await request(user, 'GET', '/v1/me/consents');
    expect(history.json()).toHaveLength(4);
    expect(history.json()[0]).toMatchObject({
      purpose: 'marketing',
      granted: false,
      source: 'mobile',
    });
  });

  it('recusa versão antiga e recusa dos termos com a conta ativa', async () => {
    const user = await testApp.createUser();
    const outdated = await request(user, 'POST', '/v1/me/consents', {
      source: 'mobile',
      items: [{ purpose: 'terms_of_use', version: '2020-01-01', granted: true }],
    });
    expect(outdated.statusCode).toBe(409);
    expect(outdated.json().code).toBe('legal_version_outdated');

    const refused = await request(user, 'POST', '/v1/me/consents', {
      source: 'mobile',
      items: [{ purpose: 'privacy_policy', version: versions.privacyPolicy, granted: false }],
    });
    expect(refused.statusCode).toBe(422);
  });

  it('um usuário não lê nem grava o consentimento de outro', async () => {
    const owner = await testApp.createUser();
    const intruder = await testApp.createUser('intruso', { acceptedLegal: false });
    await request(owner, 'POST', '/v1/me/consents', {
      source: 'mobile',
      items: [{ purpose: 'marketing', version: versions.privacyPolicy, granted: true }],
    });
    const intruderHistory = await request(intruder, 'GET', '/v1/me/consents');
    expect(intruderHistory.json()).toEqual([]);
  });
});

describe('CNPJ da empresa', () => {
  it('é obrigatório e validado, inclusive no formato alfanumérico', async () => {
    const owner = await testApp.createUser();
    const missing = await request(owner, 'POST', '/v1/organizations', { name: 'Sem CNPJ' });
    expect(missing.statusCode).toBe(400);

    const invalid = await request(owner, 'POST', '/v1/organizations', {
      name: 'CNPJ errado',
      document: '11.222.333/0001-80',
    });
    expect(invalid.statusCode).toBe(400);

    const alphanumeric = await request(owner, 'POST', '/v1/organizations', {
      name: 'CNPJ novo',
      document: '12.abc.345/01de-35',
    });
    expect(alphanumeric.statusCode).toBe(201);
    expect(alphanumeric.json().document).toBe('12ABC34501DE35');
  });
});
