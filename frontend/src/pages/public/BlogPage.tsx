import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { PublicPageLayout } from './PublicPageLayout';
import { JOURNAL_ARTICLES, type JournalArticle } from '../../data/editorialContent';
import { usePageSeo } from '../../hooks/usePageSeo';

type CategoryFilter = 'All' | JournalArticle['category'];

const CATEGORIES: CategoryFilter[] = [
  'All',
  'Learning Systems',
  'Deep Work',
  'Career Craft',
  'Architecture',
];

export const BlogPage: React.FC = () => {
  usePageSeo({
    title: 'Engineering Journal — DevTrack',
    description:
      'Essays on linear concept flows, deliberate deep-work sprints, verifiable coding project proof, and first-principles System Design & Core CS preparation.',
    path: '/blog',
  });
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All');

  const filteredArticles =
    selectedCategory === 'All'
      ? JOURNAL_ARTICLES
      : JOURNAL_ARTICLES.filter((article) => article.category === selectedCategory);

  return (
    <PublicPageLayout
      eyebrow="ENGINEERING JOURNAL"
      title="Essays on structured mastery and"
      italicEmphasis="calm software craft."
      subtitle="Field notes from the DevTrack team covering cognitive ergonomics, deep-work workflows, systems architecture, and turning finished code into honest career proof."
    >
      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 mb-10" role="tablist" aria-label="Filter journal essays by category">
        {CATEGORIES.map((category) => {
          const active = category === selectedCategory;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(category)}
              className={`px-4 py-2 rounded-full text-[13px] font-medium transition-all cursor-pointer ${
                active
                  ? 'sd-gradient-bg text-white shadow-[0_8px_20px_-8px_rgba(15,118,110,0.55)]'
                  : 'bg-white/85 border border-[rgba(17,19,21,0.09)] text-[#5A5E66] hover:text-[#111315]'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {/* Article Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredArticles.map((article) => (
          <Link
            key={article.slug}
            to={`/blog/${article.slug}`}
            className="group sd-glass-panel rounded-[26px] p-7 sm:p-8 flex flex-col justify-between gap-7 hover:border-[rgba(15,118,110,0.35)] transition-all"
          >
            <div className="space-y-3.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold uppercase tracking-[0.12em] text-[#0F766E]">
                  {article.category}
                </span>
                <span className="font-mono text-[#5A5E66]">
                  {article.publishedAt} · {article.readTime}
                </span>
              </div>
              <h2 className="text-2xl font-semibold tracking-tight leading-snug text-[#111315] group-hover:text-[#0F766E] transition-colors">
                {article.title}
              </h2>
              <p className="text-[15px] leading-relaxed text-[#5A5E66]">
                {article.excerpt}
              </p>
            </div>

            <div className="pt-4 border-t border-[rgba(17,19,21,0.07)] flex items-center justify-between">
              <div className="text-[13px]">
                <span className="font-medium text-[#111315]">{article.author.name}</span>
                <span className="text-[#5A5E66]"> · {article.author.role}</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0F766E]">
                <span>Read</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </PublicPageLayout>
  );
};

export default BlogPage;
