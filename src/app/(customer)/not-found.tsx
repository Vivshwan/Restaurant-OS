import { MapPinOff } from "lucide-react";
import Link from "next/link";
import { GuestTheme } from "@/components/customer/guest-theme";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function CustomerNotFound() {
  return (
    <GuestTheme className="min-h-dvh px-4 py-12">
      <Card className="mx-auto max-w-112 space-y-4 p-5">
        <MapPinOff aria-hidden="true" className="size-7 text-accent-text" />
        <h1 className="font-display text-3xl font-semibold text-accent-text">Table or order unavailable</h1>
        <p className="text-sm text-muted-foreground">Check the link, scan the QR code at your table, or sign in with the phone number used to place the order.</p>
        <Button asChild variant="outline"><Link href="/">Go to home page</Link></Button>
      </Card>
    </GuestTheme>
  );
}
