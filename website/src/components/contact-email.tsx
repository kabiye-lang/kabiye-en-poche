import { useId } from "react";

import { useCopyText } from "@/hooks/use-copy-text";

/** The one place the address is written. */
export const CONTACT_EMAIL = "hello@kabiye-en-poche.org";

type ContactEmailProps = {
  labels: { copy: string; copied: string; failed: string };
  className?: string;
};

/** The address as text, for a visitor whose browser has no mail app behind `mailto:`.
    It takes the text colour of its ground. */
export default function ContactEmail({ labels, className = "" }: ContactEmailProps) {
  const addressId = useId();
  const { status, copy } = useCopyText();

  return (
    <div className={`flex flex-wrap items-center gap-x-[12px] gap-y-2 ${className}`}>
      <span id={addressId} className="text-[1.0625rem] select-all [overflow-wrap:anywhere]">
        {CONTACT_EMAIL}
      </span>
      <button
        type="button"
        onClick={() => copy(CONTACT_EMAIL)}
        aria-describedby={addressId}
        className="min-h-11 rounded-full border-[1.5px] border-current px-[16px] py-2 text-[0.875rem] font-semibold"
      >
        {status === "copied" ? labels.copied : labels.copy}
      </button>
      {/* Always mounted, so a screen reader announces the change. */}
      <p role="status" className={status === "failed" ? "w-full text-[0.875rem]" : "sr-only"}>
        {status === "copied" ? labels.copied : status === "failed" ? labels.failed : ""}
      </p>
    </div>
  );
}
