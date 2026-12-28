#!/usr/bin/env bash

# Validate security headers on deployed site
# Usage:
#   Mode A (explicit URL): DEPLOY_URL=https://site.com bash scripts/check-security-headers.sh
#   Mode B (GitHub Actions): GH_TOKEN=xxx PR_HEAD_SHA=xxx REPO=xxx bash scripts/check-security-headers.sh

set -euo pipefail

DEPLOY_URL="${DEPLOY_URL:-}"
GH_TOKEN="${GH_TOKEN:-}"
PR_HEAD_SHA="${PR_HEAD_SHA:-}"
REPO="${REPO:-}"
MAX_RETRIES=5
RETRY_DELAY=10

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
NC='\033[0m' # No Color

log_error() {
  echo -e "${RED}ERROR: $1${NC}" >&2
}

log_success() {
  echo -e "${GREEN}SUCCESS: $1${NC}"
}

log_warning() {
  echo -e "${YELLOW}WARNING: $1${NC}" >&2
}

# Mode A: Explicit DEPLOY_URL provided
if [ -n "$DEPLOY_URL" ]; then
  log_success "Using explicit DEPLOY_URL: $DEPLOY_URL"
# Mode B: GitHub Actions discovery mode
elif [ -n "$GH_TOKEN" ] && [ -n "$PR_HEAD_SHA" ] && [ -n "$REPO" ]; then
  log_success "Discovering Netlify deployment for PR head SHA: $PR_HEAD_SHA"

  # Poll for Netlify deployment status with bounded retries
  DISCOVERY_MAX_RETRIES=30
  DISCOVERY_RETRY_DELAY=10
  PREVIEW_URL=""

  for i in $(seq 1 $DISCOVERY_MAX_RETRIES); do
    echo "Checking deployment status (attempt $i/$DISCOVERY_MAX_RETRIES)..." >&2

    # Get all statuses for the commit
    STATUSES=$(curl -s -H "Authorization: Bearer $GH_TOKEN" \
      "https://api.github.com/repos/$REPO/commits/$PR_HEAD_SHA/statuses" 2>&1)

    # Check for API errors
    if echo "$STATUSES" | grep -q "API rate limit exceeded"; then
      log_error "GitHub API rate limit exceeded"
      exit 1
    fi

    if echo "$STATUSES" | grep -q "Bad credentials"; then
      log_error "Invalid GitHub token"
      exit 1
    fi

    if echo "$STATUSES" | grep -q "Not Found"; then
      log_error "Repository or commit not found"
      exit 1
    fi

    # Find Netlify deploy-preview status
    # Look for contexts containing "netlify" and "deploy-preview"
    # This specifically targets preview deployments, not production
    PREVIEW_URL=$(echo "$STATUSES" | jq -r '.[] | select(.context | ascii_downcase | test("netlify")) | select(.context | ascii_downcase | test("deploy-preview")) | select(.state == "success") | .target_url' | head -1)
    NETLIFY_STATE=$(echo "$STATUSES" | jq -r '.[] | select(.context | ascii_downcase | test("netlify")) | select(.context | ascii_downcase | test("deploy-preview")) | .state' | head -1)

    if [ -n "$PREVIEW_URL" ] && [ "$PREVIEW_URL" != "null" ]; then
      echo "Netlify deployment successful: $PREVIEW_URL" >&2
      break
    fi

    # Check if there's a failed Netlify deployment
    if [ "$NETLIFY_STATE" = "error" ] || [ "$NETLIFY_STATE" = "failure" ]; then
      log_error "Netlify deployment failed with state: $NETLIFY_STATE"
      exit 1
    fi

    if [ $i -lt $DISCOVERY_MAX_RETRIES ]; then
      echo "Deployment not ready yet (state: ${NETLIFY_STATE:-pending}), waiting ${DISCOVERY_RETRY_DELAY}s..." >&2
      sleep $DISCOVERY_RETRY_DELAY
    fi
  done

  if [ -z "$PREVIEW_URL" ]; then
    log_error "Netlify deployment did not complete successfully after $DISCOVERY_MAX_RETRIES attempts"
    log_error "This may indicate Netlify is not configured to post status updates to GitHub"
    exit 1
  fi

  # Validate the preview URL is a valid Netlify URL
  if [[ ! "$PREVIEW_URL" =~ ^https://([a-z0-9\-]+\.)*netlify\.app(/.*)?$ ]]; then
    log_error "Invalid Netlify preview URL: $PREVIEW_URL"
    log_error "URL must be a valid Netlify domain"
    exit 1
  fi

  # Additional security: reject localhost, private IPs, metadata service
  if [[ "$PREVIEW_URL" =~ (localhost|127\.0\.0\.1|0\.0\.0\.0|169\.254\.169\.254|metadata) ]]; then
    log_error "Potentially malicious URL rejected: $PREVIEW_URL"
    exit 1
  fi

  # Reject URLs with embedded credentials
  if [[ "$PREVIEW_URL" =~ @.*:[^/]+@ ]]; then
    log_error "URL with embedded credentials rejected: $PREVIEW_URL"
    exit 1
  fi

  # Reject non-standard ports
  if [[ "$PREVIEW_URL" =~ :[0-9]+/ ]] && [[ ! "$PREVIEW_URL" =~ :443/ ]]; then
    log_error "URL with non-standard port rejected: $PREVIEW_URL"
    exit 1
  fi

  DEPLOY_URL="$PREVIEW_URL"
  log_success "Discovered Netlify preview URL: $DEPLOY_URL"
else
  log_error "DEPLOY_URL environment variable not set"
  log_error "Usage: DEPLOY_URL=https://site.com bash scripts/check-security-headers.sh"
  log_error "Or set GH_TOKEN, PR_HEAD_SHA, and REPO for GitHub Actions discovery mode"
  exit 1
fi

# Function to check deployment status and headers with retries
check_deployment() {
  local url="$1"
  local attempt=0
  local response
  local http_status

  while [ $attempt -lt $MAX_RETRIES ]; do
    attempt=$((attempt + 1))
    echo "Checking deployment status on $url (attempt $attempt/$MAX_RETRIES)..." >&2

    # Get HTTP status and headers
    if response=$(curl -s -I --max-time 30 --connect-timeout 10 -L -w "\nHTTP_STATUS:%{http_code}" "$url" 2>&1); then
      # Extract HTTP status from the response
      http_status=$(echo "$response" | grep "HTTP_STATUS:" | cut -d':' -f2)
      response=$(echo "$response" | sed '/HTTP_STATUS:/d')

      echo "HTTP Status: $http_status" >&2

      # Check for unsuccessful HTTP status codes
      if [ "$http_status" = "404" ]; then
        log_error "Deployment not found (404). The preview may not be deployed yet."
        if [ $attempt -lt $MAX_RETRIES ]; then
          echo "Retrying in ${RETRY_DELAY}s..." >&2
          sleep $RETRY_DELAY
        else
          log_error "Deployment not found after $MAX_RETRIES attempts"
          return 1
        fi
      elif [ "$http_status" = "403" ]; then
        log_error "Access forbidden (403). Deployment may be protected."
        return 1
      elif [ "$http_status" -ge 500 ]; then
        log_error "Server error ($http_status). Deployment may be experiencing issues."
        if [ $attempt -lt $MAX_RETRIES ]; then
          echo "Retrying in ${RETRY_DELAY}s..." >&2
          sleep $RETRY_DELAY
        else
          log_error "Server error after $MAX_RETRIES attempts"
          return 1
        fi
      elif [ "$http_status" -ge 200 ] && [ "$http_status" -lt 300 ]; then
        echo "Deployment is ready (HTTP $http_status)" >&2

        # Extract only the final HTTP response headers (after last HTTP status line)
        # curl -I -L returns header blocks for each redirect
        local final_headers=$(echo "$response" | awk '/^HTTP\// {block=""} {block=block $0 "\n"} END {print block}')

        echo "$final_headers"
        return 0
      else
        log_warning "Unexpected HTTP status: $http_status"
        if [ $attempt -lt $MAX_RETRIES ]; then
          echo "Retrying in ${RETRY_DELAY}s..." >&2
          sleep $RETRY_DELAY
        else
          log_error "Unexpected HTTP status after $MAX_RETRIES attempts"
          return 1
        fi
      fi
    else
      log_warning "Failed to fetch deployment status (attempt $attempt/$MAX_RETRIES)"
      if [ $attempt -lt $MAX_RETRIES ]; then
        echo "Retrying in ${RETRY_DELAY}s..." >&2
        sleep $RETRY_DELAY
      fi
    fi
  done

  log_error "Failed to check deployment after $MAX_RETRIES attempts"
  return 1
}

# Get headers from deployed URL
HEADERS=$(check_deployment "$DEPLOY_URL")

if [ $? -ne 0 ]; then
  exit 1
fi

# Helper function to trim whitespace while preserving quotes
trim_whitespace() {
  local str="$1"
  # Remove leading whitespace
  str="${str#"${str%%[![:space:]]*}"}"
  # Remove trailing whitespace
  str="${str%"${str##*[![:space:]]}"}"
  printf '%s' "$str"
}

# Parse headers case-insensitively
check_header() {
  local header_name="$1"
  local expected_value="$2"

  if echo "$HEADERS" | grep -qi "$header_name:"; then
    local actual_value=$(echo "$HEADERS" | grep -i "$header_name:" | head -1 | cut -d':' -f2- | tr -d '\r')
    actual_value=$(trim_whitespace "$actual_value")
    if [ -n "$expected_value" ]; then
      if echo "$actual_value" | grep -qi "$expected_value"; then
        log_success "$header_name: $actual_value"
      else
        log_error "$header_name: expected '$expected_value', got '$actual_value'"
        return 1
      fi
    else
      log_success "$header_name: $actual_value"
    fi
  else
    log_error "$header_name: header not found"
    return 1
  fi
}

# Parse and validate CSP directives
check_csp() {
  # Extract all CSP headers (browser enforces the most restrictive policy)
  local csp_headers=$(echo "$HEADERS" | grep -i "Content-Security-Policy:" | cut -d':' -f2- | tr -d '\r')

  if [ -z "$csp_headers" ]; then
    log_error "Content-Security-Policy header not found"
    return 1
  fi

  # If multiple CSP headers exist, warn and use the first (browser enforces intersection)
  local csp_count=$(echo "$csp_headers" | wc -l)
  if [ "$csp_count" -gt 1 ]; then
    log_warning "Multiple CSP headers found ($csp_count). Browser enforces intersection of all policies."
  fi

  # Use the first CSP header for validation
  local csp=$(echo "$csp_headers" | head -1)
  log_success "Content-Security-Policy present"

  # Split CSP into directives
  declare -A directives
  declare -A directive_sources

  IFS=';' read -ra DIRECTIVE_PARTS <<< "$csp"
  for part in "${DIRECTIVE_PARTS[@]}"; do
    part=$(trim_whitespace "$part")
    if [ -n "$part" ]; then
      local directive_name=$(echo "$part" | awk '{print $1}')
      local sources=$(echo "$part" | cut -d' ' -f2-)

      # Check for duplicate directives (case-insensitive)
      local directive_lower=$(echo "$directive_name" | tr '[:upper:]' '[:lower:]')
      if [ -n "${directives[$directive_lower]+x}" ]; then
        log_error "Duplicate CSP directive: $directive_name"
        return 1
      fi

      directives[$directive_lower]=1
      directive_sources[$directive_lower]="$sources"
    fi
  done

  # Check for required directives
  local required_directives=("default-src" "script-src" "style-src" "img-src" "font-src" "connect-src" "frame-src" "frame-ancestors")

  for directive in "${required_directives[@]}"; do
    if [ -n "${directives[$directive]+x}" ]; then
      log_success "CSP contains directive: $directive"
    else
      log_error "CSP missing directive: $directive"
      return 1
    fi
  done

  # Check for dangerous patterns
  if echo "$csp" | grep -qi "'unsafe-eval'"; then
    log_error "CSP contains unsafe-eval"
    return 1
  fi

  # Validate frame-ancestors is restricted to 'self'
  local frame_ancestors_sources="${directive_sources[frame-ancestors]}"
  if [[ "$frame_ancestors_sources" == *"*"* ]] || [[ "$frame_ancestors_sources" == *"none"* ]]; then
    log_error "frame-ancestors must be restricted to 'self', got: $frame_ancestors_sources"
    return 1
  fi

  # Warn about unsafe-inline but allow it for scripts and styles
  if echo "${directive_sources[script-src]}" | grep -qi "'unsafe-inline'"; then
    log_warning "CSP script-src contains unsafe-inline (needed for Google Analytics)"
  fi

  if echo "${directive_sources[style-src]}" | grep -qi "'unsafe-inline'"; then
    log_warning "CSP style-src contains unsafe-inline (needed for Tailwind CSS)"
  fi
}

# Validate headers
log_success "Deployment URL: $DEPLOY_URL"
echo ""

check_header "X-Content-Type-Options" "nosniff" || exit 1
check_header "X-Frame-Options" "SAMEORIGIN" || exit 1
check_csp || exit 1

echo ""
log_success "All security headers are properly configured!"
