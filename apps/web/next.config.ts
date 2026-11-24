import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  transpilePackages: ["@dangme/api-client"],
  turbopack: {
    rules: {
      // Tailwind CSS v4 via its Turbopack loader.
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
