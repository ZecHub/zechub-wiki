import React from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { buildNewsletterPaymentUri } from "@/lib/newsletterPaymentUri";

interface QRCodeComponentProps {
  amount?: number;
  prefix?: string;
  memo?: string;
  encrypt?: boolean;
  fec?: boolean;
  className?: string;
  /** Request a canvas when the caller needs to export this QR as a PNG. */
  canvasRef?: React.Ref<HTMLCanvasElement>;
}

const QRCodeComponent: React.FC<QRCodeComponentProps> = ({
  amount,
  prefix,
  memo,
  encrypt,
  fec,
  className,
  canvasRef,
}) => {
  let paymentUri: string;
  try {
    paymentUri = buildNewsletterPaymentUri({ amount, prefix, memo, encrypt, fec });
  } catch (err) {
    // Show why instead of a QR code that wallets would reject.
    return (
      <div className={`flex flex-col items-center p-4 border rounded-lg bg-white ${className}`}>
        <p role="alert" className="text-sm text-red-600">
          Unable to create payment request: {err instanceof Error ? err.message : String(err)}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center p-4 border rounded-lg bg-white ${className}`}
      onClick={() => window.open(paymentUri, "_blank")}
    >
      {canvasRef ? (
        <QRCodeCanvas ref={canvasRef} value={paymentUri} size={180} />
      ) : (
        <QRCodeSVG value={paymentUri} size={180} />
      )}
      <p className="mt-2 text-sm text-gray-600">Tap QR to send payment</p>
    </div>
  );
};

export default QRCodeComponent;
