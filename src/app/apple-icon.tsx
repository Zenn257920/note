import { ImageResponse } from "next/og";

import { NOTEBOOK_LOGO_DATA_URI } from "@/lib/logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <img
        src={NOTEBOOK_LOGO_DATA_URI}
        alt=""
        width={180}
        height={180}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    ),
    size,
  );
}
