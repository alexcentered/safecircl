import "./globals.css";
import RegisterSW from "../components/RegisterSW";

export const metadata = {
  title: "SafeCircl",
  description: "Personal safety check-ins. One tap says you are OK.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta property="og:title" content="SafeCircl" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="theme-color" content="#121214" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <link rel="apple-touch-icon" href="/icon.svg" />
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <RegisterSW />
        {children}
      </body>
    </html>
  );
}
