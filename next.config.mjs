/**
 * NEXT_PUBLIC_BASE_PATH is set by the GitHub Pages workflow (e.g. "/spendwise-expense-tracker")
 * so the static site works under https://<user>.github.io/<repo>/. Locally it is empty.
 * @type {import('next').NextConfig}
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig = {
  reactStrictMode: true,
  // The app is fully client-side (localStorage), so it can be exported as a static site.
  output: process.env.STATIC_EXPORT === "true" ? "export" : undefined,
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
