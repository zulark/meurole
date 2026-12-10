'use client';

import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

// Gera o QR no navegador: o conteúdo nunca vai para um serviço de terceiros.
export function useQrDataUrl(content: string | null, size = 320): string | null {
  const [generated, setGenerated] = useState<{ content: string; url: string } | null>(null);
  useEffect(() => {
    if (!content) return;
    let active = true;
    QRCode.toDataURL(content, { width: size, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (active) setGenerated({ content, url });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [content, size]);
  return generated && generated.content === content ? generated.url : null;
}
