import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** 이 PC에서 바로 그리는 QR(외부 서비스에 주소를 보내지 않는다) */
export function Qr({ value, className }: { value: string; className?: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b1222', light: '#ffffff' },
    })
      .then((out) => {
        if (alive) setSvg(out);
      })
      .catch(() => {
        if (alive) setSvg('');
      });
    return () => {
      alive = false;
    };
  }, [value]);
  return (
    <div
      className={`[&>svg]:block [&>svg]:h-full [&>svg]:w-full ${className ?? ''}`}
      role="img"
      aria-label={`참가 주소 QR 코드: ${value}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
