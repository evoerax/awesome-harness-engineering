import { createDocsLoader } from '@varydocs/next/loader';
import { DocsView } from '@varydocs/react/view';
import { AppearanceSelect } from '@varydocs/react/components/appearance';
import { SiteLanguages } from './site-languages';
import { DocSearch } from '@varydocs/react/components/search';
import { localePrefix, pagePath } from '@varydocs/core/model';
import { defaultLocale, languages, locales } from '@/.varydocs/index.mjs';
import { theme } from '@/.varydocs/theme.mjs';
import { headerActions } from './header-actions.jsx';
import styles from './section-header.module.css';
import { BrowserArchitecture } from './browser-architecture.jsx';
import { ShellPermissionFlow } from './shell-permission-flow.jsx';
import { AgentSteeringFlow } from './agent-steering-flow.jsx';
import { AgentMemoryLab } from './agent-memory-lab.jsx';
import { HarnessToolLab } from './harness-tool-lab.jsx';
import { ComputerUseArchitecture, ComputerUseActionFlow } from './computer-use-diagrams.jsx';

export { defaultLocale };
export const basePath = process.env.VARYDOCS_BASE_PATH ?? '';
export const otherLanguages = () => languages.filter(language => language.id !== defaultLocale).map(language => ({ locale: language.id }));

function mount(locale) {
  return localePrefix(locale, defaultLocale) + '/docs';
}

export function docsFor(locale) {
  return createDocsLoader({
    ...locales[locale], basePath, mount: mount(locale),
    searchPath: localePrefix(locale, defaultLocale) + '/varydocs-search.json',
  });
}

export function SiteLayout({ locale, children }) {
  return <html lang={locale} dir={locales[locale].manifest.dir}><body style={{ margin: 0 }}>{children}</body></html>;
}

function LanguageSwitch({ locale, slug }) {
  const others = languages.filter(language => language.id !== locale);
  if (!others.length) return null;
  const links = others.map(({ id, label }) => {
    const home = basePath + localePrefix(id, defaultLocale);
    if (slug === undefined) return { id, label, href: home + '/' };
    const page = locales[id].manifest.pages.find(doc => doc.slug.join('/') === slug.join('/'));
    const prefix = home + '/docs';
    return { id, label, href: page ? pagePath(page, prefix) : prefix + '/', fallback: !page };
  });
  return <SiteLanguages locale={locale} links={links} basePath={basePath} siteEntry={slug === undefined && locale === defaultLocale} />;
}

export function Home({ locale }) {
  const { name, style } = locales[locale].manifest;
  return <main className="dt-shell" data-doc-theme={style}>
    <div className="dt-header dt-home-actions">
      <LanguageSwitch locale={locale} />
      <AppearanceSelect locale={locale} />
    </div>
    <div className="dt-layout"><div className="dt-page-header">
      <h1 className="dt-page-title">{name}</h1>
      <p><a href={basePath + mount(locale) + '/'}>{locale.startsWith('zh') ? '阅读文档' : 'Read the documentation'}</a></p>
    </div></div>
  </main>;
}

function SectionHeader({ name, homeHref, locale, actions, search, sections, activeSection }) {
  return <header className={`dt-header dt-header-default ${styles.primary}`}>
    <div className={`dt-header-inner ${styles.row}`}>
      <a className="dt-brand" href={homeHref} aria-label={name}>
        <span className="dt-brand-mark" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65"
            strokeLinecap="round" strokeLinejoin="round" focusable="false">
            <path d="M9 3.5h7l4 4v9h-11z M16 3.5v4h4M12 11h5m-5 2.75h3 M5 7.5v13h11" />
          </svg>
        </span>
        <bdi>{name}</bdi>
      </a>
      <nav className={styles.sections} aria-label={locale.startsWith('zh') ? '文档模块' : 'Documentation sections'}>
        {sections.map(section => <a key={section.label} href={section.href}
          aria-current={section === activeSection ? 'location' : undefined}>{section.label}</a>)}
      </nav>
      {search && <div className={`dt-header-search ${styles.search}`}>{search}</div>}
      <div className="dt-header-actions">{actions}</div>
    </div>
  </header>;
}

function Explorer() {
  const src = basePath + '/explorer/index.html';
  return <>
    <p><a href={src}>打开独立交互页面</a></p>
    <iframe className={styles.explorer} src={src} title="Agent Anatomy 交互图谱" />
  </>;
}

export async function Documentation({ locale, slug = [] }) {
  const props = await docsFor(locale).load(slug);
  const { manifest, page, mount: docsMount, searchIndex } = props;
  const hasSections = manifest.layout === 'topbar' && manifest.navigation.length > 1;
  let readerTheme = theme;
  let readerManifest = manifest;
  if (hasSections) {
    const hrefs = Object.fromEntries(manifest.pages.map(doc => [doc.id, pagePath(doc, docsMount)]));
    const sections = manifest.navigation.flatMap(group => {
      const href = hrefs[group.pages[0]];
      return href ? [{ group, label: group.label, href }] : [];
    });
    const activeSection = sections.find(section => section.group.pages.includes(page.id));
    if (activeSection) readerManifest = { ...manifest, navigation: [activeSection.group] };
    const search = searchIndex && <DocSearch indexUrl={searchIndex} hrefs={hrefs} />;
    readerTheme = { ...theme, Header: ({ actions }) => (
      <SectionHeader name={manifest.name} homeHref={hrefs.index ?? docsMount + '/'} locale={locale}
        actions={actions} search={search} sections={sections} activeSection={activeSection} />
    ) };
  }
  return <main>
    <DocsView {...props} manifest={readerManifest} theme={readerTheme} components={{ Explorer, BrowserArchitecture, ShellPermissionFlow, AgentSteeringFlow, AgentMemoryLab, HarnessToolLab, ComputerUseArchitecture, ComputerUseActionFlow }} Search={hasSections ? undefined : DocSearch} headerActions={<>
      <LanguageSwitch locale={locale} slug={slug} />
      {headerActions({ locale, page, basePath })}
    </>} />
  </main>;
}
