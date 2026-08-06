import type { MetadataRoute } from "next";

// Installable PWA (spec §3: PWA-first mobile strategy). The offline
// check-in queue already works; a service worker for full offline pages
// can come later without changing this manifest.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FaithFlow",
    short_name: "FaithFlow",
    description:
      "Church management and discipleship for Filipino churches.",
    start_url: "/me",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#171717",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
