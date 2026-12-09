import type { MetadataRoute } from "next";

/** Gör appen installerbar som webbapp (Dock på Mac, hemskärm på telefon). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Optely Admin",
    short_name: "Optely Admin",
    description: "Ekonomi, fakturor och investeringar.",
    lang: "sv-FI",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
