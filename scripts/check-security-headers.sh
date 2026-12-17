#!/usr/bin/env bash

# Validate security headers on deployed site
# Usage: DEPLOY_URL=https://site.com bash scripts/check-security-headers.sh

set -euo pipefail

DEPLOY_URL="${DEPLOY_URL:-}"
MAX_RETRIES=5
RETRY_DELAY=10

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
NC='\033[0m' # No Color

log_error() {
  echo -e "${RED}❌ $1${NC}" >&2
}

log_success() {
  echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
  echo -e "${YELLOW}⚠️  $1${NC}" >&2
}

if [ -z "$DEPLOY_URL" ]; then
  log_error "DEPLOY_URL environment variable not set"
  log_error "Usage: DEPLOY_URL=https://site.com bash scripts/check-security-headers.sh"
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
