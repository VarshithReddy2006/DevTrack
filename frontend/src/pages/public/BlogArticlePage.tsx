import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { PublicPageLayout } from './PublicPageLayout';
import { JOURNAL_ARTICLES } from '../../data/editorialContent';
import { usePageSeo } from '../../hooks/usePageSeo';

export const BlogArticlePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const article = JOURNAL_ARTICLES.find((a) => a.slug === slug) ?? JOURNAL_ARTICLES[0];
  const related = JOURNAL_ARTICLES.filter((a) => a.slug !== article.slug).slice(0, 2);

  usePageSeo({
    title: `${article.title} — DevTrack Journal`,
    description: article.excerpt,
    path: `/blog/${article.slug}`,
    type: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: article.title,
      description: article.excerpt,
      author: { '@type': 'Organization', name: article.author.name },
      publisher: { '@type': 'Organization', name: 'DevTrack', url: 'https://dev-track.app' },
      mainEntityOfPage: `https://dev-track.app/blog/${article.slug}`,
    },
  });

  return (
    <PublicPageLayout>
      <div className="max-w-3xl mx-auto">
        <Link
          to="/blog"
          className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#5A5E66] hover:text-[#111315] transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Engineering Journal</span>
        </Link>

        <article className="space-y-10">
          <header className="space-y-4 pb-8 border-b border-[rgba(17,19,21,0.09)]">
            <div className="flex flex-wrap items-center gap-3 text-[12px]">
              <span className="font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                {article.category}
              </span>
              <span className="text-[#5A5E66]">·</span>
              <span className="font-mono text-[#5A5E66]">{article.publishedAt}</span>
              <span className="text-[#5A5E66]">·</span>
              <span className="font-mono text-[#5A5E66]">{article.readTime}</span>
            </div>

            <h1 className="text-3xl sm:text-[2.75rem] font-semibold tracking-[-0.025em] leading-[1.12] text-[#111315]">
              {article.title}
            </h1>

            <p className="text-[17px] leading-relaxed text-[#5A5E66]">
              {article.excerpt}
            </p>

            <div className="pt-2 text-[13.5px] text-[#111315]">
              <span className="font-semibold">{article.author.name}</span>
              <span className="text-[#5A5E66]"> — {article.author.role}</span>
            </div>
          </header>

          {/* Key Takeaways Card */}
          <div className="sd-glass-panel rounded-3xl p-6 sm:p-7 space-y-3.5">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
              Key Principles
            </h2>
            <ul className="space-y-2.5">
              {article.takeaways.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-[14.5px] leading-relaxed text-[#111315]">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-1" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Body Sections */}
          <div className="space-y-9">
            {article.sections.map((section) => (
              <section key={section.heading} className="space-y-3.5">
                <h2 className="text-2xl font-semibold tracking-tight text-[#111315]">
                  {section.heading}
                </h2>
                {section.paragraphs.map((paragraph, idx) => (
                  <p key={idx} className="text-[16px] leading-[1.78] text-[#353940]">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </article>

        {/* Further Reading */}
        <aside className="mt-16 pt-10 border-t border-[rgba(17,19,21,0.09)]">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#0F766E] mb-5">
            Continue Reading
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {related.map((item) => (
              <Link
                key={item.slug}
                to={`/blog/${item.slug}`}
                className="sd-glass-panel rounded-2xl p-5 space-y-2 hover:border-[rgba(15,118,110,0.3)] transition-colors"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                  {item.category}
                </div>
                <div className="text-[16px] font-semibold text-[#111315] leading-snug">
                  {item.title}
                </div>
                <div className="text-[12px] font-mono text-[#5A5E66]">{item.readTime}</div>
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </PublicPageLayout>
  );
};

export default BlogArticlePage;
