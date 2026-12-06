import { notFound } from "next/navigation";
import { DevHearts } from "./dev-hearts";

// Development-only preview of "You both loved it", without a wedding or sign-in. Fictional data.
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DevHearts />;
}
