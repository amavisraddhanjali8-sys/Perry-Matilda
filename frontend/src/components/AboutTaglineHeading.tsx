import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useAuth } from "../Context/AuthContext";
import { isOperatorRole } from "../../../shared/roleHelpers";

interface AboutTaglineHeadingProps {
  kicker?: string;
  heading: string;
  tagline?: string;
  align?: "center" | "left";
  editTab?: string;
  editLabel?: string;
  compact?: boolean;
}

export default function AboutTaglineHeading({
  kicker,
  heading,
  tagline,
  align = "center",
  editTab,
  editLabel = "Edit Section",
  compact = false,
}: AboutTaglineHeadingProps) {
  const { user } = useAuth();
  const isCentered = align === "center";

  return (
    <motion.div
      initial={{ opacity: 0.85, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className={`relative ${compact ? "mb-4" : "mb-6 sm:mb-8"} ${
        isCentered ? "text-center mx-auto max-w-2xl" : "text-left"
      }`}
    >
      {(kicker || (isOperatorRole(user?.role) && editTab)) && (
        <div
          className={`flex items-center gap-3 mb-2 ${
            isCentered ? "justify-center" : "justify-between flex-wrap"
          }`}
        >
          {kicker && (
            <span className="text-xs font-bold tracking-[0.18em] uppercase text-teal-800">
              {kicker}
            </span>
          )}
          {isOperatorRole(user?.role) && editTab && (
            <Link
              to={`/EditVisionMission?tab=${editTab}`}
              className="text-xs font-semibold text-[#0e4b5d] hover:text-[#09323e] border border-slate-200 bg-white rounded-xl px-3 py-1 transition-colors whitespace-nowrap no-underline"
            >
              {editLabel}
            </Link>
          )}
        </div>
      )}

      <div className={`flex flex-col ${isCentered ? "items-center" : "items-start"}`}>
        <h2
          style={{
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            textWrap: "balance",
          }}
          className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight m-0"
        >
          {heading}
        </h2>
        <div
          aria-hidden="true"
          className="mt-2.5 h-1 w-14 rounded-full bg-gradient-to-r from-[#0e4b5d] to-[#c85a32]"
        />
      </div>

      {tagline && (
        <p
          style={{ textWrap: "balance" }}
          className={`mt-3 text-sm sm:text-base leading-relaxed text-slate-600 font-normal ${
            isCentered ? "mx-auto max-w-xl" : "max-w-xl"
          }`}
        >
          {tagline}
        </p>
      )}
    </motion.div>
  );
}
