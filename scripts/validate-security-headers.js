#!/usr/bin/env node

/**
 * Validation script for security headers in netlify.toml
 * This script checks that the required security headers are present and properly configured.
 */

const fs = require('fs');
const path = require('path');

const NETLIFY_TOML_PATH = path.join(__dirname, '..', 'netlify.toml');

const REQUIRED_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': null,
};

const CSP_REQUIRED_DIRECTIVES = [
  'default-src',
  'script-src',
  'style-src',
  'img-src',
  'connect-src',
  'frame-src',
  'frame-ancestors',
];

const CSP_REQUIRED_SOURCES = {
  'script-src': ["'self'", "'unsafe-inline'", 'https://www.googletagmanager.com'],
  'connect-src': ["'self'", 'https:', 'https://www.google-analytics.com'],
  'frame-src': ['https://www.youtube.com', 'https://i.ytimg.com'],
};

function parseNetlifyToml(content) {
  const headersSection = [];
  const lines = content.split('\n');
  let inHeadersSection = false;
  let currentHeader = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line === '[[headers]]') {
      inHeadersSection = true;
      currentHeader = { for: '/*', values: {} };
      continue;
    }

    if (inHeadersSection) {
      if (line.startsWith('for =')) {
        currentHeader.for = line.match(/"([^"]+)"/)[1];
      } else if (line.startsWith('[headers.values]')) {
        // Start of values section
      } else if (line.includes('=')) {
        const [key, ...valueParts] = line.split('=');
        const value = valueParts.join('=').trim().replace(/"/g, '');
        if (currentHeader) {
          currentHeader.values[key.trim()] = value;
        }
      } else if (line === '' || line.startsWith('[[')) {
        // End of current header section
        if (currentHeader && Object.keys(currentHeader.values).length > 0) {
          headersSection.push(currentHeader);
        }
        if (line.startsWith('[[')) {
          currentHeader = { for: '/*', values: {} };
        } else {
          inHeadersSection = false;
          currentHeader = null;
        }
      }
    }
  }

  if (currentHeader && Object.keys(currentHeader.values).length > 0) {
    headersSection.push(currentHeader);
  }

  return headersSection;
}

function validateCSP(cspValue) {
  const directives = cspValue.split(';').map(d => d.trim());
  const presentDirectives = {};

  directives.forEach(directive => {
    const parts = directive.split(' ');
    if (parts.length > 0) {
      presentDirectives[parts[0]] = parts.slice(1).join(' ');
    }
  });

  const missing = CSP_REQUIRED_DIRECTIVES.filter(
    dir => !presentDirectives[dir]
  );

  const missingSources = [];
  for (const [directive, requiredSources] of Object.entries(CSP_REQUIRED_SOURCES)) {
    if (presentDirectives[directive]) {
      for (const source of requiredSources) {
        if (!presentDirectives[directive].includes(source)) {
          missingSources.push(`${directive}: ${source}`);
        }
      }
    }
  }

  return {
    valid: missing.length === 0 && missingSources.length === 0,
    missing,
    missingSources,
    present: Object.keys(presentDirectives),
  };
}

function main() {
  console.log('Validating security headers in netlify.toml...\n');

  if (!fs.existsSync(NETLIFY_TOML_PATH)) {
    console.error('❌ netlify.toml not found!');
    process.exit(1);
  }

  const content = fs.readFileSync(NETLIFY_TOML_PATH, 'utf-8');
  const headers = parseNetlifyToml(content);

  if (headers.length === 0) {
    console.error('❌ No headers section found in netlify.toml');
    process.exit(1);
  }

  console.log(`Found ${headers.length} header configuration(s)\n`);

  const catchAllHeader = headers.find(h => h.for === '/*');

  if (!catchAllHeader) {
    console.error('❌ No catch-all header (for = "/*") found');
    process.exit(1);
  }

  console.log('Validating catch-all header (for = "/*"):\n');

  let hasErrors = false;

  for (const [header, expectedValue] of Object.entries(REQUIRED_HEADERS)) {
    const actualValue = catchAllHeader.values[header];

    if (!actualValue) {
      console.error(`❌ Missing required header: ${header}`);
      hasErrors = true;
    } else if (expectedValue && actualValue !== expectedValue) {
      console.error(
        `❌ ${header} has incorrect value: expected "${expectedValue}", got "${actualValue}"`
      );
      hasErrors = true;
    } else {
      console.log(`✅ ${header}: ${actualValue.substring(0, 80)}${actualValue.length > 80 ? '...' : ''}`);
    }
  }

  const cspValue = catchAllHeader.values['Content-Security-Policy'];
  if (cspValue) {
    console.log('\nValidating CSP directives:');
    const cspValidation = validateCSP(cspValue);

    if (cspValidation.valid) {
      console.log('✅ All required CSP directives and sources present');
    } else {
      if (cspValidation.missing.length > 0) {
        console.error('❌ Missing CSP directives:', cspValidation.missing.join(', '));
        hasErrors = true;
      }
      if (cspValidation.missingSources.length > 0) {
        console.error('❌ Missing CSP sources:', cspValidation.missingSources.join(', '));
        hasErrors = true;
      }
    }

    if (cspValue.includes("'unsafe-eval'")) {
      console.error('❌ CSP contains \'unsafe-eval\' - this should not be present');
      hasErrors = true;
    }
  }

  console.log('\n' + '='.repeat(50));

  if (hasErrors) {
    console.log('❌ Validation failed!');
    process.exit(1);
  } else {
    console.log('✅ All security headers are properly configured!');
    process.exit(0);
  }
}

main();
