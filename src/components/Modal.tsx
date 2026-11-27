"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  title: string;
  label?: string;
  onClose: () => void;
  /** Reçoit le formulaire ; lève une erreur pour l'afficher dans la boîte. */
  onSubmit: (fd: FormData) => Promise<unknown>;
  children?: React.ReactNode;
};

export function Modal({ title, label = "Enregistrer", onClose, onSubmit, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => {
      if (d?.open) d.close();
    };
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSubmit(new FormData(e.currentTarget));
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} className="modal" onClose={onClose}>
      <form className="p-6 grid gap-3" onSubmit={submit}>
        <h2 className="text-[26px]">{title}</h2>
        {children}
        {error && (
          <p className="m-0 font-bold" role="alert" style={{ color: "var(--red2)" }}>
            {error}
          </p>
        )}
        <div className="flex gap-2.5 justify-end flex-wrap mt-1.5">
          <button type="button" className="btn" onClick={onClose}>
            Annuler
          </button>
          <button className="btn btn-pri" disabled={busy}>
            {busy ? "Un instant…" : label}
          </button>
        </div>
      </form>
    </dialog>
  );
}
