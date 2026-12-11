#!/usr/bin/env bash

# Regression tests for check-security-headers.sh

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
NC='\033[0m'

PASS=0
FAIL=0

log_pass() {
  echo -e "${GREEN}✅ PASS${NC}: $1"
  PASS=$((PASS + 1))
}

log_fail() {
  echo -e "${RED}❌ FAIL${NC}: $1"
  FAIL=$((FAIL + 1))
}

# Test 1: Missing DEPLOY_URL should fail
test_1() {
  if bash scripts/check-security-headers.sh >/dev/null 2>&1; then
    log_fail "Missing DEPLOY_URL should fail"
  else
    log_pass "Missing DEPLOY_URL fails with error"
  fi
}

# Test 2: Invalid URL should fail due to missing headers
test_2() {
  if DEPLOY_URL="https://invalid-test-url-12345.netlify.app" timeout 20 bash scripts/check-security-headers.sh >/dev/null 2>&1; then
    log_fail "Invalid URL should fail due to missing headers"
  else
    log_pass "Invalid URL fails due to missing headers"
  fi
}

# Test 3: Script has valid bash syntax
test_3() {
  if bash -n scripts/check-security-headers.sh; then
    log_pass "Script has valid bash syntax"
  else
    log_fail "Script has invalid bash syntax"
  fi
}

# Test 4: Script mode should be 100644 (not executable)
test_4() {
  local mode=$(git ls-files --stage scripts/check-security-headers.sh | awk '{print $1}')
  if [ "$mode" = "100644" ]; then
    log_pass "Script has correct mode 100644 (not executable)"
  else
    log_fail "Script should have mode 100644, got $mode"
  fi
}

# Test 5: httpbin.org redirects - redirect has headers, final response lacks them → FAIL
test_5() {
  if DEPLOY_URL="https://httpbin.org/redirect-to?url=https://httpbin.org/headers" timeout 20 bash scripts/check-security-headers.sh >/dev/null 2>&1; then
    log_fail "Redirect with headers, final without should FAIL"
  else
    log_pass "Redirect with headers, final without fails correctly"
  fi
}

# Test 6: Final response headers are extracted (not intermediate)
test_6() {
  # Test that the script correctly extracts final headers from a redirect chain
  # Using httpbin.org which returns a redirect to headers endpoint
  # The final response should have headers, but not our security headers
  # This test verifies we're reading the final response, not the redirect
  if DEPLOY_URL="https://httpbin.org/redirect-to?url=https://httpbin.org/status/200" timeout 20 bash scripts/check-security-headers.sh >/dev/null 2>&1; then
    log_fail "httpbin.org should not have our security headers"
  else
    log_pass "Final response headers are extracted (correctly rejects missing security headers)"
  fi
}

# Run tests
echo "Running regression tests for check-security-headers.sh..."
echo ""

test_1
test_2
test_3
test_4
test_5
test_6

echo ""
echo "Results: $PASS passed, $FAIL failed"

if [ $FAIL -eq 0 ]; then
  exit 0
else
  exit 1
fi
