import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

interface BarcodeRendererProps {
  value: string;
  width?: number;
  height?: number;
  displayValue?: boolean;
  fontSize?: number;
  className?: string;
  lineColor?: string;
  size?: number;
}

export const BarcodeRenderer: React.FC<BarcodeRendererProps> = ({
  value,
  size = 56,
  className = '',
}) => {
  if (!value) return null;

  return (
    <div className={`inline-flex flex-col items-center justify-center bg-white p-1 rounded border border-slate-200 shadow-2xs ${className}`}>
      <QRCodeSVG
        value={value}
        size={size}
        level="M"
        includeMargin={false}
        bgColor="#ffffff"
        fgColor="#000000"
      />
    </div>
  );
};
