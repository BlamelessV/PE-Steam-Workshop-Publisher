import { useEffect, useId, useRef, type ReactNode } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { translate, type Language } from '../utils/i18n';

export function Dialog({ title, lang, children, onClose, wide }: {
  title: string;
  lang: Language;
  children: ReactNode;
  onClose?: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={heading} className={wide ? 'wide' : ''}
      onCancel={event => { event.preventDefault(); onClose?.(); }}>
      <div className="dialog-head row">
        <h2 id={heading}>{title}</h2>
        {onClose && <button className="icon" aria-label={translate(lang)('close')} onClick={onClose}><X /></button>}
      </div>
      {children}
    </dialog>
  );
}

export function WorkshopLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a target="_blank" rel="noreferrer" href={href} onClick={event => {
      if (window.electronAPI?.isDesktop) {
        event.preventDefault();
        void window.electronAPI.openExternalUrl(href);
      }
    }}>{children} <ExternalLink size={15} /></a>
  );
}
