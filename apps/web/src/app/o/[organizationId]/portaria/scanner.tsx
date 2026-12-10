'use client';

import { formatDateTime, formatSessionDate, formatTime } from '@meurole/brand';
import jsQR from 'jsqr';
import { useCallback, useEffect, useRef, useState } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { checkIn, type CheckInOutcome } from './actions';

const SCAN_INTERVAL_MS = 150;
const SAME_CODE_COOLDOWN_MS = 4_000;
const RESULT_VISIBLE_MS = 2_500;
const FRAME_WIDTH = 480;

type CameraState = 'off' | 'starting' | 'on' | 'denied' | 'unsupported';

export function Scanner({ organizationId }: { organizationId: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const busyRef = useRef(false);
  const lastCodeRef = useRef<{ code: string; at: number } | null>(null);
  const [camera, setCamera] = useState<CameraState>('off');
  const [outcome, setOutcome] = useState<CheckInOutcome | null>(null);
  const [checking, setChecking] = useState(false);
  const [admittedCount, setAdmittedCount] = useState(0);
  const [manualCode, setManualCode] = useState('');

  const validate = useCallback(
    async (code: string) => {
      busyRef.current = true;
      setChecking(true);
      const result = await checkIn(organizationId, code);
      setChecking(false);
      setOutcome(result);
      if (result.ok) setAdmittedCount((count) => count + 1);
      navigator.vibrate?.(result.ok ? 80 : [200, 100, 200]);
      setTimeout(() => {
        busyRef.current = false;
        setOutcome((current) => (current === result ? null : current));
      }, RESULT_VISIBLE_MS);
    },
    [organizationId],
  );

  const stopCamera = useCallback(() => {
    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = null;
    setCamera('off');
  }, []);

  async function startCamera() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCamera('unsupported');
      return;
    }
    setCamera('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamera('on');
    } catch {
      setCamera('denied');
    }
  }

  useEffect(() => {
    if (camera !== 'on') return;
    const timer = setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (busyRef.current || !video || !canvas || video.readyState < video.HAVE_ENOUGH_DATA) return;
      const scale = FRAME_WIDTH / video.videoWidth;
      canvas.width = FRAME_WIDTH;
      canvas.height = Math.round(video.videoHeight * scale);
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      const found = jsQR(image.data, image.width, image.height, {
        inversionAttempts: 'dontInvert',
      });
      if (!found?.data) return;
      const now = Date.now();
      const last = lastCodeRef.current;
      if (last && last.code === found.data && now - last.at < SAME_CODE_COOLDOWN_MS) return;
      lastCodeRef.current = { code: found.data, at: now };
      void validate(found.data);
    }, SCAN_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [camera, validate]);

  useEffect(() => stopCamera, [stopCamera]);

  return (
    <div className="flex flex-col gap-5">
      <div className="relative aspect-[3/4] w-full max-w-md overflow-hidden rounded-cracha bg-tinta sm:aspect-square">
        <video ref={videoRef} playsInline muted className="size-full object-cover" />
        <canvas ref={canvasRef} className="hidden" />
        {camera === 'on' && !outcome ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="size-[min(14rem,70%)] rounded-3xl border-4 border-holofote/90 shadow-[0_0_0_9999px_rgb(20_20_22/0.45)]" />
          </div>
        ) : null}
        {camera !== 'on' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-papel">
            {camera === 'denied' ? (
              <p>Sem acesso à câmera. Libere a permissão no navegador ou digite o código abaixo.</p>
            ) : camera === 'unsupported' ? (
              <p>
                A câmera só funciona em endereço seguro (HTTPS ou localhost). Use o código abaixo ou
                abra o painel por HTTPS.
              </p>
            ) : (
              <p>Aponte a câmera para o QR do ingresso.</p>
            )}
            <button
              type="button"
              onClick={startCamera}
              disabled={camera === 'starting'}
              className={buttonClasses('primary')}
            >
              {camera === 'starting' ? 'Abrindo câmera…' : 'Abrir câmera'}
            </button>
          </div>
        ) : null}
        {checking ? (
          <div className="absolute inset-0 flex items-center justify-center bg-tinta/60 font-display text-2xl font-extrabold text-papel">
            Conferindo…
          </div>
        ) : null}
        {outcome ? <OutcomeOverlay outcome={outcome} /> : null}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <span className="rounded-xl bg-cortina-clara px-3 py-2 text-sm font-semibold text-confirmado">
          {admittedCount} entrada{admittedCount === 1 ? '' : 's'} liberada
          {admittedCount === 1 ? '' : 's'} nesta sessão
        </span>
        {camera === 'on' ? (
          <button
            type="button"
            onClick={stopCamera}
            className="py-2 text-sm font-semibold text-nevoa underline"
          >
            Fechar câmera
          </button>
        ) : null}
      </div>

      <form
        className="flex max-w-md gap-2"
        onSubmit={(formEvent) => {
          formEvent.preventDefault();
          if (manualCode.trim() && !busyRef.current) void validate(manualCode);
          setManualCode('');
        }}
      >
        <input
          value={manualCode}
          onChange={(changeEvent) => setManualCode(changeEvent.target.value)}
          placeholder="Ou cole o código do ingresso"
          aria-label="Código do ingresso"
          className="h-12 min-w-0 flex-1 rounded-xl border border-linha bg-cracha px-3 font-mono text-base sm:h-11 sm:text-sm"
          autoComplete="off"
        />
        <button type="submit" className={`${buttonClasses('secondary')} h-12 shrink-0 sm:h-11`}>
          Validar
        </button>
      </form>
    </div>
  );
}

function OutcomeOverlay({ outcome }: { outcome: CheckInOutcome }) {
  if (outcome.ok) {
    const { result } = outcome;
    return (
      <div
        className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-cortina p-6 text-center text-papel"
        role="status"
      >
        <span className="font-display text-3xl font-extrabold tracking-apertado sm:text-4xl">
          Entrada liberada
        </span>
        <span className="text-lg font-semibold">
          {result.ticketTypeName}
          {result.priceVariant === 'half' ? ' · meia (confira o comprovante)' : ''}
        </span>
        {result.holderName ? (
          <span>
            {result.holderName}
            {result.holderCpfMasked ? ` · ${result.holderCpfMasked}` : ''}
          </span>
        ) : null}
        <span className="text-sm text-papel/75">
          {result.event.title} · {formatSessionDate(result.session.startsAt)}
        </span>
      </div>
    );
  }
  const alreadyUsed = outcome.code === 'ticket_already_used';
  return (
    <div
      className={`absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center ${
        alreadyUsed ? 'bg-holofote text-tinta' : 'bg-alerta text-papel'
      }`}
      role="alert"
    >
      <span className="font-display text-3xl font-extrabold tracking-apertado sm:text-4xl">
        {alreadyUsed ? 'Já usado' : 'Entrada negada'}
      </span>
      <span className="text-lg font-semibold">{outcome.message}</span>
      {alreadyUsed && outcome.usedAt ? (
        <span>
          Entrou às {formatTime(outcome.usedAt)} ({formatDateTime(outcome.usedAt)})
        </span>
      ) : null}
    </div>
  );
}
