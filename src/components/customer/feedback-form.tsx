"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Loader } from "@/components/shared/loader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { MAX_FEEDBACK_COMMENT_LENGTH } from "@/validations/feedback";
import type { OrderScope } from "@/validations/order";

const ratingLabels = ["Poor", "Fair", "Good", "Great", "Excellent"];

export function FeedbackForm({ scope, skipPath }: { scope: OrderScope; skipPath: string }) {
  const router = useRouter();
  const submitting = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rating, setRating] = useState(0);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    const form = new FormData(event.currentTarget);
    submitting.current = true;
    setIsSubmitting(true);
    setError("");

    const fallback = "Could not submit your feedback. Try again.";
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...scope, rating: Number(form.get("rating")), comment: form.get("comment") }),
      });
      if (response.ok || response.status === 409 || response.status === 403) {
        router.refresh();
        return;
      }

      const body = await response.json().catch(() => null) as { error?: string } | null;
      setError(body?.error || fallback);
    } catch {
      setError(fallback);
    }

    submitting.current = false;
    setIsSubmitting(false);
  }

  return (
    <form onSubmit={submit} className="space-y-5" aria-busy={isSubmitting}>
      <h2 id="feedback" tabIndex={-1} className="w-fit scroll-mt-5 rounded-detail font-display text-section text-primary">How was your visit?</h2>
      <fieldset disabled={isSubmitting} className="space-y-2">
        <legend className="text-sm font-medium">Rating (required)</legend>
        <div className="grid max-w-md grid-cols-5 gap-1">
          {ratingLabels.map((label, index) => {
            const value = index + 1;
            return (
              <label key={label} className="min-w-0 cursor-pointer">
                <input type="radio" name="rating" value={value} required checked={rating === value}
                  onChange={() => setRating(value)} className="peer sr-only" />
                <span className="grid min-h-16 min-w-11 justify-items-center gap-0.5 rounded-control px-0.5 py-2 text-center text-xs text-muted-foreground hover:bg-muted peer-checked:bg-warning-subtle peer-checked:font-semibold peer-checked:text-warning peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ring">
                  <Star aria-hidden="true" className={cn("size-7", value <= rating ? "fill-warning text-warning" : "text-muted-foreground")} />
                  <span className="sr-only">{value} {value === 1 ? "star" : "stars"}, </span>{label}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="grid gap-2">
        <Label htmlFor="comment">Comment (optional)</Label>
        <textarea id="comment" name="comment" rows={4} maxLength={MAX_FEEDBACK_COMMENT_LENGTH} disabled={isSubmitting}
          className="min-h-24 w-full rounded-control border border-control-border bg-card px-3 py-2 text-base" />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? <Loader label="Sending feedback" /> : "Send feedback"}</Button>
        {!isSubmitting && <Button variant="quiet" asChild><Link href={skipPath}>Skip feedback</Link></Button>}
      </div>
    </form>
  );
}
