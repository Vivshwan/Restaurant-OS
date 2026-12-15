import { CircleAlert, MapPinOff } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function PublicProblem({ retry }: { retry?: () => void }) {
  const Icon = retry ? CircleAlert : MapPinOff;
  return (
    <section className="mx-auto w-full max-w-lg px-5 py-16 sm:px-8 sm:py-20">
      <div className="border-t border-primary pt-6">
        <Icon className="size-6 text-accent-text" aria-hidden="true" />
        <h1 className="mt-4 font-display text-display text-accent-text">
          {retry ? "This page couldn’t load" : "Page not found"}
        </h1>
        <p className="mt-3 max-w-copy text-muted-foreground">
          {retry
            ? "Try loading the page again, or return to the home page."
            : "Check the address or return to the home page."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {retry && <Button type="button" onClick={retry}>Reload page</Button>}
          <Button asChild variant={retry ? "secondary" : "primary"}><Link href="/">Go to home page</Link></Button>
        </div>
      </div>
    </section>
  );
}
