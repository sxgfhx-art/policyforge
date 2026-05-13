# PolicyForge Deployment Guide

## Quick Deploy Options

### Option 1: Deploy to Railway.app (Free - Easiest)

1. Go to https://railway.app and sign up with GitHub
2. Click "New Project" > "Deploy from GitHub repo"
3. Connect your PolicyForge repo
4. Add environment variables in Settings:
   - ANTHROPIC_API_KEY=your_key
   - ANTHROPIC_BASE_URL=https://api.deepseek.com/v1
   - ANTHROPIC_MODEL=deepseek-chat
   - JWT_SECRET=your_random_secret_string
   - PORT=3000
5. Railway auto-detects Node.js and deploys
6. Your app is live at https://xxx.railway.app

### Option 2: Deploy to Render.com (Free Tier)

1. Go to https://render.com and sign up
2. New Web Service > Connect GitHub repo
3. Build Command: npm install
4. Start Command: node app.js
5. Add same environment variables as Option 1
6. Deploy

### Option 3: Self-Hosted VPS (Alibaba Cloud / Tencent Cloud)

```bash
# 1. SSH into your VPS
ssh root@your-server-ip

# 2. Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs

# 3. Clone your repo
git clone https://github.com/your-username/policyforge.git
cd policyforge

# 4. Install dependencies
npm install --production

# 5. Create .env file
cp .env.example .env
nano .env  # Add your API keys

# 6. Install PM2
npm install -g pm2

# 7. Start with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup

# 8. Setup Nginx reverse proxy
apt-get install -y nginx
# Create /etc/nginx/sites-available/policyforge:
# server {
#   listen 80;
#   server_name your-domain.com;
#   location / {
#     proxy_pass http://127.0.0.1:3000;
#     proxy_http_version 1.1;
#     proxy_set_header Upgrade $http_upgrade;
#     proxy_set_header Connection 'upgrade';
#     proxy_set_header Host $host;
#   }
# }

# 9. Enable site
ln -s /etc/nginx/sites-available/policyforge /etc/nginx/sites-enabled/
nginx -t && systemctl restart nginx

# 10. Setup SSL with Let's Encrypt
apt-get install -y certbot python3-certbot-nginx
certbot --nginx -d your-domain.com
```

## Environment Variables

Create a `.env` file with these:

```env
ANTHROPIC_API_KEY=your_api_key_here
ANTHROPIC_BASE_URL=https://api.deepseek.com/v1
ANTHROPIC_MODEL=deepseek-chat
PORT=3000
JWT_SECRET=a_random_secret_string_at_least_32_chars
BASE_URL=https://your-domain.com
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
STRIPE_PRICE_PRO=price_xxx
STRIPE_PRICE_AGENCY=price_xxx
SHOPIFY_API_KEY=your_shopify_key
SHOPIFY_API_SECRET=your_shopify_secret
```

## Verify Deployment

```bash
# Health check
curl https://your-domain.com/health

# Test API
curl https://your-domain.com/api/countries
```

## Current Status

The app is running locally at http://localhost:3000
To access externally, choose one of the deployment options above.
