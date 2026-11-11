import type { MetadataRoute } from "next";

// Lets phones add the app to the home screen and open it full screen (a progressive web app).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Language Companion",
    short_name: "Companion",
    description: "Translate photos, text and conversations, and learn from them.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8f8f3",
    theme_color: "#f8f8f3",
    icons: [
      { src: "/icon/small", sizes: "192x192", type: "image/png" },
      { src: "/icon/large", sizes: "512x512", type: "image/png" },
      { src: "/icon/large", sizes: "512x512", type: "image/png", purpose: "maskable" }
    ]
  };
}
