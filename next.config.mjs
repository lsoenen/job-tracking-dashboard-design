/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  async redirects() {
    // Matches and onboarding are paused: send their links to the dashboard (temporary, so they can return)
    return [
      { source: "/canvas", destination: "/", permanent: false },
      { source: "/matches", destination: "/", permanent: false },
      { source: "/matches/:path*", destination: "/", permanent: false },
      { source: "/onboarding", destination: "/", permanent: false },
      { source: "/onboarding/:path*", destination: "/", permanent: false },
    ]
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ]
  },
}

export default nextConfig
