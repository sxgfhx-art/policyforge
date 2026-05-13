#!/bin/bash
set -e
echo "=== PolicyForge Deploy ==="
date

# 1. Install Node.js 18
if ! node --version 2>/dev/null | grep -q "v18"; then
  echo ">>> Installing Node.js 18..."
  curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
  yum install -y nodejs
fi
echo "Node: $(node --version)"

# 2. Install PM2
if ! command -v pm2 &> /dev/null; then
  npm install -g pm2
fi
echo "PM2: $(pm2 --version)"

# 3. Install Git
yum install -y git

# 4. Clone or update code
if [ -d /opt/policyforge ]; then
  echo ">>> Updating code..."
  cd /opt/policyforge
  git pull origin master
else
  echo ">>> Cloning code..."
  cd /opt
  git clone https://github.com/sxgfhx-art/policyforge.git
  cd policyforge
fi

# 5. Install dependencies
npm install --production

# 6. Create .env
cat > .env << 'EOF'
ANTHROPIC_API_KEY=sk-d56dab39f73143559b97ffc545e85411
ANTHROPIC_BASE_URL=https://api.deepseek.com/v1
ANTHROPIC_MODEL=deepseek-chat
PORT=3000
JWT_SECRET=policyforge_prod_secret_2026_server
BASE_URL=http://8.134.54.105:3000
STRIPE_SECRET_KEY=sk_test_placeholder
STRIPE_WEBHOOK_SECRET=whsec_placeholder
STRIPE_PRICE_PRO=price_pro_placeholder
STRIPE_PRICE_AGENCY=price_agency_placeholder
SHOPIFY_API_KEY=placeholder
SHOPIFY_API_SECRET=placeholder
SHOPIFY_SCOPES=read_products
EOF

# 7. Create dirs
mkdir -p logs data

# 8. Stop/restart
pm2 stop policyforge 2>/dev/null || true
pm2 delete policyforge 2>/dev/null || true
pm2 start ecosystem.config.js
pm2 save
pm2 startup systemd -u root --hp /root

# 9. Firewall
firewall-cmd --add-port=3000/tcp --permanent 2>/dev/null || true
firewall-cmd --reload 2>/dev/null || true

echo ""
echo "=== Deploy Complete ==="
echo "URL: http://8.134.54.105:3000"
echo "Health: http://8.134.54.105:3000/health"
pm2 status
