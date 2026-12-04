import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default function AdminNotFound() {
  return (
    <EmptyState title="Admin page not found" description="Choose a section from the navigation or return to the dashboard.">
      <Button asChild><Link href="/admin/dashboard">Back to dashboard</Link></Button>
    </EmptyState>
  );
}
