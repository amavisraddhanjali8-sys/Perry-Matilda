import { Link } from "react-router-dom";
import { FiArrowLeft, FiGrid, FiHome } from "react-icons/fi";
import PageMetadata from "../components/PageMetadata";

export default function NotFound() {
  return (
    <section className="flex-1 flex items-center justify-center bg-[#f8f9fa] px-4 py-20">
      <PageMetadata
        title="Page Not Found (404)"
        description="The requested page could not be found."
        noIndex
      />
      <div className="max-w-lg w-full bg-white border border-neutral-200 rounded-none p-8 sm:p-10 text-center space-y-5">
        <span className="inline-block text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#0e4b5d]">
          404 · Page Not Found
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
          Page Unavailable
        </h1>
        <p className="text-xs sm:text-sm text-neutral-500 leading-relaxed m-0">
          The page you requested could not be found or has moved. Return to the storefront or browse the catalog.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-none !bg-neutral-950 hover:!bg-[#0e4b5d] !text-white text-[11px] font-extrabold uppercase tracking-[0.12em] no-underline transition-colors"
          >
            <FiHome className="text-sm" />
            <span>Back to Home</span>
          </Link>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-none border border-neutral-300 hover:border-neutral-950 !bg-white !text-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.12em] no-underline transition-colors"
          >
            <FiGrid className="text-sm" />
            <span>Browse Shop</span>
          </Link>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-none text-neutral-500 hover:text-neutral-950 text-[11px] font-bold uppercase tracking-[0.12em] bg-transparent border-0 cursor-pointer transition-colors"
          >
            <FiArrowLeft className="text-sm" />
            <span>Go Back</span>
          </button>
        </div>
      </div>
    </section>
  );
}
