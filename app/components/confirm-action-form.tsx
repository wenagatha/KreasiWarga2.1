"use client";

import { useId, useRef, type FormEvent, type ReactNode } from "react";

export function ConfirmActionForm({
  action,
  children,
  confirmMessage,
  confirmTitle = "Hapus lomba?",
  confirmActionLabel = "Hapus lomba",
  returnTo,
  intent,
}: {
  action: (data: FormData) => Promise<void>;
  children: ReactNode;
  confirmMessage: string;
  confirmTitle?: string;
  confirmActionLabel?: string;
  returnTo: string;
  intent: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmedRef = useRef(false);
  const dialogId = useId();

  function confirmSubmit(event: FormEvent<HTMLFormElement>) {
    if (confirmedRef.current) {
      confirmedRef.current = false;
      return;
    }

    event.preventDefault();
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal();
    }
  }

  function submitConfirmedAction() {
    confirmedRef.current = true;
    dialogRef.current?.close();
    formRef.current?.requestSubmit();
  }

  return (
    <form ref={formRef} action={action} className="kw-form" onSubmit={confirmSubmit}>
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="return_to" value={returnTo} />
      {children}
      <dialog
        ref={dialogRef}
        className="confirm-dialog"
        aria-labelledby={`${dialogId}-title`}
        aria-describedby={`${dialogId}-message`}
      >
        <div className="confirm-body">
          <div className="confirm-heading">
            <span className="confirm-icon" aria-hidden="true">!</span>
            <div>
            <h2 id={`${dialogId}-title`}>{confirmTitle}</h2>
              <p id={`${dialogId}-message`}>{confirmMessage}</p>
            </div>
          </div>
          <div className="confirm-actions">
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => dialogRef.current?.close()}>
              Batal
            </button>
            <button className="btn btn-sm confirm-yes" type="button" onClick={submitConfirmedAction}>
              {confirmActionLabel}
            </button>
          </div>
        </div>
      </dialog>
    </form>
  );
}
