import { redirect } from "next/navigation";

export default function Home() {
  // Public marketing page lands in Phase 4; until then the root
  // forwards to the app (proxy bounces signed-out users to /login).
  redirect("/dashboard");
}
