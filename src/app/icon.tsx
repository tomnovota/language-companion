import { ImageResponse } from "next/og";
import { AppIconImage } from "./appIcon";

// Two sizes for browsers and the manifest: /icon/small and /icon/large.
export function generateImageMetadata() {
  return [
    { id: "small", size: { width: 192, height: 192 }, contentType: "image/png" },
    { id: "large", size: { width: 512, height: 512 }, contentType: "image/png" }
  ];
}

export default function Icon({ id }: { id: string }) {
  const size = id === "small" ? 192 : 512;
  return new ImageResponse(<AppIconImage size={size} />, { width: size, height: size });
}
