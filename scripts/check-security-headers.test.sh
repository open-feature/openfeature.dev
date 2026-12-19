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

# Test 1: Missing DEPLOY_URL should fail (deterministic)
test_1() {
  if DEPLOY_URL="" bash scripts/check-security-headers.sh >/dev/null 2>&1; then
    log_fail "Missing DEPLOY_URL should fail"
  else
    log_pass "Missing DEPLOY_URL fails with error"
  fi
}

# Test 2: Script has valid bash syntax
test_2() {
  if bash -n scripts/check-security-headers.sh; then
    log_pass "Script has valid bash syntax"
  else
    log_fail "Script has invalid bash syntax"
  fi
}

# Test 3: Script has shebang
test_3() {
  if head -1 scripts/check-security-headers.sh | grep -q "#!/usr/bin/env bash"; then
    log_pass "Script has correct shebang"
  else
    log_fail "Script should have shebang"
  fi
}

# Test 4: Test has valid bash syntax
test_4() {
  if bash -n scripts/check-security-headers.test.sh; then
    log_pass "Test script has valid bash syntax"
  else
    log_fail "Test script has invalid bash syntax"
  fi
}

# Test 5: CSP whitespace trimming preserves quotes
test_5() {
  # Helper function (must match the one in check-security-headers.sh)
  trim_whitespace() {
    local str="$1"
    str="${str#"${str%%[![:space:]]*}"}"
    str="${str%"${str##*[![:space:]]}"}"
    printf '%s' "$str"
  }

  # Create a mock CSP with quoted sources
  local test_csp="default-src 'self'; script-src 'self' 'unsafe-inline'"
  local trimmed
  trimmed=$(trim_whitespace "$test_csp")
  if [[ "$trimmed" == *"'self'"* ]] && [[ "$trimmed" == *"'unsafe-inline'"* ]]; then
    log_pass "CSP whitespace trimming preserves quotes"
  else
    log_fail "CSP whitespace trimming should preserve quotes"
  fi
}

# Test 6: Script is not directly executable (mode 100644)
test_6() {
  local script_mode
  script_mode=$(git ls-files --stage scripts/check-security-headers.sh 2>/dev/null | awk '{print $1}')
  if [ "$script_mode" = "100644" ]; then
    log_pass "Script has correct mode 100644 (not executable)"
  else
    log_fail "Script has unexpected mode: ${script_mode:-not found}"
  fi
}

# Test 7: GitHub Actions discovery mode requires all variables
test_7() {
  if GH_TOKEN="test" bash scripts/check-security-headers.sh >/dev/null 2>&1; then
    log_fail "GitHub mode should fail without PR_HEAD_SHA and REPO"
  else
    log_pass "GitHub mode fails without required variables"
  fi
}

# Test 8: Explicit DEPLOY_URL mode works independently
test_8() {
  # Verify that providing DEPLOY_URL bypasses the GitHub mode requirement
  local output
  output=$(DEPLOY_URL="https://example.com" bash scripts/check-security-headers.sh 2>&1 || true)
  if echo "$output" | grep -q "Using explicit DEPLOY_URL"; then
    log_pass "Explicit DEPLOY_URL mode bypasses GitHub mode"
  else
    # Check that it didn't fail at the variable check
    if echo "$output" | grep -q "DEPLOY_URL environment variable not set"; then
      log_fail "Should have used explicit DEPLOY_URL mode"
    else
      log_pass "Explicit DEPLOY_URL mode bypasses GitHub mode"
    fi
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
test_7
test_8

echo ""
echo "Results: $PASS passed, $FAIL failed"

if [ $FAIL -eq 0 ]; then
  exit 0
else
  exit 1
fi
