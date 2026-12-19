import { Screen } from "./screen";
export const metadata = { title: "Portal login" };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  return (
    <Screen
      mode="login"
      notice={
        notice === "expired"
          ? "This link has expired or was opened in another browser. Try logging in or request a new link."
          : notice === "changed"
            ? "Your password was saved. Log in with your new password."
            : undefined
      }
    />
  );
}
