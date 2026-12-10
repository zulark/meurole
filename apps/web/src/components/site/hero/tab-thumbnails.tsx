import Image from 'next/image';
import { QrPattern } from './textures';

// Miniaturas das abas do destaque: o flier do evento ou um recorte da arte de cada anúncio.
export function EventThumbnail({
  coverImageUrl,
  rank,
}: {
  coverImageUrl: string | null;
  rank: number;
}) {
  return (
    <span className="relative block size-full overflow-hidden bg-cortina">
      {coverImageUrl ? (
        <Image
          src={coverImageUrl}
          alt=""
          fill
          sizes="48px"
          draggable={false}
          className="object-cover"
        />
      ) : (
        <span className="absolute -top-2 right-2 h-[130%] w-3 -skew-x-12 bg-holofote/50" />
      )}
      <span className="absolute inset-0 bg-[linear-gradient(200deg,transparent_40%,rgb(13_13_15/0.75))]" />
      <span className="absolute bottom-0.5 left-1 font-display text-lg leading-none font-extrabold text-papel">
        {rank}
      </span>
    </span>
  );
}

export function ClubThumbnail() {
  return (
    <span className="relative block size-full overflow-hidden bg-[radial-gradient(circle_at_60%_30%,#2f6457,#1f3d36_60%,#0b1714)]">
      <span className="absolute inset-0 bg-[repeating-conic-gradient(from_0deg_at_55%_45%,rgb(247_246_243/0.12)_0deg_6deg,transparent_6deg_18deg)]" />
      <span className="absolute top-[22%] left-[30%] h-[62%] w-[42%] -rotate-12 rounded-[4px] bg-holofote shadow-[0_4px_8px_rgb(0_0_0/0.4)]">
        <span className="absolute top-[12%] left-1/2 h-[6%] w-[40%] -translate-x-1/2 rounded-full bg-[#0b1714]" />
        <svg
          viewBox="0 0 16 16"
          className="absolute bottom-[14%] left-1/2 size-[48%] -translate-x-1/2 text-tinta"
          aria-hidden="true"
        >
          <path d="M8 0l2.1 5.9L16 8l-5.9 2.1L8 16l-2.1-5.9L0 8l5.9-2.1z" fill="currentColor" />
        </svg>
      </span>
    </span>
  );
}

export function ProducersThumbnail() {
  return (
    <span className="relative block size-full overflow-hidden bg-[linear-gradient(150deg,#ff8047,#ff5a1f_50%,#d9450f)]">
      <span className="absolute inset-0 bg-[repeating-linear-gradient(-45deg,rgb(20_20_22/0.12)_0_1.5px,transparent_1.5px_6px)]" />
      <span className="absolute top-[16%] left-[32%] h-[78%] w-[40%] rotate-6 rounded-[5px] bg-tinta p-[3px]">
        <span className="flex size-full items-end justify-center rounded-[3px] bg-[#101012] pb-[18%]">
          <span className="grid size-[60%] place-items-center rounded-full bg-[#7fd3ae]">
            <svg viewBox="0 0 16 16" className="size-[70%]" aria-hidden="true">
              <path d="M3.5 8.4l3 3 6-6.3" fill="none" stroke="#141416" strokeWidth="2.4" />
            </svg>
          </span>
        </span>
      </span>
    </span>
  );
}

export function SecureTicketThumbnail() {
  return (
    <span className="relative block size-full overflow-hidden bg-[radial-gradient(circle_at_50%_40%,#2c2c33,#141416_70%)]">
      <span className="absolute -top-2 left-[55%] h-[140%] w-3 rotate-[28deg] bg-holofote/40 blur-[3px]" />
      <span className="absolute inset-[20%] rounded-[4px] bg-papel p-[2px] text-tinta">
        <QrPattern seed={3} className="size-full" />
      </span>
    </span>
  );
}
