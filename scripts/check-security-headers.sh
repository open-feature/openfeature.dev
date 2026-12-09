#!/usr/bin/env bash

# Validate security headers on deployed Netlify preview
# Usage: DEPLOY_URL=https://deploy-preview-1234.netlify.app scripts/check-security-headers.sh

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
  echo -e "${RED}❌ $1${NC}"
}

log_success() {
  echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
  echo -e "${YELLOW}⚠️  $1${NC}"
}

if [ -z "$DEPLOY_URL" ]; then
  log_error "DEPLOY_URL environment variable not set"
  log_error "Usage: DEPLOY_URL=https://deploy-preview-1234.netlify.app $0"
  exit 1
fi

# Function to check headers with retries
check_headers() {
  local url="$1"
  local attempt=0
  local response

  while [ $attempt -lt $MAX_RETRIES ]; do
    attempt=$((attempt + 1))
    echo "Checking headers on $url (attempt $attempt/$MAX_RETRIES)..."

    if response=$(curl -s -I --max-time 30 --connect-timeout 10 "$url" 2>&1); then
      echo "Response received successfully"
      echo "$response"
      return 0
    else
      log_warning "Failed to fetch headers (attempt $attempt/$MAX_RETRIES)"
      if [ $attempt -lt $MAX_RETRIES ]; then
        echo "Retrying in ${RETRY_DELAY}s..."
        sleep $RETRY_DELAY
      fi
    fi
  done

  log_error "Failed to fetch headers after $MAX_RETRIES attempts"
  return 1
}

# Get headers from deployed URL
HEADERS=$(check_headers "$DEPLOY_URL")

if [ $? -ne 0 ]; then
  exit 1
fi

# Parse headers case-insensitively
check_header() {
  local header_name="$1"
  local expected_value="$2"
  
  if echo "$HEADERS" | grep -qi "$header_name:"; then
    local actual_value=$(echo "$HEADERS" | grep -i "$header_name:" | head -1 | cut -d':' -f2- | tr -d '\r' | xargs)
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

# Check Content-Security-Policy for required directives
check_csp() {
  if echo "$HEADERS" | grep -qi "Content-Security-Policy:"; then
    local csp=$(echo "$HEADERS" | grep -i "Content-Security-Policy:" | head -1 | cut -d':' -f2- | tr -d '\r')
    log_success "Content-Security-Policy present"
    
    # Check for required directives
    local required_directives=("default-src 'self'" "script-src 'self'" "style-src 'self'" "img-src 'self'" "font-src 'self'" "connect-src 'self'" "frame-src" "frame-ancestors 'self'")
    
    for directive in "${required_directives[@]}"; do
      if echo "$csp" | grep -q "$directive"; then
        log_success "CSP contains: $directive"
      else
        log_error "CSP missing: $directive"
        return 1
      fi
    done
    
    # Check for dangerous patterns
    if echo "$csp" | grep -q "'unsafe-eval'"; then
      log_error "CSP contains unsafe-eval"
      return 1
    fi
    
    if echo "$csp" | grep -q "script-src.*'unsafe-inline'"; then
      log_warning "CSP script-src contains unsafe-inline (needed for Google Analytics)"
    fi
    
    if echo "$csp" | grep -q "style-src.*'unsafe-inline'"; then
      log_warning "CSP style-src contains unsafe-inline (needed for Tailwind CSS)"
    fi
  else
    log_error "Content-Security-Policy header not found"
    return 1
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
