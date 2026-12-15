import { connection } from "next/server";
import { Suspense } from "react";

async function Marker() {
  await connection();
  return null;
}

/** Marks a route as request-time so its generateMetadata() may read params. Renders nothing. */
export function DynamicMarker() {
  return (
    <Suspense fallback={null}>
      <Marker />
    </Suspense>
  );
}
