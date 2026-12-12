import { notFound } from "next/navigation";
import DevContactsPage from "./DevContactsPage";

export default function DevPage() {
  if (process.env.NEXT_PUBLIC_DEV_MODE !== "true") {
    notFound();
  }

  return <DevContactsPage />;
}
