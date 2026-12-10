import 'server-only';
import type { OrganizationRole } from '@meurole/contracts';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { getApi, request } from '@/lib/api';

// Mesmas regras de papel da API; aqui servem para esconder o que a pessoa não pode usar.
export const panelAreaRoles = {
  eventos: ['owner', 'admin', 'finance', 'operator'],
  gestao: ['owner', 'admin'],
  reembolsos: ['owner', 'admin', 'finance'],
  portaria: ['owner', 'admin', 'operator'],
} as const satisfies Record<string, readonly OrganizationRole[]>;

export type PanelArea = keyof typeof panelAreaRoles;

export function canAccess(role: OrganizationRole, area: PanelArea): boolean {
  return (panelAreaRoles[area] as readonly OrganizationRole[]).includes(role);
}

// Uma busca por requisição, compartilhada entre layout, menu e páginas.
export const getMyOrganizations = cache(async () => {
  const api = await getApi();
  return request(api.GET('/v1/organizations'));
});

// Quem não é da empresa volta para a home; quem é, mas sem o papel, volta para os eventos.
export async function requirePanelArea(organizationId: string, area: PanelArea = 'eventos') {
  const membership = (await getMyOrganizations()).find(
    (organization) => organization.id === organizationId,
  );
  if (!membership) redirect('/');
  if (!canAccess(membership.role, area)) redirect(`/o/${organizationId}/eventos`);
  return membership;
}
