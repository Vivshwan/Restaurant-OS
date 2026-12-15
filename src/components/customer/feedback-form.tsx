"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Loader } from "@/components/shared/loader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { features } from "@/config/features";
import { MAX_FEEDBACK_COMMENT_LENGTH } from "@/validations/feedback";
import type { OrderScope } from "@/validations/order";

const ratingLabels = ["Poor", "Fair", "Good", "Great", "Excellent"];

export function FeedbackForm({ scope, skipPath, tags }: { scope: OrderScope; skipPath: string; tags?: readonly string[] }) {
  const router = useRouter();
  const submitting = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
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
    <form onSubmit={submit} className="space-y-3" aria-busy={isSubmitting}>
      <h2 id="feedback" tabIndex={-1} className="scroll-mt-5 rounded-detail text-center font-display text-2xl font-semibold text-accent-text">How was your dining experience?</h2>
      <fieldset disabled={isSubmitting} className="space-y-2">
        <legend className="sr-only">Rating (required)</legend>
        <div className="grid grid-cols-5 gap-1">
          {ratingLabels.map((label, index) => {
            const value = index + 1;
            return (
              <label key={label} className="min-w-0 cursor-pointer">
                <input type="radio" name="rating" value={value} required checked={rating === value}
                  onChange={() => setRating(value)} className="peer sr-only" />
                <span className="grid min-h-16 min-w-11 justify-items-center gap-0.5 rounded-control px-0.5 py-2 text-center text-xs text-muted-foreground hover:bg-muted peer-checked:bg-warning-subtle peer-checked:font-semibold peer-checked:text-warning peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ring">
                  <span className="relative grid size-7 place-items-center sm:size-8">
                    <Star aria-hidden="true" className="size-full text-accent-text" />
                    {value <= rating && <Star key={rating} aria-hidden="true" className="motion-star absolute inset-0 size-full fill-warning text-warning"
                      style={{ animationDelay: index * 40 + "ms" }} />}
                  </span>
                  <span className="sr-only">{value} {value === 1 ? "star" : "stars"}, </span>{label}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {features.feedbackTags && Boolean(tags?.length) && (
        <div className="flex flex-wrap gap-2" aria-label="Feedback tags">
          {tags?.map((tag) => {
            const lines = comment.split("\n");
            const selected = lines.includes(tag);
            const next = selected ? lines.filter((line) => line !== tag).join("\n") : [comment, tag].filter(Boolean).join("\n");
            return (
              <Button key={tag} type="button" variant={selected ? "default" : "outline"} className="guest-choice rounded-full text-xs"
                aria-pressed={selected} disabled={isSubmitting || next.length > MAX_FEEDBACK_COMMENT_LENGTH}
                onClick={() => setComment(next)}>{tag}</Button>
            );
          })}
        </div>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor="comment">Comment (optional)</Label>
        <textarea id="comment" name="comment" rows={3} maxLength={MAX_FEEDBACK_COMMENT_LENGTH} disabled={isSubmitting}
          aria-describedby="comment-count" value={comment} onChange={(event) => setComment(event.target.value)}
          placeholder="Write your thoughts…"
          className="min-h-20 w-full rounded-control border border-control-border bg-muted px-3 py-2 text-base placeholder:text-muted-foreground" />
        <p id="comment-count" className="text-right text-xs tabular-nums text-muted-foreground">{comment.length} / {MAX_FEEDBACK_COMMENT_LENGTH}</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="grid gap-1">
        <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? <Loader label="Sending feedback" /> : error ? "Try again" : "Submit feedback"}</Button>
        {!isSubmitting && <Button variant="quiet" asChild><Link href={skipPath} aria-label="Skip feedback">Skip</Link></Button>}
      </div>
    </form>
  );
}
