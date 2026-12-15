# Deployment

See documentation/DEPLOYMENT_GUIDE.md. Files: ../docker-compose.yml, ../backend/Dockerfile, ../frontend/Dockerfile, ../frontend/nginx.conf, ../scripts/backup.sh, restore.sh, verify.sh.
TLS is not terminated by the compose file: put a TLS-terminating reverse proxy (Caddy, Nginx, or a cloud load balancer) in front of the frontend container and set COOKIE_SECURE=true.
