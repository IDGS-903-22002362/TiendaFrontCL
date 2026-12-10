import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const productionApiOrigin =
  "https://us-central1-e-comerce-leon.cloudfunctions.net";

const configuredApiOrigin =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/api\/?$/, "") ?? "";
const configuredApiIsLocal =
  configuredApiOrigin.startsWith("http://localhost") ||
  configuredApiOrigin.startsWith("http://127.0.0.1");
const apiBaseUrl =
  process.env.NODE_ENV === "production"
    ? !configuredApiOrigin || configuredApiIsLocal
      ? productionApiOrigin
      : configuredApiOrigin
    : configuredApiOrigin || "http://localhost:3000";

// Solo en desarrollo: backend local y emulador de Firebase Storage (cartas coleccionables).
const localImageSource =
  process.env.NODE_ENV === "production"
    ? ""
    : " http://localhost:3000 http://127.0.0.1:9199 http://localhost:9199";

const baseSecurityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const defaultCsp = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://js.stripe.com https://www.gstatic.com https://www.google.com https://maps.googleapis.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  `img-src 'self' data: blob: https:${localImageSource}`,
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' ${apiBaseUrl} https://*.googleapis.com https://api.stripe.com https://js.stripe.com https://hooks.stripe.com https://r.stripe.com https://m.stripe.com https://pay.google.com https://*.cloudfunctions.net https://*.firebaseapp.com https://*.firebaseio.com wss://*.firebaseio.com https://www.google.com https://www.gstatic.com`,
  "frame-src 'self' https://apis.google.com https://js.stripe.com https://hooks.stripe.com https://pay.google.com https://www.google.com https://*.firebaseapp.com",
].join("; ");

const checkoutCsp = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://js.stripe.com https://www.gstatic.com https://www.google.com https://maps.googleapis.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' ${apiBaseUrl} https://*.googleapis.com https://api.stripe.com https://js.stripe.com https://hooks.stripe.com https://r.stripe.com https://m.stripe.com https://pay.google.com https://*.cloudfunctions.net https://*.firebaseapp.com https://www.google.com https://www.gstatic.com`,
  "frame-src 'self' https://apis.google.com https://js.stripe.com https://hooks.stripe.com https://pay.google.com https://www.google.com https://*.firebaseapp.com",
].join("; ");

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  experimental: {
    // Videos de beneficios hasta 50 MB pasan por /api/* → backend; sin esto Next trunca el body.
    middlewareClientMaxBodySize: "55mb",
    // Soportado en runtime desde 15.5.x; los tipos de 15.5.9 aún no lo incluyen.
    ...({ proxyClientMaxBodySize: "55mb" } as Record<string, string>),
  },
  transpilePackages: ["echarts", "zrender"],
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: false,
  },
  async rewrites() {
    return [
      {
        source: "/favicon.ico",
        destination: "/images/leon.ico",
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/aviso-privacidad",
        destination: "/aviso-de-privacidad",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/checkout/:path*",
        headers: [
          ...baseSecurityHeaders,
          { key: "Content-Security-Policy", value: checkoutCsp },
        ],
      },
      {
        source: "/:path*",
        headers: [
          ...baseSecurityHeaders,
          { key: "Content-Security-Policy", value: defaultCsp },
        ],
      },
    ];
  },
  images: {
    // Firebase App Hosting desactiva la optimización de next/image salvo que se
    // declare explícitamente `unoptimized: false`. Sin esto producción servía los
    // PNG originales de Storage (hasta 3.7 MB por banner) en lugar de WebP redimensionado.
    // https://firebase.google.com/docs/app-hosting/optimize-image-loading
    unoptimized: false,
    // WebP: ~90% menos peso que los PNG originales y codifica mucho más rápido que AVIF
    // (importa en la primera petición de cada tamaño, antes de quedar en caché del CDN).
    formats: ["image/webp"],
    // Cada subida a Storage usa un nombre nuevo (`carpeta/<uuid>.ext`), así que una URL
    // nunca cambia de contenido: la versión optimizada puede quedarse 31 días en el CDN
    // y en el navegador. Con el default (60 s) mandaría el max-age de Storage (1 h).
    minimumCacheTTL: 60 * 60 * 24 * 31,
    // Sin 3840: el hero a pantalla completa en laptops 2x pedía imágenes 4K.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "placehold.co",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "storage.googleapis.com",
        port: "",
        pathname: "/**",
      },
      ...(process.env.NODE_ENV === "production"
        ? []
        : [
            {
              protocol: "http" as const,
              hostname: "localhost",
              port: "3000",
              pathname: "/**",
            },
          ]),
    ],
  },
};

export default withSentryConfig(nextConfig, {
  silent: !process.env.CI,
  tunnelRoute: "/monitoring",
  telemetry: false,
  ...(process.env.SENTRY_AUTH_TOKEN
    ? {}
    : {
        sourcemaps: {
          disable: true,
        },
      }),
});
