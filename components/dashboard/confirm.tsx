"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";

type Props = { open: boolean; title: string; description: string; action: string; busy: boolean; onConfirm: () => void; onClose: () => void };

/** Asks before something is removed for good. */
export function Confirm({ open, title, description, action, busy, onConfirm, onClose }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader title={title} description={description} />
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={onConfirm} className="bg-red-600 text-white hover:bg-red-700">{action}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
