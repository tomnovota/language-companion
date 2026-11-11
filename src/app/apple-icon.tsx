import { ImageResponse } from "next/og";
import { AppIconImage } from "./appIcon";

// The home-screen icon of iPhones and iPads.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<AppIconImage size={180} />, size);
}
