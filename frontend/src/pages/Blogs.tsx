import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Modal, Spin } from "antd";
import {
  FiArrowLeft,
  FiArrowRight,
  FiBookOpen,
  FiCalendar,
  FiCheck,
  FiClock,
  FiExternalLink,
  FiRefreshCw,
  FiSearch,
  FiShare2,
  FiSliders,
  FiUser,
  FiX,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { isOperatorRole } from "../../../shared/roleHelpers";
import PageAdBannerSlideshow from "../components/PageAdBannerSlideshow";
import PageMetadata from "../components/PageMetadata";
import {
  BLOGGER_COVER_FALLBACKS,
  DEFAULT_BLOGGER_CONFIG,
  DEFAULT_BLOG_POSTS,
  buildBlogEditorialLayout,
  filterBlogPosts,
  getBlogCategories,
  sanitizeBlogHtml,
  type BlogPostItem,
  type BloggerConnectionConfig,
} from "../../../shared/blogBloggerHelpers";

type SourceFilter = "all" | "blogger" | "local";

const SANS_FONT = { fontFamily: "'Plus Jakarta Sans', sans-serif" };

function BlogImageWithFallback({
  src,
  alt,
  className,
  fallbackIdx = 0,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackIdx?: number;
  eager?: boolean;
}) {
  const fallbackSrc =
    BLOGGER_COVER_FALLBACKS[fallbackIdx % BLOGGER_COVER_FALLBACKS.length];
  const [imgSrc, setImgSrc] = useState(src || fallbackSrc);

  useEffect(() => {
    setImgSrc(src || fallbackSrc);
  }, [src, fallbackSrc]);

  return (
    <img
      src={imgSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="eager"
      decoding="async"
      onError={() => {
        if (imgSrc !== fallbackSrc) setImgSrc(fallbackSrc);
      }}
      className={className}
    />
  );
}

export default function Blogs() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [posts, setPosts] = useState<BlogPostItem[]>(DEFAULT_BLOG_POSTS);
  const [bloggerConfig, setBloggerConfig] = useState<BloggerConnectionConfig>(
    DEFAULT_BLOGGER_CONFIG
  );
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeArticle, setActiveArticle] = useState<BlogPostItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadBlogs = useCallback(async (forceSync = false) => {
    try {
      if (forceSync) setSyncing(true);
      else setLoading(true);

      const res = await AxiosConfig.get<{
        posts?: BlogPostItem[];
        data?: BlogPostItem[];
        config?: BloggerConnectionConfig;
      }>("/api/blogs", {
        params: forceSync ? { forceSync: 1 } : { autoSync: 1 },
      });

      const fetchedPosts = Array.isArray(res.data?.posts)
        ? res.data.posts
        : Array.isArray(res.data?.data)
        ? res.data.data
        : [];
      if (fetchedPosts.length > 0) {
        setPosts(fetchedPosts);
      }
      if (res.data?.config) {
        setBloggerConfig(res.data.config);
      }
    } catch {
      // Keep local defaults smoothly if backend is unreachable
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    loadBlogs(false);
  }, [loadBlogs]);

  useEffect(() => {
    const requestedId = searchParams.get("post");
    if (!requestedId || posts.length === 0) return;
    const match = posts.find(
      (p) => p.id === requestedId || p.externalId === requestedId
    );
    if (match) {
      setActiveArticle(match);
    }
  }, [searchParams, posts]);

  const openArticleReader = (article: BlogPostItem) => {
    setActiveArticle(article);
    setSearchParams({ post: article.id }, { replace: true });
  };

  const closeArticleReader = () => {
    setActiveArticle(null);
    if (searchParams.has("post")) {
      searchParams.delete("post");
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleSharePost = async (article: BlogPostItem) => {
    const shareUrl =
      article.bloggerUrl ||
      `${window.location.origin}/#/blogs?post=${encodeURIComponent(article.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: article.title,
          text: article.excerpt,
          url: shareUrl,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {
      // Clipboard fallback below
    }
    setCopiedId(article.id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === article.id ? null : prev));
    }, 2200);
  };

  const categories = useMemo(() => getBlogCategories(posts), [posts]);
  const bloggerCount = useMemo(
    () => posts.filter((p) => p.source === "blogger").length,
    [posts]
  );

  const visiblePosts = useMemo(
    () => filterBlogPosts(posts, selectedCategory, searchQuery, sourceFilter),
    [posts, selectedCategory, searchQuery, sourceFilter]
  );

  const editorial = useMemo(
    () => buildBlogEditorialLayout(visiblePosts, posts),
    [visiblePosts, posts]
  );

  const isFilteredView =
    selectedCategory !== "All" ||
    sourceFilter !== "all" ||
    searchQuery.trim().length > 0;

  return (
    <div
      style={SANS_FONT}
      className="w-full bg-white text-slate-900 flex flex-col"
    >
      <PageMetadata
        title={
          activeArticle
            ? activeArticle.title
            : "Architectural Journal, Essays & Facade Notes"
        }
        description={
          activeArticle
            ? activeArticle.excerpt
            : "Read architectural aluminium facade engineering studies, interior living guides, and fabrication notes."
        }
        canonicalPath={
          activeArticle ? `/blogs?post=${activeArticle.id}` : "/blogs"
        }
        ogType={activeArticle ? "article" : "website"}
        ogImage={
          activeArticle?.coverImage ||
          visiblePosts[0]?.coverImage ||
          "/assets/about/pavilion.jpg"
        }
      />

      {/* Home-Aligned Editorial Header */}
      <header className="w-full border-b border-slate-100 bg-[#f6f7f9]">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 flex flex-col gap-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold uppercase tracking-[0.18em] text-teal-800">
                <span>Living &amp; Architectural Journal</span>
                <span aria-hidden="true" className="text-slate-300">
                  /
                </span>
                <span className="text-[#c85a32]">
                  {bloggerConfig.blogUrl
                    ? `Blogger Live · ${bloggerConfig.blogTitle}`
                    : "Design & Engineering Essays"}
                </span>
              </div>
              <h1
                style={SANS_FONT}
                className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-slate-900 leading-[1.12] mt-2 mb-0"
              >
                Essays, Material Guides &amp; Craft Studies
              </h1>
              <p className="mt-2 text-sm text-slate-600 max-w-2xl mb-0">
                Interior spatial stories, thermally broken facade insights, and bespoke joinery studies from our studio.
              </p>
            </div>

            {/* Utility Strip */}
            <div className="flex flex-wrap items-center gap-2.5">
              {bloggerConfig.blogUrl && (
                <button
                  type="button"
                  onClick={() => loadBlogs(true)}
                  disabled={syncing}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#0e4b5d] text-xs font-semibold text-[#0e4b5d] cursor-pointer transition-colors disabled:opacity-60"
                >
                  <FiRefreshCw
                    className={`text-xs ${syncing ? "animate-spin" : ""}`}
                  />
                  <span>{syncing ? "Syncing..." : "Sync Blogger"}</span>
                </button>
              )}

              {isOperatorRole(user?.role) && (
                <Link
                  to="/BlogsAdmin"
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#0e4b5d] text-xs font-semibold text-slate-900 hover:text-[#0e4b5d] no-underline transition-colors"
                >
                  <FiSliders className="text-xs text-[#0e4b5d]" />
                  <span>Manage Blogs</span>
                </Link>
              )}

              <div className="relative w-full sm:w-64">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                <input
                  type="search"
                  aria-label="Search journal essays"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search essays or topics..."
                  className="w-full min-h-[42px] pl-9 pr-8 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0e4b5d]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 bg-transparent border-0 p-1 cursor-pointer"
                  >
                    <FiX className="text-xs" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Pill Category Tabs & Source Filter */}
          <div className="pt-4 border-t border-slate-200/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <nav
              aria-label="Journal topic sections"
              className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 no-scrollbar"
            >
              {categories.map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border-0 cursor-pointer transition-colors ${
                      isActive
                        ? "bg-[#0e4b5d] text-white shadow-xs"
                        : "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
              {bloggerCount > 0 && (
                <div
                  role="group"
                  aria-label="Filter blog publication source"
                  className="flex items-center gap-3"
                >
                  {(
                    [
                      { key: "all", label: `All (${posts.length})` },
                      { key: "blogger", label: `Blogger (${bloggerCount})` },
                      {
                        key: "local",
                        label: `Journal (${posts.length - bloggerCount})`,
                      },
                    ] as Array<{ key: SourceFilter; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setSourceFilter(opt.key)}
                      className={`text-xs font-semibold bg-transparent border-0 p-0 cursor-pointer transition-colors ${
                        sourceFilter === opt.key
                          ? "text-[#c85a32] underline underline-offset-4"
                          : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              <Link
                to="/news"
                className="text-xs font-semibold text-[#0e4b5d] hover:underline no-underline whitespace-nowrap"
              >
                Press Newsroom →
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Editorial Canvas */}
      <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-12">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <Spin size="large" />
            <span className="text-xs font-medium text-slate-500">
              Loading architectural journal &amp; Blogger feed...
            </span>
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="rounded-3xl border border-slate-100 bg-[#f6f7f9] py-16 px-6 text-center max-w-lg mx-auto">
            <h2
              style={SANS_FONT}
              className="text-xl font-bold tracking-tight text-slate-900 m-0"
            >
              No matching essays found
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-2 mb-5">
              Adjust your topic selection or search terms to browse our full publication.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("All");
                setSourceFilter("all");
                setSearchQuery("");
              }}
              className="min-h-[42px] px-6 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-semibold cursor-pointer border-0 transition-colors"
            >
              Reset Journal View
            </button>
          </div>
        ) : isFilteredView ? (
          <section aria-label="Filtered Journal Essays">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-8 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("All");
                    setSourceFilter("all");
                    setSearchQuery("");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  <FiArrowLeft className="text-xs" />
                  <span>All Sections</span>
                </button>
                <span aria-hidden="true" className="text-slate-300">
                  /
                </span>
                <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-slate-900 m-0">
                  {selectedCategory !== "All" ? selectedCategory : "Search Results"} (
                  {visiblePosts.length})
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {visiblePosts.map((post, idx) => (
                <article
                  key={post.id}
                  className="rounded-3xl bg-white border border-slate-100 overflow-hidden shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_12px_30px_-6px_rgba(14,75,93,0.12)] transition-all flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => openArticleReader(post)}
                    aria-label={`Read essay: ${post.title}`}
                    className="group w-full aspect-[16/10] bg-[#f6f7f9] overflow-hidden border-0 p-0 cursor-pointer block"
                  >
                    <BlogImageWithFallback
                      src={post.coverImage}
                      alt={post.title}
                      fallbackIdx={idx}
                      eager={idx < 4}
                      className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500 block"
                    />
                  </button>

                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-teal-800">
                      <span>{post.category}</span>
                      {post.source === "blogger" && (
                        <span className="text-[#c85a32]">Blogger</span>
                      )}
                    </div>

                    <h3
                      style={SANS_FONT}
                      className="mt-1.5 text-base font-bold text-slate-900 leading-snug tracking-tight m-0"
                    >
                      <button
                        type="button"
                        onClick={() => openArticleReader(post)}
                        className="text-left bg-transparent border-0 p-0 font-inherit text-inherit hover:text-[#0e4b5d] transition-colors cursor-pointer"
                      >
                        {post.title}
                      </button>
                    </h3>

                    <div className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                      {post.date} · {post.readTime}
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-slate-600 line-clamp-3 mb-4">
                      {post.excerpt}
                    </p>

                    <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => openArticleReader(post)}
                        className="font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                      >
                        Read Essay →
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSharePost(post)}
                        aria-label={`Share ${post.title}`}
                        className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 bg-transparent border-0 p-0 cursor-pointer"
                      >
                        {copiedId === post.id ? (
                          <>
                            <FiCheck className="text-emerald-600" />
                            <span className="text-emerald-600 font-semibold">
                              Copied
                            </span>
                          </>
                        ) : (
                          <>
                            <FiShare2 className="text-xs" />
                            <span>Share</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : (
          <div className="space-y-14">
            {/* TOP 3-COLUMN ASYMMETRIC LEAD LAYOUT */}
            <section
              aria-label="Featured Front Page Essays"
              className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start"
            >
              {/* Left Column: 2 Stacked Secondary Features */}
              <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-5 min-w-0">
                {editorial.leftColumn.map((post, idx) => (
                  <article
                    key={post.id}
                    className="rounded-3xl bg-white border border-slate-100 overflow-hidden shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_12px_30px_-6px_rgba(14,75,93,0.12)] transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => openArticleReader(post)}
                      aria-label={`Read essay: ${post.title}`}
                      className="group w-full aspect-[16/10] bg-[#f6f7f9] overflow-hidden border-0 p-0 cursor-pointer block"
                    >
                      <BlogImageWithFallback
                        src={post.coverImage}
                        alt={post.title}
                        fallbackIdx={idx + 1}
                        eager
                        className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500 block"
                      />
                    </button>

                    <div className="p-4">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-teal-800">
                        <span>{post.category}</span>
                        {post.source === "blogger" && (
                          <span className="text-[#c85a32]">Blogger</span>
                        )}
                      </div>

                      <h2
                        style={SANS_FONT}
                        className="mt-1 text-[15.5px] font-bold text-slate-900 leading-snug tracking-tight m-0"
                      >
                        <button
                          type="button"
                          onClick={() => openArticleReader(post)}
                          className="text-left bg-transparent border-0 p-0 font-inherit text-inherit hover:text-[#0e4b5d] transition-colors cursor-pointer"
                        >
                          {post.title}
                        </button>
                      </h2>

                      <div className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                        {post.date} · {post.readTime}
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {/* Center Column: Dominant Featured Lead Card */}
              {editorial.centerLead && (
                <div className="order-first lg:order-none lg:col-span-6 min-w-0">
                  <article className="rounded-3xl bg-white border border-slate-100 overflow-hidden shadow-[0_8px_30px_-8px_rgba(14,75,93,0.12)]">
                    <button
                      type="button"
                      onClick={() => openArticleReader(editorial.centerLead!)}
                      aria-label={`Open lead essay: ${editorial.centerLead.title}`}
                      className="group w-full aspect-[16/10] max-h-[420px] bg-[#f6f7f9] overflow-hidden border-0 p-0 cursor-pointer block"
                    >
                      <BlogImageWithFallback
                        src={editorial.centerLead.coverImage}
                        alt={editorial.centerLead.title}
                        fallbackIdx={0}
                        eager
                        className="w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-500 block"
                      />
                    </button>

                    <div className="p-6 sm:p-8 text-center">
                      <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-teal-800">
                        <span>{editorial.centerLead.category}</span>
                        {editorial.centerLead.source === "blogger" && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#c85a32]">Blogger</span>
                          </>
                        )}
                      </div>

                      <h2
                        style={SANS_FONT}
                        className="mt-2.5 text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight tracking-tight m-0 text-balance"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            openArticleReader(editorial.centerLead!)
                          }
                          className="bg-transparent border-0 p-0 font-inherit text-inherit hover:text-[#0e4b5d] transition-colors cursor-pointer"
                        >
                          {editorial.centerLead.title}
                        </button>
                      </h2>

                      <p className="mt-3 text-sm text-slate-600 leading-relaxed max-w-xl mx-auto mb-0">
                        {editorial.centerLead.excerpt}
                      </p>

                      <div className="mt-4 text-xs text-slate-500 tabular-nums">
                        {editorial.centerLead.date} ·{" "}
                        <strong className="font-semibold text-slate-900">
                          {editorial.centerLead.author}
                        </strong>{" "}
                        · {editorial.centerLead.readTime}
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            openArticleReader(editorial.centerLead!)
                          }
                          className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-semibold cursor-pointer border-0 shadow-sm transition-colors"
                        >
                          <FiBookOpen className="text-xs" />
                          <span>Read Full Essay</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSharePost(editorial.centerLead!)}
                          className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-[#0e4b5d] text-xs font-semibold text-slate-900 cursor-pointer transition-colors"
                        >
                          {copiedId === editorial.centerLead.id ? (
                            <>
                              <FiCheck className="text-emerald-600" />
                              <span className="text-emerald-600">
                                Link Copied
                              </span>
                            </>
                          ) : (
                            <>
                              <FiShare2 className="text-xs text-[#0e4b5d]" />
                              <span>Share Essay</span>
                            </>
                          )}
                        </button>

                        {editorial.centerLead.bloggerUrl && (
                          <a
                            href={editorial.centerLead.bloggerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[42px] inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#c85a32] hover:underline no-underline"
                          >
                            <span>Blogger</span>
                            <FiExternalLink className="text-[11px]" />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                </div>
              )}

              {/* Right Column: Latest Essays Rail */}
              <aside
                aria-label="Latest Journal Essays"
                className="lg:col-span-3 rounded-3xl bg-[#f6f7f9] p-5 min-w-0"
              >
                <div className="pb-3 border-b border-slate-200/80 flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-slate-900 m-0">
                    Latest Essays
                  </h2>
                  {bloggerCount > 0 && (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#c85a32]">
                      +{bloggerCount} Blogger
                    </span>
                  )}
                </div>

                <div className="divide-y divide-slate-200/70">
                  {editorial.latestRail.map((post, idx) => (
                    <article key={`latest-${post.id}`} className="py-3.5">
                      <button
                        type="button"
                        onClick={() => openArticleReader(post)}
                        className="group w-full flex items-start justify-between gap-3 text-left bg-transparent border-0 p-0 cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <h3
                            style={SANS_FONT}
                            className="text-[13.5px] font-bold text-slate-900 group-hover:text-[#0e4b5d] leading-snug tracking-tight m-0 transition-colors"
                          >
                            {post.title}
                          </h3>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                            <span>{post.date}</span>
                            {post.source === "blogger" && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-[#c85a32]">
                                  Blogger
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="w-[76px] h-[56px] rounded-xl bg-white overflow-hidden shrink-0">
                          <BlogImageWithFallback
                            src={post.coverImage}
                            alt={post.title}
                            fallbackIdx={idx + 2}
                            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 block"
                          />
                        </div>
                      </button>
                    </article>
                  ))}
                </div>
              </aside>
            </section>

            {/* LOWER CATEGORIZED 4-COLUMN ROWS */}
            {editorial.categorySections.map((section, sIdx) => (
              <section
                key={section.category}
                aria-label={`${section.category} Essays`}
                className="pt-8 border-t border-slate-100"
              >
                <div className="flex items-center justify-between pb-4 mb-6">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-800 m-0">
                      Topic Archive
                    </p>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight m-0 mt-0.5">
                      {section.category}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (section.sourceFilter === "blogger") {
                        setSourceFilter("blogger");
                        setSelectedCategory("All");
                      } else {
                        setSelectedCategory(section.filterKey);
                      }
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="text-xs font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap"
                  >
                    View all →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {section.posts.map((post, idx) => (
                    <article
                      key={post.id}
                      className="rounded-3xl bg-white border border-slate-100 overflow-hidden shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_12px_30px_-6px_rgba(14,75,93,0.12)] transition-all flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => openArticleReader(post)}
                        aria-label={`Read essay: ${post.title}`}
                        className="group w-full aspect-[16/10] bg-[#f6f7f9] overflow-hidden border-0 p-0 cursor-pointer block"
                      >
                        <BlogImageWithFallback
                          src={post.coverImage}
                          alt={post.title}
                          fallbackIdx={sIdx * 4 + idx}
                          className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500 block"
                        />
                      </button>

                      <div className="p-5 flex-1 flex flex-col">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.11em] text-teal-800">
                          <span>{post.category}</span>
                          {post.labels && post.labels[1] && (
                            <span className="text-slate-400 font-semibold">
                              {post.labels[1]}
                            </span>
                          )}
                          {post.source === "blogger" && (
                            <span className="text-[#c85a32]">Blogger</span>
                          )}
                        </div>

                        <h3
                          style={SANS_FONT}
                          className="mt-1.5 text-base font-bold text-slate-900 leading-snug tracking-tight m-0"
                        >
                          <button
                            type="button"
                            onClick={() => openArticleReader(post)}
                            className="text-left bg-transparent border-0 p-0 font-inherit text-inherit hover:text-[#0e4b5d] transition-colors cursor-pointer"
                          >
                            {post.title}
                          </button>
                        </h3>

                        <div className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
                          {post.date}
                        </div>

                        <p className="mt-2 text-xs leading-relaxed text-slate-600 line-clamp-3 mb-4">
                          {post.excerpt}
                        </p>

                        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                          <button
                            type="button"
                            onClick={() => openArticleReader(post)}
                            className="font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                          >
                            Read Essay →
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSharePost(post)}
                            aria-label={`Share ${post.title}`}
                            className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 bg-transparent border-0 p-0 cursor-pointer"
                          >
                            {copiedId === post.id ? (
                              <>
                                <FiCheck className="text-emerald-600" />
                                <span className="text-emerald-600 font-semibold">
                                  Copied
                                </span>
                              </>
                            ) : (
                              <>
                                <FiShare2 className="text-xs" />
                                <span>Share</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* Home-Style Dark Teal Editorial Callout Strip */}
        <section
          aria-label="Journal & Consultation Callout"
          className="mt-14 rounded-3xl bg-gradient-to-br from-[#0c3c4b] to-[#082a35] text-white p-6 sm:p-9 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xl"
        >
          <div className="max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-teal-200">
              {bloggerConfig.blogUrl
                ? `Connected Blogger Feed · ${bloggerConfig.blogTitle}`
                : "Design & Specification Consulting"}
            </div>
            <h2
              style={SANS_FONT}
              className="mt-1.5 text-xl sm:text-2xl font-extrabold tracking-tight text-white m-0"
            >
              From Editorial Inspiration to Precision Installation
            </h2>
            <p className="text-xs sm:text-sm text-teal-100/80 mt-2 mb-0 leading-relaxed">
              Explore our curated furniture shop or request custom glazing specifications tailored to your residence or commercial build.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/shop"
              className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white no-underline transition-colors"
            >
              Visit Furniture Shop
            </Link>
            <Link
              to="/request-quote"
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#c85a32] hover:bg-[#b54c26] text-white text-xs font-semibold no-underline transition-colors"
            >
              <span>Request Project Quote</span>
              <FiArrowRight className="text-xs" />
            </Link>
          </div>
        </section>
      </main>

      <PageAdBannerSlideshow pageKey="blogs" />

      {/* Essay Reader Modal */}
      <Modal
        open={Boolean(activeArticle)}
        onCancel={closeArticleReader}
        footer={null}
        centered
        width="min(780px, calc(100vw - 24px))"
        styles={{ body: { maxHeight: "76dvh", overflowY: "auto" } }}
        destroyOnHidden
        title={
          activeArticle ? (
            <div className="pr-6">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-teal-800">
                <span>{activeArticle.category}</span>
                {activeArticle.source === "blogger" && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#c85a32]">Blogger.com</span>
                  </>
                )}
              </div>
              <div
                style={SANS_FONT}
                className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 mt-1 leading-snug"
              >
                {activeArticle.title}
              </div>
            </div>
          ) : null
        }
      >
        {activeArticle && (
          <div className="space-y-5 pt-2">
            <div className="rounded-2xl overflow-hidden aspect-[16/9] bg-[#f6f7f9]">
              <BlogImageWithFallback
                src={activeArticle.coverImage}
                alt={activeArticle.title}
                eager
                className="w-full h-full object-cover block"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                  <FiUser className="text-[#0e4b5d]" />
                  {activeArticle.author}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <FiCalendar className="text-slate-400" />
                  {activeArticle.date}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <FiClock className="text-slate-400" />
                  {activeArticle.readTime}
                </span>
              </div>

              {activeArticle.labels && activeArticle.labels.length > 0 && (
                <div className="text-[11px] font-medium text-slate-500">
                  {activeArticle.labels.slice(0, 3).join(" · ")}
                </div>
              )}
            </div>

            <div
              className="max-w-2xl mx-auto text-sm sm:text-[15.5px] text-slate-700 leading-[1.78] space-y-3.5 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-slate-900 [&_h2]:mt-5 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-slate-900 [&_h3]:mt-4 [&_p]:m-0 [&>p:first-of-type]:first-letter:text-4xl [&>p:first-of-type]:first-letter:font-bold [&>p:first-of-type]:first-letter:text-[#0e4b5d] [&>p:first-of-type]:first-letter:float-left [&>p:first-of-type]:first-letter:mr-2.5 [&>p:first-of-type]:first-letter:leading-none [&_img]:max-w-full [&_img]:rounded-xl [&_a]:text-[#0e4b5d] [&_a]:underline"
              dangerouslySetInnerHTML={{
                __html: sanitizeBlogHtml(activeArticle.contentHtml),
              }}
            />

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                {activeArticle.source === "blogger"
                  ? "Synced & shared automatically from Blogger.com"
                  : "Published in Living & Architectural Journal"}
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSharePost(activeArticle)}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#0e4b5d] text-xs font-semibold text-slate-900 cursor-pointer transition-colors"
                >
                  {copiedId === activeArticle.id ? (
                    <>
                      <FiCheck className="text-emerald-600" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <FiShare2 className="text-xs text-[#0e4b5d]" />
                      <span>Copy Share Link</span>
                    </>
                  )}
                </button>
                {activeArticle.bloggerUrl && (
                  <a
                    href={activeArticle.bloggerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#0e4b5d] text-xs font-semibold text-[#0e4b5d] no-underline"
                  >
                    <span>Open on Blogger</span>
                    <FiExternalLink className="text-xs" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={closeArticleReader}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-semibold cursor-pointer border-0 transition-colors"
                >
                  Close Essay
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
