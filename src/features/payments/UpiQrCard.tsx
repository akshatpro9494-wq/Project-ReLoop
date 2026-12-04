import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, ExternalLink, Info, QrCode } from 'lucide-react';
import { useReLoop } from '../../context/ReLoopContext';
import { formatInrFromPaise } from '../../lib/lifecycle';
import { buildExternalUpiDeepLink } from '../../lib/payments';

interface UpiQrCardProps {
  partnerId: string;
  referenceCode: string;
  amountPaise: number;
  recipientName: string;
  isDemoOrder: boolean;
  onExternalInitiated?: () => void;
}

export const UpiQrCard: React.FC<UpiQrCardProps> = ({
  partnerId,
  referenceCode,
  amountPaise,
  recipientName,
  isDemoOrder,
  onExternalInitiated,
}) => {
  const { operationalConfig, t } = useReLoop();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const upiResult = buildExternalUpiDeepLink({
    externalUpiEnabled: operationalConfig.externalUpiEnabled && partnerId === operationalConfig.confirmedUpiPartnerId,
    confirmedVpa: operationalConfig.confirmedUpiVpa,
    recipientName: operationalConfig.confirmedUpiName || recipientName,
    amountPaise,
    transactionRef: referenceCode,
    note: `ReLoop ${referenceCode}`,
    isDemoOrder,
  });

  useEffect(() => {
    let active = true;
    if (!upiResult.enabled || !upiResult.uri) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(upiResult.uri, {
      width: 220,
      margin: 2,
      color: { dark: '#163D2B', light: '#F7F6EF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiResult.enabled, upiResult.uri]);

  if (!upiResult.enabled || !upiResult.uri) {
    return (
      <div className="p-4 rounded-xl bg-[#EFECE1] border border-[#242D28]/15 space-y-2">
        <div className="flex items-start gap-2 text-sm font-medium text-[#163D2B]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#92785C]" aria-hidden="true" />
          <span>External UPI Initiation Disabled</span>
        </div>
        <p className="text-xs text-[#55615A] leading-relaxed">{upiResult.reason}</p>
        <p className="text-xs text-[#55615A] leading-relaxed">{t.payments.externalUpiNotice}</p>
      </div>
    );
  }

  return (
    <div className="p-4 rounded-xl bg-white border border-[#242D28]/15 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#163D2B]">
          <QrCode className="w-4 h-4 text-[#287A50]" aria-hidden="true" />
          <span>External UPI Payment Request</span>
        </div>
        <span className="font-mono text-sm font-semibold text-[#163D2B] tabular-nums">
          {formatInrFromPaise(amountPaise)}
        </span>
      </div>

      {qrDataUrl && (
        <div className="flex justify-center py-2">
          <img
            src={qrDataUrl}
            alt="UPI payment QR code"
            className="w-44 h-44 rounded-lg border border-[#242D28]/10"
          />
        </div>
      )}

      <div className="text-xs text-[#55615A] space-y-1 font-mono">
        <p>Payee VPA: {operationalConfig.confirmedUpiVpa}</p>
        <p>Ref: {referenceCode}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <a
          href={upiResult.uri}
          onClick={() => onExternalInitiated?.()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#163D2B] text-[#F7F6EF] text-xs font-medium hover:bg-[#287A50]"
        >
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Open Installed UPI App</span>
        </a>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(operationalConfig.confirmedUpiVpa);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#242D28]/20 text-xs font-medium text-[#163D2B]"
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{copied ? 'Copied VPA' : 'Copy VPA'}</span>
        </button>
      </div>

      <p className="text-xs text-[#55615A]">{t.payments.externalUpiNotice}</p>
    </div>
  );
};
