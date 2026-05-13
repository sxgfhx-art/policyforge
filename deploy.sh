#!/bin/bash
set -e

echo "=== PolicyForge 服务器部署 ==="
echo "时间: $(date)"

# 1. 安装 Node.js 18+
if ! command -v node &> /dev/null; then
  echo ">>> 安装 Node.js..."
  curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
  apt-get install -y nodejs
fi
echo "Node.js: $(node --version)"

# 2. 安装 PM2
if ! command -v pm2 &> /dev/null; then
  npm install -g pm2
fi
echo "PM2: $(pm2 --version)"

# 3. 安装 Git
apt-get install -y git

# 4. Clone 或更新代码
if [ -d /opt/policyforge ]; then
  echo ">>> 更新代码..."
  cd /opt/policyforge
  git pull origin master
else
  echo ">>> 克隆代码..."
  cd /opt
  git clone https://github.com/sxgfhx-art/policyforge.git
  cd policyforge
fi

# 5. 安装依赖
npm install --production

# 6. 创建 .env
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

# 7. 创建日志目录
mkdir -p logs

# 8. 创建数据目录
mkdir -p data

# 9. 停旧服务
pm2 stop policyforge 2>/dev/null || true
pm2 delete policyforge 2>/dev/null || true

# 10. 启动服务
pm2 start ecosystem.config.js
pm2 save
pm2 startup systemd -u root --hp /root

# 11. 开放防火墙
ufw allow 3000/tcp 2>/dev/null || true

echo ""
echo "=== 部署完成 ==="
echo "访问: http://8.134.54.105:3000"
echo "健康检查: http://8.134.54.105:3000/health"
pm2 status
