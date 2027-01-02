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
  heading,
  align = "left",
  editTab,
  editLabel = "Edit Section",
  compact = false,
}: AboutTaglineHeadingProps) {
  const { user } = useAuth();
  const isCentered = align === "center";

  return (
    <motion.div
      initial={{ opacity: 0.9, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={`relative ${compact ? "mb-4" : "mb-6 sm:mb-8"} ${
        isCentered ? "text-center mx-auto" : "text-left"
      }`}
    >
      <div
        className={`flex items-center gap-4 flex-wrap ${
          isCentered ? "justify-center" : "justify-between"
        }`}
      >
        <h2
          style={{
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            textWrap: "balance",
          }}
          className="text-xl sm:text-2xl lg:text-[28px] font-extrabold text-neutral-950 uppercase tracking-[0.04em] leading-tight m-0"
        >
          {heading}
        </h2>

        {isOperatorRole(user?.role) && editTab && (
          <Link
            to={`/EditVisionMission?tab=${editTab}`}
            className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-950 hover:bg-neutral-950 hover:text-white border border-neutral-900 bg-white rounded-none px-3.5 py-2 transition-colors whitespace-nowrap no-underline"
          >
            {editLabel}
          </Link>
        )}
      </div>
    </motion.div>
  );
}
