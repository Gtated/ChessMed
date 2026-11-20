import React, { useEffect } from 'react';

export interface SEOProps {
  title?: string;
  description?: string;
  keywords?: string;
  canonical?: string;
  ogType?: 'website' | 'article' | 'profile';
  ogImage?: string;
  twitterCard?: 'summary' | 'summary_large_image';
  schema?: Record<string, any> | Array<Record<string, any>>;
  noindex?: boolean;
}

const DEFAULT_TITLE = 'ChessMed Academy | Elite Online Chess Coaching & Grandmaster Training';
const DEFAULT_DESCRIPTION = 'Master chess with ChessMed Academy. FIDE-certified coaches, interactive 1-on-1 and group classes for kids and adults, weekly tournaments with cash prizes, daily puzzles, and personalized curriculum.';
const DEFAULT_KEYWORDS = 'online chess coaching, best chess classes for kids, learn chess online, chess grandmaster training, FIDE rated chess coaches, online chess tournaments, chess classes India, chess coaching USA';
const BASE_URL = 'https://chessmed.com';
const DEFAULT_OG_IMAGE = 'https://chessmed.com/og-image.jpg';

function setMetaTag(selector: string, attribute: 'name' | 'property', key: string, content: string) {
  let element = document.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function setCanonicalUrl(url: string) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function setJsonLdSchema(schema: Record<string, any> | Array<Record<string, any>> | undefined) {
  const existingScript = document.querySelector('script[data-dynamic-schema="true"]');
  if (existingScript) {
    existingScript.remove();
  }

  if (schema) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-dynamic-schema', 'true');
    script.text = JSON.stringify(schema);
    document.head.appendChild(script);
  }
}

export const SEO: React.FC<SEOProps> = ({
  title,
  description = DEFAULT_DESCRIPTION,
  keywords = DEFAULT_KEYWORDS,
  canonical,
  ogType = 'website',
  ogImage = DEFAULT_OG_IMAGE,
  twitterCard = 'summary_large_image',
  schema,
  noindex = false,
}) => {
  const fullTitle = title ? (title.includes('ChessMed') ? title : `${title} | ChessMed Academy`) : DEFAULT_TITLE;
  const canonicalUrl = canonical ? (canonical.startsWith('http') ? canonical : `${BASE_URL}${canonical}`) : BASE_URL;

  useEffect(() => {
    // 1. Title
    document.title = fullTitle;

    // 2. Standard Meta
    setMetaTag('description', 'name', 'description', description);
    setMetaTag('keywords', 'name', 'keywords', keywords);
    setMetaTag(
      'robots',
      'name',
      'robots',
      noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );

    // 3. Canonical Link
    setCanonicalUrl(canonicalUrl);

    // 4. OpenGraph
    setMetaTag('og:site_name', 'property', 'og:site_name', 'ChessMed Academy');
    setMetaTag('og:type', 'property', 'og:type', ogType);
    setMetaTag('og:title', 'property', 'og:title', fullTitle);
    setMetaTag('og:description', 'property', 'og:description', description);
    setMetaTag('og:url', 'property', 'og:url', canonicalUrl);
    setMetaTag('og:image', 'property', 'og:image', ogImage);

    // 5. Twitter Card
    setMetaTag('twitter:card', 'name', 'twitter:card', twitterCard);
    setMetaTag('twitter:site', 'name', 'twitter:site', '@chessmed');
    setMetaTag('twitter:title', 'name', 'twitter:title', fullTitle);
    setMetaTag('twitter:description', 'name', 'twitter:description', description);
    setMetaTag('twitter:image', 'name', 'twitter:image', ogImage);

    // 6. JSON-LD Schema
    setJsonLdSchema(schema);
  }, [fullTitle, description, keywords, canonicalUrl, ogType, ogImage, twitterCard, schema, noindex]);

  return null;
};

export default SEO;
