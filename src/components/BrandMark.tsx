import { NOTEBOOK_LOGO_DATA_URI } from "@/lib/logo";

export default function BrandMark() {
  return (
    <div className="brand-mark">
      {/* eslint-disable-next-line @next/next/no-img-element -- embedded data-URI logo */}
      <img src={NOTEBOOK_LOGO_DATA_URI} alt="Notebook logo" width={42} height={42} />
    </div>
  );
}
