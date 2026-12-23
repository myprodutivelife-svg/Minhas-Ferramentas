import React, { useEffect, useRef, useState } from 'react';

interface NewBlankChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (barCount: number) => void;
}

export const NewBlankChartModal: React.FC<NewBlankChartModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
}) => {
  const [barCountText, setBarCountText] = useState('8');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setBarCountText('8');
    setErrorMsg(null);
    const tid = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 20);
    return () => window.clearTimeout(tid);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(barCountText.trim(), 10);
    if (isNaN(parsed) || parsed < 1 || parsed > 128) {
      setErrorMsg('Digite uma quantidade válida entre 1 e 128 compassos.');
      inputRef.current?.focus();
      return;
    }
    onConfirm(parsed);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-blank-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg text-light-on-surface flex flex-col gap-gutter-md shadow-sm"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h2
              id="new-blank-modal-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Nova cifra em branco
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Quantos compassos você deseja inserir?
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Quantidade de compassos vazios
          </span>
          <input
            ref={inputRef}
            id="blank-bars-count-input"
            type="number"
            min={1}
            max={128}
            value={barCountText}
            onChange={(e) => {
              setBarCountText(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="Ex: 8, 12, 16, 32"
            className="w-full px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-title-lg text-light-on-surface tabular-nums focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
          />
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Todos os compassos serão criados vazios, prontos para você preencher.
          </span>
          {errorMsg && (
            <span className="font-body text-body-sm text-light-error">{errorMsg}</span>
          )}
        </label>

        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container transition-colors"
          >
            Cancelar
          </button>
          <button
            id="confirm-blank-chart-btn"
            type="submit"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span>Criar cifra</span>
          </button>
        </div>
      </form>
    </div>
  );
};
