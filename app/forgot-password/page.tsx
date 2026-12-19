import { Screen } from "../login/screen";
export const metadata = { title: "Forgot password" };
export default async function Forgot({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  return (
    <Screen
      mode="forgot"
      notice={
        notice === "expired"
          ? "This link is invalid or expired. Request a new link and use the same browser."
          : undefined
      }
    />
  );
}
