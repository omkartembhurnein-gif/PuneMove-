import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import WelcomeExperience from "@/components/WelcomeExperience";

export const dynamic = "force-dynamic";

export default async function WelcomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <WelcomeExperience displayName={user.displayName} />;
}
