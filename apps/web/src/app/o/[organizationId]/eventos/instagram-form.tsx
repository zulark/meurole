'use client';

import { useActionState } from 'react';
import { Field, FormMessage, SubmitButton } from '@/components/form-controls';
import { InstagramLink } from '@/components/site/instagram-link';
import { idleResult } from '@/lib/action-result';
import { updateInstagram } from './actions';

// Perfil público da produtora: por enquanto só o Instagram, mostrado no site.
export function InstagramForm({
  organizationId,
  organizationSlug,
  instagramHandle,
}: {
  organizationId: string;
  organizationSlug: string;
  instagramHandle: string | null;
}) {
  const [state, action] = useActionState(updateInstagram.bind(null, organizationId), idleResult);
  return (
    <form
      action={action}
      className="flex flex-col gap-3 rounded-cracha border border-linha bg-cracha p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-extrabold tracking-apertado">Perfil público</h2>
        <a
          href={`/produtora/${organizationSlug}`}
          className="-my-2 py-2 text-sm font-bold text-holofote-escuro hover:underline"
        >
          Ver no site
        </a>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Field
          label="Instagram"
          name="instagram"
          placeholder="@suaprodutora"
          autoCapitalize="none"
          defaultValue={state.values?.instagram ?? (instagramHandle ? `@${instagramHandle}` : '')}
          className="min-w-0 flex-1 basis-56"
        />
        <SubmitButton pendingLabel="Salvando…" variant="secondary">
          Salvar
        </SubmitButton>
      </div>
      {instagramHandle && !state.message ? (
        <InstagramLink handle={instagramHandle} className="text-sm text-nevoa" />
      ) : null}
      <FormMessage message={state.message} ok={state.ok} />
    </form>
  );
}
