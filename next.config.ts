
/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: "/escaner", destination: "/", permanent: true },
    ];
  },
};

module.exports = nextConfig;
