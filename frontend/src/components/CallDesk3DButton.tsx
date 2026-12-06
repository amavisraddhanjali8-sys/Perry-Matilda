import { MotionConfig, motion } from "framer-motion";
import { FiPhoneCall } from "react-icons/fi";
import { formatTelHref } from "../../../shared/footerConsultationHelpers";

export interface CallDesk3DButtonProps {
  phone: string;
  departmentTitle?: string;
  label?: string;
  className?: string;
}

export default function CallDesk3DButton({
  phone,
  departmentTitle,
  label = "Call Desk",
  className = "",
}: CallDesk3DButtonProps) {
  const telHref = formatTelHref(phone);
  const ariaLabel = departmentTitle
    ? `Call ${departmentTitle} at ${phone}`
    : `Call ${phone}`;

  return (
    <MotionConfig reducedMotion="user">
      <motion.a
        href={telHref}
        aria-label={ariaLabel}
        data-testid="call-desk-3d-btn"
        whileHover={{ y: -2, scale: 1.018 }}
        whileTap={{ y: 3, scale: 0.985 }}
        transition={{ type: "spring", stiffness: 520, damping: 28 }}
        className={`group relative isolate overflow-hidden inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#0e4b5d] bg-[#0e4b5d] hover:bg-[#09323e] !text-white no-underline cursor-pointer select-none shadow-sm transition-colors duration-150 ${className}`}
      >
        <span
          aria-hidden="true"
          className="relative z-10 w-6 h-6 rounded-full bg-white/15 border border-white/30 flex items-center justify-center shrink-0"
        >
          <span className="silent-ring-wave silent-ring-wave-1 !border-white/65" />
          <motion.span
            animate={{
              rotate: [0, -14, 14, -10, 10, 0],
            }}
            transition={{
              duration: 1.6,
              repeat: Infinity,
              repeatDelay: 2.2,
              ease: "easeInOut",
            }}
            className="inline-flex items-center justify-center"
          >
            <FiPhoneCall className="text-[12px] text-white stroke-[2.5]" />
          </motion.span>
        </span>

        <span className="relative z-10 text-xs font-bold tracking-wide text-white whitespace-nowrap">
          {label}
        </span>
      </motion.a>
    </MotionConfig>
  );
}
