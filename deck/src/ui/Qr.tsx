import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** 이 PC에서 바로 그리는 QR(외부 서비스에 주소를 보내지 않는다) */
export function Qr({ value, className = '' }: { value: string; className?: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#060b17', light: '#ffffff' } })
      .then((out) => alive && setSvg(out))
      .catch(() => alive && setSvg(''));
    return () => {
      alive = false;
    };
  }, [value]);
  return (
    <div
      className={`[&>svg]:block [&>svg]:h-full [&>svg]:w-full ${className}`}
      role="img"
      aria-label={`OX 퀴즈 참가 QR: ${value}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
