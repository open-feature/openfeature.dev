# Security Headers Configuration

This document explains the security headers configured for the OpenFeature website and the rationale behind each Content Security Policy (CSP) directive.

## Overview

The OpenFeature website is deployed on Netlify and uses the following security headers to protect against common web vulnerabilities:

- **X-Content-Type-Options: nosniff** - Prevents MIME type sniffing
- **X-Frame-Options: SAMEORIGIN** - Prevents clickjacking attacks
- **Content-Security-Policy** - Restricts the sources from which the site can load resources

## Configuration Location

Security headers are configured in `netlify.toml` under the `[[headers]]` section.

## Content Security Policy (CSP) Directives

### default-src 'self'
Restricts all default content sources to the same origin as the document. This is the fallback for other directives.

### script-src 'self' 'unsafe-inline' https://www.googletagmanager.com
Allows scripts from:
- Same origin (bundled by Docusaurus)
- Inline scripts (for Google Analytics gtag initialization)
- Google Tag Manager (for Google Analytics)

**Rationale for 'unsafe-inline':** The Docusaurus `@docusaurus/plugin-google-gtag` plugin injects an inline script to initialize Google Analytics. Since Netlify static headers don't support dynamic nonces, 'unsafe-inline' is required for the gtag initialization. This is limited to script-src only (not style-src), and all scripts are from trusted sources.

**Rationale for googletagmanager.com:** Required for Google Analytics tracking via the gtag.js library.

### style-src 'self' 'unsafe-inline' https://fonts.googleapis.com
Allows styles from:
- Same origin
- Inline styles
- Google Fonts (stylesheets)

**Rationale for 'unsafe-inline':** Tailwind CSS and Docusaurus generate inline styles at runtime. Code syntax highlighting also uses inline styles. Since all content is statically generated and trusted, this is an acceptable trade-off.

**Rationale for fonts.googleapis.com:** The site loads Google Fonts (Architects Daughter, Inter) via CSS @import in src/css/style.css.

### img-src 'self' data: https:
Allows images from:
- Same origin (self-hosted images)
- Data URIs (inline images, SVGs)
- Any HTTPS source (for YouTube thumbnails, Netlify badge, GitHub raw content)

**Rationale:** The site uses YouTube video thumbnails, Netlify deployment badge, images from GitHub raw content, and inline SVGs for icons.

### font-src 'self' data: https://fonts.gstatic.com
Allows fonts from:
- Same origin
- Data URIs
- Google Fonts (font files)

**Rationale:** Font Awesome is bundled via npm and loaded as data URIs or from the same origin. Google Fonts font files are loaded from fonts.gstatic.com.

### connect-src 'self' https: https://www.google-analytics.com
Allows network connections to:
- Same origin
- Any HTTPS source
- Google Analytics (explicitly allowed)

**Rationale:** The site connects to Algolia search API, Google Analytics, and GitHub raw content.

### frame-src https://www.youtube.com https://www.youtube-nocookie.com https://i.ytimg.com
Allows embedding content from:
- YouTube (standard domain)
- YouTube privacy-enhanced domain (youtube-nocookie.com)
- YouTube image domain (i.ytimg.com)

**Rationale:** The site embeds YouTube videos using the `react-lite-youtube-embed` component, which defaults to the privacy-preserving youtube-nocookie.com domain. Both standard and privacy-enhanced domains are allowed for compatibility.

### media-src https://www.youtube.com https://www.youtube-nocookie.com https://i.ytimg.com
Allows media (video/audio) from:
- YouTube (standard domain)
- YouTube privacy-enhanced domain (youtube-nocookie.com)
- YouTube image domain (i.ytimg.com)

**Rationale:** Supports YouTube video playback with both standard and privacy-enhanced domains.

### frame-ancestors 'self'
Allows the site to be framed only by pages from the same origin.

**Rationale:** Matches `X-Frame-Options: SAMEORIGIN` and prevents clickjacking.

### worker-src 'self' blob:
Allows web workers from the same origin and blob URLs.

**Rationale:** Docusaurus uses web workers for search functionality.

### child-src 'self' blob:
Allows child browsing contexts (iframes, workers) from the same origin and blob URLs.

**Rationale:** Supports Docusaurus search workers.

### form-action 'self'
Restricts form submissions to the same origin.

**Rationale:** Prevents CSRF via form submissions to external domains.

### base-uri 'self'
Restricts the `<base>` tag to the same origin.

**Rationale:** Prevents base URL manipulation.

### manifest-src 'self'
Restricts web app manifests to the same origin.

**Rationale:** The site has a PWA manifest.

### upgrade-insecure-requests
Instructs user agents to upgrade HTTP requests to HTTPS.

**Rationale:** Ensures all resources are loaded over HTTPS.

## Known Trade-offs

### 'unsafe-inline' in script-src
**Issue:** Required for Google Analytics gtag initialization.

**Why it's needed:** The Docusaurus `@docusaurus/plugin-google-gtag` plugin injects an inline script to initialize gtag. Static CSP headers can authorize fixed inline scripts with matching hashes, but the current build does not generate the hashes needed to replace this allowance. Netlify static headers also don't support dynamic nonces.

**Risk assessment:** Low risk because:
- The inline script is generated by the trusted Docusaurus plugin
- All external scripts are restricted to Google Tag Manager only
- No untrusted user content is rendered as HTML
- The site is a static documentation site with no dynamic user input

**Future improvement:** Consider using a custom Google Analytics implementation with nonce support if Netlify adds support for dynamic headers.

### 'unsafe-inline' in style-src
**Issue:** Required for Tailwind CSS, Docusaurus, and code syntax highlighting.

**Why it's needed:** Tailwind CSS generates inline styles at runtime, and code syntax highlighting uses inline styles.

**Risk assessment:** Low risk because:
- All content is statically generated during build
- No untrusted user content is rendered as HTML
- Scripts are still strictly controlled
- The site is a documentation site with no dynamic user input

## Testing

### Validate Configuration
Run the validation script to ensure headers are properly configured:

```bash
npm run validate:security
# or
node scripts/validate-security-headers.js
```

The validator checks:
- Required headers are present
- Catch-all scope is explicitly `/*`
- CSP has no duplicate directives
- CSP sources are matched as complete tokens (not substrings)
- frame-ancestors is restricted to 'self' (rejects wildcards)
- Blank lines in TOML don't break parsing

### Test Production Headers
After deployment, verify headers are applied:

```bash
curl -I https://openfeature.dev
```

Expected headers:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Content-Security-Policy: ...`

### Test CSP Violations
1. Open browser DevTools Console
2. Navigate to the site
3. Check for CSP violation reports
4. Test all features:
   - YouTube video embeds (both standard and privacy-enhanced)
   - Google Fonts loading
   - Search functionality
   - Navigation
   - Image loading
   - Documentation rendering

## Compliance

These headers align with:
- [OWASP Secure Headers Project](https://owasp.org/www-project-secure-headers/)
- [OpenSSF Best Practices](https://github.com/ossf/wg-best-practices-os-developers)
- [CSP Level 3](https://www.w3.org/TR/CSP3/)

## References

- [Netlify Headers Documentation](https://docs.netlify.com/routing/headers/)
- [MDN Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
- [OWASP Clickjacking Defense](https://owasp.org/www-community/attacks/Clickjacking)
- [Google Tag Manager CSP Guide](https://developers.google.com/tag-platform/security/guides/csp)
