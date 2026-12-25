import { AuthForm } from "@/components/auth-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const { reset } = await searchParams;
  return (
    <AuthForm
      mode="login"
      notice={reset === "1" ? "Ton mot de passe a été modifié. Connecte-toi avec le nouveau." : undefined}
    />
  );
}
