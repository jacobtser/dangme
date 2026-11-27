import { SignIn } from "@clerk/nextjs";
import { getTranslations } from "next-intl/server";

const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

export default async function SignInPage() {
  const t = await getTranslations("Home");
  if (!clerkEnabled) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <p>{t("authNotConfigured")}</p>
      </main>
    );
  }
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <SignIn />
    </main>
  );
}
