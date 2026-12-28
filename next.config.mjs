import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const isPages = process.env.GITHUB_PAGES === "1" || process.env.NEXT_PUBLIC_STATIC_PREVIEW === "1";
const basePath = isPages ? "/safecircl" : "";

const nextConfig = {
  ...(isPages
    ? {
        output: "export",
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
  basePath,
  assetPrefix: basePath || undefined,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_STATIC_PREVIEW: isPages ? "1" : "",
  },
  serverExternalPackages: isPages ? [] : ["@electric-sql/pglite", "pg"],
  poweredByHeader: false,
  ...(isPages
    ? {
        webpack: (config, { isServer, webpack }) => {
          if (!isServer) {
            config.resolve.fallback = {
              ...config.resolve.fallback,
              fs: false,
              net: false,
              tls: false,
              dns: false,
              path: false,
              crypto: false,
              stream: false,
              module: false,
              pg: false,
              "pg-native": false,
              "util/types": false,
            };
            config.plugins.push(
              new webpack.NormalModuleReplacementPlugin(
                /db-server\.js$/,
                path.join(root, "lib", "db-server-stub.js"),
              ),
              new webpack.NormalModuleReplacementPlugin(/^node:/, (resource) => {
                resource.request = resource.request.replace(/^node:/, "");
              }),
            );
          }
          return config;
        },
      }
    : { turbopack: {} }),
};

export default nextConfig;
