'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ImageOff, X } from 'lucide-react';
import { resolveMediaUrl } from '@/lib/adminApi';
import type { Notice } from '@/lib/admin';

const BUTTON = {
  primary: 'bg-ink text-white hover:bg-ink/85',
  plain: 'border border-borderStrong bg-white text-ink hover:bg-sand',
  danger: 'bg-red-700 text-white hover:bg-red-800',
  dangerPlain: 'border border-borderStrong bg-white text-red-700 hover:bg-red-50',
};

/** While its action runs, the button is off, so nothing is sent twice. */
export function Button({
  kind = 'plain',
  onClick,
  busy = false,
  className = '',
  children,
  ...rest
}: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  kind?: keyof typeof BUTTON;
  onClick?: () => unknown;
  busy?: boolean;
}) {
  const [running, setRunning] = useState(false);
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || busy || running}
      onClick={
        onClick &&
        (async () => {
          setRunning(true);
          try {
            await onClick();
          } finally {
            setRunning(false);
          }
        })
      }
      className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold transition-colors disabled:opacity-50 sm:min-h-9 ${BUTTON[kind]} ${className}`}
    >
      {children}
    </button>
  );
}

const TONE = {
  good: 'bg-green-50 text-green-800',
  wait: 'bg-amberSoft text-amber-900',
  bad: 'bg-red-50 text-red-800',
  quiet: 'bg-sand text-inkMuted',
};
export type Tone = keyof typeof TONE;

export function Badge({ tone = 'quiet', children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${TONE[tone]}`}
    >
      {children}
    </span>
  );
}

export function PageHead({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {note && <p className="mt-1 max-w-prose text-sm text-inkMuted">{note}</p>}
      </div>
      {children}
    </div>
  );
}

export function Panel({
  title,
  note,
  className = '',
  children,
}: {
  title?: string;
  note?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`rounded-xl border border-stoneBorder bg-white p-4 sm:p-5 ${className}`}>
      {title && <h2 className="text-base font-bold">{title}</h2>}
      {note && <p className="mt-1 text-sm text-inkMuted">{note}</p>}
      {children}
    </section>
  );
}

/** One white box with a line between the rows. */
export function Rows({ children }: { children: React.ReactNode }) {
  return (
    <ul className="divide-y divide-stoneBorder overflow-hidden rounded-xl border border-stoneBorder bg-white">
      {children}
    </ul>
  );
}

export function Row({
  media,
  title,
  badges,
  children,
  actions,
}: {
  media?: React.ReactNode;
  title: React.ReactNode;
  badges?: React.ReactNode;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
        {media}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="min-w-0 break-words text-sm font-semibold">{title}</h3>
            {badges}
          </div>
          <div className="mt-0.5 break-words text-sm text-inkMuted">{children}</div>
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </li>
  );
}

/** A video's cover, or a quiet grey box when it has none or it can't be loaded. */
export function Cover({ url, className = 'w-28' }: { url?: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <div
      className={`flex aspect-video shrink-0 items-center justify-center overflow-hidden rounded-md bg-sand ${className}`}
    >
      {url && !broken ? (
        <img
          src={resolveMediaUrl(url)}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <ImageOff aria-hidden className="h-4 w-4 text-inkLight" />
      )}
    </div>
  );
}

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

/** Tabs of a page. Each has its own address, so a link can open it. */
export function Tabs({ page, tabs, active }: { page: string; tabs: TabItem[]; active: string }) {
  return (
    <nav
      aria-label="Sections of this page"
      className="-mx-4 mb-4 flex gap-5 overflow-x-auto border-b border-stoneBorder px-4 sm:mx-0 sm:px-0"
    >
      {tabs.map((t) => (
        <a
          key={t.id}
          href={`#${page}/${t.id}`}
          aria-current={t.id === active ? 'page' : undefined}
          className={`flex shrink-0 items-center gap-1.5 border-b-2 py-2.5 text-sm font-semibold ${
            t.id === active
              ? 'border-ink text-ink'
              : 'border-transparent text-inkMuted hover:text-ink'
          }`}
        >
          {t.label}
          <Count n={t.count} />
        </a>
      ))}
    </nav>
  );
}

/** How many wait for a decision. Nothing at zero. */
export function Count({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span className="min-w-5 rounded-full bg-terracottaHover px-1.5 text-center text-xs font-bold leading-5 text-white">
      {n > 99 ? '99+' : n}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

// 16px on phones: with smaller text an iPhone zooms the page in when a field is tapped.
export const FIELD =
  'w-full rounded-lg border border-borderStrong bg-white px-3 py-2 text-base placeholder:text-inkLight sm:text-sm';

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (props: { id: string; className: string }) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      {children({ id, className: FIELD })}
      {hint && <p className="mt-1 text-xs text-inkMuted">{hint}</p>}
    </div>
  );
}

export function Switch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        <p id={`${id}-hint`} className="text-sm text-inkMuted">
          {hint}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={`${id}-hint`}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-petrol' : 'bg-inkLight'
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </button>
    </div>
  );
}

/** Opens from the bottom on a phone and in the middle on a computer. */
export function Dialog({
  title,
  onClose,
  footer,
  children,
}: {
  title: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="mx-0 mb-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-white p-0 text-ink open:flex sm:m-auto sm:max-w-xl sm:rounded-2xl"
    >
      <div className="flex min-h-0 w-full flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-stoneBorder py-3 pl-5 pr-3">
          <h2 id={titleId} className="min-w-0 break-words py-1.5 text-lg font-bold leading-snug">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => ref.current?.close()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-inkMuted hover:bg-sand"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-stoneBorder px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3.5">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}

/** Asks before something that is hard to undo. */
export function Confirm({
  title,
  action,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  action: string;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            kind="danger"
            onClick={async () => {
              if (await onConfirm()) onClose();
            }}
          >
            {action}
          </Button>
        </>
      }
    >
      <p className="text-sm text-inkMuted">{children}</p>
    </Dialog>
  );
}

/** The result of the last action. A popover, so it also shows above an open dialog. */
export function Toast({ notice, onDone }: { notice: Notice | null; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!notice || !el) return;
    el.hidePopover();
    el.showPopover();
    const timer = setTimeout(onDone, notice.bad ? 9000 : 4000);
    return () => {
      clearTimeout(timer);
      el.hidePopover();
    };
  }, [notice, onDone]);
  return (
    <div
      ref={ref}
      popover="manual"
      role={notice?.bad ? 'alert' : 'status'}
      className={`fixed inset-x-0 bottom-auto top-[max(0.75rem,env(safe-area-inset-top))] m-0 mx-auto w-[calc(100%-2rem)] max-w-md rounded-lg px-4 py-3 text-sm font-medium text-white lg:bottom-8 lg:top-auto ${
        notice?.bad ? 'bg-red-700' : 'bg-ink'
      }`}
    >
      {notice?.text}
    </div>
  );
}
