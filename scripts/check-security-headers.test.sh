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

# Test 4: Script is executable
test_4() {
  if [ -x scripts/check-security-headers.sh ]; then
    log_pass "Script is executable"
  else
    log_fail "Script should be executable"
  fi
}

# Run tests
echo "Running regression tests for check-security-headers.sh..."
echo ""

test_1
test_2
test_3
test_4

echo ""
echo "Results: $PASS passed, $FAIL failed"

if [ $FAIL -eq 0 ]; then
  exit 0
else
  exit 1
fi
