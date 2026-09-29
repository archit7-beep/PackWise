# PackWise Frontend — Production Deployment Guide (`out2`)

This directory (`out2`) contains the complete, verified, and production-ready **PackWise Web Platform** (Next.js 16 + React 19 + TailwindCSS + Lucide Icons + Framer Motion).

---

## 1. Environment Configuration

Create a `.env.production` file (or set environment variables in your cloud provider):

```env
# URL pointing to the deployed PackWise FastAPI backend
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

---

## 2. Deployment Options

### Option A: Vercel (Recommended)
1. Push this repository to GitHub/GitLab.
2. Import the project in [Vercel](https://vercel.com).
3. Set the Root Directory to `out2` (or `frontend`).
4. Set Environment Variable: `NEXT_PUBLIC_API_URL=https://api.yourdomain.com`.
5. Deploy.

---

### Option B: Docker Container (Cloud Run / AWS ECS / Render / Railway)
Build and run the production container:

```bash
docker build -t packwise-frontend:latest .
docker run -p 3000:3000 -e NEXT_PUBLIC_API_URL=https://api.yourdomain.com packwise-frontend:latest
```

---

### Option C: Direct Node.js Production Server
```bash
npm install --production=false
npm run build
npm run start
```

The production server will listen on `http://localhost:3000`.

---

## 3. Verified Features & Fixes in this Build
- **Type-Checked**: 100% clean TypeScript build (`npm run build` exits code 0 with 0 errors).
- **Favicon & Web Icons**: Custom high-resolution PackWise branding on all routes (`/icon.png`, `/pw-logo.png`, `favicon.ico`).
- **Dynamic Theme Engine**: Defaults to Light mode for first-time visitors with Sun/Moon toggle and persistent memory.
- **Robust API & Exception Handling**: Transparent error banners for dormant/sleeping backends, 0-byte corrupt images, and size limits.
- **Custom 404 Route**: Dedicated branded recovery page for mistyped URLs.
- **Packaging & Disposal Intelligence**: Multi-material packaging analysis and full deterministic fallback heuristics.
