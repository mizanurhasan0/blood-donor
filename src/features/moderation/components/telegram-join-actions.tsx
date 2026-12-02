"use client";

import { Check, X } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { translate } from "@/lib/i18n/format";
import { useT } from "@/lib/i18n/locale-context";
import { reviewTelegramJoinAction } from "../actions";
import { useModerationFeedback, useModerationText } from "./moderation-feedback";

export function TelegramJoinActions({ userId }: { userId: string }) {
  const t = useT();
  const text = useModerationText().telegram;
  const notify = useModerationFeedback();
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState<"added" | "rejected" | null>(null);

  function decide(decision: "added" | "rejected") {
    setChoice(decision);
    startTransition(async () => {
      const result = await reviewTelegramJoinAction(userId, decision);
      if (result.ok) notify("success", text.done);
      else notify("error", translate(t.feedback, result.error));
    });
  }

  return (
    <div className="mt-auto flex flex-wrap gap-2">
      <Button
        size="sm"
        disabled={pending}
        pending={pending && choice === "added"}
        onClick={() => decide("added")}
      >
        <Check className="size-4" aria-hidden="true" />
        {text.added}
      </Button>
      <Button size="sm" variant="danger" disabled={pending} onClick={() => decide("rejected")}>
        <X className="size-4" aria-hidden="true" />
        {text.reject}
      </Button>
    </div>
  );
}
