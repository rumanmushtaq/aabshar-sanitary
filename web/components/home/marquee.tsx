import type { Lang } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n";

/** Only facts the site states elsewhere; nothing invented. */
const ITEMS = [
  "Lead-free brass",
  "10-year leak warranty",
  "Made in Gujranwala",
  "Plastic taps that never rust",
  "Cash on Delivery",
  "320+ dealers in 38 cities",
  "Triple-layer water tanks",
  "Factory direct prices",
  "Free plumber video for every product",
];

/** Slow editorial band of the brand's promises. Two copies side by side make the loop seamless. */
export function Marquee({ lang, dark = false }: { lang: Lang; dark?: boolean }) {
  const t = getT(lang);
  const row = (hidden: boolean) => (
    <div className="mq-row" aria-hidden={hidden || undefined}>
      {ITEMS.map((s, k) => (
        <span key={s} style={{ display: "contents" }}>
          {/* outline, solid, brass italic in turn */}
          <span className={"mq-item " + ["o", "s", "b"][k % 3]}>{t(s)}</span>
          <i className="mq-dot" />
        </span>
      ))}
    </div>
  );
  return (
    <div className={"mq" + (dark ? " dark" : "")} role="marquee" aria-label={t("Why Aabshar")}>
      <div className="mq-track">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
