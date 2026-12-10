'use client';

import Image from 'next/image';
import { useActionState, useState, useTransition } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { FormMessage, SubmitButton } from '@/components/form-controls';
import { idleResult } from '@/lib/action-result';
import { removeCover, uploadCover } from './actions';

export function CoverUploader({
  reference,
  title,
  coverImageUrl,
}: {
  reference: { organizationId: string; eventId: string };
  title: string;
  coverImageUrl: string | null;
}) {
  const [state, action] = useActionState(uploadCover.bind(null, reference), idleResult);
  const [preview, setPreview] = useState<string | null>(null);
  const [removal, setRemoval] = useState(idleResult);
  const [isRemoving, startRemoval] = useTransition();
  const shown = preview ?? coverImageUrl;

  return (
    <section
      className="flex flex-col gap-4 rounded-cracha border border-linha bg-cracha p-5 sm:flex-row"
      aria-labelledby="flier"
    >
      <div className="relative aspect-[4/5] w-full max-w-52 shrink-0 overflow-hidden rounded-2xl bg-areia sm:w-44">
        {shown ? (
          preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Prévia do flier" className="size-full object-cover" />
          ) : (
            <Image
              src={shown}
              alt={`Flier de ${title}`}
              fill
              sizes="176px"
              className="object-cover"
            />
          )
        ) : (
          <span className="flex size-full items-center justify-center p-4 text-center text-sm text-nevoa">
            Sem flier
          </span>
        )}
      </div>
      <form action={action} className="flex flex-1 flex-col gap-3">
        <h2 id="flier" className="font-display text-xl font-extrabold tracking-apertado">
          Flier
        </h2>
        <p className="text-sm text-nevoa">
          Aparece no site, nos cards e no compartilhamento. Formato vertical 4:5 (ex.: 1080 × 1350),
          JPG, PNG ou WebP, até 5 MB.
        </p>
        <input
          type="file"
          name="cover"
          accept="image/jpeg,image/png,image/webp"
          required
          onChange={(changeEvent) => {
            const file = changeEvent.target.files?.[0];
            setPreview(file ? URL.createObjectURL(file) : null);
          }}
          className="max-w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-areia file:px-3 file:py-2 file:font-semibold"
        />
        <div className="flex flex-wrap gap-2">
          <SubmitButton pendingLabel="Enviando…">Enviar flier</SubmitButton>
          {coverImageUrl ? (
            <button
              type="button"
              disabled={isRemoving}
              onClick={() =>
                startRemoval(async () => {
                  setPreview(null);
                  setRemoval(await removeCover(reference));
                })
              }
              className={buttonClasses('quiet')}
            >
              Remover
            </button>
          ) : null}
        </div>
        <FormMessage
          message={state.message ?? removal.message}
          ok={state.message ? state.ok : removal.ok}
        />
      </form>
    </section>
  );
}
