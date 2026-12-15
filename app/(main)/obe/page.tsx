import { Suspense } from "react";
import { Conversation } from "@/components/client/conversation";

/** A new conversation. Obe files it in its department's folder once it knows what it is about. */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <Conversation
        sessionId={null}
        goTo
        name="Obe"
        messages={[]}
        threadClass="thread hello"
        before={<h1>¿En qué te ayudo?</h1>}
        placeholder="Escribe a Obe…"
      />
    </Suspense>
  );
}
