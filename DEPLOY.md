# Deploying to a DigitalOcean Droplet

The droplet only runs the app. Data stays in Firestore, so the droplet holds no data and can be rebuilt at any time.

Replace `pd.example.com` with your domain everywhere below.

## 1. Create the droplet and point the domain

- Image **Ubuntu 24.04 LTS**, the **2 GB RAM** plan (1 GB runs out of memory during `npm run build`), region **Bangalore (BLR1)**, sign-in with an **SSH key**.
- At your domain provider, add an **A record**: `pd.example.com` → the droplet's IP.

## 2. Prepare the server (as root)

```bash
ssh root@<droplet-ip>
```

```bash
apt update && apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs nginx git certbot python3-certbot-nginx
ufw allow OpenSSH && ufw allow 'Nginx Full' && ufw --force enable
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
adduser --disabled-password --gecos "" pd
```

## 3. Get the code

The repo is private, so give the droplet a read-only deploy key:

```bash
sudo -u pd ssh-keygen -t ed25519 -N "" -f /home/pd/.ssh/id_ed25519
cat /home/pd/.ssh/id_ed25519.pub
```

Add that key in GitHub → `PD-Automation` → Settings → Deploy keys (leave "write access" off). Then:

```bash
sudo -u pd git clone git@github.com:infominergroup-develops/PD-Automation.git /home/pd/app
```

The droplet deploys whatever is on `main`. Merge and push your work there first.

## 4. Secrets

From your Mac, copy the Firestore key to the server:

```bash
scp firebase-service-account.json root@<droplet-ip>:/home/pd/app/
```

On the droplet, create `/home/pd/app/.env`:

```bash
nano /home/pd/app/.env
```

```
PORT=3000
JWT_SECRET=<paste the output of: openssl rand -hex 48>
GEMINI_API_KEY=<your Gemini key>
```

```bash
chown pd:pd /home/pd/app/.env /home/pd/app/firebase-service-account.json
chmod 600 /home/pd/app/.env /home/pd/app/firebase-service-account.json
```

`JWT_SECRET` must be at least 32 characters, or login fails in production.

## 5. Build

```bash
cd /home/pd/app && sudo -u pd npm ci && sudo -u pd npm run build
```

## 6. Run it as a service

Create `/etc/systemd/system/pd.service`:

```ini
[Unit]
Description=Infominer PD Automator
After=network.target

[Service]
User=pd
WorkingDirectory=/home/pd/app
Environment=NODE_ENV=production
ExecStart=/usr/bin/node dist/server.cjs
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
systemctl daemon-reload && systemctl enable --now pd
curl localhost:3000/api/health
```

## 7. nginx and HTTPS

Create `/etc/nginx/sites-available/pd`:

```nginx
server {
    server_name pd.example.com;

    # Photos are sent as base64 in the request body; nginx's default 1 MB limit would reject them
    client_max_body_size 50m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        # Gemini report generation can take longer than nginx's default 60 s
        proxy_read_timeout 120s;
    }
}
```

```bash
ln -s /etc/nginx/sites-available/pd /etc/nginx/sites-enabled/ && rm /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
certbot --nginx -d pd.example.com
```

HTTPS is required, not optional: browsers block the GPS capture on the Field Investigation tab, and Google sign-in for Drive, on plain HTTP.

## 8. Google Drive

In Google Cloud Console → APIs & Services → Credentials → your OAuth client, add `https://pd.example.com` under **Authorized JavaScript origins**.

## Updating after a change

```bash
cd /home/pd/app && sudo -u pd git pull && sudo -u pd npm ci && sudo -u pd npm run build && systemctl restart pd
```

## Logs

```bash
journalctl -u pd -f













