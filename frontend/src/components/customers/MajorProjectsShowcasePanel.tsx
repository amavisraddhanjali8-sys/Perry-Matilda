import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Building2, Calendar, MapPin, Search } from "lucide-react";
import AxiosConfig from "../../Context/AxiosConfig";

interface ProjectRecord {
  id: number | string;
  title?: string;
  projectName?: string;
  clientName?: string;
  location?: string;
  status?: string;
  category?: string;
  description?: string;
  completionDate?: string;
  imageUrl?: string;
  images?: string[];
}

const FALLBACK_PROJECT_IMAGES = [
  "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
  "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
  "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
  "/assets/products/hero-showroom.jpg",
];

const CURATED_MAJOR_PROJECTS: ProjectRecord[] = [
  {
    id: "curated-colombo-penthouse",
    title: "Cinnamon Gardens Residence & Lounge Suite",
    clientName: "Private Residential Client",
    location: "Colombo 07",
    status: "Completed",
    category: "Residential Interiors",
    description:
      "Full living and dining transformation featuring custom curved velvet sofas, fluted Irul timber dining pedestal, and acoustic architectural partitions delivered on a 6-week schedule.",
    completionDate: "2026",
    imageUrl: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
  },
  {
    id: "curated-galle-pavilion",
    title: "Southern Coast Boutique Hospitality Pavilion",
    clientName: "Ceylon Coastal Villas",
    location: "Galle",
    status: "Completed",
    category: "Hospitality",
    description:
      "24 bespoke lounge suites, weather-treated hardwood accent seating, and architectural skylight louvers engineered for coastal humidity resilience.",
    completionDate: "2026",
    imageUrl: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
  },
  {
    id: "curated-executive-studio",
    title: "Marina Executive Boardroom & Atrium",
    clientName: "Meridian Capital Group",
    location: "Colombo 03",
    status: "In Progress",
    category: "Commercial",
    description:
      "Modular ergonomic executive seating, anodized aluminium acoustic partitions, and custom pendant illumination tailored for 120 staff.",
    completionDate: "2026",
    imageUrl: "/assets/products/hero-showroom.jpg",
  },
];

export const MajorProjectsShowcasePanel: React.FC = () => {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    AxiosConfig.get<{ data?: ProjectRecord[] } | ProjectRecord[]>("/projects/getAllProjects")
      .then((res) => {
        if (!alive) return;
        const raw = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.data)
          ? res.data.data
          : [];
        setProjects(raw.length > 0 ? raw : CURATED_MAJOR_PROJECTS);
      })
      .catch(() => {
        if (alive) setProjects(CURATED_MAJOR_PROJECTS);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      const status = String(p.status || "Completed").toLowerCase();
      if (statusFilter === "COMPLETED" && !status.includes("complet")) return false;
      if (statusFilter === "ACTIVE" && status.includes("complet")) return false;
      if (q) {
        const hay = `${p.title || p.projectName || ""} ${p.clientName || ""} ${p.location || ""} ${p.description || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, query, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-teal-700 m-0">
            Major Customer Projects · Residential, Hospitality &amp; Commercial
          </p>
          <h2 className="text-xl font-bold text-slate-900 m-0">
            Signature Client Installations &amp; Active Project Tracking
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/my-projects"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0c3c4b] hover:bg-[#082c37] text-white text-xs font-bold no-underline transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open My Project Portal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/services/space-layout-consultation"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold no-underline transition-colors whitespace-nowrap shrink-0"
          >
            <span>Start a Major Project Brief</span>
          </Link>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {[
            { id: "ALL", label: "All Projects" },
            { id: "COMPLETED", label: "Completed" },
            { id: "ACTIVE", label: "In Progress" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={statusFilter === tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? "bg-[#0c3c4b] text-white border-[#0c3c4b]"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter projects by city or client..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          No projects match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((proj, idx) => {
            const title = proj.title || proj.projectName || `Client Project #${proj.id}`;
            const img =
              proj.imageUrl ||
              (Array.isArray(proj.images) && proj.images[0]) ||
              FALLBACK_PROJECT_IMAGES[idx % FALLBACK_PROJECT_IMAGES.length];
            return (
              <article
                key={proj.id}
                className="group bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col transition-transform duration-300 hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                  <img
                    src={img}
                    alt={title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/75 to-transparent"
                  />
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-semibold text-white">
                    <span>{proj.category || "Architectural Fit-Out"}</span>
                    <span>{proj.status || "Completed"}</span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-slate-900 m-0 leading-snug">
                      {title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      {proj.clientName && (
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" />
                          {proj.clientName}
                        </span>
                      )}
                      {proj.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {proj.location}
                        </span>
                      )}
                      {proj.completionDate && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3.5 h-3.5" />
                          {proj.completionDate}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed m-0 line-clamp-3">
                      {proj.description ||
                        "Custom architectural joinery, seating suite, and spatial lighting installed by Perry Matilda."}
                    </p>
                  </div>

                  <Link
                    to="/projects"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0c3c4b] hover:underline no-underline pt-2 border-t border-slate-100"
                  >
                    <span>Explore Full Project Portfolio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MajorProjectsShowcasePanel;
