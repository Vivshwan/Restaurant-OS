import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth";

export function LogoutButton() {
  return (
    <form action={async () => {
      "use server";
      await signOut({ redirectTo: "/" });
    }}>
      <Button type="submit" variant="outline">Log out</Button>
    </form>
  );
}
