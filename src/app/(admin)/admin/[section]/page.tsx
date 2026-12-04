import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getAdminSection } from "@/lib/admin-sections";

type Props = { params: Promise<{ section: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;
  return { title: getAdminSection(section) };
}

export default async function AdminPlaceholder({ params }: Props) {
  const { section } = await params;
  const title = getAdminSection(section);
  if (!title) notFound();

  return (
    <>
      <PageHeader title={title} />
      <EmptyState title="Coming soon" />
    </>
  );
}
