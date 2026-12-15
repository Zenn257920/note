import { ImageResponse } from "next/og";

import { NOTEBOOK_LOGO_DATA_URI } from "@/lib/logo";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <img
        src={NOTEBOOK_LOGO_DATA_URI}
        alt=""
        width={512}
        height={512}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    ),
    size,
  );
}
