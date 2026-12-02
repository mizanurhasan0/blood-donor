"use client";

import { Check, X } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/field";
import { translate } from "@/lib/i18n/format";
import { useT } from "@/lib/i18n/locale-context";
import { reviewDonorAction } from "../actions";
import { useModerationFeedback, useModerationText } from "./moderation-feedback";

export function DonorReviewActions({ userId }: { userId: string }) {
  const t = useT();
  const text = useModerationText();
  const copy = text.donors;
  const notify = useModerationFeedback();
  const [pending, startTransition] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const noteId = `donor-note-${userId}`;

  function decide(decision: "approved" | "rejected") {
    startTransition(async () => {
      const result = await reviewDonorAction(userId, decision, note);
      if (!result.ok) {
        notify("error", translate(t.feedback, result.error));
        return;
      }
      setRejecting(false);
      notify("success", text.telegram.done);
    });
  }

  return (
    <div className="mt-auto flex flex-wrap gap-2">
      <Button size="sm" disabled={pending} onClick={() => decide("approved")}>
        <Check className="size-4" aria-hidden="true" />
        {copy.approve}
      </Button>
      <Button size="sm" variant="danger" disabled={pending} onClick={() => setRejecting(true)}>
        <X className="size-4" aria-hidden="true" />
        {copy.reject}
      </Button>
      <Dialog
        open={rejecting}
        onClose={() => setRejecting(false)}
        title={copy.rejectTitle}
        description={copy.rejectDescription}
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            decide("rejected");
          }}
        >
          <Field id={noteId} label={copy.noteLabel} optional>
            <Textarea
              id={noteId}
              rows={3}
              maxLength={300}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setRejecting(false)} disabled={pending}>
              {copy.cancel}
            </Button>
            <Button type="submit" variant="danger" pending={pending}>
              {copy.reject}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
