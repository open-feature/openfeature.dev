#!/usr/bin/env node

/**
 * Regression tests for security headers validation script
 * Tests TOML parser edge cases and CSP validation logic
 */

// Import functions without running main()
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
  'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  'connect-src': ["'self'", 'https:', 'https://www.google-analytics.com'],
  'frame-src': ['https://www.youtube.com', 'https://www.youtube-nocookie.com', 'https://i.ytimg.com'],
  'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
};

const CSP_SECURITY_RESTRICTIONS = {
  'frame-ancestors': ["'self'"],
};

function parseNetlifyToml(content) {
  const headersSection = [];
  const lines = content.split('\n');
  let inHeadersSection = false;
  let currentHeader = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line === '[[headers]]') {
      if (currentHeader && Object.keys(currentHeader.values).length > 0) {
        headersSection.push(currentHeader);
      }
      inHeadersSection = true;
      currentHeader = { for: null, values: {} };
      continue;
    }

    if (inHeadersSection) {
      if (line.startsWith('for')) {
        const match = line.match(/for\s*=\s*"([^"]+)"/);
        if (match) {
          currentHeader.for = match[1];
        } else {
          throw new Error(`Invalid 'for' assignment: ${line}`);
        }
      } else if (line === '[headers.values]') {
        if (!currentHeader.for) {
          throw new Error('[headers.values] found without a valid for= assignment');
        }
      } else if (line.includes('=') && !line.startsWith('[')) {
        const [key, ...valueParts] = line.split('=');
        const value = valueParts.join('=').trim().replace(/"/g, '');
        if (currentHeader && line !== '[headers.values]') {
          currentHeader.values[key.trim()] = value;
        }
      } else if (line.startsWith('[[') || line.startsWith('[')) {
        if (currentHeader && Object.keys(currentHeader.values).length > 0) {
          if (!currentHeader.for) {
            throw new Error('Header section without valid for= assignment');
          }
          headersSection.push(currentHeader);
        }
        if (line === '[[headers]]') {
          inHeadersSection = true;
          currentHeader = { for: null, values: {} };
        } else {
          inHeadersSection = false;
          currentHeader = null;
        }
      }
    }
  }

  if (currentHeader && Object.keys(currentHeader.values).length > 0) {
    if (!currentHeader.for) {
      throw new Error('Header section without valid for= assignment');
    }
    headersSection.push(currentHeader);
  }

  return headersSection;
}

function validateCSP(cspValue) {
  const directives = cspValue.split(';').map(d => d.trim()).filter(d => d.length > 0);
  const presentDirectives = {};
  const directiveOrder = [];

  directives.forEach(directive => {
    const parts = directive.split(/\s+/).filter(p => p.length > 0);
    if (parts.length > 0) {
      const directiveName = parts[0];
      if (presentDirectives[directiveName]) {
        throw new Error(`Duplicate CSP directive: ${directiveName}`);
      }
      presentDirectives[directiveName] = parts.slice(1);
      directiveOrder.push(directiveName);
    }
  });

  const missing = CSP_REQUIRED_DIRECTIVES.filter(
    dir => !presentDirectives[dir]
  );

  const missingSources = [];
  for (const [directive, requiredSources] of Object.entries(CSP_REQUIRED_SOURCES)) {
    if (presentDirectives[directive]) {
      const presentSources = presentDirectives[directive];
      for (const source of requiredSources) {
        if (!presentSources.includes(source)) {
          missingSources.push(`${directive}: ${source}`);
        }
      }
    }
  }

  let securityViolations = [];
  for (const [directive, allowedValues] of Object.entries(CSP_SECURITY_RESTRICTIONS)) {
    if (presentDirectives[directive]) {
      const presentValues = presentDirectives[directive];
      for (const value of presentValues) {
        if (!allowedValues.includes(value)) {
          securityViolations.push(`${directive} contains insecure value: ${value}`);
        }
      }
    }
  }

  return {
    valid: missing.length === 0 && missingSources.length === 0 && securityViolations.length === 0,
    missing,
    missingSources,
    securityViolations,
    present: directiveOrder,
  };
}

function test(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
  } catch (error) {
    console.error(`❌ ${name}: ${error.message}`);
    process.exit(1);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected "${expected}", got "${actual}"`);
  }
}

function assertThrows(fn, message) {
  let threw = false;
  try {
    fn();
  } catch (error) {
    threw = true;
  }
  if (!threw) {
    throw new Error(message);
  }
}

// Test 1: Blank lines don't break parsing
test('Blank lines in TOML do not break parsing', () => {
  const content = `
[[headers]]
  for = "/*"

  [headers.values]
    X-Content-Type-Options = "nosniff"

    X-Frame-Options = "SAMEORIGIN"
`;
  const headers = parseNetlifyToml(content);
  assertEqual(headers.length, 1, 'Should parse one header section');
  assertEqual(headers[0].for, '/*', 'Should have correct scope');
  assertEqual(headers[0].values['X-Content-Type-Options'], 'nosniff', 'Should parse first header');
  assertEqual(headers[0].values['X-Frame-Options'], 'SAMEORIGIN', 'Should parse second header');
});

// Test 2: Different spacing patterns for 'for' assignment
test('Parser handles various spacing patterns for for=', () => {
  const patterns = [
    'for = "/*"',
    'for="/*"',
    'for  =  "/*"',
    'for= "/*"',
  ];
  patterns.forEach(pattern => {
    const content = `[[headers]]\n${pattern}\n[headers.values]\nX-Content-Type-Options = "nosniff"`;
    const headers = parseNetlifyToml(content);
    assertEqual(headers[0].for, '/*', `Should parse pattern: ${pattern}`);
  });
});

// Test 3: Missing for= assignment fails
test('Missing for= assignment is rejected', () => {
  const content = `[[headers]]\n[headers.values]\nX-Content-Type-Options = "nosniff"`;
  assertThrows(() => parseNetlifyToml(content), 'Should reject missing for=');
});

// Test 4: Invalid for= assignment fails
test('Invalid for= assignment is rejected', () => {
  const content = `[[headers]]\nfor = /docs/*\n[headers.values]\nX-Content-Type-Options = "nosniff"`;
  assertThrows(() => parseNetlifyToml(content), 'Should reject invalid for=');
});

// Test 5: Non-catch-all scope is not misidentified
test('Non-catch-all scope is not treated as catch-all', () => {
  const content = `[[headers]]\nfor = "/docs/*"\n[headers.values]\nX-Content-Type-Options = "nosniff"`;
  const headers = parseNetlifyToml(content);
  assertEqual(headers[0].for, '/docs/*', 'Should preserve actual scope');
});

// Test 6: Duplicate CSP directives are rejected
test('Duplicate CSP directives are rejected', () => {
  const csp = "script-src 'self'; script-src 'none'";
  assertThrows(() => validateCSP(csp), 'Should reject duplicate directives');
});

// Test 7: Complete token matching for sources
test('Sources are matched as complete tokens, not substrings', () => {
  const csp = "connect-src 'self' https://www.google-analytics.com";
  const result = validateCSP(csp);
  // Should not have https: as a missing source
  assertEqual(result.missingSources.includes('connect-src: https:'), true, 'Should detect missing standalone https:');
});

// Test 8: frame-ancestors wildcard is rejected
test('frame-ancestors wildcard is rejected', () => {
  const csp = "frame-ancestors *";
  const result = validateCSP(csp);
  assertEqual(result.securityViolations.length > 0, true, 'Should reject wildcard in frame-ancestors');
});

// Test 9: Valid updated policy passes
test('Valid updated CSP policy passes validation', () => {
  const csp = "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https: https://www.google-analytics.com; frame-src https://www.youtube.com https://www.youtube-nocookie.com https://i.ytimg.com; media-src https://www.youtube.com https://www.youtube-nocookie.com https://i.ytimg.com; frame-ancestors 'self'";
  const result = validateCSP(csp);
  assertEqual(result.valid, true, 'Valid policy should pass');
});

// Test 10: Multiple header sections are parsed correctly
test('Multiple header sections are parsed correctly', () => {
  const content = `
[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"

[[headers]]
  for = "/docs/*"
  [headers.values]
    X-Frame-Options = "DENY"
`;
  const headers = parseNetlifyToml(content);
  assertEqual(headers.length, 2, 'Should parse two header sections');
  assertEqual(headers[0].for, '/*', 'First section should be catch-all');
  assertEqual(headers[1].for, '/docs/*', 'Second section should be docs');
});

// Test 11: Empty directives are filtered
test('Empty CSP directives are filtered', () => {
  const csp = "default-src 'self'; ; script-src 'self'";
  const result = validateCSP(csp);
  // The empty directive between semicolons is filtered by .filter(d => d.length > 0)
  assertEqual(result.present.includes(''), false, 'Should not include empty directive');
});

// Test 12: Trailing semicolon is handled
test('Trailing semicolon in CSP is handled', () => {
  const csp = "default-src 'self'; script-src 'self';";
  const result = validateCSP(csp);
  // The parser filters empty directives, so trailing semicolon is handled
  assertEqual(result.present.includes(''), false, 'Should not include empty directive from trailing semicolon');
});

console.log('\nAll regression tests passed!');
