import { PublicProblem } from "@/components/shared/public-problem";
import { PublicShell } from "@/components/shared/public-shell";

export default function NotFound() {
  return (
    <PublicShell>
      <main id="main-content" tabIndex={-1}><PublicProblem /></main>
    </PublicShell>
  );
}
