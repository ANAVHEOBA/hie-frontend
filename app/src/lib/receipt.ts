// Receipt model, and turning a receipt into a picture or PDF on the device.
// Nothing is uploaded: the image is drawn here and handed to the share sheet.

import type { OfframpOrder } from './offramp';
import { transferName, type TagTransfer } from './transfers';

export type Badge = { text: string; tone: 'pending' | 'done' | 'neutral' };

/** What to call the transfer. "Successful" only once the bank confirms it. */
export function badgeOf(order: OfframpOrder): Badge {
  switch (order.state) {
    case 'completed':
      return { text: 'Successful', tone: 'done' };
    case 'failed':
      return { text: 'Failed', tone: 'neutral' };
    case 'refunded':
      return { text: 'Refunded', tone: 'neutral' };
    default:
      return order.deposit_state === 'unsent'
        ? { text: 'Not sent', tone: 'neutral' }
        : { text: 'Processing', tone: 'pending' };
  }
}

/** True once nothing about the receipt can change any more. */
const isFinal = (order: OfframpOrder) =>
  ['completed', 'failed', 'refunded', 'expired'].includes(order.state);

export const naira = (value: string | null) =>
  value === null
    ? '—'
    : `₦${Number(value).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const dollars = (value: string | null) =>
  value === null
    ? '—'
    : `${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })} USDC`;

const receiptTime = (unix: number) =>
  new Date(unix * 1000).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

function receiptRows(order: OfframpOrder): { label: string; value: string }[] {
  const rows = [
    { label: 'Bank', value: order.bank_name },
    { label: 'Account Number', value: order.bank_account },
    { label: 'You sent', value: dollars(order.amount_stablecoin) },
  ];
  if (order.rate) {
    rows.push({ label: 'Exchange Rate', value: `₦${Number(order.rate).toLocaleString('en-NG')} / $1` });
  }
  rows.push({ label: 'Reference ID', value: order.id.replaceAll('-', '').slice(0, 16).toUpperCase() });
  if (order.deposit_tx_hash) {
    rows.push({
      label: 'Transaction Hash',
      value: `${order.deposit_tx_hash.slice(0, 8)}…${order.deposit_tx_hash.slice(-8)}`,
    });
  }
  return rows;
}

/** Everything a receipt shows, whichever rail the money rode. */
export type Ticket = {
  id: string;
  heading: string;
  amount: string;
  badge: Badge;
  time: string;
  rows: { label: string; value: string }[];
  note: string;
  /** Nothing about it can change any more. */
  final: boolean;
};

export function bankTicket(order: OfframpOrder): Ticket {
  return {
    id: order.id,
    heading: `Sent to ${order.account_name}`,
    amount: naira(order.amount_ngn),
    badge: badgeOf(order),
    time: receiptTime(order.created_at_unix),
    rows: receiptRows(order),
    note: bankNote(order),
    final: isFinal(order),
  };
}

function bankNote(order: OfframpOrder): string {
  switch (order.state) {
    case 'completed':
      return 'The bank has confirmed this transfer.';
    case 'failed':
      return "The bank couldn't complete this transfer. Contact support with the Reference ID above.";
    case 'refunded':
      return 'This transfer was returned by the bank. Contact support with the Reference ID above.';
    default:
      break;
  }
  if (order.deposit_state === 'unsent') return 'No money left your wallet for this transfer.';
  if (order.deposit_state === 'sending') return 'Confirming with the network. This page updates by itself.';
  return 'Your money is on its way to the bank. This page updates by itself.';
}

const TAG_BADGES: Record<TagTransfer['state'], Badge> = {
  sent: { text: 'Successful', tone: 'done' },
  sending: { text: 'Processing', tone: 'pending' },
  unsent: { text: 'Not sent', tone: 'neutral' },
  returned: { text: 'Returned', tone: 'neutral' },
};

export const tagBadge = (transfer: TagTransfer) => TAG_BADGES[transfer.state];

export function tagTicket(transfer: TagTransfer): Ticket {
  const sent = transfer.direction === 'sent';
  const who = transferName(transfer);
  const rows = [
    ...(transfer.address
      ? [
          { label: 'Wallet', value: `${transfer.address.slice(0, 8)}…${transfer.address.slice(-8)}` },
          ...(transfer.memo ? [{ label: 'Memo', value: transfer.memo }] : []),
          { label: 'Network', value: 'Stellar' },
        ]
      : [{ label: 'Hie Tag', value: who }]),
    ...(transfer.family ? [{ label: 'Type', value: 'Family access' }] : []),
    ...(transfer.split ? [{ label: 'Type', value: 'Split Pay' }] : []),
    { label: 'Fee', value: 'Free' },
    ...(transfer.note ? [{ label: 'Remark', value: transfer.note }] : []),
    { label: 'Reference ID', value: transfer.id.replaceAll('-', '').slice(0, 16).toUpperCase() },
    ...(transfer.tx_hash
      ? [
          {
            label: 'Transaction Hash',
            value: `${transfer.tx_hash.slice(0, 8)}…${transfer.tx_hash.slice(-8)}`,
          },
        ]
      : []),
  ];
  const notes: Record<TagTransfer['state'], string> = {
    sent: !sent
      ? 'The money is in your wallet.'
      : transfer.address
        ? 'The money has arrived in this wallet.'
        : `The money is in ${who}'s wallet.`,
    sending: 'Confirming with the network. This page updates by itself.',
    unsent: 'No money left your wallet for this transfer.',
    returned: "This wallet couldn't take the payment, so the money is back in yours.",
  };
  return {
    id: transfer.id,
    heading: transfer.family
      ? `Taken ${sent ? 'by' : 'from'} ${who}`
      : `${sent ? 'Sent to' : 'Received from'} ${who}`,
    amount: dollars(transfer.amount_usdc),
    badge: tagBadge(transfer),
    time: receiptTime(transfer.created_at_unix),
    rows,
    note: notes[transfer.state],
    final: transfer.state === 'sent' || transfer.state === 'returned',
  };
}

const TONES = {
  done: ['#D0E1BD', '#385717'],
  pending: ['#FFD1B0', '#8C3B00'],
  neutral: ['#C4C4C3', '#272726'],
} as const;

const WIDTH = 720;
const PAD = 52;
const FONT = "'Satoshi', 'Roboto', system-ui, sans-serif";

async function draw(ticket: Ticket): Promise<HTMLCanvasElement> {
  await Promise.allSettled(
    [500, 700, 900].map((weight) => document.fonts.load(`${weight} 28px Satoshi`)),
  );
  const { rows, badge } = ticket;
  const height = 424 + rows.length * 64;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * 2;
  canvas.height = height * 2;
  const g = canvas.getContext('2d')!;
  g.scale(2, 2);

  g.fillStyle = '#ECF4FD';
  g.fillRect(0, 0, WIDTH, height);

  // The ticket, with torn edges top and bottom.
  const [left, right, top, bottom, tooth] = [24, WIDTH - 24, 36, height - 36, 14];
  const teeth = Math.round((right - left) / (tooth * 2));
  const step = (right - left) / teeth;
  g.beginPath();
  g.moveTo(left, top);
  for (let i = 0; i < teeth; i += 1) {
    g.lineTo(left + step * (i + 0.5), top - tooth / 1.4);
    g.lineTo(left + step * (i + 1), top);
  }
  g.lineTo(right, bottom);
  for (let i = teeth; i > 0; i -= 1) {
    g.lineTo(left + step * (i - 0.5), bottom + tooth / 1.4);
    g.lineTo(left + step * (i - 1), bottom);
  }
  g.closePath();
  g.fillStyle = '#FEFEFE';
  g.fill();

  const text = (value: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign) => {
    g.font = `${font} ${FONT}`;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(value, x, y);
  };
  /** Shrinks long names instead of running off the ticket. */
  const fitted = (value: string, y: number, weight: number, size: number, color: string) => {
    let px = size;
    do {
      g.font = `${weight} ${px}px ${FONT}`;
      px -= 1;
    } while (g.measureText(value).width > WIDTH - PAD * 2 - 24 && px > 14);
    g.fillStyle = color;
    g.textAlign = 'center';
    g.fillText(value, WIDTH / 2, y);
  };

  text('Hie', WIDTH / 2, 100, '900 34px', '#010100', 'center');
  fitted(ticket.heading, 160, 700, 24, '#444443');
  fitted(ticket.amount, 218, 900, 48, '#010100');

  const [fill, ink] = TONES[badge.tone];
  g.font = `700 20px ${FONT}`;
  const badgeWidth = g.measureText(badge.text).width + 36;
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect((WIDTH - badgeWidth) / 2, 244, badgeWidth, 38, 19);
  g.fill();
  text(badge.text, WIDTH / 2, 270, '700 20px', ink, 'center');
  text(ticket.time, WIDTH / 2, 318, '500 20px', '#565655', 'center');

  rows.forEach((row, i) => {
    const y = 392 + i * 64;
    text(row.label, PAD, y, '500 21px', '#565655', 'left');
    let px = 21;
    do {
      g.font = `700 ${px}px ${FONT}`;
      px -= 1;
    } while (g.measureText(row.value).width > WIDTH - PAD * 2 - 200 && px > 11);
    g.fillStyle = '#010100';
    g.textAlign = 'right';
    g.fillText(row.value, WIDTH - PAD, y);
    if (i < rows.length - 1) {
      g.strokeStyle = '#DADAD9';
      g.setLineDash([2, 6]);
      g.beginPath();
      g.moveTo(PAD, y + 25);
      g.lineTo(WIDTH - PAD, y + 25);
      g.stroke();
    }
  });
  return canvas;
}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not draw the receipt.'))), type, 0.92);
  });

/** A one-page PDF holding a single JPEG. */
function pdfOf(jpeg: Uint8Array<ArrayBuffer>, width: number, height: number): Blob {
  const encoder = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (chunk: string | Uint8Array<ArrayBuffer>) => {
    const data = typeof chunk === 'string' ? encoder.encode(chunk) : chunk;
    parts.push(data);
    length += data.length;
  };
  const object = (body: string, stream?: Uint8Array<ArrayBuffer>) => {
    offsets.push(length);
    add(`${offsets.length} 0 obj\n${body}\n`);
    if (stream) {
      add('stream\n');
      add(stream);
      add('\nendstream\n');
    }
    add('endobj\n');
  };
  const [w, h] = [width / 4, height / 4];
  const content = encoder.encode(`q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`);
  add('%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
  );
  object(
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
    jpeg,
  );
  object(`<< /Length ${content.length} >>`, content);
  const xref = length;
  add(
    `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets
      .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
      .join('')}trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
  );
  return new Blob(parts, { type: 'application/pdf' });
}

/** Opens the phone's share sheet, or downloads where there isn't one. */
export async function shareReceipt(ticket: Ticket, kind: 'image' | 'pdf'): Promise<void> {
  const canvas = await draw(ticket);
  const blob =
    kind === 'image'
      ? await toBlob(canvas, 'image/png')
      : pdfOf(
          new Uint8Array(await (await toBlob(canvas, 'image/jpeg')).arrayBuffer()),
          canvas.width,
          canvas.height,
        );
  const name = `hie-receipt-${ticket.id.slice(0, 8)}.${kind === 'image' ? 'png' : 'pdf'}`;
  const file = new File([blob], name, { type: blob.type });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      // Not allowed right now: fall through to a download.
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
