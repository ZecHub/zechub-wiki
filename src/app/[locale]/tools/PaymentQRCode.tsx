"use client";

import { QRCodeSVG } from "qrcode.react";

interface PaymentQRCodeProps {
  value: string;
  size?: number;
  ariaLabel?: string;
}

export default function PaymentQRCode({
  value,
  size = 176,
  ariaLabel,
}: PaymentQRCodeProps) {
  return (
    <QRCodeSVG
      value={value}
      size={size}
      bgColor="#ffffff"
      fgColor="#151e29"
      level="M"
      aria-label={ariaLabel}
    />
  );
}
