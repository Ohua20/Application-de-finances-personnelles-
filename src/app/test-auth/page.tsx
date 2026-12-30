import { notFound } from "next/navigation";
import TestAuthPage from "./test-auth-client";

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <TestAuthPage />;
}
