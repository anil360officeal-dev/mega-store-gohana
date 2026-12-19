# Mega Store Gohana

Luxury-style responsive catalogue website starter.

## Publish free with Cloudflare Pages
1. In Cloudflare, open **Workers & Pages**.
2. Create application → Pages → Connect to Git.
3. Authorize GitHub and select **anil360officeal-dev/mega-store-gohana**.
4. Framework preset: **None**. Build command: leave blank. Build output directory: **/** (or leave the default root setting as prompted).
5. Save and Deploy. Future commits to main can deploy automatically.

WhatsApp is intentionally not configured yet. Product photos, prices and real stock details can be added later.

## Product admin panel (Cloudflare Pages + R2)

The repository now includes a mobile-friendly admin page at `/admin`, a product gallery on the home page, and a Pages Worker API in `_worker.js`.

Before uploads can work, configure the Cloudflare Pages project:

1. In **Workers & Pages → your Pages project → Settings → Bindings**, add an **R2 bucket** binding named `PRODUCTS_BUCKET`. Create/select a bucket for Mega Store product photos.
2. In **Settings → Variables and Secrets**, add a secret named `ADMIN_PASSWORD` and choose a strong password.
3. Save the settings and redeploy the Pages project. The Pages build output directory must be the repository root (`/`) so `index.html`, `admin.html`, and `_worker.js` are deployed together.
4. Open `https://YOUR-PAGES-DOMAIN/admin`, sign in with the password, and upload product photos.

The upload API accepts up to 12 images per product (JPG, PNG, WEBP or AVIF; up to 8 MB each). Product prices are not displayed. Keep the admin password private. The `PRODUCTS_BUCKET` binding and `ADMIN_PASSWORD` secret are required; without them, uploads will not be available.
