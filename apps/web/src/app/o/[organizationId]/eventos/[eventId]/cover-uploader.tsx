'use client';

import Image from 'next/image';
import { useActionState, useState, useTransition } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { FormMessage, SubmitButton } from '@/components/form-controls';
import { idleResult } from '@/lib/action-result';
import { removeBanner, removeCover, uploadBanner, uploadCover } from './actions';

type ArtKind = 'cover' | 'banner';

const artKinds = {
  cover: {
    heading: 'Flier',
    noun: 'flier',
    hint: 'Aparece no site, nos cards e no compartilhamento. Formato vertical 4:5 (ex.: 1080 × 1350), JPG, PNG ou WebP, até 5 MB.',
    upload: uploadCover,
    remove: removeCover,
    layout: 'sm:flex-row',
    frame: 'aspect-[4/5] w-full max-w-52 sm:w-44',
    sizes: '176px',
  },
  banner: {
    heading: 'Banner',
    noun: 'banner',
    hint: 'Aparece no destaque da página inicial, no computador. Imagem horizontal, sugestão 1920 × 720, JPG, PNG ou WebP, até 5 MB. Deixe o título longe da faixa de baixo, onde entram a data, o preço e o botão.',
    upload: uploadBanner,
    remove: removeBanner,
    layout: '',
    frame: 'aspect-[8/3] w-full max-w-2xl',
    sizes: '(min-width: 768px) 672px, 100vw',
  },
} as const;

// Envio da arte do evento: o flier (4:5) ou o banner do destaque (8:3).
export function CoverUploader({
  kind = 'cover',
  reference,
  title,
  imageUrl,
}: {
  kind?: ArtKind;
  reference: { organizationId: string; eventId: string };
  title: string;
  imageUrl: string | null;
}) {
  const art = artKinds[kind];
  const [state, action] = useActionState(art.upload.bind(null, reference), idleResult);
  const [preview, setPreview] = useState<string | null>(null);
  const [removal, setRemoval] = useState(idleResult);
  const [isRemoving, startRemoval] = useTransition();
  const shown = preview ?? imageUrl;
  const headingId = `arte-${kind}`;

  return (
    <section
      className={`flex flex-col gap-4 rounded-cracha border border-linha bg-cracha p-5 ${art.layout}`}
      aria-labelledby={headingId}
    >
      <div className={`relative shrink-0 overflow-hidden rounded-2xl bg-areia ${art.frame}`}>
        {shown ? (
          preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={`Prévia do ${art.noun}`} className="size-full object-cover" />
          ) : (
            <Image
              src={shown}
              alt={`${art.heading} de ${title}`}
              fill
              sizes={art.sizes}
              className="object-cover"
            />
          )
        ) : (
          <span className="flex size-full items-center justify-center p-4 text-center text-sm text-nevoa">
            Sem {art.noun}
          </span>
        )}
        {kind === 'banner' && shown ? (
          // Faixa onde o site sobrepõe data, preço e botão.
          <span
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[26%] border-t border-dashed border-papel/70 bg-[linear-gradient(0deg,rgb(10_10_12/0.55),rgb(10_10_12/0.15))]"
            aria-hidden="true"
          />
        ) : null}
      </div>
      <form action={action} className="flex flex-1 flex-col gap-3">
        <h2 id={headingId} className="font-display text-xl font-extrabold tracking-apertado">
          {art.heading}
        </h2>
        <p className="text-sm text-nevoa">{art.hint}</p>
        <input
          type="file"
          name="image"
          accept="image/jpeg,image/png,image/webp"
          required
          onChange={(changeEvent) => {
            const file = changeEvent.target.files?.[0];
            setPreview(file ? URL.createObjectURL(file) : null);
          }}
          className="max-w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-areia file:px-3 file:py-2 file:font-semibold"
        />
        <div className="flex flex-wrap gap-2">
          <SubmitButton pendingLabel="Enviando…">Enviar {art.noun}</SubmitButton>
          {imageUrl ? (
            <button
              type="button"
              disabled={isRemoving}
              onClick={() =>
                startRemoval(async () => {
                  setPreview(null);
                  setRemoval(await art.remove(reference));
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
