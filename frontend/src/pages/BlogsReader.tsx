import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FiArrowLeft, FiCalendar, FiTag } from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import PageMetadata from "../components/PageMetadata";

interface BlogPostItem {
  id?: string | number;
  slug?: string;
  title?: string;
  summary?: string;
  content?: string;
  category?: string;
  publishedAt?: string;
  createdAt?: string;
  imageUrl?: string;
}

interface BlogsReaderProps {
  mode?: "blogs" | "guides" | "news";
}

function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function BlogsReader({ mode = "blogs" }: BlogsReaderProps) {
  const { slug } = useParams<{ slug?: string }>();
  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    const endpoint = mode === "guides" ? "/api/v1/commerce/guides" : "/api/blogs";
    AxiosConfig.get<{ data?: BlogPostItem[]; posts?: BlogPostItem[]; guides?: BlogPostItem[] }>(
      endpoint
    )
      .then((res) => {
        if (cancelled) return;
        const raw =
          res.data?.data || res.data?.posts || res.data?.guides || (Array.isArray(res.data) ? res.data : []);
        const normalized = Array.isArray(raw)
          ? raw.map((item, idx) => ({
              id: item.id ?? idx,
              slug: item.slug || (item.title ? toSlug(item.title) : `article-${idx + 1}`),
              title: item.title || "Untitled Article",
              summary: item.summary || "",
              content: item.content || "",
              category: item.category || (mode === "guides" ? "Buying Guide" : mode === "news" ? "News" : "Journal"),
              publishedAt: item.publishedAt || item.createdAt || "",
              imageUrl: item.imageUrl || "",
            }))
          : [];
        setPosts(normalized);
      })
      .catch(() => {
        if (cancelled) return;
        setPosts([]);
        setErrorMsg("Published articles are currently unavailable.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode]);

  const heading =
    mode === "guides" ? "Buying & Style Guides" : mode === "news" ? "News & Updates" : "Perry Matilda Journal";
  const basePath = mode === "guides" ? "/guides" : mode === "news" ? "/news" : "/blogs";

  const activePost = slug
    ? posts.find(
        (p) =>
          p.slug?.toLowerCase() === slug.toLowerCase() ||
          String(p.id).toLowerCase() === slug.toLowerCase()
      )
    : undefined;

  if (slug && !loading && activePost) {
    return (
      <div className="w-full min-h-[70vh] bg-[#fafbfc] py-12 px-4 sm:px-8">
        <PageMetadata
          title={`${activePost.title} — Perry Matilda`}
          description={activePost.summary || `${heading} article from Perry Matilda.`}
          canonicalPath={`${basePath}/${activePost.slug}`}
        />
        <article className="max-w-3xl mx-auto bg-white rounded-none border border-neutral-200 p-6 sm:p-10 space-y-6">
          <Link
            to={basePath}
            className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-neutral-950 hover:text-[#0e4b5d] no-underline"
          >
            <FiArrowLeft />
            <span>Back to {heading}</span>
          </Link>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              {activePost.category && (
                <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-[0.08em] text-[#0e4b5d]">
                  <FiTag /> {activePost.category}
                </span>
              )}
              {activePost.publishedAt && (
                <span className="inline-flex items-center gap-1">
                  <FiCalendar /> {new Date(activePost.publishedAt).toLocaleDateString()}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.03em] text-neutral-950 m-0">
              {activePost.title}
            </h1>
          </div>

          {activePost.imageUrl && (
            <img
              src={activePost.imageUrl}
              alt={activePost.title}
              className="w-full max-h-96 object-cover rounded-none border border-neutral-200"
            />
          )}

          {activePost.summary && (
            <p className="text-base text-slate-600 leading-relaxed m-0">{activePost.summary}</p>
          )}

          <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {activePost.content || "Full article text is being prepared."}
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="w-full min-h-[70vh] bg-[#fafbfc] py-12 px-4 sm:px-8">
      <PageMetadata
        title={`${heading} — Perry Matilda`}
        description="Read published articles, buying guides, and news from Perry Matilda."
        canonicalPath={slug ? `${basePath}/${slug}` : basePath}
      />

      <div className="max-w-5xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
            {slug ? "Article Not Found" : heading}
          </h1>
        </div>

        {loading && (
          <div className="p-10 bg-white rounded-none border border-neutral-200 text-center text-sm text-neutral-500">
            Loading published entries...
          </div>
        )}

        {!loading && errorMsg && (
          <div className="p-8 bg-white rounded-none border border-amber-300 text-center space-y-4">
            <p className="text-sm text-amber-900 font-medium m-0">{errorMsg}</p>
            <Link
              to="/shop"
              className="inline-flex px-6 py-2.5 rounded-none bg-neutral-950 text-white border border-neutral-950 hover:bg-[#0e4b5d] hover:border-[#0e4b5d] text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors"
            >
              Browse Shop
            </Link>
          </div>
        )}

        {!loading && !errorMsg && posts.length === 0 && (
          <div className="p-10 bg-white rounded-none border border-neutral-200 text-center space-y-4">
            <p className="text-sm text-neutral-600 m-0">No published articles are available yet.</p>
            <div className="flex justify-center gap-3">
              <Link
                to="/shop"
                className="px-6 py-2.5 rounded-none bg-neutral-950 text-white border border-neutral-950 hover:bg-[#0e4b5d] hover:border-[#0e4b5d] text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors"
              >
                Explore Products
              </Link>
              <Link
                to="/resources"
                className="px-6 py-2.5 rounded-none bg-white text-neutral-950 border border-neutral-900 hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors"
              >
                View Resources
              </Link>
            </div>
          </div>
        )}

        {!loading && posts.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {posts.map((post) => (
              <Link
                key={String(post.id || post.slug)}
                to={`${basePath}/${encodeURIComponent(post.slug || String(post.id))}`}
                className="bg-white rounded-none border border-neutral-200 overflow-hidden hover:border-neutral-950 transition-colors no-underline text-neutral-950 flex flex-col"
              >
                {post.imageUrl && (
                  <img
                    src={post.imageUrl}
                    alt={post.title}
                    className="w-full h-44 object-cover bg-neutral-100"
                  />
                )}
                <div className="p-5 space-y-2 flex-1 flex flex-col">
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#0e4b5d]">
                    {post.category}
                  </span>
                  <h2 className="text-base font-extrabold uppercase tracking-[0.02em] text-neutral-950 m-0 leading-snug">
                    {post.title}
                  </h2>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
