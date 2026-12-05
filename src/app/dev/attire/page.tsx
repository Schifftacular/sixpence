import { notFound } from "next/navigation";
import { DevAttire } from "./dev-attire";

// Development-only preview of the attire engine, without a wedding or sign-in.
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DevAttire />;
}
