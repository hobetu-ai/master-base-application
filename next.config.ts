import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The idle badge covers the sidebar footer; errors still surface.
  devIndicators: false,
  async redirects() {
    return [
      { source: "/ajustes", destination: "/ajustes/preferencias", permanent: false },
      { source: "/ajustes/agentes", destination: "/ajustes/agentes/obe", permanent: false },
      // There is no apps index: navigation lives in the sidebar only.
      { source: "/apps", destination: "/apps/pedidos", permanent: false },
      // Emails y reuniones became two departments: Correos and Reuniones.
      { source: "/apps/emails/reuniones/:path*", destination: "/apps/reuniones/:path*", permanent: false },
      // One agent: the per-agent chats became Obe's conversations.
      { source: "/agentes/:path*", destination: "/obe", permanent: false },
    ];
  },
};

export default nextConfig;
