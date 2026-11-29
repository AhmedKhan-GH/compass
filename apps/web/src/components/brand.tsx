import Image from "next/image";
import Link from "next/link";
import { Wordmark } from "@compass/ui";

/** The approved Compass mark from the central organization assets site. */
export const MARK_SRC = "https://ahmedkhan-gh.github.io/organization/assets/compass-icon-minerals.svg";

/** The mark and the wordmark at the start of the command bar, linking to the catalog. */
export function Brand() {
  return (
    <Link href="/" className="sb-wordmark-link brand">
      <Image src={MARK_SRC} alt="" width={32} height={32} unoptimized className="brand-mark" />
      <Wordmark>Compass</Wordmark>
    </Link>
  );
}
